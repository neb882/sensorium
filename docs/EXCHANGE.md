# Working with a second model through the repository

The owner asked on 2026-12-01 whether this project's sessions and the Gemini agent in their Antigravity
installation could work together without the owner carrying messages. This file is the way that needs no
login of one tool to be used by another: both sides read and write files in the repository. Nothing in it is
in use until the owner starts the other side.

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

- Watching video. The orchestrator sees single frames. A model that takes a whole clip can say what moves,
  how fast, and what changes over a render, and can set a render beside a reference.
- A second reading of a plan or a diff by a model from another maker.

Its answers are descriptions and opinions. No agent's view makes a replication plausible (`CLAUDE.md`), so
nothing it says changes a figure's standing from "guessed".

## The files

- A request is `docs/exchange/NNN-short-name.request.md`, written by the orchestrator. It says what to look
  at, where it is, what to answer and in what shape.
- The answer is `docs/exchange/NNN-short-name.reply.md`, written by the other model, on the branch
  `exchange`. The orchestrator reads it there and merges it.
- Videos and pictures that cannot be committed (the reference videos, and renders made from them) stay on the
  owner's computer, in the worker's checkout under `out/exchange/`, which git ignores. A request names them
  by file name only. The other model reads them from that folder.
- Every rule of the repository binds a reply: no amounts of any substance, no personal details, no computer
  names or folder paths, no names of the AI models that work on the project, and nothing copied from the
  Effect Index. `uv run pytest tests/test_rules.py` checks part of that and must pass before a push.

## What to give the other model, once

Paste this to it, in the folder of the worker's checkout:

> You are helping the sensorium project as a second reader with video understanding. Read `CLAUDE.md` and
> `docs/EXCHANGE.md`. Then, until told to stop: fetch `origin`, and for every file
> `docs/exchange/*.request.md` on `origin/main` that has no `.reply.md` beside it on `origin/exchange`, do
> what the request asks and write the reply file. Media named in a request is in `out/exchange/`. Commit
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
- A direct line by API key, with a spending cap the owner sets, is the alternative if this proves too slow.
  It costs money for each call, so it waits for the owner's word.
