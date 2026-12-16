// 200,000 inserts and lookups. With a scan per lookup this is about 2 * 10^10
// comparisons and does not finish in any reasonable time; with the index it
// takes milliseconds.
const ids = new Map<string, int>();
for (let i = 0; i < 200000; i++) ids.set("w" + i.toString(), i);
let sum = 0;
for (let i = 0; i < 200000; i += 1000) sum += ids.get("w" + i.toString()) ?? 0;
const seen = new Set<int>();
for (let i = 0; i < 200000; i++) seen.add(i * 7);
console.log(ids.size, sum, seen.size, seen.has(1399993), seen.has(1399994));
