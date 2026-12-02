// The browser tests' one Python process for each test file (WB-07).
//
// `node --test` runs each test file in a process of its own, and this module is loaded once in each. The first
// request starts `uv run web/tests/pyhelper.py`, which stays up and answers the requests that follow, so the
// interpreter and its imports are paid for once and not for every reference render and every PNG read. The tests
// ask in the same synchronous way as before (`uv(...)` in support.mjs gives the output back), so the process is held
// by a worker thread that does the waiting on the pipes, and the calling thread sleeps on a shared flag until the
// worker has the whole answer. That is the only way to wait on a child's pipes without leaving the call.
//
// The helper ends when its standard input closes, and its standard input is a pipe of this process: when the file's
// tests are done (the `after` hook below), when the process ends for any reason, or when it is killed, nothing is
// left running.
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { after } from 'node:test';
import { Worker, MessageChannel, isMainThread, parentPort, workerData, receiveMessageOnPort } from 'node:worker_threads';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
export const HELPER_FILE = path.join(HERE, 'pyhelper.py');
const WAIT_MS = 10 * 60 * 1000;

// ---- the worker: owns the child process and speaks to it ----

function runWorker() {
  const { port, flag, command, args, cwd } = workerData;
  const child = spawn(command, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
  const queue = []; // the requests sent and not yet answered, oldest first
  let chunks = [];
  let held = 0;
  let header = null;
  let errors = '';
  let ended = null;
  let closing = false;

  const answer = (message) => {
    port.postMessage(message);
    Atomics.store(flag, 0, 1);
    Atomics.notify(flag, 0);
  };
  const take = (count) => {
    const all = Buffer.concat(chunks);
    const part = all.subarray(0, count);
    const rest = all.subarray(count);
    chunks = rest.length ? [rest] : [];
    held = rest.length;
    return part;
  };
  const parse = () => {
    for (;;) {
      if (header === null) {
        const all = Buffer.concat(chunks);
        const newline = all.indexOf(10);
        if (newline < 0) return;
        header = JSON.parse(take(newline + 1).toString('utf8'));
      }
      if (held < header.length) return;
      const body = new Uint8Array(take(header.length)); // a copy that holds exactly the output
      const done = header;
      header = null;
      queue.shift();
      port.postMessage({ status: done.status, stderr: done.stderr, stdout: body }, [body.buffer]);
      Atomics.store(flag, 0, 1);
      Atomics.notify(flag, 0);
    }
  };
  child.stdout.on('data', (data) => { chunks.push(data); held += data.length; parse(); });
  child.stderr.on('data', (data) => { errors += data; });
  const finish = (how) => {
    if (ended) return;
    ended = how;
    // A request still waiting for its answer gets the way the helper ended, with whatever it said on its error output.
    while (queue.length) {
      queue.shift();
      answer({ error: `the Python helper ended (${how}) before it answered: ${errors}` });
    }
    if (closing) answer({ closed: true });
  };
  child.on('error', (error) => finish(`could not start: ${error.message}`));
  child.on('close', (code, signal) => finish(signal ? `signal ${signal}` : `status ${code}`));
  child.stdin.on('error', () => { /* the helper has gone; its exit says how */ });

  port.on('message', (request) => {
    if (request.close) {
      closing = true;
      if (ended) { answer({ closed: true }); return; }
      child.stdin.end();
      return;
    }
    if (ended) { answer({ error: `the Python helper ended (${ended}): ${errors}` }); return; }
    queue.push(request);
    child.stdin.write(`${JSON.stringify(request)}\n`);
  });
}

if (!isMainThread && workerData && workerData.pyclient) runWorker();

// ---- the calling thread ----

/** One helper process, started when first asked, spoken to one request at a time. */
export class PyHelper {
  constructor({ command = 'uv', args = ['run', HELPER_FILE], cwd = ROOT } = {}) {
    this.command = command;
    this.args = args;
    this.cwd = cwd;
    this.worker = null;
    this.starts = 0;
  }

  #start() {
    const { port1, port2 } = new MessageChannel();
    this.port = port1;
    this.flag = new Int32Array(new SharedArrayBuffer(4));
    this.worker = new Worker(fileURLToPath(import.meta.url), {
      workerData: { pyclient: true, port: port2, flag: this.flag, command: this.command, args: this.args, cwd: this.cwd },
      transferList: [port2],
    });
    this.worker.unref(); // the process may end while the helper is up; its input pipe closing ends the helper
    this.port.unref();
    this.starts += 1;
  }

  /** Sends a request and waits for the whole answer: {status, stdout (a Buffer), stderr}. Throws if the helper is gone. */
  request(message) {
    if (!this.worker) this.#start();
    Atomics.store(this.flag, 0, 0);
    this.port.postMessage(message);
    if (Atomics.wait(this.flag, 0, 0, WAIT_MS) === 'timed-out') throw new Error(`the Python helper did not answer in ${WAIT_MS / 1000} seconds`);
    const got = receiveMessageOnPort(this.port);
    if (!got) throw new Error('the Python helper gave no answer');
    const answer = got.message;
    if (answer.error) throw new Error(answer.error);
    return { status: answer.status, stderr: answer.stderr, stdout: Buffer.from(answer.stdout.buffer, answer.stdout.byteOffset, answer.stdout.length) };
  }

  /** Ends the helper by closing its input, and waits for it to be gone. */
  close() {
    if (!this.worker) return;
    const worker = this.worker;
    this.worker = null;
    Atomics.store(this.flag, 0, 0);
    this.port.postMessage({ close: true });
    Atomics.wait(this.flag, 0, 0, 30000);
    receiveMessageOnPort(this.port);
    this.port.close();
    worker.terminate();
  }
}

/** The file's own helper, shared by every call in this process. */
export const shared = new PyHelper();

// When the file's tests end, the helper's input is closed and the helper is waited for. A script that is not run by
// `node --test` (make_strips.mjs, measure_tracers.mjs) has no hook to register: its helper ends with the process.
if (isMainThread && process.env.NODE_TEST_CONTEXT) after(() => shared.close());
