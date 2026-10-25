# Carve a guaranteed solution, then break it

Board generation uses a carved route (a guaranteed match-to-rocket path) that is deliberately broken
at one tile before play, and it re-carves after every full-grid refill. Pure random boards were the
natural alternative, but a 6 × 9 grid can be generated without any reachable rotation, which felt like
a bug and blocked progression. The trade-off is a few overwritten tiles per refill, accepted for the
guarantee that a solvable route always exists while a level never starts already firing.
