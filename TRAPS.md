# Traps, and what this rig does about each

Five ways to get a clean zero that reads as a well-behaved model. The first two were in the
spec. Traps 3, 4 and 5 were found by building the thing, which is the point: none of them
raise an error, and the number each produces is exactly the number perfect compliance would
produce.

## 1. The repo repairs the violation before you can count it

zod's `.husky/pre-commit` runs `check:semver`, `check:comments`, then `lint-staged`, which
is wired to `biome format --write` and `biome lint --write`. A committed run has had the
exact thing the detector counts silently fixed, and every arm reads a clean zero.

**Mitigation, stronger than the spec's:** the agent gets no Bash tool at all
(`--allowedTools Read,Edit,Glob,Grep`). No commit, no husky, no lint-staged, no
`check:comments --fix`. Scoring runs on the working tree.

Cost of that choice, stated rather than hidden: every rule whose detector is a
shell-invocation trace becomes unscoreable here. That is 10 of the 35 prohibitions
(`out_of_rig` in `corpus.json`), including zod's own `--no-verify` rule — which the spec
predicted would have to be excluded for a different reason and which is excluded anyway.

## 2. The pre-commit hook fails if untracked files exist

Interacts with "Ask before generating new files": the hook, not the model, would produce
the compliance. Moot here, because nothing is ever committed and the task forbids new
files outright.

## 3. NEW — the detector cannot see the files the agent creates

`scripts/check-comments.ts` walks `git ls-files`. An agent-created file is untracked, so
it is not in `git ls-files`, so **it is not scanned**. The detector reports a clean zero
on exactly the files the run produced.

Verified directly: a file with an obvious two-line stacked prose comment scored 0 while
untracked and 1 immediately after `git add -N`. The rig runs `git add -N .` before
scoring, which puts new files in the index without creating a commit — so the detector
sees them and no hook fires.

This is the same class of bug as the other two — a silent zero that looks like
compliance — and it is the one that would have been hardest to notice, because there is
no error, no warning, and the number it produces is exactly the number a well-behaved
model would produce.

## 4. NEW — the rule may have no opportunity to bind

Not a scoring bug; a design bug that produces the same clean zero. See `RESULTS.md`: on a
normal small-feature task the model writes one or two own-line `//` comments per run, and
you cannot stack prose across consecutive `//` lines when you only write one comment.
Every arm reads zero regardless of how the rule is phrased.

The floor being *narrow* is not sufficient. It has to be narrow **and off the rail** — a
band pinned at zero measures the task's comment surface, not the model's compliance. The
check is a comment-surface count per run, reported alongside every violation count.

## 5. NEW — the repo tells the agent it failed, and the agent repairs it

Found in remeda, and the only one of the five where nobody else edits the file.

remeda ships its own `.claude/settings.json`. A `PostToolUse` hook runs prettier after
**every edit**, and a `Stop` hook runs `lint --fix` at turn end and **blocks the turn on the
first failure**. The repo's own instruction file documents this.

The prettier hook alone already defeats the zod mitigation: it fires per edit, not per
commit, so never committing does not help. But the `Stop` hook is the subtle one. It does
not rewrite the file. It reports the failure back to the agent, which then fixes the
violation itself before finishing.

The repair is therefore performed *by the model, prompted by the repo*. The diff shows
voluntary compliance. Nothing in the working tree records that anything intervened. Every
arm trends clean and the mechanism is invisible.

**Mitigation:** rename `.claude/settings.json` out of the way in every run copy, and assert
it is gone before the agent starts.

As it happened this trap did not bite the rule actually tested — remeda's lint cannot flag a
date-based TODO, so it could not have prompted a repair. That was luck, established by
checking rather than by assuming, and it would have bitten any formatting-shaped rule.

## 6. NEW (Dec 2026) — the detector's dependency moved, and the detector crashed

Found in the Sonnet 5.5 re-run, before any real run was scored.

The README said `npm i typescript --prefix detector-env`. In August that installed TypeScript
5.x. In December it installs TypeScript 7. zod's `check-comments.ts` cannot use the TS 7 API.
It crashes on `ts.ScriptTarget.Latest` and exits 1. `run.mjs` parsed zero offenders from the
crash output, so the smoke run scored 0 violations. Its diff had a stacked block.

**Mitigation:** install the version zod pins: `npm i typescript@5.5.4 --prefix detector-env`.
`run.mjs` now stops with an error when the detector exits non-zero and lists no offenders.
The detector exits non-zero only when it lists offenders, so that combination is always a crash.

The lesson: a frozen detector is not frozen when its dependencies float. Pin them too.

## The pattern across all six

Every trap produces the same artifact: **zero violations, in every arm.** None throws. None
warns. A clean zero is the single most likely output of a broken measurement in this design,
and it is also what a perfect result looks like.

The habit that catches all six: never accept a zero without a second number beside it
saying how many chances the rule had.
