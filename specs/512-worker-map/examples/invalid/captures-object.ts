class Counter {
  n: int = 0;
}
const c = new Counter();
console.log(Worker.map(4, (i: int) => c.n + i));
