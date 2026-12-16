// A list built inside a switch case is appended to in place.
function build(kind: string, n: int): number {
  let total = 0.0;
  switch (kind) {
    case "squares": {
      let xs: number[] = [];
      for (let i = 0; i < n; i++) xs = [...xs, i * 0.5];
      for (const x of xs) total += x;
      break;
    }
    default: {
      let s = "";
      for (let i = 0; i < n; i++) s = s + "ab";
      total = s.length;
    }
  }
  return total;
}
const t0 = process.hrtime();
console.log(build("squares", 200000), build("other", 200000));
const ms = (process.hrtime() - t0) / 1000000;
console.log(ms < 2000);
