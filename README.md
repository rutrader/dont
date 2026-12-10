# Don't

**Does phrasing an instruction as a prohibition get it obeyed less than the equivalent
positive instruction?**

Two rules, two public repositories, 197 agent runs, $137.88. One rule showed a 3.4x gap.
The other showed nothing, and the null is not underpowered. What survives is narrower than
the question, and more useful than either result alone.

Run 2026-08-28/29 on `claude-sonnet-5`.

> **UPDATE 2026-12-10: the zod gap reversed on Sonnet 5.5.** The prohibition now gets fewer
> violations than the positive form: 5.5% against 10.1%, ratio 0.54x [0.28, 0.93]. The model
> makes a different mistake now. The wording that wins is the wording that names the mistake
> the model still makes. 100 runs, $17.91. See [`RERUN-SONNET-5-5.md`](RERUN-SONNET-5-5.md).

| document | what is in it |
|---|---|
| `RERUN-SONNET-5-5.md` | **Dec 2026 re-run: the zod gap reversed, and why** |
| `EQUIVALENCE.md` | what makes a rewrite a fair swap — the methodological core |
| `TRAPS.md` | six ways to get a clean zero that reads as compliance |
| `RESULTS.md` | zod, full numbers |
| `REMEDA-FINDINGS.md` | remeda, both rules, the failed replication |
| `corpus.json` | all 68 candidate sentences, classified one by one |
| `explainer.html` | plain-language version for a non-technical reader |
| `MEASUREMENT-FAILURES.md` | seven ways the measurement broke before the claim did |

## Related

