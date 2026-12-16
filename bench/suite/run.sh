#!/bin/sh
# Compile every benchmark here with --release-fast, run each one several times,
# and print the median wall-clock time. Each program prints a result line; a
# result that differs from expected.txt is reported as WRONG.
#
#   sh bench/suite/run.sh              # all benchmarks, default threads
#   LUMEN_THREADS=1 sh bench/suite/run.sh parallel
#   RUNS=9 sh bench/suite/run.sh fib dot
set -eu
here=$(cd "$(dirname "$0")" && pwd)
lumen=${LUMEN:-lumen}
runs=${RUNS:-5}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

if [ $# -gt 0 ]; then names="$*"; else
  names=$(cd "$here" && ls *.ts | sed 's/\.ts$//')
fi

now_ms() { echo $(($(date +%s%N) / 1000000)); }

printf '%-14s %9s  %s\n' benchmark median result
for n in $names; do
  cp "$here/$n.ts" "$work/"
  (cd "$work" && "$lumen" compile --release-fast "$n.ts" >/dev/null 2>"$n.build") || {
    printf '%-14s %9s  %s\n' "$n" "-" "BUILD FAILED"; cat "$work/$n.build"; continue; }
  times=""
  for _ in $(seq "$runs"); do
    t0=$(now_ms)
    (cd "$work" && "./$n" >"$n.out" 2>"$n.err")
    t1=$(now_ms)
    times="$times $((t1 - t0))"
  done
  med=$(echo "$times" | tr ' ' '\n' | sed '/^$/d' | sort -n | awk '{a[NR]=$1} END {print a[int((NR+1)/2)]}')
  got=$(cat "$work/$n.out")
  want=$(grep "^$n: " "$here/expected.txt" | sed "s/^$n: //" || true)
  status="$got"
  [ -n "$want" ] && [ "$got" != "$want" ] && status="WRONG: $got (expected $want)"
  printf '%-14s %7s ms  %s\n' "$n" "$med" "$status"
  if [ -s "$work/$n.err" ]; then sed 's/^/                          /' "$work/$n.err"; fi
done
