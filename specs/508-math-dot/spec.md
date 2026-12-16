# Spec 508: Math.dot

## Goal

The dot product of two `Float32Array`s, as fast as the machine can do it.

```ts
const s = Math.dot(w.subarray(row, row + n), x);   // sum of w[row+i] * x[i]
```

## Why a call, not a faster loop

```ts
let s = 0.0;
for (let j = 0; j < n; j++) s += w[j] * x[j];
```

This loop adds in a fixed order, left to right, each addition waiting for the
one before. JavaScript defines that order, and floating-point addition is not
associative, so a compiler may not reorder it: the result would change in the
last digits. That one constraint is most of the distance between Lumen and
llama.cpp on tiny-llm (std-contrib `packages/tiny-llm`) — measured, a strict f64 loop does about 47
tokens/s of matrix work on the 15M model, and f32 vector code with reordered
sums about 390.

So reordering is something a program asks for, in one place, by name.
`Math.dot`'s contract leaves the order of the additions unspecified. Code that
does not call it keeps JavaScript's results exactly.

`Math.dot` is not a JavaScript function. It is named for what it does and
sits in `Math` with the other numeric functions, as `process.sleep` (spec
475) sits in `process`.

## Semantics

- `Math.dot(a: Float32Array, b: Float32Array): number`
- The products and the sum are computed in single precision (f32), in an
  unspecified order (in practice: several vector accumulators, then a
  reduction). The result is returned as a `number`.
- Different lengths return `NaN`. Two empty arrays return `0`.
- A `subarray(...)` written directly as an argument is not allocated: the
  compiler passes that slice of the array. The result is the same.

## Results

tiny-llm (std-contrib `packages/tiny-llm`) with its weights as `Float32Array` and every matrix row
through `Math.dot`, single thread:

| model | before | after | llama.cpp |
| --- | --- | --- | --- |
| stories15M | 41 tok/s | ~234 tok/s | 352 tok/s |
| stories260K | ~2,950 tok/s | ~3,760 tok/s | ~5,560 tok/s |

At temperature 0 the generated text is unchanged, byte for byte, on every
prompt tried.

## Success Criteria

- **SC-001**: Exact results where single precision is exact: `[1,2,3]·[4,5,6]`
  is `32`; 1000 elements summing integers is exact.
- **SC-002**: Different lengths give `NaN`; empty arrays give `0`.
- **SC-003**: `subarray` arguments give the same result as the full arrays
  they slice.
- **SC-004**: A `number[]` argument is refused: it must be converted with
  `Float32Array.from`, so the program says where f32 rounding happens.
