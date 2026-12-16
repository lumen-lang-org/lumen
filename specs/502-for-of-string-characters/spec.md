# Spec 502: `for...of` over a string yields characters

## Problem

`for (const ch of s)` stepped through a string one byte at a time. A string is
UTF-8, so every character outside ASCII arrived as two to four separate
one-byte strings, none of them valid text:

```ts
for (const ch of "café") console.log(ch);
// c, a, f, then the two halves of "é"
```

In JavaScript `for...of` over a string yields one character (code point) per
step. Code written for that — a tokenizer looking each character up in a
vocabulary, a counter of distinct letters — gets wrong answers here without
any error.

Found while writing tiny-llm (std-contrib `packages/tiny-llm`): its byte-pair encoder looks each
character of the prompt up in the model's vocabulary. The vocabulary has
`"é"`; the loop offered `"\xC3"` and `"\xA9"`, which it does not, so the
prompt `café` was encoded differently from the reference and the model's
continuation diverged.

## Change

The loop steps by the length of the UTF-8 sequence that starts at the current
byte, and binds that whole sequence. `"café"` gives four strings, the last
two bytes long; `"🚀"` gives one string four bytes long.

A byte that cannot start a sequence, or a sequence cut short by the end of
the string, is yielded as that one byte. The loop never reads past the end
and never stops early. (JavaScript would yield U+FFFD there; producing the
original byte keeps every byte of the input visible to the loop, which is the
same choice `String.fromCharCode` makes in spec 472.)

Nothing else changes. `.length` and indexing stay byte-based, as they were.
For ASCII text the loop is exactly as before.

## Success Criteria

- **SC-001**: `for (const ch of "café 🚀!")` yields `c a f é <space> 🚀 !`.
- **SC-002**: `continue` and `break` inside the loop behave as before.
- **SC-003**: An empty string runs the body zero times; a string ending in a
  lone lead byte yields that byte and ends.
