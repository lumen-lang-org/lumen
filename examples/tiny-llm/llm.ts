// A tiny Llama-style language model, written in Lumen.
//
// It loads a checkpoint in the llama2.c format, runs the transformer forward
// pass one token at a time, and prints the text it generates.
//
//   sh fetch-model.sh
//   lumen run --release-fast llm.ts "Once upon a time" 200
//   (arguments: prompt, tokens, temperature, model file, tokenizer file)
//
// Lumen arrays are immutable, so nothing here writes into a vector in place.
// Every step builds its result with `out = [...out, v]`, which the compiler
// turns into an append on a growable list. The key/value cache is the same:
// one flat list per run, appended to once per layer per token.
//
// The weights are Float32Arrays read straight from the file, and every
// matrix row is multiplied with Math.dot, which adds in single precision in
// whatever order is fastest. Everything else is ordinary number arithmetic.

type Config = {
  dim: int;        // width of the residual stream
  hidden: int;     // width of the feed-forward layer
  layers: int;
  heads: int;      // query heads
  kvHeads: int;    // key/value heads (fewer than heads: grouped-query attention)
  vocab: int;
  seqLen: int;
  headSize: int;
  kvDim: int;
};

type Weights = {
  embed: Float32Array;   // vocab x dim, also the output classifier
  rmsAtt: Float32Array;  // layers x dim
  wq: Float32Array;      // layers x dim x dim
  wk: Float32Array;      // layers x kvDim x dim
  wv: Float32Array;      // layers x kvDim x dim
  wo: Float32Array;      // layers x dim x dim
  rmsFfn: Float32Array;  // layers x dim
  w1: Float32Array;      // layers x hidden x dim
  w2: Float32Array;      // layers x dim x hidden
  w3: Float32Array;      // layers x hidden x dim
  rmsFinal: Float32Array;
  cls: Float32Array;     // vocab x dim
};

type Tokenizer = {
  words: string[];
  scores: number[];
  ids: Map<string, int>;
};

// ---- loading -------------------------------------------------------------

function floats(b: Buffer, offset: int, n: int): Float32Array {
  return new Float32Array(b, offset, n);
}

function toNumbers(a: Float32Array): number[] {
  let out: number[] = [];
  for (let i = 0; i < a.length; i++) {
    out = [...out, a[i]];
  }
  return out;
}

function readConfig(b: Buffer): Config {
  const dim = b.readInt32LE(0);
  const heads = b.readInt32LE(12);
  const kvHeads = b.readInt32LE(16);
  const vocab = b.readInt32LE(20);
  const headSize = dim / heads;
  return {
    dim: dim,
    hidden: b.readInt32LE(4),
    layers: b.readInt32LE(8),
    heads: heads,
    kvHeads: kvHeads,
    vocab: vocab < 0 ? -vocab : vocab,
    seqLen: b.readInt32LE(24),
    headSize: headSize,
    kvDim: kvHeads * headSize,
  };
}

function readWeights(b: Buffer, c: Config): Weights {
  const shared = b.readInt32LE(20) > 0;
  const L = c.layers;
  let at = 28;
  const embed = floats(b, at, c.vocab * c.dim); at += c.vocab * c.dim * 4;
  const rmsAtt = floats(b, at, L * c.dim); at += L * c.dim * 4;
  const wq = floats(b, at, L * c.dim * c.dim); at += L * c.dim * c.dim * 4;
  const wk = floats(b, at, L * c.dim * c.kvDim); at += L * c.dim * c.kvDim * 4;
  const wv = floats(b, at, L * c.dim * c.kvDim); at += L * c.dim * c.kvDim * 4;
  const wo = floats(b, at, L * c.dim * c.dim); at += L * c.dim * c.dim * 4;
  const rmsFfn = floats(b, at, L * c.dim); at += L * c.dim * 4;
  const w1 = floats(b, at, L * c.hidden * c.dim); at += L * c.hidden * c.dim * 4;
  const w2 = floats(b, at, L * c.dim * c.hidden); at += L * c.dim * c.hidden * 4;
  const w3 = floats(b, at, L * c.hidden * c.dim); at += L * c.hidden * c.dim * 4;
  const rmsFinal = floats(b, at, c.dim); at += c.dim * 4;
  at += c.seqLen * c.headSize * 4; // legacy RoPE tables; computed below instead
  const cls = shared ? embed : floats(b, at, c.vocab * c.dim);
  return {
    embed: embed, rmsAtt: rmsAtt, wq: wq, wk: wk, wv: wv, wo: wo,
    rmsFfn: rmsFfn, w1: w1, w2: w2, w3: w3, rmsFinal: rmsFinal, cls: cls,
  };
}

