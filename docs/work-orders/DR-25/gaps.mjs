// How long nobody is there with the eyes open, by version, over the default course of the deliriants' draft (up 10 s, 10 at the top, 10 down).
// Seconds 7.2 to 22.9, with the lids less than half shut. Somebody who stands is there from 1 s after they come to 1 s before they go, a walker
// from 0.4 s after to 0.4 s before. "After the first blink" is seconds 11 to 22.9, and "nobody" is under half a second of somebody.
// node --no-warnings docs/work-orders/DR-25/gaps.mjs WORKTREE [LEVEL] [VERSIONS]   WORKTREE is the checkout's absolute path
const [W, LEVEL = '0.7', N = '64', MODE = 'as'] = process.argv.slice(2);
const A = await import(`${W}/web/effects/apparitions.js`);
const { default: blinks } = await import(`${W}/web/effects/blinks.js`);
const { draftAt } = await import(`${W}/web/tests/scenetools.mjs`);
const { valuesOf } = await import(`${W}/web/lib/profile.js`);
const { versionSeed } = await import(`${W}/web/lib/seed.js`);
const level = Number(LEVEL);
const gpu = new Proxy({}, { get: () => () => ({}) });
const rows = [];
for (let version = 0; version < Number(N); version++) {
  const p = draftAt('deliriants', version);
  const at = (name) => p.effects.findIndex((e) => e.effect.name === name);
  const [ia, ib] = [at('apparitions'), at('blinks')];
  const name = (i) => p.effects[i].effect.name;
  const seed = (i) => versionSeed(version, i, name(i));
  const lids = blinks.create(gpu, { seed: seed(ib) });
  const course = (t) => level * Math.min(1, t / 10, (30 - t) / 10);
  const people = new A.People(seed(ia), 0.5);
  const line = [];
  for (let k = 0; k <= 300; k++) {
    const t = k / 10, p0 = course(t);
    const v = valuesOf(p.effects[ia], p0, {}, t, level), b = valuesOf(p.effects[ib], p0, {}, t, level);
    const info = { seconds: t, repeat: 0 };
    const shuts = (f, u) => lids.shutsOf(b, info, f, u);
    const shut = lids.shutOf(b, info).shut;
    const has = shuts(t, t) !== null;
    const there = v.people > 0 ? people.at(t, v.ordinary, 5).filter((e) => {
      if (!(v.people > 0.6 * e.p)) return false;
      const stay = has ? A.stayOf(e, shuts) : null;
      const across = A.walksAcross(e, v.cross, false) || stay?.walks;
      if (across) return t > e.start + 0.4 && t < e.start + Math.min(e.lasts, e.fin + e.hold + e.fout - 0.1) - 0.4;
      return stay ? stay.from <= t && stay.to > t : e.start + 1 <= t && e.end - 1 > t;
    }).length : 0;
    line.push({ t, shut, there, on: v.people > 0 });
  }
  rows.push({ version, line });
}
const top = (l) => l.filter(({ t, shut }) => t >= 7.2 && t <= 22.9 && shut < 0.5); // where people > 0 (level over 0.5) at 0.7
let worst = [];
for (const { version, line } of rows) {
  const s = top(line);
  const none = s.filter((x) => !x.there).length / s.length;
  let run = 0, longest = 0, from = 0;
  for (const x of line) if (x.t >= 7.2 && x.t <= 22.9 && !(x.shut > 0.5)) { if (!x.there) { run++; if (run > longest) { longest = run; from = x.t - run / 10; } } else run = 0; }
  worst.push({ version, none, longest: longest / 10, from });
}
const shares = worst.map((w) => w.none).sort((a, b) => a - b);
console.log(`level ${LEVEL}: share of the open time with nobody there, middle ${shares[shares.length >> 1].toFixed(2)}, mean ${(shares.reduce((a, b) => a + b) / shares.length).toFixed(2)}; over half in ${shares.filter((x) => x > 0.5).length} of ${shares.length}; nobody in 6 s or more of open eyes on end in ${worst.filter((w) => w.longest > 6).length}`);
const after = rows.map(({ line }) => { const l = line.filter((x) => x.t > 11 && x.t <= 22.9 && x.shut < 0.5); return l.filter((x) => x.there).length / 10; });
console.log(`after the first blink nobody at all in ${after.filter((x) => x < 0.5).length}, under 2 s in ${after.filter((x) => x < 2).length}, seconds with somebody in the middle ${[...after].sort((a, b) => a - b)[after.length >> 1]}`);
if (N <= 12) console.log(worst.slice(0, 12).map((w) => `v${w.version} ${w.none.toFixed(2)} longest ${w.longest} from ${w.from.toFixed(1)}`).join('\n'));
if (process.argv[6]) for (const v of process.argv[6].split(',').map(Number)) console.log('v' + v, rows[v].line.filter((x) => x.t % 1 === 0 && x.t >= 9 && x.t <= 23).map((x) => `${x.t}:${x.shut > 0.5 ? 'shut' : x.there}`).join(' '));
