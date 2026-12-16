#!/bin/sh
# Download a TinyStories model and its tokenizer (Andrej Karpathy, MIT
# license) next to this script, and check them.
#   sh fetch-model.sh        the 260K-parameter model, 1 MB
#   sh fetch-model.sh 15M    also the 15M-parameter model, 60 MB
set -eu
cd "$(dirname "$0")"
hf=https://huggingface.co/karpathy/tinyllamas/resolve/main
get() { [ -f "$1" ] || curl -fL -o "$1" "$2"; }
get stories260K.bin "$hf/stories260K/stories260K.bin"
get tok512.bin "$hf/stories260K/tok512.bin"
if [ "${1:-}" = 15M ]; then
  get stories15M.bin "$hf/stories15M.bin"
  get tokenizer.bin https://raw.githubusercontent.com/karpathy/llama2.c/master/tokenizer.bin
fi
sha256sum -c --ignore-missing <<'SUMS'
b0a507e7ad0f626624f17112325e66691f9076d622e1d3274d103d00299f2696  stories260K.bin
037cb335abb25d1fa9e8ecae30ed2a3a8ace9302862ebcdc05d51a6bbb10c312  tok512.bin
cd590644d963867a2b6e5a1107f51fad663c41d79c149fbecbbb1f95fa81f49a  stories15M.bin
50a52ef822ee9e83de5ce9d0be0a025a773d019437f58b5ff9dcafb063ece361  tokenizer.bin
SUMS
