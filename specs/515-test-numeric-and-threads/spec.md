# 515: `toBe` across int and number; threads under `lumen test`

Two gaps found while turning tiny-llm into a std-contrib package with `test`
blocks.

## 1. `expect(x).toBe(11)` with `x: number`

The matcher required both operands to have the same type, so a `number`
compared with an integer literal was E_TYPE_MISMATCH. In TypeScript every
numeric value is a `number`; `expect(0.5 * 8).toBe(4)` is ordinary test code.

When one operand is an integer and the other a `number`, both now widen to
`number` before the comparison, the same rule as `Math.pow` (spec 504) and
`Math.max`/`min` (spec 403). Other mismatched pairs are still E_TYPE_MISMATCH.

## 2. `Worker.map` (and any helper thread) under `lumen test`

A compiled program's `main` calls `GC_init()` and
`GC_allow_register_threads()` before user code runs. A `lumen test` binary
has no `main` of ours, so neither was called, and the first helper thread
that registered with the collector aborted the run: "Threads explicit
registering is not previously enabled".

The runtime has a `__gcAllowThreads()` that does both (and nothing without the
collector). The `Worker.map` pool calls it once, before it starts its helper
threads. Both Boehm calls are safe to repeat.

## Conformance

- `numeric-tobe.ts`: `toBe` between a `number` and an integer, both ways.
- `worker-map-in-test.ts`: a test that calls `Worker.map`.
