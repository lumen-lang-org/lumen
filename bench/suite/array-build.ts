// Building a number[] one element at a time, then reading it back.
let xs: number[] = [];
for (let i = 0; i < 5000000; i++) xs = [...xs, i * 0.5];
let sum = 0.0;
for (const x of xs) sum += x;
console.log(xs.length, sum);
