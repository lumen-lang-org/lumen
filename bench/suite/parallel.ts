// Worker.map: a 1024 x 4096 matrix times a vector, one dot product per row,
// 200 times. Run with LUMEN_THREADS=1 to compare with one core.
const rows = 1024;
const cols = 4096;
let flat: number[] = [];
for (let i = 0; i < rows * cols; i++) flat = [...flat, (i % 31) * 0.0625];
const w = Float32Array.from(flat);
let xs: number[] = [];
for (let j = 0; j < cols; j++) xs = [...xs, (j % 5) * 0.5];
const x = Float32Array.from(xs);
const t0 = process.hrtime();
let total = 0.0;
for (let k = 0; k < 200; k++) {
  const out = Worker.map(rows, (r: int) => Math.dot(w.subarray(r * cols, r * cols + cols), x));
  for (const v of out) total += v;
}
const t1 = process.hrtime();
console.log(total);
console.error("matvec x200", (t1 - t0) / 1000000, "ms");