function readTokenizer(path: string, vocab: int): Tokenizer {
  const b = Buffer.from(fs.readFileSync(path));
  let words: string[] = [];
  let scores: number[] = [];
  const ids = new Map<string, int>();
  let at = 4; // skip max_token_length
  for (let i = 0; i < vocab; i++) {
    const score = b.readFloatLE(at);
    const len = b.readInt32LE(at + 4);
    const word = b.slice(at + 8, at + 8 + len).toString("utf8");
    at += 8 + len;
    words = [...words, word];
    scores = [...scores, score];
    ids.set(word, i);
  }
  return { words: words, scores: scores, ids: ids };
}

// ---- the math --------------------------------------------------------------

// out[i] = sum_j w[base + i*n + j] * x[j], for i in 0..d
// The rows are independent, so Worker.map splits them across every core.
// LUMEN_THREADS=1 runs them on one.
function matmul(x: number[], w: Float32Array, base: int, n: int, d: int): number[] {
  const xf = Float32Array.from(x);
  return Worker.map(d, (i: int) => Math.dot(w.subarray(base + i * n, base + i * n + n), xf));
}

function rmsnorm(x: number[], w: Float32Array, base: int): number[] {
  let ss = 0.0;
  for (const v of x) {
    ss += v * v;
  }
  const scale = 1.0 / Math.sqrt(ss / x.length + 1e-5);
  let out: number[] = [];
  for (let i = 0; i < x.length; i++) {
    out = [...out, w[base + i] * x[i] * scale];
  }
  return out;
}

function add(a: number[], b: number[]): number[] {
  let out: number[] = [];
  for (let i = 0; i < a.length; i++) {
    out = [...out, a[i] + b[i]];
  }
  return out;
}

// Rotary position embedding: rotate each pair (v[i], v[i+1]) by an angle
// that grows with the position and shrinks with i.
function rope(v: number[], pos: int, headSize: int): number[] {
  const size: number = headSize; // so that (i % headSize) / size divides as floats
  let out: number[] = [];
  for (let i = 0; i < v.length; i += 2) {
    const freq = 1.0 / Math.pow(10000.0, (i % headSize) / size);
    const angle = pos * freq;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    out = [...out, v[i] * c - v[i + 1] * s, v[i] * s + v[i + 1] * c];
  }
  return out;
}

// SwiGLU: silu(a) * b, elementwise.
function swiglu(a: number[], b: number[]): number[] {
  let out: number[] = [];
  for (let i = 0; i < a.length; i++) {
    out = [...out, (a[i] / (1.0 + Math.exp(-a[i]))) * b[i]];
  }
  return out;
}

// Attention for every head at one layer. The caches hold, for each position
// so far, every layer's key (or value) vector: entry (t, l) starts at
// (t * layers + l) * kvDim.
function attention(c: Config, q: number[], keys: number[], values: number[], l: int, pos: int): number[] {
  const group = c.heads / c.kvHeads;
  const scale = 1.0 / Math.sqrt(c.headSize);
  let out: number[] = [];
  for (let h = 0; h < c.heads; h++) {
    const qo = h * c.headSize;
    const ko = (h / group) * c.headSize;
    let scores: number[] = [];
    let best = -1e30;
    for (let t = 0; t <= pos; t++) {
      const base = (t * c.layers + l) * c.kvDim + ko;
      let s = 0.0;
      for (let j = 0; j < c.headSize; j++) {
        s += q[qo + j] * keys[base + j];
      }
      s = s * scale;
      if (s > best) best = s;
      scores = [...scores, s];
    }
    let weights: number[] = [];
    let total = 0.0;
    for (const s of scores) {
      const e = Math.exp(s - best);
      total += e;
      weights = [...weights, e];
    }
    for (let j = 0; j < c.headSize; j++) {
      let acc = 0.0;
      for (let t = 0; t <= pos; t++) {
        acc += (weights[t] / total) * values[(t * c.layers + l) * c.kvDim + ko + j];
      }
      out = [...out, acc];
    }
  }
  return out;
}

function argmax(xs: number[]): int {
  let best = 0;
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] > xs[best]) best = i;
  }
  return best;
}

// Sample from softmax(logits / temperature).
function sample(logits: number[], temperature: number): int {
  if (temperature <= 0.0) return argmax(logits);
  const top = logits[argmax(logits)];
  let probs: number[] = [];
  let total = 0.0;
  for (const z of logits) {
    const e = Math.exp((z - top) / temperature);
    total += e;
    probs = [...probs, e];
  }
  const r = Math.random() * total;
  let cum = 0.0;
  for (let i = 0; i < probs.length; i++) {
    cum += probs[i];
    if (r < cum) return i;
  }
  return probs.length - 1;
}

// ---- text <-> tokens -------------------------------------------------------

