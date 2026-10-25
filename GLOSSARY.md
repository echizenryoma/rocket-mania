# Rocket Mania Web Port

The domain of the fuse board: matches, fuse tiles, rockets, launches, and the economies that
connect them.

## Language

**Fuse Tile**:
One 42 × 42 cell with a fixed shape and rotation; its shape and rotation decide which edges are open.
_Avoid_: pipe, block, piece

**Opening**:
A side of a fuse tile through which fire can pass.
_Avoid_: port, connector

**Match Source**:
A lit fire source at the left edge of a row; the start of a fuse path.
_Avoid_: torch, fire, lighter

**Match Column**:
The vertical strip of animated flames, one per row, immediately left of the board.
_Avoid_: torch row, lantern row

**Coin Chest**:
The five-plate golden crate in the sidebar that shows how many coins are banked.
_Avoid_: coin jar, crate meter

**Rocket**:
A launch target at the right edge of a row.
_Avoid_: firework, missile

**Rocket Tier**:
A rocket's upgrade level from 1 to 10.
_Avoid_: level, rank

**Flow Component**:
A maximal group of fuse tiles connected by matching openings.
_Avoid_: network, cluster

**Match-Side Component**:
A flow component reachable from at least one match source.
_Avoid_: lit path

**Rocket-Side Component**:
A flow component reachable from at least one idle rocket.
_Avoid_: target path

**Complete Fuse**:
A flow component that is both match-side and rocket-side; it triggers ignition.
_Avoid_: connection, link

**Ignition Grace**:
The brief interval after a complete fuse appears in which rotations still affect the burn.
_Avoid_: delay, fuse timer

**Burn Path**:
Every tile consumed by a launch, including dead branches.
_Avoid_: flame path

**Burn Wave**:
The left-to-right flame front that travels along a burn path from the match source.
_Avoid_: ignition wave

**Level-Clear Finale**:
The side-profile dragon fire-breath sequence that sweeps the board row by row and deletes every fuse tile after the rocket quota is met, before the results panel.
_Avoid_: win animation

**Dead Branch**:
A branch of a burn path that reaches no rocket; it burns but launches nothing.
_Avoid_: side path

**Gravity**:
The rule that tiles above a cleared cell fall down within their column, keeping their shape and rotation.
_Avoid_: drop, collapse

**Refill**:
The arrival of new tiles at the top of a column after gravity.
_Avoid_: respawn

**Full Refill**:
A refill where no tile survived the clear, so the entire board is new and may be re-carved.
_Avoid_: board reset

**Combo Cascade**:
A complete fuse formed automatically by gravity/refill, launching again without a new rotation.
_Avoid_: chain, combo

**Ignition Lock**:
The period of burning and settling in which rotations are ignored.
_Avoid_: busy, lock

**Coin Box**:
The accumulated value of collected coins, spent to upgrade rockets between levels.
_Avoid_: bank, wallet

**Bonus Coins**:
The extra coin shower from a multi-rocket launch; it is banked as it spawns and only animates upward.
_Avoid_: crowd coins, click coins

**Coin Multiplier**:
A launch-score multiplier derived from the number of coins collected on the burned path.
_Avoid_: coin bonus

**Match Economy**:
The Strategy-mode rule that each launch spends one match and every match on the board fizzles if not collected.
_Avoid_: match limit

**Bonus Match**:
A match item dropped after a multi-rocket Strategy launch; it burns out after three launches and its torch shifts yellow → orange → blue as the remaining launches decrease. Every Strategy match ages exactly one step per launch, regardless of how many rockets connected.
_Avoid_: extra match, free match

**Danger Column**:
An Arcade column whose stack has reached the top edge.
_Avoid_: full column

**Column Height**:
The number of contiguous occupied cells from the bottom of a column upward.
_Avoid_: stack size

**Carved Solution**:
A generated guaranteed route through the board, deliberately broken before play.
_Avoid_: pre-solved board

**Rocket Quota**:
The number of rockets a player must launch to clear a Classic or Arcade level.
_Avoid_: target

**Lantern Timer**:
The nine-lantern representation of remaining Classic time.
_Avoid_: clock

**Rank**:
The score-derived title shown on level-up and game-over screens.
_Avoid_: grade, title

**Session**:
One play-through from mode selection to game over or return to the menu.
_Avoid_: game, run
