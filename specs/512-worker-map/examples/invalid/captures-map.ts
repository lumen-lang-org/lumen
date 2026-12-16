const m = new Map<string, int>();
m.set("a", 1);
const r = Worker.map(3, (i: int) => m.size + i);
console.log(r);
