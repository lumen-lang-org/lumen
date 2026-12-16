function maybe(x: int): int | null {
  return x > 0 ? x : null;
}
const n: int = 3;
const a = n > 2 ? parseInt("5") : 256;
const b = n > 5 ? parseInt("5") : 256;
const c = n > 2 ? 7 : maybe(n);
const d = n > 2 ? maybe(-1) : 7;
console.log(a ?? -1, b ?? -1, c ?? -1, d ?? -1);
