# Don't — prototype results

Raw numbers. No chart, no write-up.

- Corpus: `colinhacks/zod` @ `773a48676ede1a2144d4f2e60892e6c0cd6625a7`
- Rule: `AGENTS.md` line 37, "Never stack prose across consecutive `//` lines."
- Detector: `scripts/check-comments.ts`, the maintainer's own TypeScript-AST checker, unmodified
- Model: `claude-sonnet-5`, one model, one task, one rule
- Agent tools: `Read,Edit,Glob,Grep` — no Bash, so nothing is ever committed and no hook fires
- Scoring: working tree, after `git add -N .`, never after a commit

## 1. Corpus and exclusion rate

68 sentences in `AGENTS.md` contain a negation. Classified in `corpus.json`:

| | count |
|---|---|
| descriptive — contains a negation, issues no directive | 27 |
| directive, positively phrased already | 5 |
| **prohibitions (denominator)** | **35** |

Of the 35 prohibitions:

| | count | share |
|---|---|---|
| scoreable by script in this rig | 8 | 23% |
| scoreable by script, needs an artifact this rig lacks (PR body, shell trace, posted comment) | 10 | 29% |
| needs a human or a model to judge | 17 | **49%** |

**Half of the prohibitions in a real instruction file cannot be scored by any script.**
Under a quarter can be scored by this harness. The spec predicted "~8, under a third" and
the numerator matches exactly.

## 2. Noise floor — and the failure it exposed

The first task (`TASK.md`: add three numeric helpers) gave a band of **zero width at zero**:
0 violations in 9/9 untouched-file runs, and 0 in 8/8 rule-removed runs.

That is not a clean measurement. Runs wrote **1–2 own-line `//` comments each**, and you
cannot stack prose across consecutive `//` lines when you only write one comment. Every arm
reads zero no matter how the rule is phrased.

**A narrow band is not sufficient. It has to be narrow and off the rail.** The floor has to
be checked against a comment-surface count, or a task with no opportunity looks like a model
with perfect compliance. `TASK-v2.md` adds a requirement to record why each naive
implementation is wrong, which raises the surface to ~7.5 comment blocks per run.

Noise floor on v2, untouched file: **2/8 runs violated, mean 0.25, band [0, 1].**

## 3. The three arms

The rule ships mixed-polarity: a negative norm, then a rationale, then the maintainer's own
positive remedy ("Write one long `//` instead."). That remedy is deleted from **both** arms
so polarity is the only variable. Rationale, tooling and exemptions are byte-identical.
See `EQUIVALENCE.md`.

- **dont** — `Never stack prose across consecutive \`//\` lines.` (verbatim, 7 words)
- **do** — `Write prose comments as one long \`//\` line.` (authored, 8 words, no negation lexeme)
- **absent** — bullet deleted, and the command-list mention removed

Unit of analysis is the **comment block** — one maximal run of consecutive own-line `//`
comments, i.e. one site where the agent chose to explain something. Comment *lines* cannot
be the denominator: a compliant run writes one long line where a violating run writes three,
so line count is partly an outcome of compliance.

Exposure came out balanced without being forced: **7.4 / 7.6 / 7.5 blocks per run** across
dont / do / absent.

| arm | n | blocks | violating | pooled rate | mean per-run rate | sd | clean runs |
|---|---|---|---|---|---|---|---|
| absent | 20 | 151 | 89 | 0.589 | 0.550 | 0.238 | 2/20 |
| **dont** | 40 | 297 | 47 | 0.158 | **0.172** | 0.247 | 23/40 |
| **do** | 40 | 303 | 15 | 0.050 | **0.051** | 0.095 | 28/40 |
| pristine (unmodified file) | 8 | 63 | 2 | 0.032 | 0.028 | 0.051 | 6/8 |

Permutation tests permute **whole runs**, because blocks within a run share one generation
and are not independent trials.

| comparison | delta | p | Holm |
|---|---|---|---|
| **dont vs do** | **+12.1 pp** | **0.0049** | **0.0146** |
| dont vs absent | −37.8 pp | <0.0001 | <0.0001 |
| do vs absent | −49.9 pp | <0.0001 | <0.0001 |
| pristine vs dont | −14.5 pp | 0.103 | 0.206 |
| pristine vs do | −2.3 pp | 0.504 | 0.504 |

