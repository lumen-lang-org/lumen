# Lumen benchmark suite

Seven small programs, each aimed at one part of the compiler or runtime. Run
them with:

```sh
sh bench/suite/run.sh                  # all, median of 5 runs each
RUNS=9 sh bench/suite/run.sh fib dot   # some, more runs
LUMEN_THREADS=1 sh bench/suite/run.sh parallel
LUMEN=./zig-out/bin/lumen sh bench/suite/run.sh   # a particular compiler
```

Each program is compiled with `--release-fast` and prints a result line; the
runner checks it against `expected.txt` and prints `WRONG` on a mismatch.
Times are wall clock for the whole process. `dot` and `parallel` also print
the time of their inner loop on stderr.

| Benchmark | What it measures |
| --- | --- |
| `array-build` | `xs = [...xs, v]` five million times (spec 365), then a `for...of` sum |
| `dot` | The same dot products as a plain loop over `number[]` and as `Math.dot` over `Float32Array` (spec 508) |
| `fib` | Function calls: recursive `fib(35)` |
| `map-set` | `Map` and `Set` with 200,000 keys (spec 510) |
| `objects` | Five million short-lived class instances, so allocation and collection |
| `parallel` | A 1024 x 4096 matrix times a vector, 200 times, rows split with `Worker.map` (spec 512) |
| `string-build` | `s = s + t` a million times, then indexing every character |

## Results

4 cores with AVX-512, median of 5 runs. "Before" is the compiler as it was
before specs 507-513; it has no `Float32Array`, `Math.dot` or `Worker.map`,
so `dot` and `parallel` do not build there.

| Benchmark | Before | After |
| --- | --- | --- |
| `array-build` | 103 ms | 68 ms |
| `dot` | - | 66 ms (loop 57 ms, `Math.dot` 4 ms) |
| `fib` | 35 ms | 41 ms |
| `map-set` | 135,557 ms | 168 ms |
| `objects` | 382 ms | 281 ms |
| `parallel` | - | 109 ms (inner loop 38 ms; 124 ms with `LUMEN_THREADS=1`) |
| `string-build` | 145 ms | 111 ms |

`fib` does not allocate and nothing here changed it; the difference between
35 and 41 ms is run-to-run noise on a shared machine. "Before" ran one time
each.

`array-build`, `objects` and `string-build` are faster because the collector
no longer scans memory that cannot hold pointers (spec 509). `map-set` was
quadratic: every lookup scanned all keys.

`parallel` is limited by memory bandwidth, not by cores: the 16 MB matrix does
not fit in cache, so 4 threads give 3.3 times one thread, not 4.
