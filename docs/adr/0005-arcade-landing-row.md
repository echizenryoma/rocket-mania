# Arcade drag compares the landing row with the source tile

Status: Accepted. Supersedes ADR-0003 and ADR-0004.

## Evidence

In `RocketMania.RWG`, the drag handler at `0x4281a0` obtains the destination
row from `0x427b70`. The comparison at `0x428236` rejects a destination
row smaller than the source tile's row. Rows increase downward.

## Decision

Use the pointer to select a different, non-full column. In
`web/src/board.js`, `endDrag()` calculates the landing row as
`rows - 1 - columnHeight(destination)`. Allow the move when the landing
row is greater than or equal to the source row.

## Verification

On a nine-row board, a stack of three has landing row 5 (zero-based).
A tile from row 5 can move there. A tile from row 8 in the same source
column cannot. The browser self-test checks both cases and a downward
move, including tile identity and the total tile count.
