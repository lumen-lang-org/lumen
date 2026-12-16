# 512: Worker.map, a parallel loop

## Problem

A Lumen program ran on one core. `Worker.run` (spec 059) starts a new thread
per call and hands back a `Promise`, which suits one long job, not a loop body
that runs thousands of times a second: tiny-llm does about 40 matrix
multiplies per generated token, each well under a millisecond. Starting a
thread costs about as much as the work it would take over.

llama.cpp, the reference for tiny-llm, splits each matrix multiply across
every core. That was most of the remaining gap between the two.

## API

```ts
Worker.map<T>(n: int, fn: (i: int) => T): T[]
```

Returns `[fn(0), fn(1), ..., fn(n - 1)]`, in index order, with the calls
spread over a pool of threads. It returns when every call has finished. It is
synchronous: no `Promise`, no `await`, no event loop.

- `n` is an `int`; a `number` is truncated as in every other integer position
  (spec 426). `n <= 0` returns an empty array.
- `fn` takes one integer parameter and returns `int`, `number`, `boolean` or
  `string`. Any other parameter or return type is E_TYPE_MISMATCH.
- `fn` is an arrow function or a top-level function. A function value held in
  a variable is E_WORKER_CAPTURE: its captures are not visible at the call.

## What a callback may capture

An arrow copies each captured binding when it is created (by value), so later
reassignment of the outer variable is never seen. What can still go wrong is
the thing a captured value points at: if another thread can change it while
the callbacks read it, the result is a data race.

A capture is allowed when its type is read-only for its whole life:

- `int`, `number`, `boolean`, `string`, string and int literal unions, enums;
- Lumen arrays of those, at any depth (arrays are immutable);
- `Float32Array` (read-only, spec 507);
- tuples and optionals made of the above.

Anything else is E_WORKER_CAPTURE, with the captured name in the message:
records, class instances (and `this`), `Map`, `Set`, `Buffer`, streams,
sockets, and function values.

Not checked: a top-level function called from the callback can still change
module-level state. `Map` and `Set` detect a write that overlaps another
access and stop the program (spec 492); other module-level state does not.

## Errors in a callback

A `throw` that escapes a callback ends the program with the uncaught-error
report, the same as a `throw` escaping an `Array.map` callback today. A
runtime error (an index out of bounds) is reported with its source location
from whichever thread hit it.

## Runtime

- Helper threads are started on the first call, one fewer than the CPU count
  (the calling thread is the last worker), and live until the program exits.
  Each registers with the collector once.
- `LUMEN_THREADS=k` sets the total number of threads, the caller included.
  `LUMEN_THREADS=1` runs every call on the calling thread.
- Each call puts a job on the collected heap and wakes the helpers. Items are
  handed out in chunks of `n / (threads * 8)` (at least 1) from an atomic
  counter. Between calls, a helper spins for a short while, then sleeps on a
  futex.
- The caller runs the first chunk alone and times it. If the whole job is
  estimated at under 10 microseconds, it finishes on the calling thread and
  the helpers are not woken: waking them would cost more than the job.
  tiny-llm's 260K model (64-float rows) was slower on 4 threads than on 1
  before this check, and runs the same on both after it.
- A call returns once every item is done. Completion is counted in items, not
  in helpers, so the caller never waits for a helper that has not woken up:
  it takes the remaining chunks itself. A helper that wakes late finds no work
  left and goes back to waiting.
- For the same reason, a call made from inside a callback, or from two
  threads at once, cannot deadlock: each caller can finish its own job alone.
  The newest job gets the helpers.
- Results go in a pointer-free array when `T` is a number or a boolean
  (spec 509).

## Measured

tiny-llm (std-contrib `packages/tiny-llm`), 128 tokens, median of 7 runs, 4 cores:

| Model | `LUMEN_THREADS=1` | 4 threads |
| --- | --- | --- |
| stories15M | 434 ms (295 tok/s) | 256 ms (500 tok/s) |
| stories260K | 45 ms | 45 ms |

The 15M model does not scale further because attention, normalization and the
per-step arrays still run on one thread.

## Conformance

- `map.ts`: closures over numbers and arrays, a top-level function, `n = 0`,
  string results, a million items, and a nested call. The output is the same
  with `LUMEN_THREADS=1`.
- `dot-rows.ts`: one `Math.dot` per matrix row, compared with a serial loop.
- Diagnostics: capturing a `Map`, capturing a class instance, passing a
  function variable, and a callback whose parameter is a `string`.
