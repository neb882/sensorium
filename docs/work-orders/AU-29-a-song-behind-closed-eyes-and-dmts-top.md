# AU-29: a song keeps its loudness behind closed eyes, and DMT's top is heard

> **Status 2026-12-25:** built and merged after two rounds (docs/reports/AU-29.md).

**Branch:** `au-29`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours, no download.

It can run beside PF-05. "Where this meets PF-05" below names the places.

## Decides

Two faults a listener hears on today's page. Both were measured on 2026-12-25 at 4ec41a3, and both were mended in a trial that was then taken out. Nobody has listened to today's sound or to the trial's, so every claim here is a figure.

**1. A video with a song nearly goes silent when the eyes close.** This came with AU-28. The room and the comb behind closed eyes lift what lies under about 30 Hz by up to 39 dB. A song's bass drum has some of that, and so has real wind. Nobody can hear it, but the loudness guard counts it, and turns everything else down.

| Behind closed eyes, against the same seconds with the closed sound left out, over 100 Hz | Today | Trial | The guard's gain today | Trial |
|---|---|---|---|---|
| DMT, the song with a bass drum and a tune (`band`) | -4.0 dB | +2.7 | -12.1 dB | -1.3 |
| DMT, bass and drums alone (`beat`) | -7.8 | +2.6 | -15.8 | -2.4 |
| ketamine, `beat` | +0.3 and -0.3 | +4.3 and +2.5 | -5.9 | -1.5 |
| psilocybin, `beat` | -0.1 | +2.6 | -4.2 | -1.9 |

By the second, DMT on `beat` falls from about -28 dB before the eyes shut to between -33 and -43 while they are shut. In the trial it stays between -20 and -24 from before the blink to after it.
The page's three scenes hold nothing so low, which is why AU-28's figures missed it. There the mend moves no figure of AU-28's table by more than 0.2 dB.

**2. At its top DMT sounds like the scene, 6 dB quieter.** The bar in `docs/PLAN.md` is a scene drowned under a rising whine, a pulsing that quickens into a buzz on 118 Hz, a tear of noise, then a vast bright room. Today the made sounds stand 14 to 15 dB under the scene and never pass it.

| At 0.95, eyes open, on the hillside, the moss path and the room | Today | Trial | What it is held to |
|---|---|---|---|
| The made sounds against the scene, dB | -15.0, -14.4, -14.5 | +3.1, +5.0, +3.2 | drowned |
| The same over 300 Hz, all that a small phone plays | -19.0, -19.9, -18.2 | -3.2, -2.8, -2.4 | |
| 90 to 180 Hz against 2 to 6 kHz, dB, hillside | -0.3 (the scene itself -2.2) | +12.6 | +6 to +21 in the reference (`docs/REFERENCES.md`, measured by a second model) |
| Swing of the level by 0.1 seconds, from the 10th to the 90th part in a hundred, dB | 3.3 to 5.1 (the scenes 4.4 to 5.4) | 8.4 to 11.7 | booming throbs every 1.5 to 2 seconds, 7 to 8 dB (described by a second model, reply 043) |
| Level against the scene, dB, hillside | -5.6 | -2.9 to -4.4 | never over the guard |

The two halves are two commits, each whole with its own tests. The main session may merge the first and hold the second. [The decision in force of 2026-12-24 is that each draft's sound stays as it is for now and may change. The owner hears today's and the new one side by side first.]

## Files

May touch:

- `web/lib/sound/render.js`: what the closed list is worked on, in `renderSteps` and `closedSteps`, and nothing else.
- `web/profiles/dmt-draft.json`: its `sound` and its `closed.sound`, and nothing else. FX-102 changes the picture's entries of the same file.
- New `web/tests/sound-songs.test.mjs` and `web/tests/draft-dmt-sound.test.mjs`; `web/tests/sound-closed.test.mjs`, test 4; `web/tests/sound-places.test.mjs`, `dmtBefore` and tests 6 and 7. `tools/ci_seconds.json`, if a new file must be in it.
- `docs/SOUND.md`; `docs/PROFILES.md`, "Closed eyes"; `docs/page/sound.md`, the paragraph "Closed eyes" alone; `docs/reports/AU-29.md`.

May not touch: `web/lib/sound/player.js` and `worker.js`, which are PF-05's; `web/lib/sound/guard.js` and `sensorium/`; the modules of the sound effects, which are held to the Python; `web/sound-effects.json`; the other four drafts; `web/app.js`, `web/effects/`; `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

