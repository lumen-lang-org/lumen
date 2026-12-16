# Spec 501: Buffer.readInt32LE and Buffer.readFloatLE

## Goal

Read a little-endian 32-bit integer or 32-bit float out of a `Buffer` at a
byte offset.

```ts
const b = Buffer.from(fs.readFileSync("model.bin"));
const dim = b.readInt32LE(0);     // int
const w = b.readFloatLE(28);      // number
```

A binary file format — a model checkpoint, an image header, a network packet —
is a run of fixed-width numbers. Without these, the only way to read one is
`b.at(i)` four times and reassembling the value by hand: shifts and ORs for the
integer, and for the float a hand-written IEEE 754 decoder. That is the program
being written around a hole in the standard library.

Found while writing tiny-llm (std-contrib `packages/tiny-llm`), which loads a llama2.c checkpoint:
a 28-byte header of seven `int32`s, then the weights as `float32`s.

## Semantics

- `buf.readInt32LE(offset: int): int` reads bytes `offset .. offset + 4` as a
  signed little-endian 32-bit integer.
- `buf.readFloatLE(offset: int): number` reads the same four bytes as an IEEE
  754 single-precision float and returns it widened to `number`, exactly (every
  `float32` is representable as a `float64`).

The names, argument and results are Node's.

Out of range — a negative offset, or fewer than four bytes left — returns `0`
from `readInt32LE` and `NaN` from `readFloatLE`. Node throws a `RangeError`
there. Lumen's existing `Buffer.at` already answers an out-of-range index with
`0` rather than throwing, and these follow it; `NaN` is the float answer
because it propagates, so a bad offset shows up in the result instead of
reading as a plausible zero weight.

The other widths and the big-endian variants (`readUInt8`, `readInt16LE`,
`readDoubleLE`, `readInt32BE`, ...) are not part of this slice. They are the
same shape and can be added when a program needs them.

## Success Criteria

- **SC-001**: `readInt32LE` reads positive and negative integers written by
  `Buffer.from(hex, "hex")`.
- **SC-002**: `readFloatLE` reads `1.5`, `-0.25` and a non-terminating
  fraction exactly as `float32` stores it.
- **SC-003**: Out of range is `0` / `NaN`, not a crash.
- **SC-004**: A missing offset is `E_ARG_COUNT`; a non-numeric one is
  `E_TYPE_MISMATCH`. A `number` offset truncates to an integer, as every
  integer-position argument does (spec 426).
