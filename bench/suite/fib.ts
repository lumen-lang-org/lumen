// Function calls: naive recursive Fibonacci.
function fib(n: int): int {
  return n < 2 ? n : fib(n - 1) + fib(n - 2);
}
console.log(fib(35));
