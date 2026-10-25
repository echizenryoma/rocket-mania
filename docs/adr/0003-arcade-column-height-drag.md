# Arcade drag uses column height, not pointer row

Status: The same-or-lower restriction here is superseded by ADR-0004; the column-height comparison
still applies.

In Arcade mode a dragged tile may only move onto a column whose stack is the same height or lower,
and it lands on top of that stack; we compare column heights rather than the pointer's row. The
manual phrase "same level or lower" is ambiguous on a bottom-up stack, and a row-coordinate reading
made drag unusable because the empty cells are above the stack. The trade-off is a less literal
"drop where the pointer is" feel, in exchange for a rule that is actually playable and preserves the
stack-shape constraint.
