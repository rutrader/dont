# Seven ways the measurement broke before the claim did

Notes across two projects that measured a piece of AI-agent folklore against a mechanical
detector, on public repositories, with no model grading anything.

- **[Piecework](https://github.com/rutrader/piecework)** — does splitting a codebase across
  agents beat one model? A parser costing nothing beat the multi-agent design on recall.
- **Don't** (this repo) — do models obey "never X" less than "do Y"? One rule showed a 3.4x
  gap, a second showed nothing.

They share no code. What they share is the failure mode.

> **The measurement breaks before the claim does, and it breaks into a clean, confident,
> wrong number.**

Not one of the seven below throws. Not one warns. Every one produces a figure you would
publish, and in most cases a figure that flatters whatever the author is testing.

## From Piecework

**1. The incumbent scored zero because I ran it wrong.**
`tsc --noEmit` never writes the declaration files that let one package see into another, so
the repository's own toolchain caught nothing and flattered every tool measured against it.
The repo actually runs `tsc --build`. Corrected, it catches 3 of 7 export-rename breaks.
A benchmark where the author's tool wins and the incumbent scores zero should not be
believed — I did not believe mine until I found the bug.

**2. The detector was a regex.**
It had to be rebuilt on the syntax tree before the number was defensible. The regex version
agreed with the AST version often enough to look fine, which is exactly what makes it
dangerous.

## From Don't

Five ways to get zero violations in *every* arm.

**3. The repo repairs the violation before you can count it.**
zod's pre-commit hook runs `biome --write` and `check:comments --fix`. Score after a commit
and the evidence has already been tidied away. Fixed by giving the agent no shell at all and
scoring the working tree.

**4. The hook blocks on untracked files**, so the hook produces the compliance rather than
the model.

**5. The detector cannot see the files the agent created.**
zod's checker walks `git ls-files`, and a newly written file is untracked, so it is never
opened — precisely the file the run produced. Verified directly: a file with an obvious
two-line violation scored 0 while untracked and 1 immediately after `git add -N`.

**6. The rule never gets a chance to bind.**
The first task produced one or two comments per run, and you cannot stack prose across
several comment lines if you only ever write one. Every arm scored zero across 17 runs. That
is a measurement of the task, not the model, and it looks exactly like obedience.

> A narrow noise band is not enough. It has to be narrow **and off the floor.** A measurement
> pinned at zero looks identical to no measurement at all.

**7. The repo tells the agent it failed and the agent repairs itself.**
remeda's turn-end hook runs lint and blocks on failure. It does not rewrite the file; it
reports back, and the model fixes its own violation before finishing. The repair is performed
by the model, prompted by the repo. The diff shows voluntary compliance and nothing records
that anything intervened. The only one of the seven where no third party edits the file.

## The habit that catches all seven

**Never accept a zero without a second number beside it saying how many chances there were.**

Every one of these produced a clean zero or a flattering one. What separates a real zero from
a broken instrument is exposure: how many opportunities did the thing being measured actually
have? Report it next to every count, every time.

## Rules both projects arrived at separately

- **No model judges anything.** Piecework compares structured claims against a break it
  injected. Don't uses the maintainer's own checker. Where scoring needs judgment, the rule is
  excluded rather than graded leniently — in Don't that is 49% of them.
- **Price the free tool first.** A parser, a lint rule, an AST pass. Both projects found the
  cheap instrument did more than expected, and in Piecework it won outright.
- **The exclusion list is a result.** What could not be measured, and why, is often the more
  useful half. Don't's central finding is close to an exclusion list: almost no real
  prohibition survives contact with a detector, a base rate, and a positive form.
- **Publish the mistake.** Both write-ups keep the wrong version in.
