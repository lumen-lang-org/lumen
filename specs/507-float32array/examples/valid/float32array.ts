const a = Float32Array.from([1.5, 0.1, -2.0, 4.0]);
console.log(a.length, a[0], a[1], a[2] + a[3]);
const z = new Float32Array(3);
console.log(z.length, z[2]);
const ints = Float32Array.from([1, 2, 3]);
console.log(ints[2] * 2);
const b = Buffer.from("0000c03fcdcccc3d000080be", "hex");
const f = new Float32Array(b, 4, 2);
console.log(f.length, f[0], f[1]);
console.log(new Float32Array(b, 2, 1).length, new Float32Array(b, 8, 5).length);
const s = a.subarray(1, 3);
console.log(s.length, s[0], s[1]);
const t = a.subarray(-2);
console.log(t.length, t[0], a.subarray(3, 1).length);
function total(x: Float32Array): number {
  let sum = 0.0;
  for (let i = 0; i < x.length; i++) sum += x[i];
  return sum;
}
console.log(total(a));
