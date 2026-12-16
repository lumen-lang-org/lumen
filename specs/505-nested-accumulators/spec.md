# Spec 505: builders declared inside a loop body are accumulators too

## Problem

Spec 365 turns `let a: T[] = []` that is only ever extended by
`a = [...a, x]` into a growable list, so each append is amortized O(1)
instead of a copy of the whole array. The string builder does the same for
`s = s + x`.

`markAccumulators` only looked at the declarations at the top level of a
function body. For a nested `for`, `while`, `if`, `try` or block body it only
searched for nested function declarations. So a builder declared inside a
loop, the usual place for one, was never considered, and every append copied
the list:

```ts
for (let h = 0; h < heads; h++) {
  let scores: number[] = [];
  for (let t = 0; t <= pos; t++) scores = [...scores, dot(q, k, t)];
  ...
}
```

That loop is O(pos^2) per head instead of O(pos). Found in
tiny-llm (std-contrib `packages/tiny-llm`), where attention builds its scores this way: generation
time grew with the cube of the sequence length instead of the square.

## Change

`lumen_opt.zig`: `accRecurseFns` runs `markAccumulators` on each nested
statement body (loop, `if`, `try`/`catch`/`finally`, `defer`, block), with the
enclosing function's parameters. A `let` is block-scoped, so a builder
declared in a body has every use inside that body, and spec 365's checks —
declared once, not a parameter, only extended by the append shape, not
captured — apply to it unchanged. A builder that fails them stays a plain
array, as before.

The emitted list is declared where the `let` is, so a builder in a loop body
starts empty on every iteration, exactly as the array did.

`switch` case bodies are still not visited (they were not before either).

## Verified

- `examples/valid/nested.ts`: builders in a `for`, nested `for`, `while` with
  `break`/`continue`, `if`, a `for...of` string builder, a builder captured by
  a closure, and an inner builder shadowing an outer one of the same name.
  Output is the same as before the change.
- Its last loop builds 2000 lists of 2000 elements: 7.3 s before, 0.045 s
  after (`--release-fast`).
- tiny-llm (std-contrib `packages/tiny-llm`), 345 tokens: 1972 ms before, 210 ms after, output
  unchanged byte for byte.
