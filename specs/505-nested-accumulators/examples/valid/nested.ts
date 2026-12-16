// A list built inside a loop body starts empty on every iteration.
let rows: string[] = [];
for (let i = 1; i <= 3; i++) {
  let row: int[] = [];
  for (let j = 0; j < i; j++) row = [...row, j];
  rows = [...rows, row.join(",")];
}
console.log(rows.join(" | "));

// Inside an if, a while, and a string builder in a for-of.
const n: int = 4;
if (n > 2) {
  let evens: int[] = [];
  let k = 0;
  while (k < 10) {
    k++;
    if (k % 2 == 1) continue;
    if (k > 8) break;
    evens = [...evens, k];
  }
  console.log(evens.length, evens.join(" "));
}
for (const word of ["ab", "cd"]) {
  let s = "";
  for (const ch of word) s = s + ch + ch;
  console.log(s);
}

// Captured by a closure: still correct (the builder is left as a plain array).
for (let r = 0; r < 2; r++) {
  let xs: int[] = [];
  xs = [...xs, r];
  xs = [...xs, r + 10];
  const sum = (): int => xs[0] + xs[1];
  console.log(sum());
}

// Shadowing an outer builder of the same name.
let acc: int[] = [];
for (let i = 0; i < 2; i++) {
  let inner: int[] = [];
  {
    let acc: int[] = [];
    acc = [...acc, i * 100];
    inner = [...inner, ...acc];
  }
  acc = [...acc, inner[0]];
}
console.log(acc.join(","));

// Many builders, each in a loop body: 2000 lists of 2000 elements.
let total = 0;
for (let i = 0; i < 2000; i++) {
  let xs: int[] = [];
  for (let j = 0; j < 2000; j++) xs = [...xs, j];
  total += xs[xs.length - 1];
}
console.log(total);
