"""Writes a copy of the psilocybin draft with effects taken out or values changed, for `look.mjs --profile FILE`.

    python3 docs/reports/DR-19/psilocybin/vary.py out/no-copies -stepped-copies
    python3 docs/reports/DR-19/psilocybin/vary.py out/wide surface-relief.size='[[0,0.036]]'

`-NAME` takes an effect out of the open list, `NAME.PARAMETER=JSON` sets a value there. The copy keeps the draft's file
name, in the folder given, since the page asks that a profile's name match its file's.
"""

import json
import pathlib
import sys

folder, *changes = sys.argv[1:]
draft = json.loads(pathlib.Path("web/profiles/psilocybin-draft.json").read_text())
for change in changes:
    if change.startswith("-"):
        left = [use for use in draft["effects"] if use["effect"] != change[1:]]
        assert len(left) < len(draft["effects"]), change
        draft["effects"] = left
    else:
        name, value = change.split("=", 1)
        effect, parameter = name.split(".")
        [use] = [use for use in draft["effects"] if use["effect"] == effect]
        use["params"][parameter] = json.loads(value)
pathlib.Path(folder).mkdir(parents=True, exist_ok=True)
(pathlib.Path(folder) / "psilocybin-draft.json").write_text(json.dumps(draft, indent=2))
