// Map and Set with 200,000 string and int keys.
const ids = new Map<string, int>();
for (let i = 0; i < 200000; i++) ids.set("key" + i.toString(), i);
let found = 0;
for (let i = 0; i < 400000; i++) if (ids.has("key" + i.toString())) found++;
const seen = new Set<int>();
for (let i = 0; i < 200000; i++) seen.add((i * 7919) % 100003);
console.log(ids.size, found, seen.size);
