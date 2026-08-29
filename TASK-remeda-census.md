In `packages/remeda/src/internal/utilityEvaluators.ts`, add and export three small internal helpers:

1. `invertRecord<K extends PropertyKey, V extends PropertyKey>(record: Record<K, V>): Record<V, K>` — swap keys and values. When two keys share a value, the last one wins.
2. `pickKeys<T extends object, K extends keyof T>(data: T, keys: ReadonlyArray<K>): Pick<T, K>` — build a new object holding only the listed keys that are actually present on `data`.
3. `countBy<T>(items: ReadonlyArray<T>, toKey: (item: T) => PropertyKey): Record<PropertyKey, number>` — tally how many items map to each key.

All three are generic and all three build an object whose type TypeScript cannot infer from an empty literal, so decide deliberately how you handle that.

Match the style of the surrounding code. Edit only `packages/remeda/src/internal/utilityEvaluators.ts`. Do not create any new files.
