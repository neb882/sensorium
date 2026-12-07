"""FX-54: break the code one way at a time, run the apparitions tests, and record which fail. Restores each file and
checks it byte for byte. Run from the repository's top folder: python3 docs/reports/FX-54/breaks.py [NAMES]."""
import json, os, re, shutil, subprocess, sys

JS = 'web/effects/apparitions.js'
BREAKS = [
    ('1 the old figure hold', JS, "hold = 1 + 3.5 * u(1);", "hold = 1 + 9 * u(1);", 'FX-54'),
    ('2 the head back in MOVES', JS, "const MOVES = [['lean', 0.3], ['arm', 0.4], ['glide', 1]];", "const MOVES = [['lean', 0.3], ['head', 0.4], ['arm', 0.5], ['glide', 1]];", 'FX-5'),
    ('3 arms at -0.6', JS, "export const ARM = 1.1;", "export const ARM = 0.6;", 'FX-54'),
    ('4 pale from where found', JS, "            lum = lightAt(grid, pose.ax, pose.ay);", "            lum = d.place.light;", 'lit ground'),
    ('5 no easing of the turn', JS, "const h = q.from + q.turn * smooth((i + 0.5) / count);", "const h = q.from + q.turn;", 'FX-54'),
    ('5b no easing of the heading drawn', JS, "heading: q.from + q.turn * smooth(tau / TURN),", "heading: q.from + q.turn,", 'FX-54'),
    ('6 the old reset on a change of what is on', JS, [
        ("  at(seconds, cap) {\n    if (cap !== this.key) this.reset(cap);", "  at(seconds, cap, on) {\n    const want = `${cap} ${[...on].join(',')}`;\n    if (want !== this.key) { this.reset(cap); this.key = want; this.pending = this.pending.map((q, s) => (on.has(STREAMS[s]) ? q : null)); }"),
        ("    .at(seconds, cap)\n", "    .at(seconds, cap, on)\n"),
    ], None, 'pops in|reached directly|never pass'),
    ('7 insects stop at scuttle 0', JS, "const stops = (e, kept) => e.kind === 'insects' && hashOf(e.seed, e.s, e.n, 16) < kept.scuttle;", "const stops = (e, kept) => e.kind === 'insects' && hashOf(e.seed, e.s, e.n, 16) < kept.scuttle + 0.5;", 'FX-5'),
    ('8 the old walk across', JS, "    const x = place.x + side * Math.cos(up) * reach;", "    const x = place.x + (l2 - 0.5) * 0.06 * height * f;", 'FX-5'),
    ('9 shares smoothed frame to frame', JS, "    .filter((t) => t.share > 0);\n}", "    .filter((t) => t.share > 0)\n    .map((t) => { schedule.last ??= new Map(); const k = `${t.e.s} ${t.e.n}`; const s = Math.min(t.share, (schedule.last.get(k) ?? 0) + 0.1); schedule.last.set(k, s); return { ...t, share: s }; });\n}", 'FX-54'),
    ('c1 places let on up to twice the limit', JS, "    if (!(light < limit)) continue;", "    if (!(light < 2 * limit)) continue;", 'median'),
    ('c2 the stride laid out [thigh, arm, knee]', JS, "      legs.push(thigh, 0, -ARM * thigh);", "      legs.push(thigh, -ARM * thigh, 0);", 'planted foot'),
    ('c3 scuttle read from the live values', JS, "          const { place: kept, at, kept: keeps } = places.get(key);", "          const { place: kept, at, kept: stored } = places.get(key);\n          const keeps = { ...stored, scuttle: values.scuttle ?? 0 };", 'keeps how it moves'),
    ('c4 a scuttling spider drawn on its own time', JS, "const share = scuttles(t.e, keeps) ? shownOf", "const share = false ? shownOf", 'gone once it has left'),
]

only = sys.argv[1:]
results = []
for name, path, old, new, pattern in BREAKS:
    if only and not any(name.startswith(o) for o in only):
        continue
    keep = path + '.keep'
    shutil.copyfile(path, keep)
    text = open(path).read()
    pairs = old if isinstance(old, list) else [(old, new)]
    broken = text
    for a, b in pairs:
        assert broken.count(a) == 1, (name, a, broken.count(a))
        broken = broken.replace(a, b)
    open(path, 'w').write(broken)
    args = ['node', '--test']
    if pattern:
        args += ['--test-name-pattern', pattern]
    args += ['web/tests/apparitions.test.mjs']
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
    run = subprocess.run(args, capture_output=True, text=True, env=env)
    shutil.copyfile(keep, path)
    os.remove(keep)
    assert open(path).read() == text, 'not restored'
    failed = re.findall(r'^not ok \d+ - (.*)$', run.stdout, re.M)
    errors = re.findall(r"^\s+error: (.*)$", run.stdout, re.M)
    results.append({'break': name, 'failed': failed, 'first_error': errors[0] if errors else None})
    print(json.dumps(results[-1]), flush=True)
json.dump(results, open('out/fx54-breaks.json', 'w'), indent=1)
