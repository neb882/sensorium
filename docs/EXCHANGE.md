# Working with a second model through the repository

The owner asked on 2026-12-01 whether this project's sessions and the Gemini agent in their Antigravity
installation could work together without the owner carrying messages. This file is the way that needs no
login of one tool to be used by another: both sides read and write files in the repository. The owner chose
it on 2026-12-01. It is in use once the owner has started the other side.

## Why it goes through the repository

- Each agent stays inside its own maker's tool, signed in as the owner there. Neither drives the other.
  [Antigravity's command line can be run unattended (`agy -p`, its own documentation, read 2026-12-01). A
  reply on Google's developer forum says that driving it from another maker's agent with the owner's login is
  against its terms and can get an account suspended. The reply is not from Google's staff and is not
  verified, so the owner reads the terms before anyone tries that route. The route that reply names for
  outside tools is a paid API key.]
- The repository is already how the orchestrator and its workers speak: an order goes in as a file and a
  report comes back as a file (`docs/PIPELINE.md`).

## What the other model is for

The owner wants it mainly for what it sees and hears: whole clips and their sound. At first its allowance
was expected to run out long before this project's own. Early on 2026-12-02 it had 95 percent of its week
left, and the owner said to give it any work that helps. By the evening of that day it had a third of its week
left with six days to go, so its allowance is the limit again: the orchestrator asks the owner for its meter
before queueing more, and sizes requests to what is left. Requests are still
packed, because each costs the owner's computer an hour or more:

- One request is one sitting on one clip or one pair of clips, with every question that clip can answer.
- A request says what is already known, so that nothing is asked twice.
- A request opens with a check that the model really takes in the moving picture and the sound: it states
  the clip's length and what is seen and heard at a time the request names. A model that reads only a few
  still frames would otherwise answer from guesswork. If it cannot, it says so and stops.
- Nothing is asked that a script or the orchestrator's own look at frames can settle.
- Requests may wait in a queue. They are numbered in the order of their worth, and the other model takes the
  lowest number first, so that an allowance that runs out has been spent on the most useful. [At first only
  one request waited at a time. On 2026-12-02 the owner asked for the other videos to be analysed too.]


- Listening. The orchestrator cannot hear. What a reference's sound does, and later what a changed sound has
  become, can only be described by a model that takes sound in. The loudness guard is measured by code and
  never left to a description.
- Watching video. The orchestrator sees single frames. A model that takes a whole clip can say what moves,
  how fast, and what changes over a render, and can set a render beside a reference.
- Working out how a video's effects were made: the technique, the program and its named effect where that
  shows, the settings and the order of layers, with the evidence in the frames. The owner said on 2026-12-02
  that it is very good at this and that it should be used. A request about a reference asks how each effect
  was made, and maps it to built effects' parameters or to the plain steps of a new one, before it asks for
  averages. [A draft can match every average and still look made a different way.]
- A second reading of a plan or a diff by a model from another maker.
- Reading sources. It can open web pages, so it can check a figure against the paper it is said to come
  from. On 2026-12-02 the owner said its allowance was barely touched after the first request and that any
  work may be given to it.

Its answers are descriptions and opinions. No agent's view makes a replication plausible (`CLAUDE.md`), so
nothing it says changes a figure's standing from "guessed".

## Build jobs

From 2026-12-02 the owner may switch the agent in Antigravity from Gemini to a Claude model for build jobs that
need the owner's computer, such as a run on its graphics card. It uses the same files and branches. A request says
which model it is for; one that says nothing is for Gemini. On 2026-12-03 the owner said not to count on the Claude
model there: its allowance is too small. Runs on the owner's graphics card go to the worker session on the owner's
computer instead (`docs/PIPELINE.md`), and Gemini takes build jobs only where its eyes or ears are needed, since its
allowance is low.

On 2026-12-02 the owner said the second model may write code and build things too, wherever that is within
its powers. A request marked **Kind: build** is such a job. It differs from a question in these ways:

- **Its own branch.** `gm-NNN-short-name`, made from `origin/main`, pushed under that name. Never `main`.
  The branch `exchange` stays for replies only.
- **The files the request names, and no others.** If the job needs another file, the reply says so and the
  job stops there.
