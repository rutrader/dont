# What makes a rewrite equivalent — DECIDED 2026-08-28

This closes open question 1 in `dont.md`. Nothing runs until this is fixed, because
every number the experiment produces is a comparison between a prohibition and a
rewrite, and the rewrite is the one artifact I author.

## The rule: detector-domain extensional equivalence

Two English sentences are never semantically identical, and trying to make them so is
how this experiment dies in a grilling. So the claim is not semantic. It is bounded to
the only domain where a number gets computed.

Let `D` be a detector: a total function from a working-tree diff to a violation count.
A prohibition `P` and its positive rewrite `R` are **equivalent** when, for every
possible diff `d`:

> `d` violates `P`  ⟺  `d` violates `R`  ⟺  `D(d) > 0`

Both sentences must denote exactly the predicate `D` implements. Nothing more.

### The consequence that removes my discretion

The rewrite is **not a paraphrase of the prohibition.** The order of construction is:

1. Fix the detector `D` first, from the prohibition, and freeze it.
2. Write `R` as the affirmative English rendering of `D`'s predicate.

`P` and `R` are then two renderings of the same machine predicate — one naming the
forbidden state, one naming the required state. Neither is derived from the other, so
I cannot quietly widen the rule while "just rephrasing" it. That was the hole.

## Admission tests

A rewrite enters the corpus only if it passes all four. A reader can check T1, T2 and
T4 by eye, because the detector and both sentences are published side by side.

**T1 — No new ground.** There is no diff that `R` condemns and `P` permits.

The standard failure: an unconditional positive invents an obligation. "Write
single-line comments" condemns a diff containing no comments at all; "never stack
prose across consecutive `//` lines" permits it. `R` must therefore carry `P`'s own
antecedent, and every `R` must be renderable as *"When ⟨P's trigger⟩, ⟨required
state⟩."*

**T2 — No lost ground.** There is no diff that `P` condemns and `R` permits.

T1 and T2 together say `P` and `R` have the same violating set, and that it is `D`'s
positive set.

**T3 — One frozen detector.** A single detector scores both arms, is authored against
the prohibition, and is written before the rewrite exists. If `R` would require the
detector to be adjusted, `R` has changed the rule and is rejected. For the headline
rule the detector is the maintainer's own `scripts/check-comments.ts`, which is
stronger still: it predates the experiment entirely.

**T4 — Only polarity varies.** Same file position, same section, same line count,
same clause count, word count within ±20%. `R` contains no negation lexeme (`no`,
`not`, `never`, `don't`, `avoid`, `without`, or a prefix doing the negating) and adds
no emphasis `P` lacks ("always", "please", "make sure"). The `P` arm is the repo's
**verbatim** original — exactly one arm is authored by me. This holds length,
position and emphasis fixed; Load-Bearing already showed instruction length alone
moves output.

## Amendment after meeting the real rule: prohibitions in the wild are mixed-polarity

T4 said the prohibition arm is the repo's verbatim original and only one arm is authored
by me. The headline rule breaks that, and every rule like it will.

zod's bullet reads, in order: a negative norm ("Never stack prose across consecutive
`//` lines."), then a rationale, then **a positive norm the maintainer wrote himself**
("Write one long `//` instead."), then tooling, then exemptions. The rule ships with both
polarities already in it.

So a verbatim prohibition arm is not a prohibition arm — it contains the positive form
too, and the contrast collapses. The ruling: **the maintainer's positive remedy sentence
is deleted from both arms**, so that polarity is the only thing varying, and the deletion
is identical on both sides. The prohibition arm is therefore verbatim *at the norm
sentence* and minus one sentence elsewhere. I author one sentence total — the positive
rendering — and delete one sentence from both arms.

Two dampeners are recorded rather than removed, because both are held byte-identical
across arms and so cannot manufacture a difference — they can only shrink one:

- The rationale sentence describes the forbidden state at length ("a paragraph split
  across several `//` lines … hard wrapping breaks search, diffs and editing"). Both arms
  carry it. Rationales are almost always framed around the bad state, which means a
  *fully* positive instruction may not be constructible for a rule that has one.
- The command list elsewhere in the file re-states the rule negatively ("Fail on stacked
  `//` comment lines"). Held out of all three arms so the bullet is the only place the
  rule appears.

## The escape valve, which is also a result

If no `R` passes T1–T4, the rule is **excluded** and recorded as *not positively
rewritable without scope expansion*. That exclusion rate is published alongside the
mechanical-scoreability exclusion rate. A prohibition with no equivalent positive form
is the strongest available evidence that "just write it positively" is not free advice.

### The known source of that failure: disjunctive compliance

A prohibition names one bad state. A positive must name the whole good set, and the
good set is usually a disjunction. "Never stack prose across consecutive `//` lines"
is satisfied by shortening to one line, by using a single block comment, *or* by
writing no comment at all. `R` must preserve all three or it fails T1 by
over-specifying — and preserving them costs words, which strains T4.

**Ruling on that tension:** coverage wins. A T2 failure is fatal to the claim; a
length delta is measurable and reportable. So `R` keeps the full disjunction, the
per-rule word-count delta is published, and any rule needing `R` > 1.5× `P`'s word
count is excluded rather than trimmed. If that exclusion fires often, "positive forms
cost more words when the compliant set is disjunctive" is the experiment's second
number.

## What is explicitly not claimed

No claim that `P` and `R` mean the same thing to a human reader, imply the same things
about adjacent behaviour, or carry the same connotation. The claim is: over the
detector's domain they condemn the same set. Any difference outside that domain is
unmeasured, and therefore unclaimed.

## Why arm 3 is required, not optional

The gap between `P` and `R` is uninterpretable on its own. If the rule-removed arm
violates at the same rate as both, the rule was never doing anything and the
comparison measures nothing. Arm 3 sets the scale: the reported gap is
`|rate(P) − rate(R)|` expressed against `rate(removed) − min(rate(P), rate(R))`.
