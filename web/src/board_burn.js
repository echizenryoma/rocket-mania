/* Burn helpers mixin: source-distance wave and item contact feedback */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const C = RM.CONFIG;
  const DIRS = [1, 2, 4, 8];

  function opposite(d) {
    if (d === 1) return 4;
    if (d === 4) return 1;
    if (d === 2) return 8;
    return 2;
  }

  Object.assign(RM.Board.prototype, {
    burnDistances(burnSet) {
      // Shortest path distance from the match (left edge) through the burning
      // component. The flame front uses this so ignition travels left-to-right.
      const dist = new Map();
      const queue = [];
      for (const k of burnSet) {
        const [c, r] = k.split(",").map(Number);
        const t = this.grid[r][c];
        if (c === 0 && t && (this.maskOf(t) & 8)) {
          dist.set(k, 0);
          queue.push(k);
        }
      }
      if (!queue.length) {
        for (const k of burnSet) {
          const [c] = k.split(",").map(Number);
          dist.set(k, c);
        }
        return dist;
      }
      while (queue.length) {
        const k = queue.shift();
        const [c, r] = k.split(",").map(Number);
        const base = dist.get(k);
        const t = this.grid[r][c];
        if (!t) continue;
        const m = this.maskOf(t);
        for (const dir of DIRS) {
          if (!(m & dir)) continue;
          const nc = c + (dir === 2 ? 1 : dir === 8 ? -1 : 0);
          const nr = r + (dir === 4 ? 1 : dir === 1 ? -1 : 0);
          const nk = nc + "," + nr;
          if (!burnSet.has(nk)) continue;
          const nt = this.grid[nr][nc];
          if (!nt || !(this.maskOf(nt) & opposite(dir))) continue;
          const nd = base + 1;
          if (!dist.has(nk) || dist.get(nk) > nd) {
            dist.set(nk, nd);
            queue.push(nk);
          }
        }
      }
      let max = 0;
      for (const d of dist.values()) max = Math.max(max, d);
      for (const k of burnSet) {
        if (!dist.has(k)) dist.set(k, max + 1);
      }
      return dist;
    },

    contactItem(t, c, r) {
      const item = t.item;
      if (!item) return;
      const x = C.GRID.x + c * this.tile + 21;
      const y = C.GRID.y + r * this.tile + 10;
      if (item.kind.startsWith("coin")) {
        const v = item.value || 1;
        this.game.sfx(v >= 10 ? "coin10" : v >= 5 ? "coin5" : v >= 2 ? "coin2" : "coin1", { volume: 0.65 });
        this.game.fx.floating(x, y, "+" + v, "#ffe27a", 14);
        this.game.fx.spark(x, y + 10, "#ffe27a", 5, 70, { gravity: 70 });
      } else if (item.kind.startsWith("gem")) {
        const n = Number(item.kind.slice(3));
        const pts = Math.round((t.contactValue || 500) * this.game.diff.mult);
        this.game.sfx("gem" + Math.min(4, n), { volume: 0.6 });
        this.game.fx.floating(x, y, "+" + pts, "#79e8ff", 15);
        this.game.fx.spark(x, y + 10, "#79e8ff", 7, 90, { gravity: 50 });
      } else if (item.kind === "bomb") {
        this.game.sfx("bomb", { volume: 0.8 });
        this.game.fx.explosion(x, y + 10, 1.1, "#ffb347");
        this.game.fx.shake(5, 0.35);
      } else if (item.kind === "match") {
        this.game.sfx("match1", { volume: 0.6 });
        this.game.fx.floating(x, y, "+1", "#ffe27a", 12);
      } else if (item.kind === "clock") {
        this.game.sfx("ting", { volume: 0.55, rate: 1.1 });
      }
      t.item = null;
    },

    fizzleMatches() {
      if (this.game.mode !== "strategy") return;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (t && t.item && t.item.kind === "match") {
            const x = C.GRID.x + c * this.tile + 21;
            const y = C.GRID.y + r * this.tile + 21;
            t.item.fizzle = (t.item.fizzle == null ? 3 : t.item.fizzle) - 1;
            if (t.item.fizzle <= 0) {
              t.item = null;
              this.game.fx.smoke(x, y, "rgba(120,120,120,.5)", 3);
              this.game.toastKey("matchFizzle", "info");
            } else {
              // Immediate feedback for the once-per-launch tick.
              this.game.fx.floating(x, y - 14, "-1", "#ffd24a", 13, 0.05);
              this.game.fx.spark(x, y, "#ffd24a", 3, 55, { gravity: 40 });
            }
          }
        }
      }
    },

  });
})();
