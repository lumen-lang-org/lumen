function square(i: int): int {
  return i * i;
}
const xs = [1.5, 2.5, 3.5];
const scale = 2.0;
const ys = Worker.map(10, (i: int) => xs[i % 3] * scale + i);
console.log(ys);
console.log(Worker.map(5, square));
console.log(Worker.map(0, square).length);
const names = Worker.map(4, (i: int) => "n" + i.toString());
console.log(names);
let total = 0;
const big = Worker.map(1000000, (i: int) => i % 7);
for (const v of big) total += v;
console.log(total);
const nested = Worker.map(3, (i: int) => Worker.map(4, (j: int) => j * i).length);
console.log(nested);
