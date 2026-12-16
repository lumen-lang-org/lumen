# Spec 506: `fs.readFileSync` reads files larger than 16 MiB

## Problem

`fs.readFileSync` refused any file over 16 MiB with `cannot read '<path>':
StreamTooLong`. Node reads files up to about 2 GiB.

The limit was not a decision about programs. It is the limit the compiler uses
to read a *source* file (`readFileAlloc(..., .limited(16 * 1024 * 1024))`),
and it was carried into the runtime with that code; spec 492 rewrote the read
loop and kept "the same 16 MiB limit the old code enforced".

Found while benchmarking tiny-llm (std-contrib `packages/tiny-llm`) with the 15M-parameter
TinyStories model, a 60 MB checkpoint.

## Change

The limit is now `2^31 - 1` bytes, the largest length a Lumen string can
report: `.length` is an `int` (32-bit). A larger file still throws
`StreamTooLong`, which is honest, rather than producing a string whose length
cannot be represented. Running out of memory is reported as before.

The 16 MiB limits on capturing a child process's stdout and stderr
(`child_process.spawnSync`) are a separate question and are unchanged.

## Success Criteria

- **SC-001**: A 20 MiB file written with `fs.writeFileSync` reads back whole:
  same length, same first and last bytes.
- **SC-002**: Small files read exactly as before.
