"""The Python's course of a come-down by way of black, for the page's test of `courseDark` and `courseHeard` (WB-40).

course_at.py INTENSITY RISE FALL LENGTH FROM DIP SECONDS... prints, for each time, one line of three numbers with `repr`: the
intensity and the darkness of `course_dark`, and the intensity of `course_heard`. A FROM of 0 is no `comedown`."""

import sys

from sensorium.profile import Comedown
from sensorium.render import course_dark, course_heard


def run(argv):
    intensity, rise, fall, length, start, dip = (float(x) for x in argv[:6])
    comedown = Comedown(start, dip) if start > 0 else None
    lines = []
    for raw in argv[6:]:
        t = float(raw)
        now, dark = course_dark(intensity, t, rise, fall, length, comedown)
        lines.append(f"{now!r} {dark!r} {course_heard(intensity, t, rise, fall, length, comedown)!r}")
    return "\n".join(lines)


if __name__ == "__main__":
    print(run(sys.argv[1:]))
