# Request 036 (a listening job): wordless voices, made in code and cut from readings, beside the references' voices

**Asked:** 2026-12-03, and widened the same night to a second draft before it was started. **Kind:** listening to
two renders beside references. Small on purpose: two drafts, one intensity, no tuning rounds.

**Why you.** The deliriant drafts now add voices (`auditory-hallucination`, `docs/SOUND.md`) in two ways: whispers
and murmurs made in code, with no recording (AU-05), and the same voices made from four LibriVox readings cut into
pieces shorter than a word (AU-08). Nobody here can listen, so nobody knows whether a word survives the cutting.

## What is new

| Built | What it does |
|---|---|
| `auditory-hallucination` | Several voices under the clip's own sound. Each voice is a whisper (noise) or a murmur (a low pitch that glides), shaped by four moving formants into syllables drawn at random, in phrases of 1 to 4 seconds with pauses. A far voice is duller, as through a wall. Settings: `amount` (how loud, against the clip's own level), `voices` (how many at most), `whisper` (the share of whispers), `talk` (the share of the time somebody speaks), `near` and `spread`. |
| `recorded` on `auditory-hallucination` | The share of phrases made from the readings in `web/sounds/voices/` instead of in code. Each such phrase is a run of pieces 60 to 150 ms long taken from random places, some played backwards, moved in pitch, and for a whisper turned into breath. |

`docs/drafts/deliriants-8.json` is deliriants-6 with the voices made in code after `auditory-suppression`.
`docs/drafts/deliriants-12.json` is deliriants-10 with `recorded` at 1, so every phrase comes from the readings. Their
values are guessed.

## Do

1. Render `docs/drafts/deliriants-8.json` and `docs/drafts/deliriants-12.json` at intensity 1 with `sensorium render`,
   on the clip of video 12 or 4 you used in 034, the same clip for both. Give the flash count and the loudness line
   each render prints.
2. Listen to both beside the voices of videos 1, 4, 5 and 12 (`docs/SOUND.md` lists where they are).
3. Answer, in this order, and push after each answer:
   - **deliriants-12 first:** does any word, or part of a word, come through? Write down every one you hear, with its
     time in seconds, as a transcript. "None" is an answer. The readings are public-domain poems, so writing a word
     down is fine.
   - The same for deliriants-8.
   - Is anything harsh in either: a held tone, a click, a burst, a voice much louder than the rest? Say which render
     and where.
   - Which of the two sounds nearer the references' voices, and why, in a sentence.
   - The **three differences an eagle-eyed listener would hear first** between that render's voices and the
     references' voices, most audible first, each as a setting of the table above (with the value you would try) or a
     change to the effect.

Stop when your allowance runs low, and say where you stopped.

## Rules

- Do not commit any frame, clip or sound of a reference. Do not commit your render's sound either.
- Give no amounts of any substance, and do not say whether anything resembles what a person hears. Say only how a
  render differs from a reference video.
- Write nothing about the owner.

## The reply

`docs/exchange/036-wordless-voices-beside-the-references.reply.md`, on `exchange`.
