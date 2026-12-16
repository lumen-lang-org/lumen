// Building a string piece by piece, then scanning it.
let s = "";
for (let i = 0; i < 1000000; i++) s = s + i.toString() + ",";
let commas = 0;
for (let i = 0; i < s.length; i++) if (s[i] === ",") commas++;
console.log(s.length, commas);
