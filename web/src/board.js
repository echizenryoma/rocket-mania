/* Fuse board: grid, flow graph, ignition, burn, gravity, rockets, items */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = RM.U;
  const C = RM.CONFIG;

  const FRAME_COL = [0, 1, 2, 3];
  const TYPE_ROW = { straight: 0, corner: 1, tee: 2, cross: 3, stub: 4 };
  const DIRS = [1, 2, 4, 8];
  // RWG 0x428780, board + 0x174. Each pair is [pipe type, clockwise turns].
  const CLASSIC_OPENING = [
    [["corner", 3], ["corner", 0], ["corner", 3], ["tee", 0], ["straight", 2], ["corner", 1]],
    [["straight", 1], ["straight", 1], ["corner", 3], ["corner", 0], ["corner", 2], ["cross", 2]],
    [["corner", 1], ["corner", 2], ["tee", 2], ["straight", 1], ["straight", 1], ["tee", 2]],
  ];
  const ITEM_SPRITES = {
    coin1: "coinbronze", coin2: "coinsilver", coin5: "coingold", coin10: "coinplatinum",
    gem1: "gem01", gem2: "gem02", gem3: "gem03", gem4: "gem04", gem5: "gem05",
    bomb: "bomb", clock: "clock",
  };
  const COIN_SPRITE = { 1: "coinbronze", 2: "coinsilver", 5: "coingold", 10: "coinplatinum" };

  RM.BoardMeta = { FRAME_COL, TYPE_ROW, ITEM_SPRITES, COIN_SPRITE };

  function rotMask(mask, rot) {
    let m = mask;
    for (let i = 0; i < rot; i++) {
      let n = 0;
      if (m & 1) n |= 2;
      if (m & 2) n |= 4;
      if (m & 4) n |= 8;
      if (m & 8) n |= 1;
      m = n;
    }
    return m;
  }

  function opposite(d) {
    if (d === 1) return 4;
    if (d === 4) return 1;
    if (d === 2) return 8;
    return 2;
  }

  class Board {
    constructor(game) {
      this.game = game;
      this.cols = C.COLS;
      this.rows = C.ROWS;
      this.tile = C.TILE;
      this.grid = [];
      this.flowDirty = true;
      this.ready = false;
      this.igniteTimer = 0;
      this.connectSoundPlayed = false;
      this.phase = "idle";
      this.burn = null;
      this.sparks = [];
      this.tickCount = 0;
      this.tickAccum = 0;
      this.pendingRemoval = null;
      this.settleTimer = 0;
      this.matches = new Array(this.rows).fill(true);
      this.rockets = [];
      this.items = [];
      this.coinPops = [];
      this.coinFlights = [];
      this.coinTouchCount = 0;
      this.gemTouchCount = 0;
      this.itemFlights = [];
      this.bombFuses = [];
      this.fuseRow = -1;
      this.fuseCount = 0;
      this.fusePopups = [];
      this.drag = null;
      this.hover = null;
      this.time = 0;
      this.combo = 0;
      this.lastLaunchAt = -99;
      this.spawnTimer = 0;
      this.dropped = 0;
      this.dangerTime = 0;
      this.danger = false;
      this.levelStats = { fuse: 0, launched: 0, coins: 0, gems: 0, matches: 0, longest: 0, score: 0 };
      this.torchFlash = new Array(this.rows).fill(0);
      this.flash = 0;
      this.frozen = 0;
      this.resetBoard();
    }

    resetBoard() {
      const mode = this.game.mode;
      this.grid = [];
      for (let r = 0; r < this.rows; r++) {
        const row = [];
        for (let c = 0; c < this.cols; c++) row.push(null);
        this.grid.push(row);
      }
      const startRows = mode === "arcade" ? 3 : this.rows;
      for (let r = this.rows - startRows; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) this.grid[r][c] = this.makeTile(c, r);
      }
      this.matches = new Array(this.rows).fill(true);
      this.rockets = [];
      for (let r = 0; r < this.rows; r++) {
        this.rockets.push({ row: r, level: 1, state: "idle", timer: 0 });
      }
      this.coinPops = [];
      this.coinFlights = [];
      this.coinTouchCount = 0;
      this.gemTouchCount = 0;
      this.itemFlights = [];
      this.bombFuses = [];
      this.fuseRow = -1;
      this.fuseCount = 0;
      this.fusePopups = [];
      this.drag = null;
      this.phase = "idle";
      this.burn = null;
      this.sparks = [];
      this.tickCount = 0;
      this.tickAccum = 0;
      this.igniteTimer = 0;
      this.connectSoundPlayed = false;
      this.combo = 0;
      this.comboBannerTimer = 0;
      this.clockSpawned = false;
      this.clockThreshold = Math.random() < 0.5 ? (17 + Math.random() * 16) : -1;
      this.fastDropLeft = 0;
      this.bonusCoinPool = 0;
      this.lastLaunchAt = -99;
      this.spawnTimer = mode === "arcade" ? this.arcadeDropInterval() : 0;
      this.dropped = 0;
      this.dangerTime = 0;
      this.danger = false;
      this.levelStats = { fuse: 0, launched: 0, coins: 0, gems: 0, matches: 0, longest: 0, score: 0 };
      const opening = mode === "classic" && this.game.level === 1 && RM.Storage.getSettings().hints;
      this.openingHint = opening ? { c: 2, r: 5 } : null;
      this.fillRandomNoStartConnection(startRows, opening);
      this.computeFlow();
    }

    arcadeDropInterval() {
      // RocketMania.RWG 0x42a890: Easy 0.80s, Med 0.60s, Hard 0.40s; from lvl 11+ (0-idx >= 10),
      // -0.05s per level floored at 0.20s.
      const base = C.FALL_INTERVAL[this.game.difficulty] || 0.60;
      const lvl0 = Math.max(0, (this.game.level || 1) - 1);
      if (lvl0 >= 10) {
        return Math.max(C.FALL_INTERVAL_MIN || 0.20, base - (lvl0 - 10) * (C.FALL_SPEEDUP_STEP || 0.05));
      }
      return base;
    }

    fillRandomNoStartConnection(startRows, opening = false) {
      // Matches RocketMania.RWG 0x428780 (FillBoard): fill randomly and loop while
      // any path already connects (0x428ae0).
      const firstRow = this.rows - (startRows || this.rows);
      for (let attempt = 0; attempt < 50; attempt++) {
        for (let r = firstRow; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            this.grid[r][c] = this.makeTile(c, r);
          }
        }
        // Reapply before every connectivity check, including random rerolls.
        if (opening) {
          CLASSIC_OPENING.forEach((row, y) => row.forEach(([type, rot], c) => {
            Object.assign(this.grid[y + 4][c], { type, rot });
          }));
        }
        if (!this.computeFlow()) return;
      }
      if (opening) {
        // Keep the preset intact even if every random draw connected.
        for (let r = 0; r < this.rows; r++) {
          if (r < 4 || r >= 4 + CLASSIC_OPENING.length) {
            for (const tile of this.grid[r]) Object.assign(tile, { type: "straight", rot: 0 });
          }
        }
        this.computeFlow();
        return;
      }
      this.ensureNoStartConnection();
    }

    /* ---------- generation ---------- */

    pickType() {
      // Exact linear interpolation from RocketMania.RWG 0x42a460 & 0x4e6800/0x4e6828.
      const mode = this.game.mode;
      const diff = this.game.difficulty;
      const lvl0 = Math.max(0, (this.game.level || 1) - 1);
      const ramp = (C.PIPE_WEIGHT_RAMP && C.PIPE_WEIGHT_RAMP[diff]) || 40;
      const t = Math.min(1, lvl0 / ramp);
      const startW = C.PIPE_WEIGHTS.start;
      const endW = (C.PIPE_WEIGHTS.end[mode] && C.PIPE_WEIGHTS.end[mode][diff]) || startW;
      const names = ["straight", "corner", "tee", "cross", "stub"];
      const list = [];
      for (let i = 0; i < names.length; i++) {
        const w = Math.floor(startW[i] + (endW[i] - startW[i]) * t);
        if (w > 0) list.push([names[i], w]);
      }
      return U.weighted(list);
    }

    pickCoinTier() {
      // RocketMania.RWG 0x42a6b0 (level 0-indexed)
      const lvl0 = Math.max(0, (this.game.level || 1) - 1);
      if (lvl0 < 3) return 0;
      if (lvl0 < 10) return U.randInt(0, 1);
      if (lvl0 < 15) return U.randInt(0, 2);
      if (lvl0 < 20) return U.randInt(0, 3);
      return U.randInt(0, 3); // capped to 4 sprite tiers (bronze/silver/gold/platinum)
    }

    pickItem() {
      const mode = this.game.mode;
      const lvl0 = Math.max(0, (this.game.level || 1) - 1);
      // Guaranteed Classic clock trigger (0x423ca0 + 0x426620)
      if (mode === "classic" && lvl0 >= 7 && !this.clockSpawned &&
          ((this.clockThreshold > 0 && this.game.timeLeft < this.clockThreshold) || this.game.timeLeft < 10)) {
        this.clockSpawned = true;
        return { kind: "clock" };
      }
      if (mode === "strategy") return null; // Strategy matches spawn via combo (0x423e20)
      // Exact item spawn gate from 0x42a570 / 0x42a720
      if (lvl0 === 0) return null;
      const denom = lvl0 < 21 ? (56 - lvl0) : 30;
      if (Math.floor(Math.random() * denom) !== 0) return null;
      // Exact unlock levels & weights from 0x42a600 / 0x42a5c0
      const wCoin = lvl0 >= 3 ? 15 : 0;
      const wGem = lvl0 >= 5 ? 15 : 0;
      const wClock = (lvl0 >= 7 && mode === "classic" && !this.clockSpawned) ? 10 : 0;
      const total = wCoin + wGem + wClock;
      if (total <= 0) return null;
      const roll = Math.floor(Math.random() * total);
      if (roll < wCoin) {
        const tier = this.pickCoinTier();
        const val = C.COIN_VALUES[tier] || 1;
        return { kind: "coin" + val, value: val };
      }
      if (roll < wCoin + wGem) {
        const n = U.randInt(1, 5);
        return { kind: "gem" + n, value: (C.GEM_VALUES && C.GEM_VALUES[n - 1]) || 500 };
      }
      this.clockSpawned = true;
      return { kind: "clock" };
    }

    makeTile(c, r) {
      const item = this.pickItem();
      return {
        type: this.pickType(), rot: U.randInt(0, 3), item,
        fallOffset: 0, fallT: 0, fallDur: 0.3, fromRow: r,
        burn: 0, burnDelay: 0, burnt: false,
        rotAngle: 0, rotStartTick: 0,
        glow: 0, scale: 1, born: this.time,
      };
    }

    tileForMask(mask) {
      const candidates = [
        ["straight", 5], ["corner", 3], ["tee", 14], ["cross", 15],
      ];
      for (const [type, base] of candidates) {
        for (let rot = 0; rot < 4; rot++) {
          if (rotMask(base, rot) === mask) return { type, rot };
        }
      }
      return { type: "cross", rot: 0 };
    }

    dirBetween(a, b) {
      if (b.c > a.c) return 2;
      if (b.c < a.c) return 8;
      if (b.r > a.r) return 4;
      return 1;
    }

    carveSolution(startRows) {
      const firstRow = this.rows - (startRows || this.rows);
      const r0 = U.randInt(firstRow, this.rows - 1);
      const r1 = U.randInt(firstRow, this.rows - 1);
      const positions = [];
      if (r1 === r0) {
        for (let c = 0; c < this.cols; c++) positions.push({ c, r: r0 });
      } else {
        const turnCol = U.randInt(1, this.cols - 2);
        for (let c = 0; c <= turnCol; c++) positions.push({ c, r: r0 });
        const step = r1 > r0 ? 1 : -1;
        for (let r = r0 + step; ; r += step) {
          positions.push({ c: turnCol, r });
          if (r === r1) break;
        }
        for (let c = turnCol + 1; c < this.cols; c++) positions.push({ c, r: r1 });
      }

      const pathKeys = new Set();
      const specList = [];
      for (let i = 0; i < positions.length; i++) {
        const p = positions[i];
        const dirs = [];
        if (i === 0) dirs.push(8);
        else dirs.push(this.dirBetween(p, positions[i - 1]));
        if (i === positions.length - 1) dirs.push(2);
        else dirs.push(this.dirBetween(p, positions[i + 1]));
        let mask = 0;
        for (const d of dirs) mask |= d;
        const spec = this.tileForMask(mask);
        const t = this.grid[p.r][p.c];
        if (t) { t.type = spec.type; t.rot = spec.rot; }
        pathKeys.add(p.c + "," + p.r);
        specList.push({ c: p.c, r: p.r, type: spec.type, rot: spec.rot });
      }
      this.solutionSpec = specList;

      // Break the guaranteed path so the level never starts with a live fuse.
      const breakable = positions.filter((p) => {
        const t = this.grid[p.r][p.c];
        return t && (t.type === "straight" || t.type === "corner");
      });
      if (breakable.length) {
        const b = U.choice(breakable);
        const t = this.grid[b.r][b.c];
        t.rot = (t.rot + 1) % 4;
      }

      // Remove any accidental alternative connection while protecting the
      // carved path's tile *types* (its rotations always remain a solution).
      let guard = 0;
      while (this.computeFlow() && guard++ < 140) {
        const hot = [];
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const t = this.grid[r][c];
            if (t && t.flow && !pathKeys.has(c + "," + r)) hot.push({ c, r });
          }
        }
        if (hot.length) {
          const p = U.choice(hot);
          const t = this.grid[p.r][p.c];
          if (t.type === "cross") { t.type = "corner"; t.rot = U.randInt(0, 3); }
          else t.rot = (t.rot + 1) % 4;
        } else {
          const p = U.choice(positions);
          const t = this.grid[p.r][p.c];
          if (t) t.rot = (t.rot + 1) % 4;
        }
      }
      this.computeFlow();
    }

    verifySolution() {
      if (!this.solutionSpec || !this.solutionSpec.length) return false;
      const backup = [];
      for (const s of this.solutionSpec) {
        const t = this.grid[s.r] && this.grid[s.r][s.c];
        if (!t) return false;
        backup.push({ c: s.c, r: s.r, type: t.type, rot: t.rot });
        t.type = s.type;
        t.rot = s.rot;
      }
      const ok = this.computeFlow();
      for (const b of backup) {
        const t = this.grid[b.r][b.c];
        if (t) { t.type = b.type; t.rot = b.rot; }
      }
      this.computeFlow();
      return ok;
    }

    ensureNoStartConnection(tries) {
      for (let outer = 0; outer < 20; outer++) {
        let n = 0;
        while (this.computeFlow() && n < 120) {
          const cell = this.firstHotCell();
          if (!cell) break;
          const t = this.grid[cell.r][cell.c];
          if (!t) break;
          if (t.type === "cross") {
            t.type = U.choice(["straight", "corner", "tee"]);
            t.rot = U.randInt(0, 3);
          } else {
            t.rot = (t.rot + 1) % 4;
          }
          n++;
        }
        if (!this.ready) return;
        // Extremely dense layouts can keep re-forming a path; reroll completely.
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const t = this.grid[r][c];
            if (t) { t.type = this.pickType(); t.rot = U.randInt(0, 3); }
          }
        }
      }
      this.computeFlow();
    }

    firstHotCell() {
      let fallback = null;
      for (let r = this.rows - 1; r >= 0; r--) {
        for (let c = this.cols - 1; c >= 0; c--) {
          const t = this.grid[r][c];
          if (!t) continue;
          if (t.flow === 3 && t.type !== "cross") return { c, r };
          if (t.flow === 3 && !fallback) fallback = { c, r };
        }
      }
      if (fallback) return fallback;
      for (let r = this.rows - 1; r >= 0; r--) {
        for (let c = this.cols - 1; c >= 0; c--) {
          const t = this.grid[r][c];
          if (t && t.flow) return { c, r };
        }
      }
      return null;
    }

    demoLevel() {
      // A reliable, visually interesting board for the headless verification
      // snapshots: one long horizontal fuse with a tee branch and a cross.
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[r][c]) this.grid[r][c] = this.makeTile(c, r);
        }
      }
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (t) { t.item = null; }
        }
      }
      const row = 4;
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[row][c];
        if (!t) continue;
        t.type = "straight"; t.rot = 1; t.item = null;
        if (c === 2) { t.type = "tee"; t.rot = 0; t.item = { kind: "coin5", value: 5 }; }
        if (c === 4) { t.type = "cross"; t.rot = 0; t.item = null; }
      }
      // Up branch to row 3's rocket.
      const up = this.grid[3][4];
      if (up) { up.type = "corner"; up.rot = 1; up.item = { kind: "gem3", value: 750 }; }
      const upEdge = this.grid[3][5];
      if (upEdge) { upEdge.type = "straight"; upEdge.rot = 1; upEdge.item = null; }
      // Down branch from the tee to row 5's rocket.
      const down = this.grid[5][2];
      if (down) { down.type = "corner"; down.rot = 0; down.item = { kind: "clock" }; }
      for (let c = 3; c <= 5; c++) {
        const t = this.grid[5][c];
        if (t) { t.type = "straight"; t.rot = 1; t.item = c === 4 ? { kind: "coin10", value: 10 } : null; }
      }
      this.phase = "idle"; this.burn = null; this.igniteTimer = 0;
      this.computeFlow();
    }

    /* ---------- flow ---------- */

    maskOf(t) {
      if (!t) return 0;
      return rotMask(C.TILE_TYPES[t.type].mask, t.rot);
    }

    cellAt(c, r) {
      if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return null;
      return this.grid[r][c];
    }

    computeFlow() {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (t) t.flow = 0;
        }
      }
      const src = new Uint8Array(this.cols * this.rows);
      const dst = new Uint8Array(this.cols * this.rows);
      const dm = new Int16Array(this.cols * this.rows);
      const dr = new Int16Array(this.cols * this.rows);
      const q = [];
      for (let r = 0; r < this.rows; r++) {
        if (!this.matches[r]) continue;
        if (this.game.mode === "strategy" && this.game.matchCount <= 0) continue;
        const t = this.grid[r][0];
        if (t && (this.maskOf(t) & 8)) { src[r * this.cols] = 1; q.push([0, r]); }
      }
      this.flood(q, src, dm);
      q.length = 0;
      for (let r = 0; r < this.rows; r++) {
        const rk = this.rockets[r];
        if (!rk || rk.state !== "idle") continue;
        const t = this.grid[r][this.cols - 1];
        if (t && (this.maskOf(t) & 2)) { dst[r * this.cols + this.cols - 1] = 1; q.push([this.cols - 1, r]); }
      }
      this.flood(q, dst, dr);
      let anyHot = false;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (!t) continue;
          const i = r * this.cols + c;
          t.flow = (src[i] ? 1 : 0) | (dst[i] ? 2 : 0);
          t.dMatch = dm[i];
          t.dRocket = dr[i];
          if (t.flow === 3) anyHot = true;
        }
      }
      this.ready = anyHot;
      this.flowDirty = false;
      return anyHot;
    }

    flood(queue, visited, dist) {
      const idx = (c, r) => r * this.cols + c;
      let head = 0;
      while (head < queue.length) {
        const [c, r] = queue[head++];
        const t = this.grid[r][c];
        if (!t) continue;
        const from = dist ? idx(c, r) : 0;
        const m = this.maskOf(t);
        for (const d of DIRS) {
          if (!(m & d)) continue;
          const nc = c + (d === 2 ? 1 : d === 8 ? -1 : 0);
          const nr = r + (d === 4 ? 1 : d === 1 ? -1 : 0);
          if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
          const nt = this.grid[nr][nc];
          if (!nt) continue;
          if (!(this.maskOf(nt) & opposite(d))) continue;
          const i = idx(nc, nr);
          if (visited[i]) continue;
          visited[i] = 1;
          if (dist) dist[i] = dist[from] + 1;
          queue.push([nc, nr]);
        }
      }
    }

    componentFrom(c, r) {
      const seen = new Set();
      const stack = [[c, r]];
      const key = (x, y) => x + "," + y;
      seen.add(key(c, r));
      while (stack.length) {
        const [x, y] = stack.pop();
        const t = this.grid[y][x];
        if (!t) continue;
        const m = this.maskOf(t);
        for (const d of DIRS) {
          if (!(m & d)) continue;
          const nx = x + (d === 2 ? 1 : d === 8 ? -1 : 0);
          const ny = y + (d === 4 ? 1 : d === 1 ? -1 : 0);
          if (nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows) continue;
          const nt = this.grid[ny][nx];
          if (!nt) continue;
          if (!(this.maskOf(nt) & opposite(d))) continue;
          const k = key(nx, ny);
          if (seen.has(k)) continue;
          seen.add(k);
          stack.push([nx, ny]);
        }
      }
      return seen;
    }

    /* ---------- interaction ---------- */

    cellFromPoint(x, y) {
      const gx = x - C.GRID.x, gy = y - C.GRID.y;
      if (gx < 0 || gy < 0 || gx >= this.cols * this.tile || gy >= this.rows * this.tile) return null;
      return { c: Math.floor(gx / this.tile), r: Math.floor(gy / this.tile) };
    }

    overDropZone(x, y) {
      return x >= C.GRID.x && x <= C.GRID.x + this.cols * this.tile && y >= 24 && y < C.GRID.y;
    }

    canInteract() {
      return this.game.state === "playing" && !this.game.paused &&
        (this.phase === "idle" || this.phase === "igniting") && !this.game.levelComplete;
    }

    rotate(c, r, dir) {
      if (!this.canInteract()) return false;
      const t = this.cellAt(c, r);
      if (!t) return false;
      this.game.timerStarted = true;
      t.rot = (t.rot + (dir < 0 ? 3 : 1)) % 4;
      // Exact smooth rotation offset from RocketMania.RWG 0x428340: ±PI/2 eased at 100 Hz.
      t.rotAngle = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
      t.rotStartTick = this.tickCount || 0;
      t.glow = 1;
      this.flowDirty = true;
      this.computeFlow();
      // 0x4282a0: rotating a tile during grace cancels the ignition countdown if broken.
      if (this.phase === "igniting" && !this.ready) {
        this.phase = "idle";
        this.igniteTimer = 0;
        this.connectSoundPlayed = false;
      }
      const x = C.GRID.x + c * this.tile + this.tile / 2;
      const y = C.GRID.y + r * this.tile + this.tile / 2;
      this.game.fx.spark(x, y, "#ffd24a", 4, 70, { gravity: 60 });
      this.game.sfx("rotate", { volume: 0.55, rate: U.rand(0.94, 1.08) });
      if (this.ready) this.game.hintOnce("fuseReady");
      return true;
    }

    beginDrag(c, r, x, y) {
      if (!this.canInteract() || !this.game.modeCfg.drag) return false;
      const t = this.cellAt(c, r);
      if (!t) return false;
      this.drag = { from: { c, r }, to: { c, r }, x, y, moved: false, tile: t };
      return true;
    }

    updateDrag(x, y) {
      if (!this.drag) return;
      this.drag.x = x; this.drag.y = y;
      const cell = this.cellFromPoint(x, y);
      this.drag.to = cell || null;
      if (Math.abs(x - (C.GRID.x + this.drag.from.c * this.tile + 21)) > 6 ||
          Math.abs(y - (C.GRID.y + this.drag.from.r * this.tile + 21)) > 6) {
        this.drag.moved = true;
      }
    }

    endDrag() {
      if (!this.drag) return false;
      const d = this.drag;
      this.drag = null;
      if (!d.moved || !d.to || d.to.c === d.from.c) return false;
      const t = this.grid[d.from.r][d.from.c];
      if (!t) return false;
      const targetHeight = this.columnHeight(d.to.c);
      if (targetHeight >= this.rows) return false;
      const destRow = this.rows - 1 - targetHeight;
      // RocketMania.RWG 0x4281a0: landing row must be same level or lower (srcRow <= destRow).
      if (d.from.r > destRow) return false;
      this.grid[d.from.r][d.from.c] = null;
      this.grid[destRow][d.to.c] = t;
      t.fallOffset = this.tile * 0.6;
      t.fallStart = t.fallOffset;
      t.fallT = 0;
      t.fallDur = 0.18;
      this.applyGravity(false);
      this.computeFlow();
      this.game.sfx("bump", { volume: 0.5 });
      const hx = C.GRID.x + d.to.c * this.tile + 21;
      const hy = C.GRID.y + destRow * this.tile + 21;
      this.game.fx.spark(hx, hy, "#ffd24a", 5, 70, { gravity: 50 });
      return true;
    }

    columnHeight(c) {
      let h = 0;
      for (let r = this.rows - 1; r >= 0; r--) {
        if (this.grid[r][c]) h++;
        else break;
      }
      return h;
    }

    /* ---------- update ---------- */

    update(dt) {
      this.time += dt;
      this.tickAccum = (this.tickAccum || 0) + dt;
      while (this.tickAccum >= 0.01) {
        this.tickAccum -= 0.01;
        this.tickCount = (this.tickCount || 0) + 1;
        if (this.stepRotations) this.stepRotations();
      }
      for (let r = 0; r < this.rows; r++) {
        if (this.torchFlash[r] > 0) this.torchFlash[r] -= dt;
      }
      if (this.game.state !== "playing") return;
      this.updateFalls(dt);
      this.updateCoinPops(dt);
      this.updateCoinFlights(dt);
      this.updateItemFlights(dt);
      this.updateBombFuses(dt);
      this.updateFusePopups(dt);
      for (let r = 0; r < this.rockets.length; r++) {
        const rk = this.rockets[r];
        if (rk.state === "launching") {
          rk.timer -= dt;
          if (rk.timer <= 0) {
            rk.state = "idle";
            // The re-mounted rocket re-establishes the right-side (rocket) seed,
            // so connectivity must be re-judged in real time. Without this the
            // fallen/mounted row keeps its stale flow (white/gold) and never
            // re-forms the match<->rocket circuit until the player rotates a tile.
            // flowDirty is consumed by the idle/igniting path below (and by
            // afterSettle when a burn/settle is still in flight), matching the
            // invalidation used by dropTile and afterSettle.
            this.flowDirty = true;
          }
        }
      }
      if (this.phase === "burning") {
        this.updateBurn(dt);
        return;
      }
      if (this.phase === "settling") {
        this.settleTimer -= dt;
        if (this.settleTimer <= 0) this.afterSettle();
        return;
      }
      if (this.phase === "launching") return;

      if (this.game.modeCfg.falling) this.updateArcade(dt);

      if (this.flowDirty) this.computeFlow();
      if (this.ready) {
        // The glow/connection sound belongs to the moment the circuit closes,
        // not to the end of the burn.
        if (!this.connectSoundPlayed) {
          this.connectSoundPlayed = true;
          this.game.sfx("tube", { volume: 0.55 });
        }
        if (this.igniteTimer <= 0) this.igniteTimer = C.BURN_GRACE;
        this.igniteTimer -= dt;
        this.phase = "igniting";
        if (this.igniteTimer <= 0) this.launch();
      } else {
        this.igniteTimer = 0;
        this.connectSoundPlayed = false;
        this.phase = "idle";
      }
    }

    updateFalls(dt) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (!t) continue;
          if (t.fallOffset > 0) {
            t.fallT += dt;
            const k = Math.min(1, t.fallT / Math.max(0.01, t.fallDur));
            const start = t.fallStart || t.fallOffset;
            t.fallOffset = Math.max(0, start * (1 - U.easeOutCubic(k)));
            if (k >= 1) t.fallOffset = 0;
          }
          if (t.item && t.item.dropOffset > 0) {
            t.item.dropT = (t.item.dropT || 0) + dt;
            if (t.item.dropT >= 0) {
              const k = Math.min(1, t.item.dropT / Math.max(0.01, t.item.dropDur || 0.5));
              const start = t.item.dropStart || t.item.dropOffset;
              // Smooth accelerated drop onto the tile (video1.mkv c_03 -> c_06)
              t.item.dropOffset = Math.max(0, start * (1 - k * k));
              if (k >= 1) t.item.dropOffset = 0;
            }
          }
        }
      }
    }

    updateCoinPops(dt) {
      for (let i = this.coinPops.length - 1; i >= 0; i--) {
        const c = this.coinPops[i];
        c.t += dt;
        if (c.t < 0) continue;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 60 * dt;
        c.rot += c.spin * dt;
        if (c.t >= c.dur) this.coinPops.splice(i, 1);
      }
    }

    updateCoinFlights(dt) {
      // Exact coin collection flight (RocketMania.RWG 0x423270 case 6 & 0x424730 subtype 7):
      // flies linearly to Coins Collected jar (135, 420) at 0.02/tick (0.50 s),
      // banking into coinBox and playing denomination SFX ONLY on arrival!
      if (!this.coinFlights || !this.coinFlights.length) return;
      const stepDt = Math.min(dt, 0.05);
      for (let i = this.coinFlights.length - 1; i >= 0; i--) {
        const f = this.coinFlights[i];
        f.progress += f.rate * stepDt;
        const p = Math.min(1, f.progress);
        f.x = f.sx + (f.tx - f.sx) * p;
        f.y = f.sy + (f.ty - f.sy) * p - Math.sin(p * Math.PI) * 26;
        if (f.progress < 1) continue;
        this.coinFlights.splice(i, 1);
        const v = f.value || 1;
        if (v >= 10) {
          this.game.sfx("coin2", { volume: 0.65 });
          this.game.sfx("coin5", { volume: 0.65 });
        } else if (v >= 5) {
          this.game.sfx("coin5", { volume: 0.65 });
        } else if (v >= 2) {
          this.game.sfx("coin2", { volume: 0.65 });
        } else {
          this.game.sfx("coin1", { volume: 0.65 });
        }
        this.game.addCoins(v);
      }
    }

    updateItemFlights(dt) {
      // Exact pickup flights (RocketMania.RWG 0x423270 cases 2/10/0xc & 0x424730):
      // gem & match fly to score/match plate (40, 70); clock flies to lantern (376, 40)
      // at 0.02/tick (0.50 s) and plays ice2 (0x34) + adds +10 s freeze on arrival!
      if (!this.itemFlights || !this.itemFlights.length) return;
      const stepDt = Math.min(dt, 0.05);
      for (let i = this.itemFlights.length - 1; i >= 0; i--) {
        const f = this.itemFlights[i];
        f.progress += f.rate * stepDt;
        const p = Math.min(1, f.progress);
        f.x = f.sx + (f.tx - f.sx) * p;
        f.y = f.sy + (f.ty - f.sy) * p - Math.sin(p * Math.PI) * 24;
        if (f.progress < 1) continue;
        this.itemFlights.splice(i, 1);
        if (f.kind === "clock") {
          this.game.sfx("ice2", { volume: 0.72 });
          this.game.addFreeze(C.CLOCK_FREEZE_SEC || 10);
        } else if (f.kind === "match") {
          this.game.addMatches(1);
        }
      }
    }

    updateBombFuses(dt) {
      // Exact lit-bomb fuse delay (RocketMania.RWG 0x423270 case 0 -> 0x424730 subtype 1):
      // swells for 85 ticks (0.85 s) emitting sparks, then plays Explosion 01 (0x32) TWICE!
      if (!this.bombFuses || !this.bombFuses.length) return;
      for (let i = this.bombFuses.length - 1; i >= 0; i--) {
        const bf = this.bombFuses[i];
        bf.elapsed += dt;
        if (bf.elapsed < bf.dur) continue;
        this.bombFuses.splice(i, 1);
        this.game.sfx("bomb", { volume: 0.85 });
        this.game.sfx("bomb", { volume: 0.65, rate: 0.94 });
        this.game.fx.explosion(bf.x, bf.y, 1.35, "#ffb347");
        this.game.fx.shake(6, 0.35);
      }
    }

    updateFusePopups(dt) {
      // Exact fade duration from RocketMania.RWG 0x424730 & draw_entity_over.c case 9:
      // 255 ticks @ 100 Hz = 2.55 s linear fade.
      if (!this.fusePopups || !this.fusePopups.length) return;
      for (let i = this.fusePopups.length - 1; i >= 0; i--) {
        const p = this.fusePopups[i];
        p.age += dt;
        if (p.age >= p.dur) this.fusePopups.splice(i, 1);
      }
    }

    updateArcade(dt) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        if (this.fastDropLeft > 0) {
          this.fastDropLeft--;
          this.spawnTimer = 0.02; // 2 ticks @ 100 Hz (0x424010)
        } else {
          this.spawnTimer = this.arcadeDropInterval();
        }
        this.dropTile();
        this.dropped++;
      }
      let anyFull = false;
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[0][c]) anyFull = true;
      }
      if (anyFull) {
        if (!this.danger) {
          this.danger = true;
          this.dangerTime = 5.0; // 500 ticks @ 100 Hz (0x426860)
          this.game.sfx("danger", { volume: 0.8 });
          this.game.toastKey("danger", "warn");
        }
        this.dangerTime -= dt;
        if (this.dangerTime <= 0) {
          this.game.gameOver("boardFull");
        }
      } else {
        this.danger = false;
        this.dangerTime = 0;
      }
    }

    dropTile(column) {
      const cols = U.shuffle([...Array(this.cols).keys()]);
      const order = column != null ? [column] : cols;
      for (const c of order) {
        let target = -1;
        for (let r = this.rows - 1; r >= 0; r--) {
          if (!this.grid[r][c]) { target = r; break; }
        }
        if (target < 0) continue;
        const t = this.makeTile(c, target);
        t.fallOffset = (target + 1) * this.tile;
        t.fallStart = t.fallOffset;
        t.fallT = 0;
        t.fallDur = 0.35;
        this.grid[target][c] = t;
        this.flowDirty = true;
        return true;
      }
      return false;
    }

    dropRow() {
      // RocketMania.RWG 0x4283e0 + 0x424010: fast-drops next 5 tiles at 2-tick interval.
      if (!this.game.modeCfg.falling || !this.canInteract()) return;
      this.fastDropLeft = 5;
      this.spawnTimer = 0;
      this.game.sfx("bump", { volume: 0.6 });
    }

    /* ---------- launch & burn ---------- */

    launch() {
      if (this.phase === "burning" || this.phase === "settling" || this.phase === "launching") return;
      const launched = [];
      const burnSet = new Set();
      const key = (c, r) => c + "," + r;
      for (let r = 0; r < this.rows; r++) {
        const rk = this.rockets[r];
        if (!rk || rk.state !== "idle") continue;
        const t = this.grid[r][this.cols - 1];
        if (!t || !(this.maskOf(t) & 2)) continue;
        if (!(t.flow & 1)) continue;
        launched.push(rk);
        const comp = this.componentFrom(this.cols - 1, r);
        for (const k of comp) burnSet.add(k);
      }
      if (!launched.length) { this.phase = "idle"; this.igniteTimer = 0; return; }

      this.phase = "burning";
      this.connectSoundPlayed = false;
      const inComboWindow = (this.time - this.lastLaunchAt) < (C.COMBO_WINDOW || 2.5);
      this.combo = inComboWindow ? this.combo + 1 : 1;
      const isBackToBackCombo = inComboWindow && this.combo > 2;
      if (this.combo > 1) this.game.sfx("ting", { volume: 0.5, rate: 1 + this.combo * 0.06 });
      const coinItems = [];
      let coinCount = 0;
      let gemPoints = 0;
      let freeze = 0;
      let matchGain = 0;
      const bombs = [];
      const dist = this.burnDistances(burnSet);
      let maxDelay = 0;
      for (const k of burnSet) {
        const [c, r] = k.split(",").map(Number);
        const t = this.grid[r][c];
        if (!t) continue;
        const d = dist.get(k) || 0;
        // RocketMania.RWG 0x425ca0: spark travels 1/6 tile per 100 Hz tick (~0.06s/tile).
        t.burnDelay = d * 0.06;
        t.burn = 0.001;
        t.burnt = false;
        t.contactDone = false;
        maxDelay = Math.max(maxDelay, t.burnDelay);
        if (t.item) {
          const item = t.item;
          if (item.kind === "bomb") {
            bombs.push({ c, r });
            t.contactKind = "bomb";
          } else if (item.kind === "clock") {
            freeze += (C.CLOCK_FREEZE_SEC || 10);
            t.contactKind = "clock";
          } else if (item.kind === "match") {
            matchGain++;
            t.contactKind = "match";
          } else if (item.kind.startsWith("gem")) {
            const n = Number(item.kind.slice(3));
            const pts = (C.GEM_VALUES && C.GEM_VALUES[n - 1]) || 500;
            gemPoints += pts;
            t.contactKind = "gem";
            t.contactValue = pts;
            t.contactFrame = n;
          } else if (item.kind.startsWith("coin")) {
            coinCount++;
            coinItems.push({ value: item.value || 1 });
            t.contactKind = "coin";
            t.contactValue = item.value || 1;
          }
        }
      }

      // Bombs blast tiles in circle dr*dr + dc*dc <= 12 (RocketMania.RWG 0x427c50).
      const destroyed = new Set();
      const pendingBombs = [];
      const radSq = C.BOMB_RADIUS_SQ || 12;
      const rad = Math.ceil(Math.sqrt(radSq));
      for (const b of bombs) {
        const bt = this.grid[b.r][b.c];
        if (!bt) continue;
        bt.contactKind = "bomb";
        const nd = bt.burnDelay + 0.12;
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            if (dr === 0 && dc === 0) continue;
            if (dr * dr + dc * dc > radSq) continue;
            const c = b.c + dc, r = b.r + dr;
            if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) continue;
            const t = this.grid[r][c];
            if (!t) continue;
            const k = c + "," + r;
            if (!burnSet.has(k)) {
              burnSet.add(k);
              t.burnDelay = nd;
              t.burn = 0.001;
              t.burnt = false;
              t.contactDone = false;
              t.contactKind = null;
              destroyed.add(k);
              pendingBombs.push({ c, r, delay: nd });
            } else if (t.burnDelay > nd + 0.25) {
              t.burnDelay = Math.max(0.06, nd);
            }
            t.item = null;
            maxDelay = Math.max(maxDelay, t.burnDelay);
          }
        }
      }

      const n = launched.length;
      const diff = this.game.diff.mult;
      // RocketMania.RWG 0x4259c0: ALL base points go through diffMult then uncapped coinMult!
      const coinMult = coinCount > 1 ? coinCount : 1;
      const addPts = (base) => Math.trunc(base * diff) * coinMult;
      const fuseBase = burnSet.size * 5;
      let rocketBase = 0;
      // Keep connected rockets mounted ("idle") until the traveling spark actually
      // reaches the rocket fuse at the right edge (c === cols - 1 -> overshoot spark).
      const pendingRockets = new Map();
      for (const rk of launched) {
        const lvl = Math.min(10, rk.level || 1);
        // 0x425ed1: Strategy rockets are always worth 100 base points (ignores tier).
        rocketBase += this.game.mode === "strategy" ? 100 : 100 * lvl;
        pendingRockets.set(rk.row, rk);
      }
      const multiBase = C.MULTI_BONUS[n] || 0;
      // 0x4254b2: 2000 first combo, 4000 back-to-back combo.
      const comboBase = this.combo > 1 ? (isBackToBackCombo ? 4000 : 2000) : 0;
      const gained = addPts(fuseBase) + addPts(rocketBase) + addPts(comboBase) + addPts(multiBase) + addPts(gemPoints);
      this.game.addScore(gained);
      // Note: Coins, clocks, gems, and bonus matches animate to their HUD targets
      // and apply their arrival effects (coinBox / +10s ice freeze / +1 match) on landing
      // (RocketMania.RWG 0x423270 & 0x424730).
      this.game.timerStarted = true;
      this.game.onLaunch({
        rockets: n, fuse: burnSet.size, gained, coinCount, gemPoints,
        combo: this.combo, rows: launched.map((r) => r.row),
      });
      this.levelStats.fuse += burnSet.size;
      this.levelStats.launched += n;
      this.levelStats.coins += coinCount;
      this.levelStats.gems += gemPoints;
      this.levelStats.matches += matchGain;
      this.levelStats.longest = Math.max(this.levelStats.longest, burnSet.size);
      this.levelStats.score += gained;
      this.lastLaunchAt = this.time;

      if (n >= 2) {
        // Exact RocketMania.RWG 0x425490 tiered applause (0x1a + floor(n/2), clamped to 0x1d):
        // n=2..3 -> crowd1 (0x1b), n=4..5 -> crowd2 (0x1c), n>=6 -> crowd3 (0x1d).
        const appTier = Math.min(3, Math.floor(n / 2));
        this.game.sfx("crowd" + appTier, { volume: 0.45 });
        // Bonus coins / matches drop onto upper-half tiles at finishBurn() (0x425490 -> 0x42aa40 -> 0x428d10).
      }
      if (n >= 5) {
        this.game.fx.floating(C.W / 2, 150, RM.I18N.t("multiLaunch", { n }), "#ffd24a", 26, 0.2);
        this.game.fx.shake(4, 0.4);
      }
      if (this.combo > 1) {
        this.game.fx.floating(C.W / 2, 200, RM.I18N.t("combo", { n: this.combo }), "#7ef0b0", 22, 0.1);
      }

      // Track exact rocket count and launch order for 0x425490 middle-rocket "Ooh!" crowd SFX
      const rocketOrders = new Map();
      launched.forEach((rk, idx) => rocketOrders.set(rk.row, idx));
      this.burn = {
        set: burnSet, t: 0, dur: maxDelay + 0.18, done: false,
        destroyed, pendingBombs, pendingRockets, rocketOrders, launched: n,
        ageMatches: this.game.mode === "strategy" && this.combo <= 1,
      };
      // RocketMania.RWG 0x425b50 & 0x429060: reset running fuse & coin-touch counters
      // BEFORE initial sparks so every burnt tile increments the left-side score readout
      // and coin touch pitches escalate 0x29..0x2c (ting2/ting4/ting6/ting8).
      this.coinTouchCount = 0;
      this.gemTouchCount = 0;
      this.fuseCount = 0;
      this.sparks = [];
      const litRows = [];
      for (let r = 0; r < this.rows; r++) {
        const t = this.grid[r][0];
        if (t && burnSet.has("0," + r) && (this.maskOf(t) & 8)) {
          this.spawnSpark(r, -1, r, 0, false);
          litRows.push(r);
        }
      }
      if (!litRows.length) {
        // Fallback if a custom test board has no col-0 west opening.
        for (const k of burnSet) {
          const [c, r] = k.split(",").map(Number);
          this.spawnSpark(r, c - 1, r, c, false);
          litRows.push(r);
          break;
        }
      }
      this.fuseRow = litRows.length ? litRows[Math.floor(litRows.length / 2)] : -1;
      this.game.sfx("fuseShort", { volume: 0.55 });
      this.phase = "burning";
    }

    updateBurn(dt) {
      const b = this.burn;
      if (!b) { this.phase = "idle"; return; }
      b.t += dt;
      // Advance live traveling sparks (normal 0.06s/tile, dead-end overshoot 0.03s).
      if (this.updateSparks) this.updateSparks(dt);
      // Trigger bomb-blast ring tiles once their fuse delay elapses.
      let pendingLeft = 0;
      if (b.pendingBombs) {
        for (let i = b.pendingBombs.length - 1; i >= 0; i--) {
          const pb = b.pendingBombs[i];
          if (b.t >= pb.delay) {
            b.pendingBombs.splice(i, 1);
            const t = this.grid[pb.r][pb.c];
            if (t) {
              t.burnt = true;
              t.burn = 0.65;
              this.game.fx.smoke(C.GRID.x + pb.c * this.tile + 21, C.GRID.y + pb.r * this.tile + 21, "rgba(255,190,90,.3)", 2);
            }
          } else {
            pendingLeft++;
          }
        }
      }
      // RocketMania.RWG 0x426f40 + 0x425490: wait until ALL sparks (including dead-end overshoots) finish.
      if (this.sparks.length === 0 && pendingLeft === 0) {
        this.finishBurn();
      }
    }

    finishBurn() {
      const b = this.burn;
      if (!b) return;
      const pendingN = b.launched || 0;
      // RWG 0x425e30 dispatches one pitch per volley, capped at ID 0x22.
      if (pendingN > 0) this.game.sfx("volley" + Math.min(5, pendingN), { volume: 0.65, force: true });
      // Safety net: launch any connected rocket not already triggered by a spark.
      if (b.pendingRockets && b.pendingRockets.size && this.igniteRocketRow) {
        for (const row of Array.from(b.pendingRockets.keys())) {
          this.igniteRocketRow(row);
        }
      }
      // Exact RocketMania.RWG 0x429080 -> 0x425a60: freeze final left-side fuse score
      // as a 2.55 s fading popup (subtype 9) beside the middle lit match row.
      if (this.fuseRow >= 0 && this.fuseCount > 0) {
        this.fusePopups.push({ row: this.fuseRow, count: this.fuseCount, age: 0, dur: 2.55 });
      }
      this.fuseRow = -1;
      for (const k of b.set) {
        const [c, r] = k.split(",").map(Number);
        const t = this.grid[r][c];
        if (t) {
          this.game.fx.spark(C.GRID.x + c * this.tile + 21, C.GRID.y + r * this.tile + 21, "#ffb347", 4, 90, { gravity: 140 });
          this.grid[r][c] = null;
        }
      }
      // RWG 0x425508 -> 0x427910: age only surviving gifts after spark
      // pickups and before gravity creates any new bonus matches.
      if (b.ageMatches) this.fizzleMatches();
      this.burn = null;
      this.sparks = [];
      const isFinalClear = this.game.mode !== "strategy" && this.game.launchedThisLevel >= this.game.target;
      // Final level-clearing burn does NOT refill empty pipe tiles (video1.mkv l_02.png).
      this.applyGravity(this.game.mode !== "arcade" && !isFinalClear);
      // Exact RocketMania.RWG 0x425490 -> 0x42aa40 -> 0x428d10:
      // multi-rocket bonus coins (Classic/Arcade, n >= 2) or matchsticks (Strategy, n >= 3)
      // drop onto upper-half board tiles AFTER gravity and are NOT immediately banked!
      if (!isFinalClear && pendingN >= 2 && this.game.modeCfg.coins) {
        this.awardBonusCoins(pendingN);
      } else if (!isFinalClear && pendingN >= 3 && this.game.mode === "strategy") {
        this.awardBonusMatches(pendingN);
      }
      this.computeFlow();
      this.phase = "settling";
      this.settleTimer = 0.62;
    }

    applyGravity(fill) {
      const shouldFill = fill !== false;
      let kept = 0;
      for (let c = 0; c < this.cols; c++) {
        const stack = [];
        for (let r = this.rows - 1; r >= 0; r--) {
          if (this.grid[r][c]) stack.push({ t: this.grid[r][c], r });
          this.grid[r][c] = null;
        }
        kept += stack.length;
        let dst = this.rows - 1;
        for (const s of stack) {
          const t = s.t;
          this.grid[dst][c] = t;
          const dist = (dst - s.r) * this.tile;
          if (dist > 0) {
            t.fallOffset = dist;
            t.fallStart = dist;
            t.fallT = 0;
            t.fallDur = 0.28 + dist / 900;
          } else {
            t.fallOffset = 0;
          }
          dst--;
        }
        let above = 1;
        while (shouldFill && dst >= 0) {
          const t = this.makeTile(c, dst);
          t.fallOffset = above * this.tile;
          t.fallStart = t.fallOffset;
          t.fallT = 0;
          t.fallDur = 0.25;
          this.grid[dst][c] = t;
          above++;
          dst--;
        }
      }
      // A "full refill" means every surviving tile is gone; only then is it
      // safe to carve a fresh guaranteed route without rotating tiles the
      // player already placed.
      this.fullRefill = shouldFill && kept === 0;
    }

    afterSettle() {
      this.phase = "idle";
      this.flowDirty = true;
      this.computeFlow();
      if (this.game.levelComplete) return;
      // Exact behavior from RocketMania.RWG: surviving tiles keep their rotations;
      // only if the entire board was emptied do we refill without an instant match.
      if (!this.ready && this.game.mode !== "arcade" && this.fullRefill) {
        this.fillRandomNoStartConnection(this.rows);
        this.computeFlow();
      }
      if (this.ready) {
        // Automatic cascade / combo: the falling tiles formed a new fuse.
        this.igniteTimer = 0.28;
        this.phase = "igniting";
      } else {
        this.combo = 0;
      }
    }

    pickBonusTile() {
      // Exact RocketMania.RWG 0x423d10 / 0x423e20 tile picker:
      // starts in upper half of board: col = rand()%cols, row = rand()%floor(rows/2).
      const halfRows = Math.max(1, Math.floor(this.rows / 2));
      const col = U.randInt(0, this.cols - 1);
      const row = U.randInt(0, halfRows - 1);
      for (let dc = 0; dc < this.cols; dc++) {
        for (let dr = 0; dr < this.rows; dr++) {
          const r = (row + dr) % this.rows;
          const c = (col + dc) % this.cols;
          const t = this.grid[r][c];
          if (t && !t.burnt && !t.item) {
            return { c, r, tile: t };
          }
        }
      }
      return null;
    }

    awardBonusCoins(n) {
      // Exact multi-launch bonus coin logic from RocketMania.RWG 0x42aa40, 0x428d10 & 0x423d10:
      // raw = n>1 ? (n-1)*n : (n-1); scaled by (1 + min(50, lvl0)*0.02); Arcade * 1.5;
      // greedily decomposed into 10/5/2/1 and DROPPED onto upper-half board tiles!
      // Coins are NOT banked until the player connects a lit fuse through them (video1.mkv 00:42-00:45).
      const lvl0 = Math.max(0, (this.game.level || 1) - 1);
      const raw = n > 1 ? (n - 1) * n : (n - 1);
      const lvlMult = 1.0 + Math.min(50, lvl0) * 0.02;
      let total = Math.floor(raw * lvlMult);
      if (this.game.mode === "arcade") total = Math.floor(total * 1.5);
      if (total <= 0) return 0;
      let rem = total;
      const denoms = [10, 5, 2, 1];
      let dropped = 0;
      for (const v of denoms) {
        while (rem >= v) {
          rem -= v;
          const spot = this.pickBonusTile();
          if (!spot) break;
          const dropDist = (spot.r + 1.6) * this.tile;
          spot.tile.item = {
            kind: "coin" + v,
            value: v,
            dropOffset: dropDist,
            dropStart: dropDist,
            dropT: -dropped * 0.08,
            dropDur: 0.42 + spot.r * 0.08,
          };
          dropped++;
        }
      }
      if (dropped > 0) {
        // Sound table 0x004e6c48 ID 0x19: Magic Tinkeling Sound With Ping 01b
        this.game.sfx("tinkle", { volume: 0.55 });
      }
      return total;
    }

    awardBonusMatches(n) {
      // Exact Strategy bonus matchstick drop (RocketMania.RWG 0x42aa40 & 0x423e20):
      // n >= 3 drops (n - 2) extra matchsticks onto upper-half board tiles.
      const count = n - 2;
      if (count <= 0) return 0;
      let dropped = 0;
      for (let i = 0; i < count; i++) {
        const spot = this.pickBonusTile();
        if (!spot) break;
        const dropDist = (spot.r + 1.6) * this.tile;
        spot.tile.item = {
          kind: "match",
          fizzle: 3,
          dropOffset: dropDist,
          dropStart: dropDist,
          dropT: -dropped * 0.08,
          dropDur: 0.42 + spot.r * 0.08,
        };
        dropped++;
      }
      if (dropped > 0) this.game.sfx("tinkle", { volume: 0.55 });
      return dropped;
    }


    // Drawing hooks used by the HUD/screens
    getRocketLevels() { return this.rockets.map((r) => r.level); }
    setRocketLevels(levels) {
      for (let i = 0; i < this.rockets.length; i++) {
        this.rockets[i].level = Math.max(1, Math.min(10, levels[i] || 1));
      }
    }
    countTiles() {
      let n = 0;
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) if (this.grid[r][c]) n++;
      return n;
    }
  }

  RM.Board = Board;
})();
