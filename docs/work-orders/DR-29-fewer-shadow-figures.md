# DR-29: fewer shadow figures on the deliriants

> **Status 2026-12-27:** being built by the main session on the session branch.

**Branch:** the session branch.

## Why

Two kinds of people come on the deliriant draft (FX-93): ordinary people in everyday clothes, and shadow figures, the same people
in deep shade with no face. Until now half were shadow figures with the eyes open, and one in three with the eyes closed.

The main session asked the owner whether to cut them to about one in seven, because reports mostly describe ordinary-looking
people. The owner's answer of 2026-12-27: "Do what you want". So the share is the main session's choice.

The evidence is in `docs/research/people-who-are-not-there.md`:

| Source | Ordinary people | Shadow figures |
|---|---|---|
| Reports (53 accounts) | about 34 | 8 |
| Published cases (about 50 papers) | nearly all that describe people | 1 |
| Replications (about 65 works) | about 11 | 35 to 40 |

The new share lies between the reports (about one in five) and the cases (nearly none). It goes against what makers draw. The owner's word that these things "look and
feel like reality" is why the reports win. The counts say what people wrote and drew, not how often a thing is seen, so the share is a guess.

## What

1. Eyes open: `ordinary` of `apparitions` in `web/profiles/deliriants-draft.json` goes from 0.5 to 0.86.
2. Eyes closed: the share in `personOf` of `web/effects/internal-hallucination.js` goes from 0.71 to 0.87. That gives 0.85 of those who are
   seen, since the head of an ordinary person is lost against its ground more often than one in shade. With the old number, closing the eyes would bring more shadow figures than opening them.
3. The look of both kinds stays as it is, their light included. With the eyes open their number, their times and who they are stay too. Where they stand
   changes for some, since each kind looks for a ground it shows against: 50 of 720 people on the hillside and 5 of 720 in the room, at the level the page opens at.
   Some chairs move with them (9 of 64 and 3 of 64). With the eyes closed about 3 in 100 no longer come (371 of 11,665 over 1,000 versions), and of those whose kind changed
   about one in six stands elsewhere (378 of 2,153) and one in twenty-five does another thing (84). [Counted by the reviewer. The first form of this order said that all of it stayed.]
4. The rating sets are made again in the same commit. The pictures that show the draft are redrawn if they change. The share card is
   redrawn too: its LSD slice was from before DR-27.

## Checks

- `web/tests/ordinary-people.test.mjs`: over 100 versions of the draft, six in seven are ordinary, within 0.03, with the eyes open and closed. It fails
  at the old numbers.
- The other tests that read the draft pass.
- Before and after are looked at over several versions, in the room and on the hillside, eyes open and closed.
- `make_set.py --drafts --check` says that the sets show the drafts as they are.

## Not part of it

The light on the shadow figures, which waits for the owner's word.
