/* Burn helpers mixin: source-distance wave, live spark traversal, smooth rotation, item contact */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = RM.U;
  const C = RM.CONFIG;
  const DIRS = [1, 2, 4, 8];
  const DIR_VEC = [
    { dc: 0, dr: -1, out: 1, inn: 4 },
    { dc: 1, dr: 0,  out: 2, inn: 8 },
    { dc: 0, dr: 1,  out: 4, inn: 1 },
    { dc: -1, dr: 0, out: 8, inn: 2 },
  ];

  // Exact constants decoded from RocketMania.RWG 0x425ca0 & 0x4c4cf0 (100 Hz tick base)
  const SPARK_RATE_NORMAL = 16.6666;     // 0x3fc5554fbdad7519 (~1/6 per tick -> 0.06s/tile)
  const SPARK_RATE_OVERSHOOT = 33.3332;  // 0x3fd5554fbdad7519 (~1/3 per tick -> 0.03s)
  const SPARK_OVERSHOOT_FRAC = 0.5;      // 0x4c4cf0 = 0.5 tile length
  const ROT_ACCEL_PER_TICK = 0.025;      // 0x426370: quadratic ease-in per 100 Hz tick
  const HALF_PI = 1.57079632675;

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

    stepRotations() {
      // Exact quadratic ease-in from RocketMania.RWG 0x426370 at 100 Hz.
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (!t || !t.rotAngle) continue;
          const elapsed = (this.tickCount || 0) - (t.rotStartTick || 0);
          const step = (elapsed + 1) * ROT_ACCEL_PER_TICK;
          if (t.rotAngle > 0) {
            t.rotAngle -= step;
            if (t.rotAngle < 0 || t.rotAngle > HALF_PI) t.rotAngle = 0;
          } else {
            t.rotAngle += step;
            if (t.rotAngle > 0 || t.rotAngle < -HALF_PI) t.rotAngle = 0;
          }
        }
      }
    },

    igniteRocketRow(row) {
      if (!this.burn || !this.burn.pendingRockets) return false;
      const rk = this.burn.pendingRockets.get(row);
      if (!rk) return false;
      const total = this.burn.launched || 1;
      const idx = (this.burn.rocketOrders && this.burn.rocketOrders.has(row))
        ? this.burn.rocketOrders.get(row) : 0;
      this.burn.pendingRockets.delete(row);
      const lvl = Math.min(10, rk.level || 1);
      rk.state = "launching";
      rk.timer = 1.15;
      this.torchFlash[row] = 1.2;
      const sprite = this.game.assets.get("rocket" + (lvl < 10 ? ("0" + lvl).slice(-2) : "10"));
      // Start exactly on the mounted rocket center (drawRockets uses x=ROCKET_X, y=GRID.y+r*tile-75, size=100)
      const x = C.ROCKET_X + 50;
      const y = C.GRID.y + row * this.tile - 75 + 50;
      // Exact RocketMania.RWG 0x425490 crowd "Ooh!" lookup table on the middle rocket apex:
      // n=1 -> none; n=2,3 (tier 1) -> [0x10, 0x0f, 0x0c, 0x0d]; n>=4 (tier 2) -> [0x0e, 0x0f, 0x0c, 0x0e].
      const isMid = total >= 2 && idx === Math.floor(total / 2);
      const oohTable = total >= 4
        ? ["ooh07b", "ooh08b", "ooh04c", "ooh07b"]
        : ["ooh11", "ooh08b", "ooh04c", "ooh05"];
      const oohId = isMid ? oohTable[U.randInt(0, 3)] : null;
      this.game.fx.launchRocket(x, y, 100, sprite, 0, () => {
        this.game.fx.firework(C.ROCKET_X + 70 + U.rand(-20, 20), U.rand(80, 190), 1.1, Math.random() < 0.5);
        this.game.sfx("firework" + U.randInt(1, 6), { volume: 0.6, rate: U.rand(0.9, 1.1) });
        if (oohId) this.game.sfx(oohId, { volume: 0.78, force: true });
      });
      this.game.sfx("launch", { volume: 0.7, rate: U.rand(0.92, 1.08) });
      this.game.fx.floating(C.ROCKET_X + 42, y + 12, "x" + (this.game.mode === "strategy" ? 1 : lvl), "#ffd24a", 15, 0.1);
      return true;
    },

    spawnSpark(prevR, prevC, r, c, overshoot, rocketRow) {
      // Exact spark entity from RocketMania.RWG 0x425ca0 (type=6, subtype=4).
      const ts = this.tile;
      const sx = C.GRID.x + prevC * ts + ts / 2;
      const sy = C.GRID.y + prevR * ts + ts / 2;
      const txFull = C.GRID.x + c * ts + ts / 2;
      const tyFull = C.GRID.y + r * ts + ts / 2;
      const tx = overshoot ? sx + (txFull - sx) * SPARK_OVERSHOOT_FRAC : txFull;
      const ty = overshoot ? sy + (tyFull - sy) * SPARK_OVERSHOOT_FRAC : tyFull;
      const sp = {
        prevR, prevC, r, c,
        sx, sy, tx, ty,
        x: sx, y: sy,
        progress: 0,
        speed: overshoot ? SPARK_RATE_OVERSHOOT : SPARK_RATE_NORMAL,
        overshoot: !!overshoot,
        rocketRow: rocketRow != null ? rocketRow : null,
      };
      this.sparks.push(sp);
      if (!overshoot && r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
        const t = this.grid[r][c];
        if (t && !t.burnt) {
          // 0x425ca0: mark destination tile burnt immediately upon spark spawn,
          // bump running fuse counter (0x429050), and collect item!
          t.burnt = true;
          t.burn = 0.65;
          this.fuseCount = (this.fuseCount || 0) + 1;
          if (!t.contactDone) {
            t.contactDone = true;
            this.contactItem(t, c, r);
          }
        }
      }
      return sp;
    },

    updateSparks(dt) {
      // Exact traversal logic from RocketMania.RWG 0x424730 (case subtype == 4).
      if (!this.sparks || !this.sparks.length) return;
      const stepDt = Math.min(dt, 0.05);
      const count = this.sparks.length;
      for (let i = count - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.progress += sp.speed * stepDt;
        const p = Math.min(1, sp.progress);
        sp.x = sp.sx + (sp.tx - sp.sx) * p;
        sp.y = sp.sy + (sp.ty - sp.sy) * p;
        if (sp.progress < 1) continue;
        // Spark reached destination: remove it and propagate if not overshoot.
        this.sparks.splice(i, 1);
        if (sp.overshoot) {
          // Only launch the rocket once the flame actually arrives onto its fuse!
          if (sp.rocketRow != null) this.igniteRocketRow(sp.rocketRow);
          continue;
        }
        const t = (sp.r >= 0 && sp.r < this.rows && sp.c >= 0 && sp.c < this.cols)
          ? this.grid[sp.r][sp.c] : null;
        if (!t) continue;
        const m = this.maskOf(t);
        for (const d of DIR_VEC) {
          if (!(m & d.out)) continue;
          const nr = sp.r + d.dr;
          const nc = sp.c + d.dc;
          if (nr === sp.prevR && nc === sp.prevC) continue;
          const inBounds = nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols;
          const nt = inBounds ? this.grid[nr][nc] : null;
          const inWave = this.burn && this.burn.set.has(nc + "," + nr);
          if (nt && !nt.burnt && inWave && (this.maskOf(nt) & d.inn)) {
            this.spawnSpark(sp.r, sp.c, nr, nc, false);
          } else {
            // 0x424730: disconnected / boundary / already-burnt exit spawns 0.5-tile overshoot spark.
            // If this east exit touches a pending rocket at col === cols - 1, ignite it on arrival!
            const hitRocket = (d.out === 2 && sp.c === this.cols - 1 &&
              this.burn && this.burn.pendingRockets && this.burn.pendingRockets.has(sp.r))
              ? sp.r : null;
            this.spawnSpark(sp.r, sp.c, nr, nc, true, hitRocket);
          }
        }
      }
    },

    contactItem(t, c, r) {
      const item = t.item;
      if (!item) return;
      const x = C.GRID.x + c * this.tile + 21;
      const y = C.GRID.y + r * this.tile + 10;
      if (item.kind.startsWith("coin")) {
        const v = item.value || 1;
        // Exact RocketMania.RWG 0x423270 case 6 -> 0x423120:
        // On spark touch, play pitch-escalated Ting based on coins HIT in this burn (board+0x490),
        // NOT denomination: 0x29=ting2, 0x2a=ting4, 0x2b=ting6, 0x2c=ting8 (clamped).
        // Denomination-specific Ching (0x09/0x0a/0x0b) plays when the coin arrives at the jar!
        const hitIdx = this.coinTouchCount || 0;
        this.coinTouchCount = hitIdx + 1;
        const tingKeys = ["ting2", "ting4", "ting6", "ting8"];
        this.game.sfx(tingKeys[Math.min(3, hitIdx)], { volume: 0.72 });
        if (this.coinTouchCount > 1) {
          this.game.fx.floating(x, y - 6, "Score x" + this.coinTouchCount, "#7dff5a", 16, 0.05);
        }
        // Detach coin and fly to Coins Collected jar at (135, 420) in 0.50 s (0.02/tick @ 100 Hz).
        this.coinFlights = this.coinFlights || [];
        this.coinFlights.push({
          sx: x, sy: y + 10,
          tx: 135, ty: 420,
          x, y: y + 10,
          progress: 0,
          rate: 2.0,
          value: v,
        });
        this.game.fx.spark(x, y + 10, "#ff9ac8", 8, 95, { gravity: 40 });
      } else if (item.kind.startsWith("gem")) {
        const n = Number(item.kind.slice(3));
        const pts = Math.round((t.contactValue || 500) * this.game.diff.mult);
        // 0x423270 case 2: escalating Gem Picked Up shift 1..4 (0x2e..0x31)
        const gIdx = this.gemTouchCount || 0;
        this.gemTouchCount = gIdx + 1;
        this.game.sfx("gem" + Math.min(4, gIdx + 1), { volume: 0.68 });
        this.itemFlights = this.itemFlights || [];
        this.itemFlights.push({
          kind: "gem", sprite: "gem0" + n,
          sx: x, sy: y + 10, tx: 40, ty: 70, x, y: y + 10,
          progress: 0, rate: 2.0,
        });
        this.game.fx.floating(x, y, "+" + pts, "#79e8ff", 15);
        this.game.fx.spark(x, y + 10, "#79e8ff", 7, 90, { gravity: 50 });
      } else if (item.kind === "bomb") {
        // 0x423270 case 0 -> 0x424730 subtype 1: plays Fuse Burning 01 (0x33) immediately,
        // swells for 85 ticks (0.85 s), then detonates with double Explosion 01 (0x32)!
        this.game.sfx("fuse", { volume: 0.72 });
        this.bombFuses = this.bombFuses || [];
        this.bombFuses.push({ x, y: y + 10, elapsed: 0, dur: 0.85 });
        this.game.fx.spark(x, y + 10, "#ffe27a", 5, 70, { gravity: 60 });
      } else if (item.kind === "match") {
        // 0x423270 case 10: escalating Gem Picked Up (0x2d..0x31), flies to (40, 70) in 0.50 s
        const gIdx = this.gemTouchCount || 0;
        this.gemTouchCount = gIdx + 1;
        this.game.sfx(gIdx === 0 ? "gem" : ("gem" + Math.min(4, gIdx)), { volume: 0.62 });
        this.itemFlights = this.itemFlights || [];
        this.itemFlights.push({
          kind: "match", sprite: "torch",
          sx: x, sy: y + 10, tx: 40, ty: 70, x, y: y + 10,
          progress: 0, rate: 2.0,
        });
        this.game.fx.floating(x, y, "+1", "#ffe27a", 12);
      } else if (item.kind === "clock") {
        // 0x423270 case 0xc: escalating Gem Picked Up (0x2d..0x31), flies to top lantern
        // (376, 40) in 0.50 s; arrival plays ice2 (0x34) and freezes timer +10 s!
        const gIdx = this.gemTouchCount || 0;
        this.gemTouchCount = gIdx + 1;
        this.game.sfx(gIdx === 0 ? "gem" : ("gem" + Math.min(4, gIdx)), { volume: 0.65 });
        this.itemFlights = this.itemFlights || [];
        this.itemFlights.push({
          kind: "clock", sprite: "clock",
          sx: x, sy: y + 10, tx: 376, ty: 40, x, y: y + 10,
          progress: 0, rate: 2.0,
        });
        this.game.fx.spark(x, y + 10, "#8be9ff", 8, 85, { gravity: 35 });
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
              // Show the remaining-use loss when the burn settles.
              this.game.fx.floating(x, y - 14, "-1", "#ffd24a", 13, 0.05);
              this.game.fx.spark(x, y, "#ffd24a", 3, 55, { gravity: 40 });
            }
          }
        }
      }
    },

  });
})();
