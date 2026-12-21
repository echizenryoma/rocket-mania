/* Board rendering methods (mixin) — kept separate from the 900-line rule engine */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = RM.U;
  const C = RM.CONFIG;
  const meta = RM.BoardMeta;
  const FRAME_COL = meta.FRAME_COL;
  const TYPE_ROW = meta.TYPE_ROW;
  const ITEM_SPRITES = meta.ITEM_SPRITES;
  const COIN_SPRITE = meta.COIN_SPRITE;

  Object.assign(RM.Board.prototype, {
    draw(ctx, assets) {
      const ox = C.GRID.x, oy = C.GRID.y, ts = this.tile;
      const boardW = this.cols * ts, boardH = this.rows * ts;

      // Wooden frame + board bed
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      const fg = ctx.createLinearGradient(ox - 8, oy - 8, ox + boardW + 8, oy + boardH + 8);
      fg.addColorStop(0, "#6d2f24"); fg.addColorStop(0.5, "#3e1a14"); fg.addColorStop(1, "#7a3a26");
      ctx.fillStyle = fg;
      U.roundRect(ctx, ox - 8, oy - 8, boardW + 16, boardH + 16, 8);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = "#153527";
      U.roundRect(ctx, ox, oy, boardW, boardH, 3);
      ctx.fill();
      const tileImg = assets.get("tile2");
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const x = ox + c * ts, y = oy + r * ts;
          if (U.isImgValid(tileImg)) {
            U.drawImageSafe(ctx, tileImg, x, y, ts, ts);
          } else {
            const g = ctx.createLinearGradient(x, y, x + ts, y + ts);
            g.addColorStop(0, "#2f6b4f"); g.addColorStop(1, "#1d4a37");
            ctx.fillStyle = g; ctx.fillRect(x, y, ts, ts);
          }
          if (!this.grid[r][c]) {
            ctx.fillStyle = "rgba(4,18,12,.42)";
            ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
          }
          ctx.strokeStyle = "rgba(0,0,0,.16)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);
        }
      }

      // Danger columns
      if (this.danger) {
        const pulse = 0.25 + 0.2 * Math.sin(this.time * 8);
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[0][c]) {
            ctx.fillStyle = "rgba(255,50,40," + pulse + ")";
            ctx.fillRect(ox + c * ts, oy, ts, boardH);
          }
        }
      }

      // Hover / drop-zone highlights
      if (this.hover && this.canInteract()) {
        const t = this.grid[this.hover.r][this.hover.c];
        if (t) {
          const img = assets.get("highlight");
          if (U.isImgValid(img)) {
            ctx.globalAlpha = 0.55 + 0.2 * Math.sin(this.time * 5);
            U.drawImageSafe(ctx, img, ox + this.hover.c * ts, oy + this.hover.r * ts, ts, ts);
            ctx.globalAlpha = 1;
          } else {
            ctx.strokeStyle = "rgba(255,220,100,.75)"; ctx.lineWidth = 2;
            ctx.strokeRect(ox + this.hover.c * ts + 1, oy + this.hover.r * ts + 1, ts - 2, ts - 2);
          }
        }
      }

      // Tiles
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (!t) continue;
          this.drawTile(ctx, assets, t, c, r);
        }
      }

      // Items (drawn after all pipes so glows sit above)
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (!t || !t.item || t.burnt) continue;
          this.drawItem(ctx, assets, t, c, r);
        }
      }

      // Live traveling ignition sparks (RocketMania.RWG 0x41d670 case 4)
      this.drawSparks(ctx, assets);

      // Bonus coins pop upward and fade; they are already banked.
      for (const coin of this.coinPops) {
        if (coin.t < 0) continue;
        const k = U.clamp(coin.t / coin.dur, 0, 1);
        const img = assets.get(COIN_SPRITE[coin.value] || "coinbronze");
        const glow = assets.get("coinglow");
        const s = 30 * (1 - 0.3 * k);
        ctx.save();
        ctx.globalAlpha = k < 0.65 ? 0.95 : 1 - (k - 0.65) / 0.35;
        if (U.isImgValid(glow)) {
          ctx.globalCompositeOperation = "lighter";
          U.drawImageSafe(ctx, glow, coin.x - 22, coin.y - 22, 44, 44);
          ctx.globalCompositeOperation = "source-over";
        }
        if (U.isImgValid(img)) {
          ctx.translate(coin.x, coin.y);
          ctx.rotate(coin.rot);
          U.drawImageSafe(ctx, img, -s / 2, -s / 2, s, s);
        } else {
          ctx.fillStyle = "#ffd24a"; ctx.beginPath(); ctx.arc(coin.x, coin.y, s * 0.4, 0, 6.28); ctx.fill();
        }
        ctx.restore();
      }

      // Drag ghost
      if (this.drag && this.drag.moved) {
        const t = this.drag.tile;
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 10;
        this.drawPipeAt(ctx, assets, t, this.drag.x - 21, this.drag.y - 21, 1);
        ctx.restore();
      }

      this.drawTorches(ctx, assets);
      this.drawRockets(ctx, assets);
      ctx.restore();
    },

    drawPipeAt(ctx, assets, t, x, y, scale, sheetOverride) {
      const flow = t.flow || 0;
      // RocketMania.RWG 0x41e770 & 0x42bdb0 exact slot mapping:
      // idle = white (+0x610), match-only = orange (+0x600), match+rocket = gold (+0x5fc),
      // rocket-only = red (+0x608), grace/unburnt = blue (+0x5f8), burnt = green (+0x60c).
      const matchSide = (t.dMatch || 0) <= (t.dRocket || 0);
      let sheet = sheetOverride || "pipes_white";
      let gold = false;
      if (!sheetOverride) {
        if (flow === 1) sheet = "pipes_orange";
        else if (flow === 2) sheet = "pipes_red";
        else if (flow === 3) { sheet = matchSide ? "pipes_gold" : "pipes_red"; gold = matchSide; }
      }
      const img = assets.get(sheet);
      const row = TYPE_ROW[t.type] || 0;
      const col = FRAME_COL[t.rot % 4];
      const size = this.tile * (scale || 1);
      const dx = x + (this.tile - size) / 2;
      const dy = y + (this.tile - size) / 2;

      const shadow = assets.get("pipes_shadow");
      if (U.isImgValid(shadow)) {
        ctx.globalAlpha = 0.35;
        U.drawFrameSafe(ctx, shadow, col * 42, row * 42, 42, 42, dx + 1, dy + 2, size, size);
        ctx.globalAlpha = 1;
      }
      if (U.isImgValid(img)) {
        U.drawFrameSafe(ctx, img, col * 42, row * 42, 42, 42, dx, dy, size, size);
      } else {
        this.drawVectorPipe(ctx, t, x, y, scale || 1, flow, sheetOverride);
      }
      if (flow === 3 && gold && !sheetOverride && this.phase !== "burning") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.14 + 0.1 * Math.sin(this.time * 6 + x);
        ctx.fillStyle = "#ffe28a";
        U.roundRect(ctx, x + 2, y + 2, this.tile - 4, this.tile - 4, 6);
        ctx.fill();
        ctx.restore();
      }
    },

    drawVectorPipe(ctx, t, x, y, scale, flow, sheetOverride) {
      const ts = this.tile * scale;
      const cx = x + ts / 2, cy = y + ts / 2;
      const m = this.maskOf(t);
      const color = sheetOverride === "pipes_green" ? "#4ee36b"
        : sheetOverride === "pipes_white" ? "#f3efe2"
        : flow === 3
          ? ((t.dMatch || 0) <= (t.dRocket || 0) ? "#ffd24a" : "#ff4d4d")
          : flow === 1 ? "#ff9a2e" : flow === 2 ? "#ff4d4d" : "#f3efe2";
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 8 * scale;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      if (m & 1) ctx.lineTo(cx, y);
      if (m & 2) ctx.lineTo(x + ts, cy);
      if (m & 4) ctx.lineTo(cx, y + ts);
      if (m & 8) ctx.lineTo(x, cy);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(cx, cy, 5 * scale, 0, 6.28); ctx.fill();
      ctx.restore();
    },

    drawTile(ctx, assets, t, c, r) {
      const jitter = (this.danger && this.grid[0][c]) || (this.clearShake || 0) > 0;
      const x = C.GRID.x + c * this.tile + (jitter ? (Math.floor(Math.random() * 3) - 1) : 0);
      let y = C.GRID.y + r * this.tile;
      if (t.fallOffset > 0) y -= t.fallOffset;

      // Smooth tile rotation rendering (RocketMania.RWG 0x41e630: |angle| >= 0.005).
      if (Math.abs(t.rotAngle || 0) >= 0.005) {
        const cx = x + this.tile / 2, cy = y + this.tile / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t.rotAngle);
        this.drawPipeAt(ctx, assets, t, -this.tile / 2, -this.tile / 2, 1, "pipes_white");
        ctx.restore();
        return;
      }

      // Grace window flash (0.66s): keep warm connected fuse colors (no blue path)
      // with a linear additive glow ramp as ignition approaches.
      if (this.phase === "igniting" && t.flow === 3) {
        const grace = C.BURN_GRACE || 0.66;
        const k = U.clamp(1 - Math.max(0, this.igniteTimer) / grace, 0, 1);
        this.drawPipeAt(ctx, assets, t, x, y, 1);
        if (k > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = k * 0.42;
          this.drawPipeAt(ctx, assets, t, x, y, 1, "pipes_white");
          ctx.restore();
        }
        return;
      }

      // Burning phase: unburnt tiles keep warm connected colors (no blue path);
      // burnt tiles turn green (+0x60c) until all sparks finish.
      if (this.phase === "burning" && t.burn > 0) {
        if (t.burnt) {
          this.drawPipeAt(ctx, assets, t, x, y, 1, "pipes_green");
        } else {
          this.drawPipeAt(ctx, assets, t, x, y, 1);
        }
        return;
      }

      this.drawPipeAt(ctx, assets, t, x, y, 1);
    },

    drawSparks(ctx, assets) {
      // Exact traveling spark rendering from RocketMania.RWG 0x41d670 case 4:
      // additive matchflame.png picking a random frame (0..9) every draw.
      if (!this.sparks || !this.sparks.length) return;
      const flame = assets.get("matchflame");
      const fw = 50, fh = 60;
      for (const sp of this.sparks) {
        if (U.isImgValid(flame)) {
          const frame = Math.floor(Math.random() * 10);
          const w = sp.overshoot ? 30 : 38;
          const h = sp.overshoot ? 36 : 46;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = sp.overshoot ? 0.85 : 1;
          U.drawFrameSafe(ctx, flame, frame * fw, 0, fw, fh,
            sp.x - w * 0.5, sp.y - h * 0.58, w, h);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = "#ffe27a";
          ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.overshoot ? 5 : 7, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    },

    bonusMatchRow(fizzle) {
      // Original torch sheet: row 0 yellow (fresh), row 1 orange, row 2 blue
      // (about to burn out). Non-bonus matches stay yellow.
      if (fizzle == null) return 0;
      return fizzle >= 3 ? 0 : fizzle === 2 ? 1 : 2;
    },

    drawItem(ctx, assets, t, c, r) {
      const x = C.GRID.x + c * this.tile + this.tile / 2;
      let y = C.GRID.y + r * this.tile + this.tile / 2;
      if (t.fallOffset > 0) y -= t.fallOffset;
      const bob = Math.sin(this.time * 3 + c * 1.7 + r) * 2;
      const item = t.item;
      if (item.kind === "match") {
        const torch = assets.get("torch");
        const fizzle = item.fizzle == null ? null : item.fizzle;
        if (U.isImgValid(torch)) {
          const row = this.bonusMatchRow(fizzle);
          const frame = Math.floor(this.time * 7 + c * 0.6 + r * 0.3) % 3;
          ctx.save();
          // The blue last stage pulses with a cool halo so it reads as
          // "collect me now" before the torch burns out.
          if (fizzle != null && fizzle <= 1) {
            ctx.globalAlpha = 0.85 + 0.15 * Math.sin(this.time * 9 + c);
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const halo = ctx.createRadialGradient(x, y + bob - 4, 2, x, y + bob - 4, 23);
            halo.addColorStop(0, "rgba(90,180,255,.5)");
            halo.addColorStop(1, "rgba(90,180,255,0)");
            ctx.fillStyle = halo;
            ctx.beginPath(); ctx.arc(x, y + bob - 4, 23, 0, 6.28); ctx.fill();
            ctx.restore();
          }
          U.drawFrameSafe(ctx, torch, frame * 42, row * 42, 42, 42,
            x - 21, y - 21 + bob, 42, 42);
          ctx.restore();
          if (fizzle != null) {
            // Three pips make the remaining uses (and each launch's -1) readable.
            const n = Math.max(0, Math.min(3, fizzle));
            const tint = n >= 3 ? "#ffe27a" : n === 2 ? "#ffa63a" : "#7fd4ff";
            ctx.save();
            ctx.fillStyle = "rgba(8,16,12,.5)";
            U.roundRect(ctx, x - 12, y + 14, 24, 8, 4); ctx.fill();
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              ctx.fillStyle = i < n ? tint : "rgba(255,255,255,.18)";
              ctx.arc(x - 7 + i * 7, y + 18, 2.2, 0, 6.28);
              ctx.fill();
            }
            ctx.restore();
          }
        } else {
          ctx.save();
          ctx.translate(x, y + bob);
          ctx.strokeStyle = "#c58a4a"; ctx.lineWidth = 4; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(5, -7); ctx.stroke();
          const flame = assets.get("matchflame");
          if (U.isImgValid(flame)) {
            const frame = Math.floor(this.time * 14) % 10;
            U.drawFrameSafe(ctx, flame, frame * 50, 0, 50, 60, 0, -30, 24, 29);
          } else {
            ctx.fillStyle = "#ffcf5a"; ctx.beginPath(); ctx.arc(6, -10, 6, 0, 6.28); ctx.fill();
          }
          ctx.restore();
        }
        return;
      }
      const img = assets.get(ITEM_SPRITES[item.kind]);
      const glow = assets.get("coinglow");
      const tick = this.tickCount || Math.floor(this.time * 100);
      let itemScale = 1;
      // Exact idle scale pulses from RocketMania.RWG 0x41d670:
      if (item.kind === "bomb" && (tick % 800) < 50) {
        itemScale = 1 + 0.36 * Math.sin(((tick % 800) / 50) * Math.PI);
      } else if (item.kind === "clock" && (tick % 800) < 100) {
        itemScale = 1 + 0.15 * Math.sin((tick % 800) * 0.004 * 47.1238898025);
      }
      ctx.save();
      if (glow && (item.kind.startsWith("gem") || item.kind.startsWith("coin"))) {
        const phase = (Math.floor(x / 10) + Math.floor(y / 10) + tick) % 800;
        const glint = phase < 101 ? Math.sin(phase * 0.01 * Math.PI) : 0;
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.35 + 0.12 * Math.sin(this.time * 4 + c) + glint * 0.5;
        U.drawImageSafe(ctx, glow, x - 25, y - 25, 50, 50);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
      if (U.isImgValid(img)) {
        const s = 34 * itemScale;
        U.drawImageSafe(ctx, img, x - s / 2, y - s / 2 + bob, s, s);
      } else {
        ctx.fillStyle = "#ffd24a"; ctx.beginPath(); ctx.arc(x, y, 12 * itemScale, 0, 6.28); ctx.fill();
      }
      ctx.restore();
    },

    drawTorches(ctx, assets) {
      const x = C.MATCH_X;
      const fw = 50, fh = 60;
      const cx = x + 15;
      ctx.save();
      ctx.strokeStyle = "rgba(214,170,96,.55)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, C.GRID.y - 8); ctx.lineTo(cx, C.GRID.y + this.rows * this.tile + 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,230,170,.28)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 1, C.GRID.y - 8); ctx.lineTo(cx - 1, C.GRID.y + this.rows * this.tile + 2); ctx.stroke();
      for (let r = 0; r < this.rows; r++) {
        const y = C.GRID.y + r * this.tile + 1;
        const lit = this.game.mode !== "strategy" || this.game.matchCount > 0 || this.game.state !== "playing";
        const flash = this.torchFlash[r] > 0 ? 1 : 0;
        const cy = y + 20;
        const glow = assets.get("coinglow");
        if (lit) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.4 + 0.12 * Math.sin(this.time * 5 + r) + flash * 0.3;
          if (U.isImgValid(glow)) U.drawImageSafe(ctx, glow, cx - 29, cy - 29, 58, 58);
          ctx.restore();
        }
        const flame = assets.get("matchflame");
        if (U.isImgValid(flame)) {
          // Exact frame formula from RocketMania.RWG 0x41ec20 (additive blending)
          const tick = this.tickCount || Math.floor(this.time * 100);
          const yi = Math.floor(cy);
          const frame = ((Math.floor((tick % 100) / 10) + (yi % 7) + (yi % 5) + (yi % 3)) % 10 + 10) % 10;
          const scale = (lit ? 1 : 0.82) * (1 + flash * 0.16);
          ctx.save();
          if (lit) ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = lit ? 1 : 0.35;
          U.drawFrameSafe(ctx, flame, frame * fw, 0, fw, fh,
            cx - 20 * scale, cy - 24 * scale, 40 * scale, 48 * scale);
          ctx.restore();
        } else {
          ctx.fillStyle = lit ? "#ffd24a" : "#5b6b5a";
          ctx.beginPath(); ctx.ellipse(cx, cy, 9, 15, 0, 0, Math.PI * 2); ctx.fill();
        }
        // A small metal bracket where the flame meets the rail.
        ctx.fillStyle = lit ? "rgba(96,62,26,.85)" : "rgba(48,58,52,.6)";
        U.roundRect(ctx, cx - 9, y + 38, 18, 5, 2); ctx.fill();
        ctx.fillStyle = "rgba(255,226,150," + (lit ? 0.55 : 0.2) + ")";
        U.roundRect(ctx, cx - 6, y + 39, 12, 2, 1); ctx.fill();
      }
      ctx.restore();
    },

    drawRockets(ctx, assets) {
      for (let r = 0; r < this.rows; r++) {
        const rk = this.rockets[r];
        if (!rk || rk.state !== "idle") continue;
        const lvl = Math.max(1, Math.min(10, rk.level || 1));
        const name = lvl >= 10 ? "rocket10" : "rocket" + (lvl < 10 ? "0" : "") + lvl;
        const img = assets.get(name);
        const x = C.ROCKET_X;
        const y = C.GRID.y + r * this.tile - 28;
        const t = this.grid[r][this.cols - 1];
        const hot = t && (t.flow & 1) && (this.maskOf(t) & 2);
        if (hot) {
          const glow = assets.get("rocket-glow_glow");
          if (U.isImgValid(glow)) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = 0.55 + 0.2 * Math.sin(this.time * 8 + r);
            U.drawImageSafe(ctx, glow, x + 18, y + 22, 50, 64);
            ctx.restore();
          }
        }
        if (U.isImgValid(img)) U.drawImageSafe(ctx, img, x, y, 100, 100);
        else {
          ctx.save();
          ctx.translate(x + 50, y + 50);
          ctx.rotate(-0.7);
          ctx.fillStyle = "#e04b3a";
          ctx.fillRect(-10, -26, 20, 52);
          ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(12, -24); ctx.lineTo(-12, -24); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
    }
  });
})();
