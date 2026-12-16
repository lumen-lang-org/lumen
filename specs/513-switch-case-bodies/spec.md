# 513: Switch case bodies: accumulators and braced breaks

Two gaps in how a `switch` case body is compiled, found while looking for
loops that allocate on every step.

## 1. Lists and strings built inside a case are appended to

Spec 365 turns `xs = [...xs, v]` and `s = s + t` on a local into an append to
a growable buffer, and spec 505 extended that to locals declared in nested
loop, `if`, `try`, `defer` and block bodies. Case bodies of a `switch` were
not visited. A list built inside a case was copied whole on every step, so
building n elements cost n^2 / 2 element copies.

`accumulate-in-case.ts` builds a 200,000-element `number[]` in one case and a
400,000-byte string in the default case:

| Build | Time |
| --- | --- |
| Before | 83 s |
| After | 16 ms |

The optimizer's accumulator pass (`accRecurseFns` in `src/lumen_opt.zig`) now
visits every case body and the default body, exactly as it visits the other
nested bodies.

## 2. `break` inside a braced case body

```ts
switch (k) {
  case "a": {
    t = 1;
    break;
  }
  default:
    t = 2;
}
```

A switch lowers to a labeled block with `if`/`else` branches, and a `break`
that targets the switch becomes `break :label`. The label is emitted only when
some case breaks, and the check that decides this (`bodyHasSwitchBreak`)
looked through `if`, `try` and `defer` bodies but not through a `{ }` block.
So the label was left out, the `break` was emitted bare, and the backend
rejected it: "break expression outside loop". Braced case bodies are the
usual style when a case declares its own `const`, so this was common.

The check now descends into blocks. It still does not descend into nested
loops or switches, whose own `break` binds to them.

## Conformance

- `accumulate-in-case.ts`: prints both results and whether the whole run took
  under 2 seconds (it printed `false` before, after 83 s).
- `break-in-braced-case.ts`: prints `1 2`.