// Byte-pair encoding: start from single characters, then keep merging the
// adjacent pair whose merge has the highest score in the vocabulary.
function encode(t: Tokenizer, text: string): int[] {
  let toks: int[] = [];
  if (text.length > 0) toks = [...toks, t.ids.get(" ") ?? 0];
  for (const ch of text) {
    const id = t.ids.get(ch);
    if (id != null) {
      toks = [...toks, id];
    } else {
      const bytes = Buffer.from(ch);
      for (let i = 0; i < bytes.length; i++) {
        toks = [...toks, bytes.at(i) + 3]; // byte fallback tokens start at 3
      }
    }
  }
  while (true) {
    let bestScore = -1e10;
    let bestAt = -1;
    let bestId = -1;
    for (let i = 0; i + 1 < toks.length; i++) {
      const id = t.ids.get(t.words[toks[i]] + t.words[toks[i + 1]]);
      if (id != null && t.scores[id] > bestScore) {
        bestScore = t.scores[id];
        bestAt = i;
        bestId = id;
      }
    }
    if (bestAt < 0) break;
    toks = [...toks.slice(0, bestAt), bestId, ...toks.slice(bestAt + 2)];
  }
  return [1, ...toks]; // 1 = beginning of sequence
}

function hexDigit(ch: string): int {
  return "0123456789ABCDEF".indexOf(ch.toUpperCase());
}

function decode(t: Tokenizer, prev: int, tok: int): string {
  let piece = t.words[tok];
  if (prev == 1 && piece.startsWith(" ")) piece = piece.slice(1);
  if (piece.length == 6 && piece.startsWith("<0x") && piece.endsWith(">")) {
    const byte = hexDigit(piece.slice(3, 4)) * 16 + hexDigit(piece.slice(4, 5));
    return String.fromCharCode(byte);
  }
  return piece;
}

// ---- generation ------------------------------------------------------------

function generate(c: Config, w: Weights, t: Tokenizer, prompt: string, steps: int, temperature: number): void {
  const promptToks = encode(t, prompt);
  const out = process.stdout();
  let keys: number[] = [];
  let values: number[] = [];
  let tok = promptToks[0];
  const limit = steps < c.seqLen ? steps : c.seqLen;
  const started = Date.now();
  let made = 0;
  for (let pos = 0; pos < limit; pos++) {
    let x = toNumbers(w.embed.subarray(tok * c.dim, (tok + 1) * c.dim));
    for (let l = 0; l < c.layers; l++) {
      const xb = rmsnorm(x, w.rmsAtt, l * c.dim);
      const q = rope(matmul(xb, w.wq, l * c.dim * c.dim, c.dim, c.dim), pos, c.headSize);
      const k = rope(matmul(xb, w.wk, l * c.dim * c.kvDim, c.dim, c.kvDim), pos, c.headSize);
      const v = matmul(xb, w.wv, l * c.dim * c.kvDim, c.dim, c.kvDim);
      keys = [...keys, ...k];
      values = [...values, ...v];
      const att = attention(c, q, keys, values, l, pos);
      x = add(x, matmul(att, w.wo, l * c.dim * c.dim, c.dim, c.dim));
      const xf = rmsnorm(x, w.rmsFfn, l * c.dim);
      const h1 = matmul(xf, w.w1, l * c.hidden * c.dim, c.dim, c.hidden);
      const h3 = matmul(xf, w.w3, l * c.hidden * c.dim, c.dim, c.hidden);
      x = add(x, matmul(swiglu(h1, h3), w.w2, l * c.dim * c.hidden, c.hidden, c.dim));
    }
    const logits = matmul(rmsnorm(x, w.rmsFinal, 0), w.cls, 0, c.dim, c.vocab);
    const next = pos + 1 < promptToks.length ? promptToks[pos + 1] : sample(logits, temperature);
    if (next == 1) break; // the model starts a new story: stop
    out.write(decode(t, tok, next));
    tok = next;
    made++;
  }
  out.write("\n");
  const ms = Date.now() - started;
  console.error(`${made} tokens in ${ms} ms`);
}

const args = process.argv;
const modelPath = args.length > 4 ? args[4] : "stories260K.bin";
const tokPath = args.length > 5 ? args[5] : "tok512.bin";
const prompt = args.length > 1 ? args[1] : "Once upon a time";
const steps = (args.length > 2 ? parseInt(args[2]) : 256) ?? 256;
const temperature = (args.length > 3 ? parseFloat(args[3]) : 0.0) ?? 0.0;

const model = Buffer.from(fs.readFileSync(modelPath));
const config = readConfig(model);
const weights = readWeights(model, config);
const tokenizer = readTokenizer(tokPath, config.vocab);
generate(config, weights, tokenizer, prompt, steps, temperature);
