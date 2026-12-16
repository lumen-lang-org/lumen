# Spec 503: a ternary of `T | null` and `T` is `T | null`

## Problem

```ts
const steps = args.length > 2 ? parseInt(args[2]) : 256;
// error: type mismatch: expected `i32 | null`, got `i32`
```

One branch is `int | null` (`parseInt` returns `null` for text that is not a
number), the other a plain `int`. Every `int` is an `int | null`, so the
expression has a type that holds both, and it is that one. The checker
instead required the two branch types to be identical, apart from the bare
`null` branch spec 303 handles, and reported a mismatch whichever way round
the branches were.

## Change

When one branch is `T | null` and the other is `T`, the ternary is typed
`T | null`. The emitter already casts both branches to the ternary's result
type for the spec 303 case, and the same path wraps the plain branch here.

The result is still optional, so using it as a plain value still needs `??`,
a null check, or `!`, exactly as for any other `T | null`:

```ts
const steps = (args.length > 2 ? parseInt(args[2]) : 256) ?? 256;
```

## Success Criteria

- **SC-001**: `n > 2 ? parseInt("5") : 256` compiles and gives `5`.
- **SC-002**: The reverse order, `n > 2 ? 256 : parseInt("5")`, compiles.
- **SC-003**: A user function returning `int | null` in one branch and an
  `int` literal in the other compiles.
