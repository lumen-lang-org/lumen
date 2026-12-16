const path = ".lumen-506-large.txt";
const mb = "x".repeat(1024 * 1024 - 1) + "\n";
let big = "";
for (let i = 0; i < 20; i++) big = big + mb;
fs.writeFileSync(path, big + "end");
const back = fs.readFileSync(path);
console.log(back.length, back.length == big.length + 3, back.endsWith("end"));
fs.writeFileSync(path, "small");
console.log(fs.readFileSync(path));