**Where this meets PF-05:**

- Its worker calls `renderSteps` and `closedSteps`. Keep their names, arguments and results. Its checks hold the worker's track to `renderSteps`' own, byte for byte, so both sides move together.
- Its new `web/first.js` names every module of the page, and a test holds that list. So add no module under `web/lib/`: the filter goes into `render.js`.
- After a press it uses a come-up of 3 seconds, so all of DMT's arc passes in 3 seconds. The trial met that: on the two songs the guard's level gain was then -1.4 and -2.3 dB at 0.95, where today's is -11.8 and -15.5, and on the hillside it is -3.7 in both.
- It turns the input of a looping track, so the closed list's cut may start at another sample. The cut settles within the half second that the list runs before each blink.
- Both edit `docs/page/sound.md` and perhaps `tools/ci_seconds.json`. Whoever is second brings the other in by a merge.

## Do

**First commit: the closed sound on a song.**

1. In `render.js`, the closed list is worked on the open sound with everything under 30 Hz taken off (guessed; 45 Hz gave the same figures). In `renderSteps` that is the cut-out stretch, `let part = lowCut(cut(open), rate)`, and in `closedSteps` the whole, `let result = lowCut(open, rate)`.
   - Four poles: two high-pass biquads one after the other, of Q 0.5412 and 1.3066. Each starts as if the first sample had stood there for ever, so that the start makes no thump.
   - The open sound is not cut, nor is the `source` that the entries read, nor what the caps are measured on. Outside the blinks every sample stays as it is today.
2. `sound-songs.test.mjs` makes its two songs by the code at the end of this order. It levels each with `level` of `guard.js`, as the page does.
3. Test 4 of `sound-closed.test.mjs` works out the closed list by itself. It fails until it takes the low part off too. Let it work that out itself, and not through `render.js`.

**Second commit: DMT's top.** Every value is guessed, and the trial's. Set them first, measure, and move one only where a check below fails. No entry is added before another, because an entry's seed comes from its place in the list. The whine is not changed here.

| Entry of `sound` | Parameter | Value | Why |
|---|---|---|---|
| `auditory-suppression` | `quieting` | `[[0,0],[0.25,0],[0.45,0.22],[0.62,0.4],[0.76,0.6],[1,0.6]]` (0.42 at 1 today) | the scene gives way |
| `tinnitus` | `drone`, its curve; its `places` stay | `[[0,0],[0.35,0],[0.5,0.6],[0.62,1],[1,1]]` | the buzz is there by 0.62 |
| | `edge` | `[[0,0.58],[0.65,1],[1,1]]` | overtones, which a phone can play |
| | `beat` | `[[0,0.5]]` (1.4 today) | its two strings beat once in 2 seconds, with the throb. At 0.6 they work against it |
| the second `auditory-distortion`, the room | `mix` | `[[0,0],[0.45,0],[0.62,0.6],[0.76,0.75],[1,0.7]]` | a comb after the drone, tuned to it. The effect adds no loudness for a broad sound, but a tone on the comb's pitch stands out by about 13 dB |
| | `feedback`, `delay`, `sweep`, `rate` | `0.9`, `8.4746`, `0`, `0`, each a curve of one point | 8.4746 ms is one round of 118 Hz. The scene rings on the same note. Its room stays |
| `static` | `amount`, its curve; of its `places` only the factors of the flare and the dissolve change (below) | `[[0,0],[0.4,0],[0.5,0.35],[0.62,0.85],[0.76,1],[0.82,0.45],[1,0.45]]` | the tear of noise on the way in |
| | `low` | `[[0,200],[0.5,300],[0.72,500],[0.78,600],[0.84,150],[1,150]]` | |
| | `high` | `[[0,500],[0.5,700],[0.72,1300],[0.78,1600],[0.84,700],[1,700]]` | up to 3000 Hz made the guard take 5 dB off a song at 0.75 |
| new, last but one: `pulse` | `pulse` | `[[0,0],[0.3,0],[0.42,0.35],[0.6,0.6],[0.72,0.5],[0.76,0],[1,0]]` | the pulsing that quickens. Today's `pulse` stands before the made sounds, so only the scene pulses |
| | `pace` | `[[0,2],[0.25,2],[0.44,6],[0.6,18],[0.72,28],[1,28]]` | |
| new, last: `pulse` | `pulse` | `[[0,0],[0.78,0],[0.86,0.45],[1,0.45]]` | the throb at the top |
| | `pace` | `[[0,0.5]]` | once in 2 seconds, as the picture's own slow waves of light at the top |
| `closed.sound`, `auditory-suppression` | `quieting` | `[[0,0],[0.3,0.5]]` (0.25 today) | without it the guard takes 4 to 6 dB off the button's sound |

   **The noise under a change of place.** In the trial the factors 4 (flare) and 3 (dissolve) in `places` met a top value of 0.45 where they met 0.12, so the noise jumped to between 0.9 and 1 for 1 to 2 seconds in 30, against 0.24 to 0.36 today. That is not meant. Lower the two factors until the noise is 0.7 at most under a change at the top (guessed), and let `dmtBefore` put them back. Then correct what is no longer true: "drafts use at most 0.5" in `docs/SOUND.md`, and "At most 0.5" and "0.36" in the entry's `source`.
