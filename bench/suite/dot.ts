// The same dot products two ways: a plain loop over number[], and Math.dot
// over Float32Array, which may reorder the additions to use SIMD.
const n = 4096;
let a: number[] = [];
let b: number[] = [];
for (let i = 0; i < n; i++) {
  a = [...a, (i % 13) * 0.125];
  b = [...b, (i % 7) * 0.25];
}
const t0 = process.hrtime();
let s1 = 0.0;
for (let r = 0; r < 20000; r++) {
  let s = 0.0;
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  s1 += s;
}
const t1 = process.hrtime();
const fa = Float32Array.from(a);
const fb = Float32Array.from(b);
let s2 = 0.0;
for (let r = 0; r < 20000; r++) s2 += Math.dot(fa, fb);
const t2 = process.hrtime();
console.log(s1, s2);
console.error("loop", (t1 - t0) / 1000000, "ms, Math.dot", (t2 - t1) / 1000000, "ms");
