# tiny-llm

A small Llama-style language model in about 350 lines of Lumen. It loads a
checkpoint, runs the transformer one token at a time, and writes the story it
generates.

```sh
sh fetch-model.sh                     # 1 MB of weights, checked by sha256
lumen compile --release-fast llm.ts
./llm "Once upon a time" 200          # prompt, tokens, temperature (default 0)
./llm "Tom and Sam" 200 0.9

sh fetch-model.sh 15M                 # the 15M-parameter model, 60 MB
./llm "Once upon a time" 200 0 stories15M.bin tokenizer.bin
```

```text
Once upon a time, there was a little girl named Lily. She loved to play
outside in the park. One day, she saw a big, red ball. She wanted to play
with it, but it was too high.
100 tokens in 32 ms
```

The model is Andrej Karpathy's 260K-parameter TinyStories checkpoint in the
llama2.c format (MIT): 5 layers, 8 query heads sharing 4 key/value heads, a
512-token vocabulary. It writes children's stories and not much else, and
that is the point: it is small enough that the whole program fits in your
head.

## What is in it

| Part | Function | What it does |
| --- | --- | --- |
| Loading | `readConfig`, `readWeights` | A 28-byte header of seven `int32`s read with `Buffer.readInt32LE`, then each weight matrix as a `Float32Array` straight from the bytes |
| Tokenizer | `encode`, `decode` | Byte-pair encoding: start from characters, keep merging the pair the vocabulary scores highest |
| Normalization | `rmsnorm` | Scale the vector to unit root-mean-square, then by learned weights |
| Position | `rope` | Rotary embeddings: rotate each pair of values by an angle that depends on the position |
| Attention | `attention` | Each query head scores every earlier position's key, softmaxes, and mixes their values. Heads share key/value heads in pairs (grouped-query attention) |
| Feed-forward | `swiglu` | `silu(W1 x) * (W3 x)`, then `W2` |
| Sampling | `sample` | Argmax at temperature 0; otherwise draw from `softmax(logits / T)` |

## Written for immutable arrays

Lumen arrays are immutable: there is no `x[i] = v`. So nothing here updates a
vector in place. Every step builds its result:

```ts
let out: number[] = [];
for (let i = 0; i < d; i++) {
  // ... dot product into s
  out = [...out, s];
}
```

The compiler recognizes `out = [...out, v]` on a local and turns it into an
append to a growable list (spec 365), so this costs what a push would. The
key/value cache is the same idea: one flat list for the run, extended once per
layer per token, with entry `(position, layer)` at a computed offset.

## Fast where it matters

The weights are `Float32Array`s, and `matmul` multiplies each row with
`Math.dot`:

```ts
const xf = Float32Array.from(x);
for (let i = 0; i < d; i++) {
  const row = base + i * n;
  out = [...out, Math.dot(w.subarray(row, row + n), xf)];
}
```

`Math.dot` adds in single precision with vector instructions, in whatever
order is fastest. A plain `for` loop cannot do that: JavaScript fixes the order
of the additions, and changing it changes the last digits. So the program asks
for it by name, in one place, and everything else (attention, normalization,
sampling) is ordinary `number` arithmetic with JavaScript's results.

Against llama.cpp on the same machine, one thread, generating 128 tokens:

| Model | Lumen, strict loops | Lumen, `Math.dot` | llama.cpp |
| --- | --- | --- | --- |
| stories15M (60 MB) | 41 tok/s | ~234 tok/s | 352 tok/s |
| stories260K (1 MB) | ~2,950 tok/s | ~3,760 tok/s | ~5,560 tok/s |

The matrix multiplies run at the speed of the vector unit; most of what is left
is attention, which stays strict, and garbage collection.

## Checked against a reference

The output was compared byte for byte with an independent Python
implementation of the same forward pass, on ASCII prompts and on prompts with
`é`, curly quotes, an em dash and an ellipsis. All matched at temperature 0,
with `Math.dot`'s reordered sums as well as with the strict loops.

On the same machine, generating 345 tokens takes 0.21 s here and 12.7 s in
that Python version, which is plain Python with no NumPy. It shows that
compiled loops beat interpreted ones. It is not a comparison with NumPy or
llama.cpp, which were not measured.

## What it took from the compiler

Writing this found eight gaps, each fixed in the compiler rather than worked
around here:

- spec 501: `Buffer.readInt32LE` and `Buffer.readFloatLE`, to read the
  checkpoint.
- spec 502: `for...of` over a string now yields characters, not bytes. The
  tokenizer looks up `"é"` as one character.
- spec 503: `cond ? parseInt(s) : 256` is `int | null`, not a type error.
- spec 504: `Math.pow(10000.0, k)` with an integer `k` is accepted.
- spec 505: a list built inside a loop body (`let scores = []` in the
  per-head loop) is appended to, not copied on every step. Generation time
  had been growing with the cube of the length instead of the square; 345
  tokens went from 1972 ms to 210 ms.
- spec 506: `fs.readFileSync` reads files over 16 MiB, so the 60 MB model
  loads.
- spec 507: `Float32Array`, so weights are stored as the file stores them.
- spec 508: `Math.dot`, the vectorized dot product.