4. Each changed entry says in its `source` what changed, the date, what it is built to, and "Guessed; nobody has listened to it".
5. `sound-places.test.mjs`: `dmtBefore` puts today's values back and takes the two new entries out, so that the digests still hold. Test 7 then compares the draft with a copy of itself without `places`. [In the trial that copy gave the same samples at 0.5 and 0.75, and others at 1.]
6. `docs/SOUND.md`: what the DMT draft's comb, noise and throb are built to, and the closed sound's cut. `docs/PROFILES.md` and `docs/page/sound.md`: one sentence each on the cut.

**The listening file.** `out/au-29-listen.mjs`, given in full in the report as `docs/reports/AU-28.md` gives its own. It takes the folder of another checkout's `web/` for "today", and writes one WAV file with a second of silence between the parts. No sound file is committed.
Turn the whole file down by 1 dB, all parts alike. [A part cut from a track can be 0.02 dB over the same part of its input, and `loudness` then refuses the file.] Write the levelled inputs cut the same way as a second file, and check the first with `uv run sensorium loudness FILE --against INPUTS`.
Each part is cut from a track of 30 seconds: the hillside laid three times end to end, or the song as it is made. They have the page's default course, 10 seconds up and 10 down, at the intensity the page opens on: DMT 0.95, ketamine 0.7. The hillside's parts are seconds 0 to 22 of their track, the song itself 5 to 9, the song in DMT 5 to 18, and in ketamine 3 to 15.
The inputs are cut the same way and are not turned down. Run `loudness` on the joined file, and once more on each part against its own input. [The joined file is judged by its loudest part, so a quieter part that is over its own input would pass.]

| Seconds of the file | What | What to listen for |
|---|---|---|
| 0 to 22 | DMT on the hillside, today | the wind and birds at the top, only quieter |
| 23 to 45 | the same, new | a buzz from about 27; noise tearing up at about 30; the eyes shut at 31 and open at 39; from 39 to 43 a slow throb, once in 2 seconds, over a deep buzz |
| 46 to 50 | the song itself (`beat`) | |
| 51 to 64 | the song in DMT, today | from about 55 to 62 the song nearly goes, as the eyes shut |
| 65 to 78 | the same, new | from about 69 to 76 the song is in a vast hall, about as loud as before it |
| 79 to 91 | the song in ketamine, today | from about 83 it sinks behind closed eyes |
| 92 to 104 | the same, new | from about 96 it stays |

Give the level over 100 Hz by the second for each part, and name the seconds where today and new differ by more than 6 dB. Two questions for the owner go with the file: is the top better so, and is the throb too strong or too weak.

## What would be wrong

A buzz so even that nothing happens for ten seconds. A throb that sounds like a volume knob being turned. A thump or a click as the eyes close. A closed sound that is louder than the open one by more than a room would make it. The guard heard at work: the whole sound sinking and coming back. A tune that is gone wholly at DMT's top on a song, so that a visitor thinks the video lost its sound. The scene is meant to drown, so a song gives way too: laid over itself beat by beat, `band` moves its level by 11.6 dB, by 8.1 in DMT today at 0.95 and by 2.2 in the trial. Less than 2 is too little.

## Done when

Every check was tried once on the trial, whose figures stand beside today's.

First commit, in `sound-songs.test.mjs`, at the intensities the page opens on (psilocybin and LSD 0.5, DMT 0.95, ketamine and deliriants 0.7), 30 seconds, 10 up, 10 down:

