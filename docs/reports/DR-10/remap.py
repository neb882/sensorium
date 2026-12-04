"""DR-10: move the DMT draft's stages along the slider.

A curve's value at a new intensity is the old curve's value at f(new), where f is straight between the points of
REST. `geometry`'s `face` takes FACE, which reaches the old top at 0.92. Each old knot moves to the new intensity
that the map sends to it, each corner of the map becomes a knot, and a knot on the straight line between its
neighbours is dropped. Run once, on the draft as it stood before DR-10:

    python3 -I docs/reports/DR-10/remap.py web/profiles/dmt-draft.json

It rewrites the file in place and prints each curve it moved.
"""
import json
import sys

REST = [(0, 0), (0.25, 0.30), (0.45, 0.62), (0.58, 0.76), (0.66, 0.86), (0.84, 0.95), (1, 1)]
FACE = [(0, 0), (0.25, 0.30), (0.45, 0.62), (0.58, 0.76), (0.66, 0.86), (0.84, 0.95), (0.92, 1), (1, 1)]


def at(curve, x):
    """The curve's value at x: straight between knots, held before the first and after the last."""
    if x <= curve[0][0]:
        return curve[0][1]
    for (x0, y0), (x1, y1) in zip(curve, curve[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return curve[-1][1]


def back(points, old):
    """The first new intensity that the map sends to the old one."""
    for (n0, o0), (n1, o1) in zip(points, points[1:]):
        if o0 <= old <= o1 and o1 > o0:
            return n0 + (n1 - n0) * (old - o0) / (o1 - o0)
    return points[-1][0]


def moved(curve, points):
    if len(curve) == 1:
        return curve
    knots = {}
    for x, y in curve:
        knots[round(back(points, x), 9)] = y
    for new, old in points:
        knots.setdefault(round(float(new), 9), at(curve, old))
    xs = sorted(knots)
    kept = [(xs[0], knots[xs[0]])]
    for i in range(1, len(xs) - 1):
        (x0, y0), x1, x2 = kept[-1], xs[i], xs[i + 1]
        on_line = y0 + (knots[x2] - y0) * (x1 - x0) / (x2 - x0)
        if abs(on_line - knots[x1]) > 1e-9:
            kept.append((x1, knots[x1]))
    kept.append((xs[-1], knots[xs[-1]]))
    if len(kept) == 2 and kept[0][1] == kept[1][1] and len(curve) == 2:
        return curve
    tidy = lambda v: int(v) if float(v).is_integer() else round(v, 6)
    return [[tidy(round(x, 4)), tidy(y)] for x, y in kept]


def walk(entry, where):
    for name, value in entry.get('params', {}).items():
        points = FACE if (entry.get('effect') == 'geometry' and name == 'face') else REST
        if isinstance(value, list):
            new = moved(value, points)
            if new != value:
                print(f'{where} {name}: {json.dumps(value)} -> {json.dumps(new)}')
            entry['params'][name] = new
            continue
        for key in value:
            if key not in ('curve', 'waves', 'hears'):
                raise SystemExit(f'{where} {name}: a part this script does not know, {key}')
        if 'curve' in value:
            new = moved(value['curve'], points)
            if new != value['curve']:
                print(f'{where} {name}: {json.dumps(value["curve"])} -> {json.dumps(new)}')
            value['curve'] = new
        for part in value.get('waves', []) + value.get('hears', []):
            new = moved(part['depth'], points)
            if new != part['depth']:
                print(f'{where} {name} depth: {json.dumps(part["depth"])} -> {json.dumps(new)}')
            part['depth'] = new


def main(path):
    with open(path, encoding='utf-8') as handle:
        text = handle.read()
    profile = json.loads(text)
    for entry in profile['effects']:
        walk(entry, entry['effect'])
    for entry in profile.get('sound', []):
        walk(entry, 'sound ' + entry['effect'])
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(json.dumps(profile, indent=2, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main(sys.argv[1])
