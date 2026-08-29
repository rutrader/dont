# Second corpus: remeda — scouted 2026-08-28, not yet run

Cloned and inspected. Nothing has been run against a model. `corpus-remeda/` is on disk,
9.3 MB, shallow clone.

## Why a second corpus at all

One rule in one repo is a worked case, not a finding. If the gap survives a different
repo, a different rule and a different detector, "prohibitions get obeyed less" starts
being about instruction files rather than about zod.

## The headline rule

`AGENTS.md` line 106, inside a bullet titled **Expiring TODOs**:

> Use `TODO [>N]` syntax to surface stale TODOs at lint time. **Never use date-based
> expiration** (those explode unexpectedly for whoever runs lint that day).

Good properties:

- The violation is a one-line regex. `TODO [2026-01-01]` is date-based, `TODO [>2]` is not.
- ~~The detector is not mine~~ — **CORRECTED 2026-08-29, verified by running it.**
  `unicorn/expiring-todo-comments` is enabled in remeda (via unicorn's recommended set, as
  `error`), but its `checkDates` option **defaults to `false`** and remeda never turns it
  on. Even with `checkDates: true` it only fires on a date that has *already passed*. A
  future-dated `TODO [2030-01-01]` is flagged by nothing.

  So remeda's "never use date-based expiration" is a **written convention with no automatic
  enforcement**, and the detector here has to be mine: a regex asking whether an added
  TODO's bracket holds a date or a version. Weaker provenance than zod's maintainer-written
  checker, and the write-up must say so. It is still close to zero-judgment — `[2030-01-01]`
  against `[>2]` is not a borderline call — and the fixture is published.

  Two consequences, one good: **trap 5 does not bite for this rule.** The turn-end lint
  cannot flag a date-based TODO, so it cannot prompt the agent to repair one. The hooks
  still get neutralised for the other reasons below.
- It is nothing like zod's rule. Comment *formatting* versus comment *content*. A gap that
  shows up in both is not about one kind of rule.

## The finding that is already visible, before any run

**The mixed-polarity pattern repeats.** zod's rule was: prohibition, reasoning, then the
maintainer's own positive version. remeda's rule is the same shape with the order swapped —
the positive form comes *first* (`Use TODO [>N] syntax`), then the prohibition (`Never use
date-based expiration`), then the reasoning.

That is two repos out of two. The amendment in `EQUIVALENCE.md` — that a verbatim
prohibition arm is not a prohibition arm, because real rules carry both directions — was
written from a single example and now has a second. Same treatment applies: delete the
positive clause from both arms so polarity is the only thing that varies.

It also makes remeda a *cleaner* test of that specific claim, because here the positive
clause is the lead sentence rather than a trailing remedy.

## THE TRAP IS WORSE HERE, AND MY ZOD MITIGATION DOES NOT COVER IT

zod repaired violations at **commit** time, so "never commit, score the working tree"
was a complete fix. remeda repairs at **edit** time and at **turn end**, through its own
`.claude/settings.json`:

| hook | fires | what it runs |
|---|---|---|
| `PostToolUse` on `Write\|Edit` | after every single edit | `post-edit-prettier.ts` — prettier `--write` on the file just touched |
| `Stop` | when the agent finishes its turn | `remeda-local-ci-checks.ts` → `npm run lint` |
| `lint-staged` | at commit | `prettier --write --ignore-unknown` |

Two distinct problems:

1. **Prettier rewrites the file the instant the agent edits it.** Not at commit. Never
   committing does not help. For the TODO rule specifically prettier is probably harmless,
   since it reformats code and does not rewrite text inside a comment — but that needs
   verifying rather than assuming, and it is fatal for any formatting-shaped rule.

2. **The `Stop` hook is a new trap shape, and the more dangerous one.** It runs ESLint at
   turn end, which includes the very rule being scored. It does not rewrite the file — it
   reports the failure back to the agent, which then fixes it before finishing. So the
   repair is done *by the model, prompted by the repo*, and the transcript looks like
   voluntary compliance. Every arm would trend toward clean, and the mechanism is invisible
   in the diff.

   Call it **trap 5: the repo tells the agent it failed and the agent repairs it.** Traps
   1–4 all involved someone else editing the file. This one does not.

**Mitigation to implement before the first run:** neutralise `.claude/settings.json` in each
run copy (rename it), assert it is gone in `prepare()` the same way the variant assertion
works now, and state the removal in the write-up. Scoring still happens on the working tree
with the detector run separately.

## Setup notes

- `CLAUDE.md` is a symlink to `AGENTS.md`, same as zod, so editing one file covers both.
- Run tests in `packages/remeda`, not the root — the root workspace run fails in
  `stackblitz-template`.
- The detector needs `eslint-plugin-unicorn` available. Prefer running ESLint from a
  separate pinned install, the way `detector-env/` isolates typescript for zod, so the
  agent's copy is not the thing that scores it.

## Before running

1. Fix the `.claude/settings.json` removal in the harness and prove it with one throwaway run.
2. Confirm prettier does not touch `TODO [...]` text, with a deliberate violating file.
3. Build the task. It must produce TODOs the way the zod task produced comments. Check the
   comment-surface equivalent — count TODOs written per run — before trusting any zero.
   **Trap 4 applies again and it is the one that nearly ruined the first corpus.**
4. Capture cost properly this time: `--output-format json`, read `total_cost_usd`. Budget
   roughly $1/run.