- In every stretch where the closed sound's weight is at least 0.95 of its top for more than a second, the sound over 100 Hz is 0 to 6 dB over the same seconds with `closed.sound` empty. For the five drafts and both songs. Take the stretches from `blinkSpans`. Today four of twelve fail. With the first commit alone DMT gives 4.5 and 4.2. With both, the twelve lie from 0.6 to 4.3.
- The guard's level gain is no less than -3.5 dB in each. Today -15.8 at worst, the trial -2.9.
- The button's sound for DMT (`closedSteps`), seconds 10.6 to 15, over 100 Hz as in the first line, is 0 to 6 dB over the open sound on both songs. Today -3.7 and -8.4 dB. With the first commit alone 4.7 and 3.8, with both 2.6 and 2.4. With both commits and the cut taken out -10.6 and -14.1. [Over the whole band the check would pass with the cut taken out, since the low part is what is too loud there. As LUFS, for the report alone, the trial went from -6.2 and -9.4 to 2.4 and 2.2.]
- Each fails with the cut taken out. Say which.

Second commit, in `draft-dmt-sound.test.mjs`, at 0.95 with no course and no closed sound, each scene laid three times end to end, seconds 5 to 30, versions 0, 1 and 2. The made sounds are what is left when the same render with the drone, the whine, the crackle and the noise held at 0 (`fixed` of `renderSound`) is taken away:

- The made sounds are 1 to 8 dB over the scene's own part. Today -13.9 to -15.3, the trial 2.7 to 5.7. Over 300 Hz, version 0, they are no more than 6 dB under it. Today -18.2 to -19.9, the trial -2.4 to -3.2.
- 90 to 180 Hz stands at least 8 dB over 2 to 6 kHz on the hillside. Today -0.3, the trial 12.0 to 13.1. On the moss path, whose own is -21.8, it stands over it at all. Today -14.0, the trial 4.0 to 5.8.
- The level by 0.1 seconds swings by at least 7 dB from the 10th to the 90th part in a hundred. Today 3.3 to 5.1, the trial 8.4 to 11.7.
- Over `steadyNoise()` of `scenetools.mjs`, `swellOf(sound, 0.5)` is at least 3 dB at 0.95 and at 1. Today 0.5, the trial 4.5 and 4.4.
- Version 0, as `sound-places` renders: against `dmtBefore()` with the scene laid once, the level is never more than 1.5 dB lower at 0.4, 0.5, 0.62, 0.75, 0.85 and 1, and at 0.75 and over it is at least 2 dB higher. The trial, on the three scenes: -0.8 to -0.7, -1.3 to -1.2, 0.9 to 1.5, 3.4 to 3.6, 2.5 to 2.9, 2.8 to 3.1. In versions 1 to 3 it is never more than 1.5 dB lower, and the report gives the figures. [In version 2 the trial was no louder at the top than today: -0.2, -0.4 and +0.2 at 0.85. The versions differ on purpose, so do not move a value for it.] The checks against `dmtBefore()` go into `sound-places.test.mjs`, where it is.
- On `band`, version 0, with no course and `closed.sound` taken out, folded over its beat of 0.6 seconds in 24 parts, seconds 6 to 30, the level at 0.95 still moves by 2 dB or more. The trial 2.2, and 2.3 and 1.4 in versions 1 and 2, which the report gives and no test holds.
- At 0.25 every sample is what `dmtBefore()` gives. At 0 the result is the input itself. Both held in the trial.
- The guard's three gains are 0 dB on the three scenes at 0.95, today and in the trial.

Both:

- `node --test` on `sound-songs`, `draft-dmt-sound`, `sound-closed`, `sound-closed-page`, `sound-told-apart`, `sound-places`, `sound-scenes`, `sound-worker`, `sound-session`, `sound-recorded` and `live-sound`; `tests/test_draft_bars.py` and the quick Python tests in `CLAUDE.md`, "Checks"; `uv run sensorium check web/profiles/dmt-draft.json`. In the trial all passed but test 4 of `sound-closed` and tests 6 and 7 of `sound-places`, as said above. `sound-scenes`, `sound-worker`, `sound-session` and `sound-recorded` ran on an earlier trial with the same cut and slightly other values in the draft.
  Two timing tests of `live-sound` in a browser failed once with three sessions on the machine, on the deliriants' draft, which this order does not change, and had passed in an earlier run.
- 30 seconds of DMT in node, today and new in turn, five each: the middle times differ by no more than a tenth. On a busy machine of four cores today's took 5.0 to 5.7 seconds and the trial's 5.0 to 5.5.
- `uv run sensorium loudness` says "within the caps" of the listening file and of each of its parts. The trial's joined file was.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`, and `docs/reports/AU-29.md` with the tables above filled in for the branch, the listening file's script and its table by the second. Say that no one has listened, which values you moved from the trial's and why, and which commit is which.