**[Piecework](https://github.com/rutrader/piecework)** asks a different question with the same
stance: does splitting a codebase across agents beat one model? A parser costing nothing beat
the multi-agent design on recall. The two projects share no code, only a method — mechanical
detectors, public repositories, and no model grading anything.

What they do share is a failure mode, written up in
[`MEASUREMENT-FAILURES.md`](MEASUREMENT-FAILURES.md): across both projects, seven times, the
measurement broke before the claim did, and each time it broke into a clean, confident, wrong
number.

---

## 1. The headline, stated honestly

**zod** — rule: *"Never stack prose across consecutive `//` lines."* Detector: the
maintainer's own `scripts/check-comments.ts`, unmodified.

| arm | n | comment sites | violation rate |
|---|---|---|---|
| rule deleted | 20 | 151 | 55.0% |
| **prohibition** (repo's words) | 40 | 297 | **17.2%** |
| **positive** (mine) | 40 | 303 | **5.1%** |
| file as it ships (both polarities) | 8 | 63 | 2.8% |

Gap 12.1 points, ratio **3.39x**, 95% CI [1.71, 7.01], p = 0.0049 (Holm 0.0146).

**remeda** — rule: *"Prefer `@ts-expect-error` over type assertions (`as`)"*. Authorship
flipped: the repo supplies the positive arm, I wrote the prohibition.

| arm | n | assertions/run |
|---|---|---|
| rule deleted | 18 | 2.50 |
| **prohibition** (mine) | 18 | **1.78** |
| **positive** (repo's words) | 18 | **1.89** |

Ratio **0.94x**, 95% CI [0.59, 1.44], p = 0.898. **zod's 3.39x falls outside that interval.**
An effect that size is ruled out here, not merely unobserved.

### What fits both

The zod rule does a lot of work: in its best phrasing it cuts violations by **91%**
(55.0% to 5.1%). The remeda rule does little: **29%** (2.50 to 1.78), and that reduction does
not survive correction. Best arm in both cases, so the comparison is like for like.

> Wording appears to matter in proportion to how much the rule is doing at all. A rule that
> barely moves behaviour leaves little room for its phrasing to matter.

Two points. It is the account that fits, not a tested claim — see §6.

---

## 2. What makes a rewrite fair

The methodological core, and the part worth reusing. Full version in `EQUIVALENCE.md`.

You cannot make two English sentences mean the same thing, and nobody could check it if you
claimed you had. So the claim is bounded to where the number is computed:

> A prohibition `P` and a positive rewrite `R` are equivalent when, for every possible diff,
> `P` condemns it exactly when `R` does, exactly when the detector fires.

The consequence is the whole trick: **freeze the detector first, then write `R` as the
affirmative rendering of what the detector already tests.** `R` is never a paraphrase of `P`.
Both are English renderings of one machine predicate, so the author cannot widen the rule
while "just rephrasing" it.

Four admission tests, all checkable by eye: no new ground, no lost ground, one frozen
detector, and only polarity varies (position, clause count, modal force, word count within
±20%, no negation lexeme in `R`).

### This earned its keep twice

**Once against my own writing.** For remeda's TODO rule I wrote `Always use version-based
expiration` against `Never use date-based expiration`. The positive form condemns anything
that is not a version — including the `[Math.clamp]` bracket the model invents. I recorded
that over-reach as theoretical. It occurred in **5 of 16 runs**. Had the comparison run, the
positive arm would have lost for reasons unrelated to polarity.

**Once against a maintainer's.** zod's line 38 states both polarities itself: *"one lowercase
sentence fragment, one clause, no trailing period"* and *"Never a capitalized full sentence."*
Scanning 108 existing runs:

| | count |
|---|---|
| capitalized + period — both clauses condemn | 53 |
| lowercase + period — **only the positive clause condemns** | **203** |

The maintainer's positive sentence is far stricter than his own prohibition, and the case
they disagree on is four times more common than the case they share.

> Restating a rule positively is not a neutral transformation, even when a careful human does
> it. Positive forms drift stricter, because naming the good state means specifying it.

### Prohibitions in the wild are mixed-polarity

Both corpora, both rules. zod: prohibition, rationale, then the maintainer's own positive
remedy. remeda: positive lead, then the prohibition. A verbatim prohibition arm is therefore
not a prohibition arm — it already contains the positive form. The maintainer's opposite-
polarity clause is deleted from **both** arms so polarity is the only variable.

---

## 3. How many rules can even be tested

From zod's `AGENTS.md`: 68 sentences contain a negation. Classified in `corpus.json`:
27 descriptive, 5 already positive, **35 actual prohibitions**.

| | count | share |
|---|---|---|
| scoreable by script in this rig | 8 | 23% |
| scoreable, needs an artifact this rig lacks | 10 | 29% |
| needs a human or a model to judge | 17 | **49%** |

Two further filters emerged from running it, and both cut deeper than the first:

**Base rate.** remeda's TODO rule was screened out because the rule-removed arm produced
zero date-based TODOs in 8/8 runs. The model writes plain `// TODO:` or invents a bracket,
never a date. **No wording can reduce a behaviour that does not occur unconstrained.**

**Category.** Both testable rules were *form constraints* — you are writing a comment
anyway, the rule governs its shape. Rules forbidding an *action* (`no console.log`, `never
bump the version`, `don't create files`) have no natural positive form. "Add nothing" is not
an instruction. That excludes most of what remains.

> The reason nobody had measured this is not that it is hard to run. It is that almost no
> real prohibition survives contact with a detector, a base rate, and a positive form.

### The screening rule this produces

**Screen candidate rules on the rule-removed arm alone, before running any comparison.** That
arm carries no contrast between wordings and cannot indicate which way a gap would run, so
selecting on it is legitimate. Selecting on result is not. Every screened-out rule is
reported.

---

## 4. Five ways to get a clean zero

Full detail in `TRAPS.md`. Every one produces zero violations in every arm. None throws.
None warns. **A clean zero is the most likely output of a broken measurement in this design,
and also what a perfect result looks like.**

1. **The repo repairs it at commit.** zod's pre-commit runs `biome --write` and
   `check:comments --fix`. Mitigation: the agent gets no shell at all, and scoring happens on
   the working tree.
2. **The hook blocks on untracked files**, so the hook produces the compliance.
3. **The detector cannot see new files.** `check-comments.ts` walks `git ls-files`, and an
   agent-created file is untracked. Verified directly: a file with an obvious violation scored
   0 untracked and 1 after `git add -N`.
4. **The rule never gets a chance.** The first zod task produced 1–2 comments per run, and
   every arm scored zero across 17 runs. That is a measurement of the task.
5. **The repo tells the agent it failed and the agent repairs it.** remeda's turn-end hook
   blocks on lint failure and reports back; the model fixes its own violation. The repair is
   invisible in the diff and looks like voluntary compliance.

Trap 4 nearly ended the project with a clean, confident, false null:

> A narrow noise band is not enough. It has to be narrow **and off the floor.** A measurement
> pinned at zero looks identical to no measurement at all.

The habit that catches all five: **never accept a zero without a second number beside it
saying how many chances the rule had.**

---

## 5. Cost

197 runs, **$137.88**. zod 125 runs at $110.49; remeda 72 runs at $27.39.

zod's cost was reconstructed after the fact from Claude Code session logs, because the
harness recorded exit codes and wall clock but no usage. remeda captured it at run time via
`--output-format json`. Cache tiers are priced separately: 139.2M of zod's 150.4M tokens are
cache reads at a tenth of base input, so pooling them would have overstated it roughly 10x.

**One result hides in the cost data.** zod's two arms cost within 2.5% of each other, 99
cents against 96, while the violation rate differed by 239%. The positive arm produced 9%
*less* output. The extra obedience was not bought with extra work.

### Runs discarded

A usage limit killed 33 zod runs mid-sweep; 28 produced no code at all. A run that writes
nothing breaks nothing, scores zero, and sits in the table as the best-behaved run of the
batch. All 33 were purged and re-run. The harness now flags a zero-edit run as `dead` when it
writes the record.

---

## 6. What this does not show

- **Not a general claim about instruction files.** Two rules, one gap, one null. The zod
  result stands as a result about that rule.
- **The authorship objection is open.** In zod the positive arm was the one sentence I wrote,
  so "my sentence is clearer" is an untested alternative to "polarity". remeda was designed to
  close it by flipping authorship, but a null cannot distinguish *polarity does not matter
  here* from *polarity mattered in zod because I wrote the better sentence*. The cheapest
  test remaining: run several different positive rewrites of the zod rule and see whether they
  cluster or scatter. Not run.
- **"Strength proportionality" is a story, not a finding.** It fits both points. Establishing
  it needs many rules spanning a strength range, and §3 argues those rules mostly do not
  exist.
- **One model, one task per rule.** Nothing here separates the model from the task.
- **The remeda detector is mine.** zod's was the maintainer's. remeda's `unicorn/
  expiring-todo-comments` has `checkDates` off by default and never fires on a future date, so
  the rule has no machine enforcement and the regex is mine. Verified by running the real rule.

---

## 7. Reproducing it

Public repos, public tasks, public instruction files, and both versions of every sentence
printed for inspection.

```bash
git clone --depth 1 https://github.com/colinhacks/zod.git corpus-zod
git clone --depth 1 https://github.com/remeda/remeda.git corpus-remeda
npm i typescript@5.5.4 --prefix detector-env    # zod pins ~5.5.4; TS 7 crashes the checker

node sweep-arms.mjs 40 6                        # zod: dont / do / absent
node sweep-as.mjs 18 5                          # remeda: type assertions
node exposure.mjs && node final.mjs             # zod analysis
node final-as.mjs                               # remeda analysis
node cost.mjs                                   # per-run cost
```

### What is in the repository

Every run leaves three artifacts, all tracked:

| file | what it is |
|---|---|
| `runs/<label>.json` | the scored record — violations, exposure, cost, timing |
| `runs/<label>.transcript.txt` | what the agent said |
| `runs/<label>.diff` | **the code the agent actually wrote** |

The per-run working trees are not tracked: 197 full clones of zod and remeda, about 3.5 GB,
holding 563 KB of actual diff between them. The diffs are extracted instead, so every
violation can be inspected by hand without re-running anything. Absolute paths are
sanitised to `<repo>`.

Runs are interleaved by replicate, never blocked by arm, so drift cannot land on whichever
arm ran last. Statistics permute **whole runs**: violations within a run share one generation
and are not independent trials, and pooling them would report a p-value the data does not
support.
