let parts: string[] = [];
for (const ch of "café 🚀!") {
  if (ch == " ") continue;
  parts = [...parts, ch];
}
console.log(parts.length, parts.join("|"));
let n = 0;
for (const ch of "abc") {
  n++;
  if (ch == "b") break;
}
console.log(n);
for (const ch of "") console.log("never", ch);
let lens: int[] = [];
for (const ch of "x" + String.fromCharCode(0xC3)) lens = [...lens, ch.length];
console.log(lens.join(","));