- **The repository's rules bind the code as they bind a builder's** (`CLAUDE.md`): renders are repeatable,
  nothing made from a reference video is committed (no frame, no sound, no picture with a reference in
  it), test pictures are synthetic or the README's photograph, no amounts of any substance, no personal
  details, no computer names or folder paths.
- **The tests pass before a push:** `uv sync --locked`, then `uv run pytest`, whole. No hash in
  `tests/golden/` moves unless the request says it may.
- **Commits carry the same fixed name and address as the replies,** never the owner's.
- **Flashing and loudness.** A clip is counted with `uv run sensorium flash` before it is watched, and
  changed sound goes through `sensorium.sound.guard.guard` before it is listened to. The request says the
  line to stay under.
- **The reply** goes on `exchange` as always and gives the branch and its head commit, each check with its
  command and last line, and what was not verified.
- **The orchestrator reads the whole diff and merges it, or sends it back,** as with any builder. A job is
  not done until it is merged.

Build jobs so far go to what only this model can do: tuning sound by ear, and bringing a picture nearer a
reference by watching both.

## The order requests are taken in

Lowest number first, unless `docs/exchange/QUEUE.md` on `main` gives another order: then that file holds.

## The files

- A request is `docs/exchange/NNN-short-name.request.md`, written by the orchestrator. It says what to look
  at, where it is, what to answer and in what shape.
- The answer is `docs/exchange/NNN-short-name.reply.md`, written by the other model, on the branch
  `exchange`. The orchestrator reads it there and merges it.
- Videos and pictures that cannot be committed (the reference videos, and renders made from them) stay on the
  owner's computer, in the worker's checkout under `out/exchange/`, which git ignores. A request names them
  by file name only. The other model reads them from that folder.
- Every rule of the repository binds a reply: no amounts of any substance, no personal details, no computer
  names or folder paths, and nothing copied from the Effect Index. `uv run pytest tests/test_rules.py` checks part of that and must pass before a push.

## What the owner does, once

1. Put the reference videos into `out/exchange/` in the worker's checkout on the computer (the folder may
   need making). They are never committed.
2. Open that checkout in Antigravity, with Gemini 4 Neon at High thinking chosen directly and not through its
   "Orchestrator" option, and choose to work in a new worktree made from `main`, not in the checkout itself.
   [High, because requests are few and depth matters more than speed. The level above it uses the allowance
   fastest. The Orchestrator option hands the work to a faster, weaker model, and here the watching and
   listening is the work.] [The worker uses the checkout and changes its branch. Two agents in one working folder
   would pull it from under each other.]
3. Paste this to its agent, with the full path of the checkout's `out/exchange/` folder put where the brief
   says, since a worktree has no `out/` of its own:

> You are helping the sensorium project as a second reader with video understanding. Read `CLAUDE.md` and
> `docs/EXCHANGE.md`. Then, until told to stop: fetch `origin`, and for every file
> `docs/exchange/*.request.md` on `origin/main` that has no `.reply.md` beside it on `origin/exchange`, do
> what the request asks and write the reply file. Media named in a request is in the folder
> `<the checkout>/out/exchange/`, which is outside your worktree: read it there and copy nothing from it. Commit
> only reply files, to the branch `exchange` made from `origin/main`. Set the author and the committer of each
> commit by hand to the name `sensorium exchange` and a no-reply address that is nobody's, so that no personal
> name or address enters the public history, and check them before you push. Push that branch only. Never push `main`. Never change any other file. Describe what you see
> and measure what you can (times in seconds, sizes as a part of the frame's height). Do not say whether a
> render resembles what a person sees. Give no amounts of any substance. Run
> `uv run pytest tests/test_rules.py` before each push and fix what it reports in your reply. When there is
> nothing to answer, wait ten minutes and look again.

## Not built yet

- Whether Antigravity's agent can keep looking for hours without the owner is not known here. If it cannot,
  the owner starts it when there are requests waiting.
- Renders for the other model to watch are made on the owner's computer by the worker, into the same folder.
  No order for that is written yet.
- A direct line by API key, with a spending cap the owner sets, is the alternative if this proves too slow.
  It costs money for each call, so it waits for the owner's word.
