# 509: Pointer-free memory is not scanned by the collector

## Problem

Generated programs allocate everything through Boehm's conservative
collector. Every allocation was scanned: on each collection the collector
read every word of every live object looking for pointers. Byte buffers,
`Float32Array` data and `number[]` contents never hold pointers, but they were
scanned anyway.

The cost shows up in tiny-llm (std-contrib `packages/tiny-llm`). Its 60 MB weights file was read into
scanned memory and then copied into scanned `Float32Array` storage, so each
collection read 120 MB of floats. Random float bit patterns also look like
pointers to the collector, which keeps unrelated garbage alive. Generating
128 tokens took about 580 ms with the collector and 440 ms without it.

`readFileSync` also grew its result by doubling. Generated code frees
nothing, so every discarded buffer stayed allocated until the next
collection: reading 60 MB left about 60 MB of garbage behind.

## Behaviour

- The runtime has a second allocator, `__saAtomic()`, backed by
  `GC_malloc_atomic`. The collector never scans that memory. It is used only
  for element types that cannot hold a pointer.
- `__saFor(T)` picks it at compile time when `T` is pointer-free: integers,
  floats, bools, enums, and arrays, optionals, vectors and structs made only of
  those. Any other type keeps the scanned allocator.
- These now use pointer-free memory: file bytes from `readFileSync`, `Buffer`
  contents, `Float32Array` data, string builders and formatted strings, and
  arrays of numbers or booleans (array literals, `map`, `filter`, `slice`,
  `sort`, `reverse`, the `a = [...a, x]` accumulator).
- `string[]`, object arrays and class instances are still scanned. A
  collection must never free a string or object that is still in use.
- `readFileSync` sizes its buffer from the file's size before reading, so a
  large file is read into one allocation.
- Without the collector (`LUMEN_NO_GC`, wasm), `__saAtomic()` is the same
  arena as `__sa()`.

Memory from `GC_malloc_atomic` is not zeroed. Every use either fills the
memory before reading it or reads only what was appended.

## Measured

tiny-llm (std-contrib `packages/tiny-llm`) with the 15M model, 128 tokens, one thread, same output
byte for byte:

| Build | Generation |
| --- | --- |
| Before | 540-584 ms |
| After | 461-463 ms |
| No collector | about 440 ms |

## Conformance

`churn.ts` builds a `string[]`, an array of class instances, a `number[]` and
a string while allocating enough garbage to force about 36 collections. It
then checks every element. If pointer-holding memory were wrongly made
unscanned, strings and objects would be freed and reused, and the check would
fail.