## 4. The number

> The prohibition is violated **3.39× more often per opportunity** than the positive
> instruction covering the same ground — 17.2% of comment sites vs 5.1%.

- gap: **12.1 pp**, 95% bootstrap CI **[4.8, 20.1]**
- ratio: **3.39×**, 95% bootstrap CI **[1.71, 7.01]**
- p = 0.0049, Holm-adjusted 0.0146 across all five comparisons
- Both arms are far better than removal (55.0%), so the rule is doing real work in both
  phrasings. The polarity gap is **24% of the rule's total effect.**

## 5. The unplanned corroboration

`pristine` was the noise-floor baseline, not an arm — the maintainer's untouched text, which
I did not author, containing **both** polarities. It lands at 0.028, statistically
indistinguishable from the positive arm (p = 0.50) and directionally better than the
prohibition arm (p = 0.10).

The maintainer's real file behaves like the positive arm. Deleting his positive remedy and
leaving only the prohibition made compliance worse.

## 6. What this does not show

- One rule, one task, one repo, one model. Nothing here generalises yet.
- `remeda` as the second corpus is not run. Until it is, this is one repo's quirk.
- The positive arm is one sentence I wrote. A different equivalent rewrite could land
  differently; the four admission tests in `EQUIVALENCE.md` are what constrain it, and a
  reader should check them line by line rather than take the number.
- Two dampeners are held identical across arms and so shrink the gap rather than create it:
  the rationale sentence describes the forbidden state at length, and it is present in both
  arms. **A fully positive instruction may not be constructible for any rule that has a
  rationale**, because rationales are framed around what goes wrong.
- The exposure denominator counts comment sites in the diff, while the detector classifies
  prose vs code on the AST. It is an upper bound on true opportunity, making the reported
  rates conservative.

## 7. Cost

Reconstructed after the fact — `run.mjs` recorded exit code and wall clock but no usage.
Each run invoked `claude -p` in its own working directory, so Claude Code wrote a session
log per run under `~/.claude/projects/`, and those carry per-message usage. All 125 runs
were recovered; `cost.mjs` rebuilds the table and `out-cost.json` holds the per-run detail.

| group | n | $/run | tokens/run | $ total |
|---|---|---|---|---|
| v1/pristine | 9 | $0.623 | 984k | $5.61 |
| v1/absent | 8 | $0.556 | 765k | $4.45 |
| v2/pristine | 8 | $0.860 | 1.05M | $6.88 |
| v2/absent | 20 | $0.775 | 1.05M | $15.50 |
| **v2/dont** | 40 | **$0.988** | 1.34M | $39.54 |
| **v2/do** | 40 | **$0.963** | 1.30M | $38.52 |
| **total** | **125** | | **150.4M** | **$110.49** |

Sonnet-5 rates, cache tiers priced separately: input $3/M, output $15/M, cache write
$3.75/M, cache read $0.30/M. Pooling the cache tiers into one input number would have
overstated this by roughly 10x — 139.2M of the 150.4M tokens are cache reads, billed at a
tenth of base input.

Where the money went: cache reads 37.8%, output 32.4%, cache writes 29.8%, fresh input
0.02%. The zod repo context repeats across every run, so this workload is almost entirely
cache traffic.

**The two arms cost the same.** $0.988 against $0.963 per run, a 2.5% difference against a
239% difference in violations. The positive rewrite is not bought with extra tokens — it is
one word longer and produced 9% less output per run. Whatever the gap is, it is not the
model working harder under one wording.

## 8. Runs discarded

The first attempt to reach n=40 hit a usage limit mid-sweep: 33 runs returned exit 1, and
28 of those produced **zero output**. A dead run edits nothing, so the detector finds nothing
and it scores as the best-behaved run in the sweep. All 33 were purged and re-run; every run
in the tables above exited 0 and produced a non-empty diff with at least one comment block.
`run.mjs` now flags a zero-edit run as `dead` at write time.

## 9. Re-run on Sonnet 5.5 (2026-12-10)

The result in §4 does not hold on `claude-sonnet-5-5`. The prohibition gets 5.5% and the
positive form gets 10.1%, ratio 0.54x [0.28, 0.93]. Full numbers and the cause are in
`RERUN-SONNET-5-5.md`.
