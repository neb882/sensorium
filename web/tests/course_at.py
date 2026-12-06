"""The Python's course of a come-down by way of black, for the page's test of `courseDark` and `courseHeard` (WB-40).

course_at.py INTENSITY RISE FALL LENGTH FROM DIP CFROM CTO CSHARE SECONDS... prints, for each time, one line of three numbers with `repr`: the
intensity and the darkness of `course_dark`, and the intensity of `course_heard`. A FROM of 0 is no `comedown`; CFROM, CTO and
CSHARE are a `comeup` (WB-47), a dash for none."""

import sys

from sensorium.profile import Comedown, Comeup
from sensorium.render import course_dark, course_heard


def run(argv):
    intensity, rise, fall, length, start, dip = (float(x) for x in argv[:6])
    comedown = Comedown(start, dip) if start > 0 else None
    comeup = None if argv[6] == "-" else Comeup(float(argv[6]), float(argv[7]), float(argv[8]))
    lines = []
    for raw in argv[9:]:
        t = float(raw)
        now, dark = course_dark(intensity, t, rise, fall, length, comedown, comeup)
        lines.append(f"{now!r} {dark!r} {course_heard(intensity, t, rise, fall, length, comedown, comeup)!r}")
    return "\n".join(lines)


if __name__ == "__main__":
    print(run(sys.argv[1:]))
