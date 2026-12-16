# 514: User functions get their own namespace in the generated Zig

## Problem

The generated runtime lives in the same Zig file as the user's program, and
its helpers use ordinary names for parameters and locals: `a`, `p`, `len`,
`f`, `cb`, `run`, and many more. Zig rejects a local or parameter that
shadows a file-level declaration. So a user's top-level `function len()` or
`function a()` broke the build with "function parameter shadows declaration
of 'len'", reported as a likely compiler bug.

`safeGlobalName` renamed a function only when its name was on a list of
collisions found so far (`main`, `std`, `cb`, `data`, `run`, ...). That list
had to grow every time a runtime helper chose a new local name, and nobody
writing a helper could know which names a program would use.

## Behaviour

Every user top-level function is emitted as `__lumen_user_<name>`, its
declaration and every reference to it (direct calls, function values, calls
from class bodies, generic specializations, the wasm reactor's exported
wrappers). Names the compiler generates itself start with `__` and are left
alone. Runtime helpers never declare `__lumen_user_` names, so the two cannot
meet.

User-visible names do not change: stack traces, diagnostics and the wasm
reactor's export names (`__lumen_call_<name>`) use the source name.

## Conformance

`ordinary-names.ts` declares top-level functions named `a`, `p`, `len`, `f`
and `cb`, uses one as a function value and passes one to `Array.map`. It
failed to build before.
