const a = Float32Array.from([1, 2, 3]);
const b = Float32Array.from([4, 5, 6]);
console.log(Math.dot(a, b));
console.log(Math.dot(a, Float32Array.from([1, 2])));
console.log(Math.dot(new Float32Array(0), new Float32Array(0)));
let xs: number[] = [];
let ys: number[] = [];
for (let i = 0; i < 1000; i++) { xs = [...xs, i * 0.5]; ys = [...ys, 2.0]; }
console.log(Math.dot(Float32Array.from(xs), Float32Array.from(ys)));
const big = Float32Array.from(xs);
console.log(Math.dot(big.subarray(10, 20), big.subarray(0, 10)));
