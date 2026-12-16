#!/bin/sh
# Download the 260K-parameter TinyStories model and its tokenizer
# (Andrej Karpathy, MIT license) next to this script, and check them.
set -eu
cd "$(dirname "$0")"
base=https://huggingface.co/karpathy/tinyllamas/resolve/main/stories260K
for f in stories260K.bin tok512.bin; do
  [ -f "$f" ] || curl -fL -o "$f" "$base/$f"
done
sha256sum -c <<'SUMS'
b0a507e7ad0f626624f17112325e66691f9076d622e1d3274d103d00299f2696  stories260K.bin
037cb335abb25d1fa9e8ecae30ed2a3a8ace9302862ebcdc05d51a6bbb10c312  tok512.bin
SUMS
