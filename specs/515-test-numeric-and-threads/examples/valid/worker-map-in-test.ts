function squares(n: int): int[] {
  return Worker.map(n, (i: int) => i * i);
}

test("Worker.map runs under lumen test", () => {
  const xs = squares(100);
  expect(xs.length).toBe(100);
  expect(xs[99]).toBe(9801);
});
