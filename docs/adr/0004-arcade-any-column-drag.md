# Arcade drag may move a tile up or down any column

Status: Accepted. Supersedes the same-or-lower restriction in ADR-0003.

The maintainer reported that Arcade drag worked horizontally but only downward: a tile could be
dropped onto a shorter stack, never onto a taller one. A dragged tile now lands on top of any column
that has at least one free row, so dragging onto a taller column places it **above** its source row.

The rule is now just "target column is not full"; we still compare column heights rather than the
pointer's row because a bottom-up stack leaves the empty cells above the stack. Dragging within the
same column remains a no-op.
