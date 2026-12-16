function f(k: string): int {
  let t = 0;
  switch (k) {
    case "a": {
      t = 1;
      break;
    }
    default:
      t = 2;
  }
  return t;
}
console.log(f("a"), f("b"));
