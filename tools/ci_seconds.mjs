// A reporter for node's test runner that writes one line a test file, `seconds web/tests/NAME.test.mjs 12.3`: the file's
// whole time, its set-up and its imports with it. CI's logs then hold what `tools/ci_shards.py record` reads. A file that
// failed or was stopped gets no line, since its time says nothing.
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');

export default async function* seconds(source) {
  for await (const { type, data } of source) {
    if (type !== 'test:summary' || !data.file || !data.success) continue; // the last summary is the whole run's, with no file
    yield `seconds ${path.relative(ROOT, data.file).split(path.sep).join('/')} ${(data.duration_ms / 1000).toFixed(1)}\n`;
  }
}
