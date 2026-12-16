function half(n: int): number {
  return n / 2.0;
}

test("a number compares with an integer literal", () => {
  expect(half(8)).toBe(4);
  expect(4).toBe(half(8));
  expect(half(3)).toBe(1.5);
});
