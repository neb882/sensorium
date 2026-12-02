"""Prints what `EffectUse.values` gives for a profile file at some intensities, as JSON:
values.py profile.json 0 0.1 0.5 prints {"0": [{"vividness": 0.0}], "0.1": [...], ...}, one object for each
effect, in the profile's order. With `--seconds 0,0.4,1.7` each key is `<intensity>@<seconds>`, spelt as given, for
every intensity and every time, and the values are those at that time. The browser tests compare the page's
values with it."""

import json
import sys

from sensorium.profile import load_profile


def run(argv):
    arguments = list(argv)
    times = None
    if "--seconds" in arguments:
        at = arguments.index("--seconds")
        times = arguments[at + 1].split(",")
        del arguments[at : at + 2]
    profile = load_profile(arguments[0])
    intensities = arguments[1:]
    if times is None:
        out = {text: [use.values(float(text)) for use in profile.effects] for text in intensities}
    else:
        out = {
            f"{text}@{second}": [use.values(float(text), float(second)) for use in profile.effects]
            for text in intensities
            for second in times
        }
    return json.dumps(out) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
