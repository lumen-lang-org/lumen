// Pointer-free memory (numbers, bytes, floats) is not scanned by the
// collector; memory that holds pointers (string[], objects) still is. This
// churns enough garbage to force many collections while a string[] and an
// object array are being built, then checks nothing they point at was freed.
class Pair {
  name: string;
  n: number;
  constructor(name: string, n: number) {
    this.name = name;
    this.n = n;
  }
}

let names: string[] = [];
let pairs: Pair[] = [];
let nums: number[] = [];
let text = "";
for (let i = 0; i < 20000; i++) {
  let junk: number[] = [];
  for (let j = 0; j < 64; j++) {
    junk = [...junk, j * i];
  }
  const s = "item-" + i.toString();
  names = [...names, s];
  pairs = [...pairs, new Pair(s, i)];
  nums = [...nums, junk[63]];
  if (i % 1000 === 0) text = text + s + ",";
}

let ok = true;
for (let i = 0; i < names.length; i++) {
  if (names[i] !== "item-" + i.toString()) ok = false;
  if (pairs[i].name !== names[i] || pairs[i].n !== i) ok = false;
  if (nums[i] !== 63 * i) ok = false;
}
console.log(names.length, pairs.length, nums.length, ok);
console.log(text);
const f = Float32Array.from([1, 2, 3]);
console.log(Math.dot(f, f));