## The two songs

At 44100 Hz. Its own code, no one's music.

```js
/** Thirty seconds of a song at 100 beats a minute, made here: `band` has chords, a bass, a tune and drums, `beat` a bass and drums. */
function song(kind, seconds = 30, rate = 44100) {
  const beat = 0.6, size = seconds * rate, L = new Float64Array(size), R = new Float64Array(size), TAU = 2 * Math.PI;
  const level = { band: { chord: 0.1, bass: 0.2, tune: 0.16 }, beat: { chord: 0, bass: 0.25, tune: 0 } }[kind];
  const pitch = (note) => 440 * 2 ** ((note - 69) / 12);
  let s = 987654321;
  const noise = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1;
  const partials = (f, t, n, fall) => { let v = 0; for (let h = 1; h <= n; h++) v += Math.sin(TAU * f * h * t) / h ** fall; return v; };
  const add = (at, lasts, wave, l, r) => {
    const from = Math.round(at * rate), n = Math.min(Math.round(lasts * rate), size - from);
    for (let i = 0; i < n; i++) { const v = wave(i / rate); L[from + i] += v * l; R[from + i] += v * r; }
  };
  const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]]; // A minor, F, C, G
  const tune = [[76, 0, 1], [74, 1, 0.5], [72, 1.5, 0.5], [74, 2, 1], [76, 3, 1], [77, 4, 1.5], [76, 5.5, 0.5], [72, 6, 2], [79, 8, 1], [76, 9, 1], [72, 10, 1], [76, 11, 1], [74, 12, 1.5], [71, 13.5, 0.5], [67, 14, 2]];
  for (let bar = 0; bar * 4 * beat < seconds; bar++) {
    const start = bar * 4 * beat, chord = chords[bar % 4];
    if (level.chord) chord.forEach((note, k) => add(start, 4 * beat, (t) => {
      let v = 0;
      for (let h = 1; h <= 8; h++) v += Math.sin(TAU * pitch(note) * h * t * (1 + 0.0007 * (h % 2))) / h ** 1.6;
      return v * Math.min(1, t / 0.02) * Math.min(1, (4 * beat - t) / 0.03) * (0.6 + 0.4 * Math.exp(-t * 1.5));
    }, level.chord * (1 - (k - 1.5) / 4 * 0.7), level.chord * (1 + (k - 1.5) / 4 * 0.7)));
    const low = pitch(chord[0] - (chord[0] > 54 ? 24 : 12));
    for (let k = 0; k < 8; k++) add(start + k * beat / 2, beat / 2, (t) => partials(low, t, 6, 1.3) * Math.min(1, t / 0.005) * Math.exp(-t * 4) * Math.min(1, (beat / 2 - t) / 0.01), level.bass, level.bass);
    for (let k = 0; k < 4; k++) {
      const at = start + k * beat;
      if (k % 2 === 0) add(at, 0.25, (t) => 0.8 * Math.sin(TAU * (50 * t + 110 * (1 - Math.exp(-t * 35)) / 35)) * Math.exp(-t * 14) * Math.min(1, t / 0.001), 1, 1);
      else add(at, 0.2, (t) => (0.38 * noise() * Math.exp(-t * 22) + 0.25 * Math.sin(TAU * 190 * t) * Math.exp(-t * 28)) * Math.min(1, t / 0.001), 1, 1);
      for (const half of [0, 0.5]) { let before = 0; add(at + half * beat, 0.06, (t) => { const x = noise(), y = x - before; before = x; return 0.11 * y * Math.exp(-t * 70); }, 0.7, 1.1); }
    }
  }
  if (level.tune) for (let round = 0; round * 16 * beat < seconds; round++) for (const [note, at, lasts] of tune) {
    const long = lasts * beat * 0.95;
    add((round * 16 + at) * beat, long, (t) => partials(pitch(note), t, 6, 1.4) * Math.min(1, t / 0.008) * Math.exp(-t * 1.8) * Math.min(1, (long - t) / 0.02), level.tune, level.tune * 0.8);
  }
  let peak = 0;
  for (const x of [L, R]) for (const v of x) peak = Math.max(peak, Math.abs(v));
  return [L, R].map((x) => x.map((v) => v * 10 ** (-1 / 20) / peak)); // its loudest sample at -1 dB, as a finished song's
}
```
