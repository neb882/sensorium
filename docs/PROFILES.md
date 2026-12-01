# Profiles

A profile is one JSON file that says which effects a substance gets and how strong each is at each intensity.
The renderer reads it and holds no substance's figures in its code.

No substance profile exists yet. Substance profiles live in `web/profiles/`, where the page and the command
line read the same files, and `web/profiles/index.json` lists them for the page. The only profile in the
repository is `tests/profiles/example.json`, which stands for no substance.

## The shape of a file

```json
{
  "format": 1,
  "name": "example",
  "class": "test",
  "about": "A profile for the tests. It stands for no substance and its figures mean nothing.",
  "effects": [
    {
      "effect": "colour-enhancement",
      "standing": "guessed",
      "source": "Chosen to exercise the renderer.",
      "params": {
        "vividness": [[0, 0], [0.5, 0.3], [1, 1.2]]
      }
    }
  ]
}
```

| Key | What it holds |
|---|---|
| `format` | `1`. It rises when the shape changes in a way old files do not fit. |
| `name` | Lower-case words joined by hyphens. It is the file's name without `.json`. |
| `class` | `psychedelic`, `dissociative` or `deliriant`. `test` is for the tests' own profiles. A test fails if one is put in `web/profiles/`. |
| `about` | What the profile is, in a sentence or two. |
| `effects` | The effects, applied to each frame in the order listed. |

Each entry of `effects`:

| Key | What it holds |
|---|---|
| `effect` | The effect's name, which is its Effect Index slug (`docs/EFFECTS.md`). |
| `standing` | Where this entry's figures come from: `described`, `matched`, `rated` or `guessed` (`CLAUDE.md`, "Writing the documents"). |
| `source` | The entry, report or rating session behind the figures, or a plain statement that they are a guess. |
| `params` | One curve for each parameter the profile sets. A parameter left out stays at its default. |

A key the loader does not know is refused, so a misspelt key cannot pass unnoticed. The loader lists every
problem it finds in one message. `uv run sensorium check <file>` runs it.

## Intensity and curves

Intensity is a number from 0 to 1. At 0 the render is the input, pixel for pixel. 1 is the strongest the
profile goes. It is an abstract level and stands for no dose (`CLAUDE.md`, "No dosing or usage content").

A curve is a list of `[intensity, value]` points with rising intensities.

- Between two points the value runs in a straight line.
- Below the first point it holds the first value, and above the last point it holds the last.
- Every value lies inside the parameter's range. `uv run sensorium effects` lists the ranges.

An effect's parameters are of two kinds. A strength parameter switches the effect on. A character parameter
sets a speed, a size or the like, and changes nothing on its own.

A strength parameter's curve must start at the parameter's default. That is what makes intensity 0 the input
unchanged. An effect that should appear only above some intensity starts later: `[[0.4, 0], [1, 0.8]]` leaves
the effect off up to 0.4.

## What the format does not do yet

None of these is built yet.

- A profile cannot change over the length of a clip. One intensity holds for the whole render.
- A profile cannot make one effect's strength depend on another's.
- There is no way to mark a single figure inside an entry with a standing of its own. The standing covers the
  entry.
