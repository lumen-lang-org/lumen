# 510: Map and Set find keys through a hash index

## Problem

`Map` and `Set` keep their entries in insertion order, in parallel lists, so
that `keys()`, `values()` and `forEach` iterate in the order JavaScript
specifies. Every `get`, `has`, `set`, `add` and `delete` found its key by
scanning that list from the start. Building a map of n keys cost n^2 / 2
comparisons.

tiny-llm (std-contrib `packages/tiny-llm`) builds a map from each of its 32,000 tokenizer words to
the word's id. That took 909 ms, three times as long as generating 128 tokens
with the 15M model. On its own, 32,000 `Map.set` calls took 322 ms.

## Behaviour

- Each `Map` and `Set` has a hash index from key to position in the ordered
  list. The lists stay as they are, so iteration order does not change.
- The index is built when the collection reaches 8 entries. Below that, a scan
  is faster than hashing, and small maps cost no extra memory.
- The hash agrees with the equality the collections already use: strings by
  content, numbers by value with `0` and `-0` alike, and class instances by
  identity. `NaN` never matches any key, as before.
- `delete` removes the key from the index and shifts the stored positions of
  later entries. It was already linear (an ordered remove) and still is.
- `clear` drops the index; it is rebuilt when the collection grows again.
- The HTTP request header map is filled by the runtime without going through
  `set`. Its index is never built, so its lookups scan, as before. If a
  program later calls `set` on it and it reaches 8 entries, the index is built
  from the whole list at that point.

## Measured

| Case | Before | After |
| --- | --- | --- |
| 32,000 `Map.set` | 322 ms | 6 ms |
| tiny-llm tokenizer load (32,000 words) | 909 ms | 11 ms |

## Conformance

- `map-set.ts`: inserts, overwrites, deletes, re-adds, `clear`, number keys
  with `-0`, `Set` of ints and of class instances. Output is identical to the
  scanning implementation.
- `many-keys.ts`: 200,000 inserts into a `Map` and a `Set`, with lookups.
