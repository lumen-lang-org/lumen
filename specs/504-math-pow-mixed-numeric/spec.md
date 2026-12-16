# Spec 504: `Math.pow` accepts mixed integer and float arguments

## Problem

```ts
const i: int = 4;
Math.pow(10000.0, i);   // error: type mismatch [E_TYPE_MISMATCH]
Math.pow(2, 0.5);       // error
```

`Math.pow` required both arguments to have the same numeric type. Its comment
gave the reason: it copied the rule `Math.max`/`Math.min` had at the time.
Spec 403 then fixed `max`/`min` to accept mixed integer and float arguments,
because in JavaScript every numeric argument is `number`. `pow` kept the old
rule.

Found while writing tiny-llm (std-contrib `packages/tiny-llm`): rotary position embeddings compute
`Math.pow(10000.0, k)` with `k` an integer-valued expression.

## Change

Both arguments must still be numeric. If their types differ, both widen to
`number` (`f64`), the same integer-to-float widening as everywhere else. If
they are the same, nothing changes: two integers are still converted to
`f64` by the emitter, and two floats pass straight through. The result is
`number`, as before.

## Success Criteria

- **SC-001**: `Math.pow(2, i)`, `Math.pow(2.0, i)` and `Math.pow(i, 0.5)`
  with `i: int` compile and give `8`, `8`, `1.7320508075688772` for `i = 3`.
- **SC-002**: `Math.pow(2, 10)` is still `1024`.
- **SC-003**: An `i64` exponent with a float base widens too.
- **SC-004**: A non-numeric argument is still `E_TYPE_MISMATCH`.
