# Re-run on Sonnet 5.5: the gap reversed

Date: 2026-12-10. Model: `claude-sonnet-5-5`. Corpus, task, rule text and detector are the
same as the August zod run.

## 1. Result

In August, on `claude-sonnet-5`, the prohibition got 3.39x more violations than the positive
form. On Sonnet 5.5, the prohibition gets fewer violations than the positive form.

| zod rule, per-run violation rate | Sonnet-5 (Aug) | Sonnet 5.5 (Dec) |
|---|---|---|
| rule deleted | 55.0% [44.4, 64.5] | **13.5%** [7.1, 20.9] |
| prohibition: "Never stack prose across consecutive `//` lines." | 17.2% [10.0, 25.1] | **5.5%** [3.0, 8.4] |
| positive: "Write prose comments as one long `//` line." | 5.1% [2.5, 8.2] | **10.1%** [7.3, 13.0] |
| ratio, prohibition / positive | 3.39x [1.71, 7.01] | **0.54x** [0.28, 0.93] |

Sonnet 5.5 comparisons. The test permutes whole runs. Holm correction is over 3 tests.

| comparison | delta | p | Holm |
|---|---|---|---|
| prohibition vs positive | −4.6 pp | 0.026 | 0.051 |
| prohibition vs rule deleted | −8.0 pp | 0.016 | 0.047 |
| positive vs rule deleted | −3.4 pp | 0.32 | 0.32 |

What the data supports:

- The 3.39x does not hold on Sonnet 5.5. The ratio CI ends at 0.93, below 1.
- The reversal is borderline. It does not pass the Holm correction (0.051).
- On Sonnet 5.5, the positive form is not significantly better than no rule.
- The rule does less work now. With no rule, violations fell from 55.0% to 13.5%.

## 2. Why it reversed

The model makes a different mistake now. Each stacked block in the diffs has one of two shapes:

- **Wrapped:** one paragraph that is hard-wrapped across lines.
- **Adjacent:** two or more separate long comments, one per line, with no blank line between them.

| rule deleted | wrapped | adjacent |
|---|---|---|
| Sonnet-5 (Aug) | 89% | 11% |
| Sonnet 5.5 (Dec) | 8% | 92% |

"Write one long line" names the wrapped mistake. Sonnet-5 made that mistake, and the
positive form won. Sonnet 5.5 almost never wraps. Its mistake is the adjacent shape. Each
line in an adjacent block is already "one long line", so the positive form does not condemn
it. "Never stack across consecutive lines" names the adjacent shape directly, and the
prohibition won.

The wording that wins is the wording that names the mistake the model still makes.
Polarity was a stand-in for that.

NOTE: The shape split is a heuristic on the diff. A block is "wrapped" when every line except
the last is 100 characters or less. The detector does not make this split. Script:
`final-s55.mjs`.

## 3. What this changes in the August write-up

- **Equivalence (`EQUIVALENCE.md`).** The two sentences matched on the mistakes Sonnet-5
  made. They do not match on the adjacent shape. Admission test T2 ("no lost ground") did
  not catch this, because in August the adjacent shape was rare (11%). Equivalence must be
  checked against the mistakes each model makes, not only against the rule text.
- **Authorship objection.** In August, the positive sentence was mine. One open objection
  was "maybe my sentence was only clearer". The same two sentences now give the opposite
  result. Sentence clarity alone cannot explain a reversal on the same words.
- **"Wording matters in proportion to how much the rule does."** This does not fit. The rule
  does less work now (13.5% to 5.5% at best), but the wording gap is still there, in the
  opposite direction.

## 4. Harness changes

The August runs had a fault. They ran under the home folder with the normal Claude Code
config. Thus Claude Code loaded the operator's `~/.claude/CLAUDE.md` in every arm. The
Half-Life project found this trap later. All arms got the same file, so the August contrast
is fair. But the absolute rates can contain its effect.

The re-run uses an isolated harness. Set `DONT_ISOLATE=1` to use it:

- The working tree is under `/Users/Shared/dont-scratch/`, not under the home folder.
- `CLAUDE_CONFIG_DIR` is an empty folder.
- Auth comes from a `claude setup-token` token in `~/.cache/half-life/oauth-token`.
- A canary test confirmed that only the project `CLAUDE.md` reached the model.
- `--output-format json` records the cost of each run.
- A run with an API error or a usage-limit error saves no record. The sweep runs it again.

CAUTION: Two things changed between August and December: the model and the isolation. This
re-run cannot separate their effects.

A new silent-zero trap occurred. See trap 6 in `TRAPS.md`.

## 5. Cost

100 runs, $17.91. A Sonnet 5.5 run costs about $0.18. A Sonnet-5 run cost about $0.97.
All 100 runs exited 0 with a non-empty diff. No run was discarded.

## 6. Reproduce

1. Install the detector dependency at the version zod pins:
   `npm i typescript@5.5.4 --prefix detector-env`
2. Make a token with `claude setup-token`. Save it in `~/.cache/half-life/oauth-token`.
3. Run the rule-deleted arm:
   `DONT_TAG=s55 DONT_ISOLATE=1 DONT_MODEL=claude-sonnet-5-5 DONT_ARMS=absent node sweep-arms.mjs 20 5`
4. Run the two wording arms:
   `DONT_TAG=s55 DONT_ISOLATE=1 DONT_MODEL=claude-sonnet-5-5 DONT_ARMS=dont,do node sweep-arms.mjs 40 5`
5. Compute the tables: `node final-s55.mjs`

The records are `runs/s55-v2-*.json`. Each run also has a `.transcript.txt` and a `.diff`.
