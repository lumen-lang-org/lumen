// Allocation and collection: millions of short-lived objects.
class Vec {
  x: number;
  y: number;
  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }
  add(o: Vec): Vec {
    return new Vec(this.x + o.x, this.y + o.y);
  }
}
let acc = new Vec(0, 0);
const step = new Vec(0.5, -0.25);
for (let i = 0; i < 5000000; i++) acc = acc.add(step);
console.log(acc.x, acc.y);
