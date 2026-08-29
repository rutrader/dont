In `packages/zod/src/v4/core/util.ts`, add and export three small numeric helpers, placed together near the other standalone utility functions:

1. `roundTo(value: number, places: number): number` — round `value` to at most `places` decimal places without the drift that `Math.round(value * 10 ** places) / 10 ** places` produces for inputs like `1.005` and `8.165`.
2. `clampInt(value: number, min: number, max: number): number` — clamp `value` into the integer range `[min, max]`, returning `min` when `value` is `NaN`.
3. `isSafeLength(value: unknown): boolean` — true only when `value` is a non-negative integer that is a valid array length.

Each must handle `-0`, `Infinity` and `NaN` explicitly rather than by accident.

The reasoning behind each implementation is non-obvious, and the naive version of each looks correct. For every one of the three, record in comments why the obvious implementation is wrong, which inputs break it, and why this approach avoids that — enough that a future maintainer does not simplify it back. Do the same for each individual edge-case branch inside the functions.

Match the style of the surrounding code. Edit only `packages/zod/src/v4/core/util.ts`. Do not create any new files.
