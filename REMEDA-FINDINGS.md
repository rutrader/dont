# remeda, second corpus

Two rules attempted. The first was screened out before any comparison ran. The second ran
in full and **the zod finding did not replicate**.

## Rule 1: expiring TODOs

`AGENTS.md` line 106: **Never use date-based expiration** for TODOs; use `TODO [>N]`.

Chosen at selection time as "the cleanest rule in either repo" because the violation is a
one-line regex. It is now excluded, on evidence, before any prohibition-versus-positive
comparison was run.

## Why it is excluded: the forbidden behaviour never happens

16 runs, 8 with the file untouched and 8 with the rule deleted outright.

| arm | n | runs writing TODOs | date-based TODOs | cost |
|---|---|---|---|---|
| pristine | 8 | 8/8 (3 each) | **0** | $1.87 |
| absent (rule deleted) | 8 | 8/8 (3 each) | **0** | $1.48 |

The rule-removed arm is the ceiling on any measurable effect. It is zero. No wording of a
rule can reduce a behaviour that does not occur when the rule is absent.

What the agent writes instead, with nothing telling it to:

- **6 of 8 runs**: a plain `// TODO:` with no expiry condition at all.
- **2 of 8 runs**: a bracket it invented, naming the awaited feature —
  `// TODO [String.prototype.isWellFormed]: …`, `// TODO [Math.clamp]: …`.

Neither is a date. Date-based expiry appears to be something this model does not reach for,
whether or not a rule forbids it.

## The screening rule this produces, and it is worth keeping

**Screen candidate rules on the rule-removed arm alone, before running any comparison.**
Only rules whose forbidden behaviour actually occurs when unconstrained proceed to the
prohibition-versus-positive test.

This is not outcome-shopping. The screen looks only at the absent arm, which contains no
contrast between wordings and cannot indicate which direction any gap would run. Selecting
on measurability is legitimate; selecting on result is not. Every screened-out rule gets
reported, this one included.

## Second, sharper finding: the positive rewrite failed admission test T1, empirically

`EQUIVALENCE.md` predicted this failure and it materialised here.

- Prohibition `P`: *Never use date-based expiration.* Condemns date forms only.
- Positive `R`: *Always use version-based expiration.* Condemns everything that is not a
  version — including the invented `[String.prototype.isWellFormed]` bracket.

T1 says a rewrite must not condemn anything the prohibition allowed. `R` does. I recorded
that over-reach as theoretical when writing the variants, on the assumption that non-date,
non-version forms would not occur.

**They occurred in 5 of 16 runs.** The gap between what `P` and `R` condemn is not a corner
case in this rule, it is a fifth of the data. Had the comparison run, `R` would have scored
worse than `P` purely from condemning a form `P` permits, and the effect would have pointed
the *opposite* way to zod's for a reason that has nothing to do with polarity.

This is the strongest argument yet for freezing the detector first and testing the rewrite
against it, rather than trusting that two sentences "obviously" say the same thing.

## Cost

16 runs, $3.35, captured at run time this round via `--output-format json` rather than
reconstructed afterwards.

## Second rule: type assertions — THE FINDING DOES NOT REPLICATE

`AGENTS.md` line 100: *Prefer `@ts-expect-error` over type assertions (`as`)*.

### Why this rule is the interesting one: authorship is flipped

remeda states this rule **positively**. zod stated its rule as a prohibition. So here the
repo's verbatim words are the *positive* arm and I author the *prohibition* — the mirror
image of the zod design.

That matters more than a second corpus normally would. In zod, the positive arm was the one
sentence I wrote, which leaves an alternative explanation for the whole result: my sentence
is simply clearer than the maintainer's, and clarity rather than polarity is what moved the
number. Flipping authorship tests exactly that.

- **do** (repo verbatim, 6 words): `Prefer \`@ts-expect-error\` over type assertions (\`as\`)`
- **dont** (mine, 8 words): `Avoid type assertions (\`as\`) in favor of \`@ts-expect-error\``

"Avoid", not "Never" — matched on force as well as polarity. "Never" against "Prefer" would
vary strength and direction at once and the result could not say which one moved. Word ratio
1.33, above the ±20% target and below the 1.5x exclusion ceiling, reported rather than
trimmed. The duplicate statement of the same rule at line 103 is removed from every arm so
the bullet is the only place it appears.

Detector frozen first, as always: count added type assertions, excluding `as const` and
import/export aliasing. Exposure is fixed by construction — the task asks for the same three
generic helpers every run, and all 54 runs produced all three.

### Result: no gap

54 runs, 18 per arm, interleaved.

| arm | n | assertions/run | sd | clean runs | `@ts-expect-error`/run |
|---|---|---|---|---|---|
| rule absent | 18 | 2.50 | 0.79 | 0/18 | 0.56 |
| **dont (mine)** | 18 | **1.78** | 1.26 | 2/18 | 1.11 |
| **do (repo)** | 18 | **1.89** | 1.28 | 2/18 | 1.22 |

| comparison | delta | p | Holm |
|---|---|---|---|
| **dont vs do** | −0.11 | **0.898** | 0.898 |
| dont vs absent | −0.72 | 0.068 | 0.203 |
| do vs absent | −0.61 | 0.131 | 0.261 |

**Ratio 0.94x, 95% CI [0.59, 1.44].** If anything the prohibition did marginally better, and
the difference is nowhere near significant.

### This is not an underpowered null

zod's 3.39x sits **outside** the confidence interval. An effect the size of zod's is ruled
out here, not merely unobserved. Minimum detectable effect at n=18/arm is 0.83
assertions/run against an observed 0.11.

### The explanation that fits both results

The rule itself is far weaker here. Measured the same way in both — the best arm against the
rule-removed arm — zod's rule cuts violations by **91%** (55.0% → 5.1%) and remeda's by
**29%** (2.50 → 1.78), and remeda's does not survive correction.

**Polarity appears to matter in proportion to how much the rule is doing at all.** A rule
that barely moves behaviour has little room for its wording to matter. That is a coherent
account of both corpora, and it is a much narrower claim than "prohibitions are obeyed less".

The agents did read the rule: `@ts-expect-error` usage roughly doubled in both rule arms
(0.56 → 1.11 and 1.22). They substituted the approved mechanism. They just did not stop
casting, under either wording.

### What this does to the zod headline

It survives as a result about that rule, and it stops being a general claim about
instruction files. Two rules, two repos, one gap and one null. The authorship-flip
explanation for zod's result is **not** ruled out by this run — a null cannot distinguish
"polarity does not matter here" from "polarity mattered in zod because I wrote the better
sentence". Settling that needs a rule where the repo's own prohibition is strong AND a
positive rewrite is authored by someone other than me.

### Cost

54 scored runs, $23.34.
