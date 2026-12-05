# Request 033 (a watching job): the new drafts beside the references

**Asked:** 2026-12-02. **Kind:** watching renders beside references, and saying what a person would see is
different. Small on purpose: your week is nearly spent.

**Why you.** Reply 032 ranked the gaps. The orchestrator built the first two that day and made new drafts from
them. Nobody here can watch a clip. You can, and you know what the references look like.

## What is new

| Built | What it does |
|---|---|
| `colour-shifting` | Regions of the picture turn slowly round the loop of hues, with every pixel's light kept. `tint` washes patches of what has little colour (stone, sand, pale walls) with a hue of their own. |
| `environmental-patterning` | Ridges along the level lines of the picture's own smoothed lightness. They ring lit shapes and move with them. |
| `drifting`, `breathe` (if FX-19 has reached `main`) | The flow swells and sinks in place of swirling. |
| `tracers`, `copies` (if FX-20 has reached `main`) | Trails as separate copies. |

Run `uv run sensorium effects` for the parameters. The drafts are in `docs/drafts/`: `lsd-5.json`,
`psilocybin-5.json`, `dmt-1.json` and `deliriants-3.json`. `docs/drafts/README.md` says what each changed.

## Do

For each draft, in this order, and push the reply after each one:

1. `lsd-5.json`, beside videos 8 and 14.
2. `deliriants-3.json`, beside videos 12 and 4.
3. `psilocybin-5.json`, beside video 13.
4. `dmt-1.json`, beside video 16.

For each:
- Render it with `sensorium render` at intensity 0.6 and at 1 on a clip of your own that moves (a walk outdoors
  for the first, third and fourth; a dim room for the second). Use the same clip for every round. Every render is
  counted for flashing as it is written; give the count.
- Watch the render beside the reference at the times where the reference shows the same kind of effect.
- Name the **three differences an eagle-eyed person would see first**, most visible first. For each, say whether
  it is a setting of a built effect (give the parameter and the value you would try), a change to a built effect,
  or a new effect.
- For `colour-shifting` and `environmental-patterning` say plainly whether each looks made the way the
  references make it, and what is wrong with it if not: the size of the washes and ridges, their speed, where
  they sit, how strong they are.
- If a difference is only a setting, change it in a copy of the draft, render again, and keep the copy if it is
  nearer (one round, two at most). Commit a kept copy as the next number (`lsd-6.json` and so on) with a row in
  `docs/drafts/README.md`, on a build branch as before. If `lsd-6.json` or `psilocybin-6.json` exists already,
  take the next free number.

Stop when your allowance runs low, and say where you stopped.

## Rules

- Do not commit any frame, clip or sound of a reference. Pictures of your own renders may be committed as JPEG
  files under 400 KB.
- Give no amounts of any substance, and do not say whether anything resembles what a person sees. Say only how a
  render differs from a reference video.
- Write nothing about the owner.

## The reply

`docs/exchange/033-the-new-drafts-beside-the-references.reply.md`, on `exchange`: for each draft, the flash
counts, the three differences with what would mend each, the verdict on the two new effects, and the kept copy
if there is one.
