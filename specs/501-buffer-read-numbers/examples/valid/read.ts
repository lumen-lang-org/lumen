// 07000000 = 7, feffffff = -2, 0000c03f = 1.5, 000080be = -0.25,
// cdcccc3d = 0.1 as a float32.
const b = Buffer.from("07000000feffffff0000c03f000080becdcccc3d", "hex");
console.log(b.readInt32LE(0), b.readInt32LE(4));
console.log(b.readFloatLE(8), b.readFloatLE(12));
console.log(b.readFloatLE(16));
console.log(b.readInt32LE(18), b.readInt32LE(-1));
console.log(b.readFloatLE(17), b.readFloatLE(-4));
