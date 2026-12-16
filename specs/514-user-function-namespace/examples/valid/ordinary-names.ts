function a(n: int): int { return n + 1; }
function p(n: int): int { return n + 2; }
function len(n: int): int { return n; }
function f(n: int): int { return n * 2; }
function cb(n: int): int { return n - 1; }
const g = a;
console.log(a(1), p(1), len(3), f(4), cb(5), g(7), [1, 2].map(f), ["x"].length);
