# 511: Binary cache and stripped release builds

## Problem

`lumen compile hello.ts` took 13 to 14 seconds, and compiling the same file a
second time took just as long. Two causes:

- Zig does not reuse its own build cache when it is told where to write the
  output (`-femit-bin=<path>`), which is how `lumen` calls it. Every compile
  went through LLVM again, even when the generated Zig was byte for byte the
  same as last time.
- Release builds carried full DWARF debug info. Generating it was about half
  the backend's time, and 90% of the binary: hello world was 3.4 MB.

Nothing reads that debug info. A runtime error in a Lumen program is reported
by the program's own panic handler (`__lumenPanic`), from the line, column and
call stack the generated code records as it runs, not from DWARF.

## Behaviour

### Binary cache

- After a successful build, `lumen` copies the binary to
  `$XDG_CACHE_HOME/lumen/bin/<key>`, or `$HOME/.cache/lumen/bin/<key>` when
  `XDG_CACHE_HOME` is not set.
- The key is a SHA-256 of: the generated Zig source, every backend argument
  except the output path (so the mode, target, `-static`, linked libraries and
  library paths), the output of `zig version`, and the libxev patch revision.
- Before calling the backend, `lumen` looks the key up. On a match it copies
  the cached binary to the output path and prints
  `compiled <file> -> <exe> (cached)`.
- If `zig version` cannot be run, nothing is cached. If the cache directory
  cannot be written, the build still succeeds.
- Copies are atomic (write to a temporary file, then rename), so two builds
  of the same program at the same time do not see a half-written binary.
- `LUMEN_NO_CACHE=1` turns the cache off.
- `lumen test` is not cached: it runs `zig test`, whose result is the test
  output, not a binary.

What the key does not cover: the contents of system libraries named with
`--link` or `// @link`. A program relinked against a changed system library
needs `LUMEN_NO_CACHE=1` once.

### Stripped release builds

- `lumen compile` and `lumen run` pass `-fstrip` in ReleaseSafe and
  ReleaseFast. Debug-mode builds (used internally for decorator modules) and
  wasm builds are unchanged.
- `LUMEN_DEBUG_INFO=1` keeps debug info, for a debugger or a profiler.
- Runtime errors read exactly as before: file, line, column, the source line
  with a caret, and the Lumen call stack.

## Measured

Same machine, 4 cores, with other work running:

| Program | Before | After, first build | After, unchanged |
| --- | --- | --- | --- |
| hello world | 13.4 s | 4.8 s | 0.02 s |
| std-contrib packages/tiny-llm (`--release-fast`) | 19.8 s | 6.1 s | 0.02 s |

Hello world's binary went from 3.4 MB to 291 KB.

## Verification

```sh
lumen compile hello.ts        # full build, stores the binary
rm hello && lumen compile hello.ts   # prints "(cached)"
echo 'console.log("changed");' > hello.ts
lumen compile hello.ts        # different source, full build
```

A runtime error (index out of bounds inside a function) still prints the
source location and the `at pick (...)` / `at <main> (...)` frames from a
stripped binary.
