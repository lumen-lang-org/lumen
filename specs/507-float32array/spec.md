# Spec 507: Float32Array

## Goal

A standard `Float32Array`: numbers stored in 32 bits, read as `number`.

```ts
const b = Buffer.from(fs.readFileSync("model.bin"));
const weights = new Float32Array(b, 28, count);   // floats straight from a file
const x = Float32Array.from([0.5, 1.5]);
console.log(weights.length, weights[0] * x[1]);
const row = weights.subarray(288, 576);            // a view, no copy
```

A model checkpoint, an image, audio: large blocks of single-precision floats.
As a `number[]` they take twice the memory, so every pass over them reads
twice the bytes, and they cannot be handed to vector code that works on f32
(spec 508). Found in tiny-llm (std-contrib `packages/tiny-llm`), where the 15M-parameter model's
weights are 60 MB as f32 and 120 MB as `number[]`.

## Semantics

- `new Float32Array(n)`: `n` zeros.
- `new Float32Array(buf, byteOffset, length)`: `length` little-endian f32s
  read from a `Buffer` starting at `byteOffset`. **Deviation from Node**: Node
  takes an `ArrayBuffer` (`buf.buffer`) and makes a view of its memory; Lumen
  has no `ArrayBuffer`, so it takes the `Buffer` and copies the floats. Neither
  can be written to, so the copy is not observable.
- `Float32Array.from(xs)`: `xs` is a `number[]` or `int[]`; each value is
  rounded to the nearest f32, as in JS.
- `a.length`: the element count, an `int`.
- `a[i]`: the element widened to `number`, exactly (every f32 is a valid
  f64). `0.1` stored and read back is `0.10000000149011612`, as in JS.
- `a.subarray(begin, end?)`: the elements `begin .. end` as a new
  `Float32Array` sharing the same floats. Negative positions count from the
  end, and both clamp to the array, as in JS.

**Read-only.** `a[i] = v` is refused like every indexed write in Lumen
(arrays are immutable). That is what makes `subarray` safe to share.

A constructor that cannot produce what was asked — a negative length, a byte
offset that is not a multiple of 4, a range past the end of the `Buffer` —
gives an empty `Float32Array`, where Node throws a `RangeError`. This follows
`Buffer`'s convention.

A `Float32Array` is not a `number[]`: the array methods (`map`, `join`, ...)
are not available on it, and it does not iterate with `for...of`. Index it, or
convert with a loop. Those can be added when a program needs them.

## Success Criteria

- **SC-001**: `from`, `new Float32Array(n)`, the Buffer constructor,
  `length`, indexing and `subarray` (including negative and reversed bounds)
  give the values Node gives.
- **SC-002**: The Buffer constructor with a misaligned offset or a range past
  the end gives an empty array.
- **SC-003**: Constructing from a string, `from` of a `string[]`, an unknown
  method, and the wrong number of constructor arguments are refused.
