class Box {
  n: int;
  constructor(n: int) {
    this.n = n;
  }
}
const m = new Map<string, int>();
for (let i = 0; i < 50; i++) m.set("k" + i.toString(), i);
m.set("k3", 300);
console.log(m.size, m.get("k3"), m.get("k49"), m.get("nope"));
for (let i = 0; i < 50; i += 2) m.delete("k" + i.toString());
console.log(m.size, m.has("k2"), m.has("k3"), m.get("k47"), m.keys().slice(0, 4));
m.set("k2", 2);
console.log(m.keys()[m.size - 1], m.get("k2"), m.get("k49"));
m.clear();
console.log(m.size, m.get("k3"));
m.set("a", 1);
console.log(m.get("a"), m.size);

const n = new Map<number, string>();
for (let i = 0; i < 20; i++) n.set(i * 0.5, "v" + i.toString());
n.set(-0, "negzero");
console.log(n.size, n.get(0), n.get(9.5));

const s = new Set<int>();
for (let i = 0; i < 100; i++) s.add(i % 37);
console.log(s.size, s.has(36), s.has(37));
s.delete(5);
s.delete(0);
console.log(s.size, s.has(5), s.has(6), s.values().slice(0, 3));
s.add(5);
console.log(s.values()[s.size - 1]);

const b1 = new Box(1);
const objs = new Set<Box>();
for (let i = 0; i < 10; i++) objs.add(new Box(i));
objs.add(b1);
objs.add(b1);
console.log(objs.size, objs.has(b1), objs.has(new Box(1)));
