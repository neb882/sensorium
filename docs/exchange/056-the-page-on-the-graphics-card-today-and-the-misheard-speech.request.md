# Request 056 (measured, then heard): how fast the page draws on the graphics card today, and the misheard speech

**Asked:** 2026-12-08. **Kind:** part A is measured from the published page, with no reference and no judgment. Part B
is two clips drawn with `tools/page_clip.mjs` and listened to. Kept small: the owner said on 2026-12-08 that your week
stands at 33 percent. Part A comes first, since a build waits on it. Push each part as you finish it, and say where you
stopped if the allowance runs short.

**Why part A.** On 2026-12-03 the GPU worker measured the published page on the owner's graphics card
(`docs/reports/GP-12.md`): every profile drew a 1920 by 1080 clip at about 29 new frames a second, at 1280 and at
Full. On 2026-12-08 the owner said that a playing video's picture lags far behind a saved render. Much has been added
to the drafts since GP-12: figures that stand and walk, pages on the walls, the tunnel, places at the top of DMT, the
follow of the scene's motion, the view that builds at rest, closed eyes, and effects that hear the sound. Nobody has
measured the page on a real graphics card since. An order is written that makes the page draw smaller by itself when it
falls behind (`docs/work-orders/WB-51-a-preview-that-keeps-up.md`). It is the right cure only if the page is slow as a
whole. If one effect is slow, that effect should be mended instead.

**Why part B.** The deliriant draft on `main` has heard the clip's own sound as speech with no words since
2026-12-07 (`auditory-misinterpretation`, the second entry of its `sound` list). Nobody has listened to it.

## The rules that bind this work

- No amount of any substance, in any unit, and nothing on how anything is taken.
- No file, file name, commit message or clip name holds the name of a deliriant substance, plant or brand. The
  deliriant draft is `deliriants-draft`.
- No clip, frame or sound is committed. Describe, measure and link.
- No personal details: no names, no computer name, no home-folder path. The graphics card's own name, as the page
  gives it, may be written, as GP-12 wrote it.
- Every clip you make is counted for flashing and for loudness (`tools/page_clip.mjs` prints both). Give each count.
- Your judgment is a proposal. Say what you measured apart from what you judge.

## Part A: the timing line, draft by draft

Do as GP-12 did (`docs/reports/GP-12.md`, "How it was run"): the published page with `?timing` at the end of its
address, in the installed Chrome drawing with the graphics card (give the renderer's name as the page reports it), a
1920 by 1080 clip of about 30 frames a second (GP-11's CC0 clip if you still have it; say which you used).

1. For each of the five drafts in the page's list, at intensity 1, version 0, with the course off (the come-up and the
   come-down set to none) so that the whole play is at 1: read `#timing` after 10 seconds of play with "Drawn at" on
   1280, and again with it on Full. Give the table GP-12 gave: the new frames drawn a second, and the milliseconds of
   reading the video, the draw, the flash count and the read-back.
2. The same once more for each draft with the course as the page sets it by default, read near the middle of the clip.
   [The default course is how a first-time visitor sees it.]
3. For every row under 25 new frames a second, find what is slow. The page takes a profile file ("Choose a profile
   file"): load copies of the draft with entries of `effects` taken out, halving until you have the one, two or three
   entries that cost the most, and give the frames a second with each of them out. Take `settle` and `closed` out as
   well, each on its own. The copies are not committed.
4. Say whether the picture stutters to the eye in a headed window on any draft whose figures look fine. If the timing
   line says 29 and the picture still lags, say what you see: the line may be wrong.
5. If the computer has a second, weaker way to draw (its processor's own graphics), and Chrome can be made to use it
   without changing the system's settings, give the five rows of step 1 for it as well. If not, say so and move on.

## Part B: the misheard speech

1. Draw `deliriants-draft` from `main` at intensity 1, version 0, over an indoor clip with ordinary room sound and no
   people, 20 seconds, 360 lines (one of your own clips; say which). Draw the same with the
   `auditory-misinterpretation` entry's `amount` set to 0 everywhere, so that the misheard speech is the only
   difference. Leave the entry in its place, so that no other entry's seed moves. Two clips in all.
2. Listen to both. Say:
   - whether any word can be understood in the first, and at which seconds;
   - whether it reads as speech heard through a wall, as someone speaking in the room, or as the clip's sound put
     through a filter;
   - when it is heard and for how long, and how loud it is against the room's own sound;
   - whether the voices with no words (`auditory-hallucination`) and the misheard speech can be told apart by ear.
3. Only if it does not read as speech at all, propose values for the entry in words. Draw nothing more.

## The reply

`docs/exchange/056-the-page-on-the-graphics-card-today-and-the-misheard-speech.reply.md` on your branch `exchange`:
part A's tables with the renderer's name and the clip used, what was slow and by how much, and part B's answers with
each clip's flash count and loudness figures.

A part C will follow in a request of its own once four new things are on `main` (a chamber at the top of DMT, a dark
hall behind closed eyes, things misread at the edge of sight, and things moved while the eyes are shut). Do not look
for them yet.
