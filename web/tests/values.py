"""Prints what `EffectUse.values` gives for a profile file at some intensities, as JSON:
values.py profile.json 0 0.1 0.5 prints {"0": [{"vividness": 0.0}], "0.1": [...], ...}, one object for each
effect, in the profile's order. The browser tests compare the page's values with it."""

import json
import sys

from sensorium.profile import load_profile

profile = load_profile(sys.argv[1])
print(json.dumps({text: [use.values(float(text)) for use in profile.effects] for text in sys.argv[2:]}))
