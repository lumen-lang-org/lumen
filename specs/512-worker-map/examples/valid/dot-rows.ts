// The use it was built for: one dot product per matrix row, rows in parallel.
const rows = 64;
const cols = 256;
let flat: number[] = [];
for (let i = 0; i < rows * cols; i++) flat = [...flat, (i % 17) * 0.25];
const w = Float32Array.from(flat);
let xs: number[] = [];
for (let j = 0; j < cols; j++) xs = [...xs, 1.0];
const x = Float32Array.from(xs);
const out = Worker.map(rows, (r: int) => Math.dot(w.subarray(r * cols, r * cols + cols), x));
let serial: number[] = [];
for (let r = 0; r < rows; r++) serial = [...serial, Math.dot(w.subarray(r * cols, r * cols + cols), x)];
let same = true;
for (let r = 0; r < rows; r++) if (out[r] !== serial[r]) same = false;
console.log(out.length, out[0], out[1], same);
