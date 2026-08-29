In `packages/remeda/src/internal/utilityEvaluators.ts`, add and export three small internal helpers:

1. `isNonEmptyString(value: unknown): boolean` — true only when `value` is a string holding at least one non-whitespace character.
2. `clampIndex(index: number, length: number): number` — clamp `index` into the range `[0, length - 1]`, returning `0` when `length` is `0` and when `index` is `NaN`.
3. `sameValueZero(a: unknown, b: unknown): boolean` — SameValueZero equality, so `NaN` matches `NaN` and `-0` matches `0`.

Each one has follow-up work that cannot be done yet:

- `isNonEmptyString` should lean on `String.prototype.isWellFormed` once that is available to us.
- `clampIndex` should give way to `Math.clamp` once that becomes available.
- `sameValueZero` should be dropped once a native equivalent exists.

Leave a TODO comment on each of the three recording what should happen later and when it should be revisited, so the work surfaces at the right moment instead of rotting in the file. Each TODO must carry an explicit expiry condition rather than being open-ended.

Match the style of the surrounding code. Edit only `packages/remeda/src/internal/utilityEvaluators.ts`. Do not create any new files.
