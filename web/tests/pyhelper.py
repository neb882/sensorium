"""One Python process that answers the browser tests' requests, so that a test file starts Python once and not once for
every reference render and every PNG read (WB-07).

    uv run web/tests/pyhelper.py

A request is one line of JSON on the standard input, and the answer is one line of JSON and then the output's bytes:

    {"op": "cli", "argv": ["render", "in.png", "-p", "p.json", "-i", "0.5", "-o", "out.png"]}
    {"op": "script", "name": "png_to_raw", "argv": ["in.png"]}
    {"op": "unpatched"}

    {"status": 0, "length": 1234, "stderr": ""}\\n<1234 bytes of standard output>

`cli` calls `sensorium.cli.main(argv)` in this process, the same entry point `uv run sensorium ...` ends in, and
gives back what the command printed. A command that ends with `SystemExit` ends the request the way it ends a
process: a message is written to the error output with status 1, a number is the status. `script` runs `run(argv)` of
another file in this folder (`png_to_raw.py`, `values.py` and the rest), each of which is still a command of its own
when run alone. `unpatched` lists the classes of the effects that a script left patched, which is none.

The process ends when its standard input closes, so a test run that crashes leaves nothing behind.
"""

import contextlib
import importlib.util
import io
import json
import sys
import traceback
from pathlib import Path

HERE = Path(__file__).resolve().parent
_modules = {}


def _script(name):
    """The module of `web/tests/<name>.py`, loaded once under a name of its own."""
    if name not in _modules:
        file = HERE / f"{name}.py"
        if name == Path(__file__).stem or not file.is_file():
            raise ValueError(f"there is no script {name}.py in web/tests")
        spec = importlib.util.spec_from_file_location(f"_webtest_{name}", file)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        if not hasattr(module, "run"):
            raise ValueError(f"{name}.py has no run(argv)")
        _modules[name] = module
    return _modules[name]


def _patchable():
    """The attributes that scripts patch while they work, and what each is when nothing has patched it."""
    from sensorium.effects.colour_shifting import ColourShifting
    from sensorium.effects.drifting import Drifting
    from sensorium.effects.external_hallucination import ExternalHallucination
    from sensorium.effects.nystagmus import Nystagmus
    from sensorium.effects.symmetrical_texture_repetition import SymmetricalTextureRepetition
    from sensorium.effects.visual_haze import VisualHaze
    from sensorium.effects.visual_noise import VisualNoise

    return {
        "VisualNoise.__init__": (VisualNoise, "__init__"),
        "VisualHaze.__init__": (VisualHaze, "__init__"),
        "Drifting.__init__": (Drifting, "__init__"),
        "Drifting.fields": (Drifting, "fields"),
        "Nystagmus.__init__": (Nystagmus, "__init__"),
        "SymmetricalTextureRepetition.__init__": (SymmetricalTextureRepetition, "__init__"),
        "ColourShifting.__init__": (ColourShifting, "__init__"),
        "ExternalHallucination.__init__": (ExternalHallucination, "__init__"),
    }


_ORIGINALS = {}


def _remember_originals():
    for name, (owner, attribute) in _patchable().items():
        _ORIGINALS[name] = getattr(owner, attribute)


def _unpatched():
    return [name for name, (owner, attribute) in _patchable().items() if getattr(owner, attribute) is not _ORIGINALS[name]]


def handle(request):
    """Answers one request: (status, standard output as bytes, error output as text)."""
    out, err = io.StringIO(), io.StringIO()
    status, payload = 0, b""
    try:
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            op = request["op"]
            if op == "cli":
                from sensorium import cli

                status = cli.main(list(request["argv"]))
            elif op == "script":
                result = _script(request["name"]).run([str(a) for a in request["argv"]])
                payload = result if isinstance(result, bytes) else str(result).encode("utf-8")
            elif op == "unpatched":
                payload = json.dumps(_unpatched()).encode("utf-8")
            else:
                raise ValueError(f"unknown op {op!r}")
    except SystemExit as stop:
        # What the interpreter does with a SystemExit that ends a process.
        if stop.code is None:
            status = 0
        elif isinstance(stop.code, int):
            status = stop.code
        else:
            err.write(f"{stop.code}\n")
            status = 1
    except BaseException:  # noqa: BLE001 - a process would end with the traceback on its error output and status 1
        err.write(traceback.format_exc())
        status = 1
    return status, payload + out.getvalue().encode("utf-8"), err.getvalue()


def serve(stdin, stdout):
    for line in stdin:
        if not line.strip():
            continue
        status, payload, errors = handle(json.loads(line))
        stdout.write(json.dumps({"status": status, "length": len(payload), "stderr": errors}).encode("utf-8") + b"\n")
        stdout.write(payload)
        stdout.flush()


if __name__ == "__main__":
    _remember_originals()
    serve(sys.stdin.buffer, sys.stdout.buffer)
