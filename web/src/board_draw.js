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

      // Board bed sits directly between poleleft.png and poleright.png (video1.mkv t22_02.png).
      // Draw green tile2 ONLY for occupied cells so cleared tiles (final clear l_02.png,
      // dragon fire sweep l_07.png, and active burns c_14.png) expose the night sky behind them!
      ctx.save();
      const tileImg = assets.get("tile2");
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (!this.grid[r][c]) continue;
          const x = ox + c * ts, y = oy + r * ts;
          if (U.isImgValid(tileImg)) {
            U.drawImageSafe(ctx, tileImg, x, y, ts, ts);
          } else {
            const g = ctx.createLinearGradient(x, y, x + ts, y + ts);
            g.addColorStop(0, "#2f6b4f"); g.addColorStop(1, "#1d4a37");
            ctx.fillStyle = g; ctx.fillRect(x, y, ts, ts);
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
      this.drawFuseScores(ctx);
      this.drawBombFuses(ctx, assets);
      this.drawItemFlights(ctx, assets);
      this.drawCoinFlights(ctx, assets);
      ctx.restore();
    },

    drawFuseScore(ctx, count, row, alpha) {
      // Exact RocketMania.RWG 0x4290b0:
      // value = floor(count * 5 * diffMult), hue = min(255, count * 5) -> HSL(h*360/255, 100%, 50%),
      // x = colToX(-1) - 30 = 178, y = rowToY(row) + 28 = 106 + row * 42.
      if (alpha <= 0.01 || count <= 0 || row < 0) return;
      const mult = (this.game.diff && this.game.diff.mult) || 1;
      const val = Math.trunc(count * 5 * mult);
      const hue = (Math.min(255, count * 5) / 255) * 360;
      const x = C.GRID.x - this.tile - 30;
      const y = C.GRID.y + row * this.tile + 28;
      ctx.save();
      ctx.globalAlpha = U.clamp(alpha, 0, 1);
      ctx.font = "bold 20px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(8, 6, 4, 0.85)";
      ctx.strokeText(String(val), x, y);
      ctx.fillStyle = "hsl(" + hue.toFixed(1) + ", 100%, 52%)";
      ctx.fillText(String(val), x, y);
      ctx.restore();
    },

    drawFuseScores(ctx) {
      // Live running fuse counter during burn (0x429230)
      if (this.fuseRow >= 0 && this.fuseCount > 0) {
        this.drawFuseScore(ctx, this.fuseCount, this.fuseRow, 1);
      }
      // Fading final fuse score popups after burn completes (0x429080 -> 0x425a60, subtype 9)
      if (this.fusePopups && this.fusePopups.length) {
        for (const p of this.fusePopups) {
          const alpha = 1 - p.age / Math.max(0.01, p.dur);
          this.drawFuseScore(ctx, p.count, p.row, alpha);
        }
      }
    },

    drawCoinFlights(ctx, assets) {
      // Flying collected coins arcing to the Coins Collected jar (135, 420)
      if (!this.coinFlights || !this.coinFlights.length) return;
      for (const f of this.coinFlights) {
        const img = assets.get(COIN_SPRITE[f.value] || "coinbronze");
        const glow = assets.get("coinglow");
        const s = 32;
        ctx.save();
        if (U.isImgValid(glow)) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.65;
          U.drawImageSafe(ctx, glow, f.x - 24, f.y - 24, 48, 48);
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1;
        }
        if (U.isImgValid(img)) {
          U.drawImageSafe(ctx, img, f.x - s / 2, f.y - s / 2, s, s);
        } else {
          ctx.fillStyle = "#ffd24a";
          ctx.beginPath(); ctx.arc(f.x, f.y, s * 0.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    },

    drawBombFuses(ctx, assets) {
      // Exact swelling lit-bomb animation (draw_entity_over.c case 1):
      // scale = 1.0 + (elapsedTicks / 42) * 0.3 over 85 ticks (0.85 s).
      if (!this.bombFuses || !this.bombFuses.length) return;
      const img = assets.get("bomb");
      for (const bf of this.bombFuses) {
        const ticks = bf.elapsed * 100;
        const scale = 1.0 + ticks * 0.023809523809523808 * 0.3;
        const s = 34 * scale;
        ctx.save();
        const glow = assets.get("coinglow");
        if (U.isImgValid(glow)) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.55 + 0.3 * Math.sin(ticks * 0.6);
          U.drawImageSafe(ctx, glow, bf.x - s * 0.7, bf.y - s * 0.7, s * 1.4, s * 1.4);
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1;
        }
        if (U.isImgValid(img)) {
          U.drawImageSafe(ctx, img, bf.x - s / 2, bf.y - s / 2, s, s);
        } else {
          ctx.fillStyle = "#ff7828";
          ctx.beginPath(); ctx.arc(bf.x, bf.y, s * 0.42, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    },

    drawItemFlights(ctx, assets) {
      // Flying gems, bonus matches -> (40, 70); clocks -> top lantern (376, 40)
      if (!this.itemFlights || !this.itemFlights.length) return;
      for (const f of this.itemFlights) {
        const img = assets.get(f.sprite);
        const s = 32;
        ctx.save();
        const glow = assets.get("coinglow");
        if (U.isImgValid(glow)) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.55;
          U.drawImageSafe(ctx, glow, f.x - 24, f.y - 24, 48, 48);
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1;
        }
        if (U.isImgValid(img)) {
          if (f.kind === "match") {
            const frame = Math.floor(this.time * 9) % 3;
            U.drawFrameSafe(ctx, img, frame * 42, 0, 42, 42, f.x - s / 2, f.y - s / 2, s, s);
          } else {
            U.drawImageSafe(ctx, img, f.x - s / 2, f.y - s / 2, s, s);
          }
        } else {
          ctx.fillStyle = f.kind === "clock" ? "#8be9ff" : "#ffe27a";
          ctx.beginPath(); ctx.arc(f.x, f.y, s * 0.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    },

    drawPipeAt(ctx, assets, t, x, y, scale, sheetOverride, skipShadow) {
      const flow = t.flow || 0;
      // RocketMania.RWG 0x41e770 & 0x42bdb0 + video1.mkv 00:23 / 00:27-00:30:
      // idle = white (+0x610), match-only = gold (+0x5fc, #bc9f36 ~ video #baa047),
      // rocket-only = red (+0x608), grace/unburnt = orange (+0x5f8 in shipped game),
      // burnt = green (+0x60c).
      const matchSide = (t.dMatch || 0) <= (t.dRocket || 0);
      let sheet = sheetOverride || "pipes_white";
      let gold = false;
      if (!sheetOverride) {
        if (flow === 1) sheet = "pipes_gold";
        else if (flow === 2) sheet = "pipes_red";
        else if (flow === 3) { sheet = matchSide ? "pipes_gold" : "pipes_red"; gold = matchSide; }
      }
      const img = assets.get(sheet);
      const row = TYPE_ROW[t.type] || 0;
      const col = FRAME_COL[t.rot % 4];
      const size = this.tile * (scale || 1);
      const dx = x + (this.tile - size) / 2;
      const dy = y + (this.tile - size) / 2;

      if (!skipShadow) {
        const shadow = assets.get("pipes_shadow");
        if (U.isImgValid(shadow)) {
          const prevAlpha = ctx.globalAlpha;
          ctx.globalAlpha = prevAlpha * 0.35;
          U.drawFrameSafe(ctx, shadow, col * 42, row * 42, 42, 42, dx + 1, dy + 2, size, size);
          ctx.globalAlpha = prevAlpha;
        }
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
        : sheetOverride === "pipes_orange" ? "#ff9a2e"
        : sheetOverride === "pipes_gold" ? "#ffd24a"
        : sheetOverride === "pipes_red" ? "#ff4d4d"
        : sheetOverride === "pipes_white" ? "#f3efe2"
        : flow === 3
          ? ((t.dMatch || 0) <= (t.dRocket || 0) ? "#ffd24a" : "#ff4d4d")
          : flow === 1 ? "#ffd24a" : flow === 2 ? "#ff4d4d" : "#f3efe2";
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

      // Grace window flash (0.66s = 0x42 ticks @ 100 Hz, FUN_00425410 & FUN_0041e770):
      // Normal alpha cross-fade from pipes_white (+0x610) base to pipes_orange (+0x5f8
      // in shipped video1.mkv 00:27-00:30, f_05 -> f_06) with alpha k = 1 - igniteTimer/0.66.
      if (this.phase === "igniting" && t.flow === 3) {
        const grace = C.BURN_GRACE || 0.66;
        const k = U.clamp(1 - Math.max(0, this.igniteTimer) / grace, 0, 1);
        this.drawPipeAt(ctx, assets, t, x, y, 1, "pipes_white");
        if (k > 0.01) {
          ctx.save();
          ctx.globalAlpha = k;
          this.drawPipeAt(ctx, assets, t, x, y, 1, "pipes_orange", true);
          ctx.restore();
        }
        return;
      }

      // Burning phase (FUN_00425b50, FUN_00425ca0, FUN_0041e770 & video1.mkv f_07 -> f_08):
      // unburnt tiles ahead of the spark stay solid pipes_orange (+0x5f8);
      // burnt tiles flip immediately to pipes_green (+0x60c) until all sparks finish.
      if (this.phase === "burning" && t.burn > 0) {
        this.drawPipeAt(ctx, assets, t, x, y, 1, t.burnt ? "pipes_green" : "pipes_orange");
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
      const item = t.item;
      if (item.dropOffset > 0) y -= item.dropOffset;
      const bob = item.dropOffset > 0 ? 0 : Math.sin(this.time * 3 + c * 1.7 + r) * 2;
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
      // Exact left match flames aligned to poleleft.png's 9 hooks (video1.mkv t22_02.png):
      // hook tips at x=222, y=98+r*42; flame cores centered at x=221, y=98+r*42.
      // No synthetic stick rail or bracket — poleleft.png already contains the metal hooks.
      const fw = 50, fh = 60;
      const cx = C.MATCH_X;
      ctx.save();
      for (let r = 0; r < this.rows; r++) {
        const lit = this.game.mode !== "strategy" || this.game.matchCount > 0 || this.game.state !== "playing";
        const flash = this.torchFlash[r] > 0 ? 1 : 0;
        const cy = C.GRID.y + r * this.tile + 20;
        const pulse = Math.sin(this.time * 5.2 + r * 1.1);
        if (lit) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const haloR = 30 + pulse * 1.8 + flash * 6;
          const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloR);
          halo.addColorStop(0, "rgba(255,250,210,0.46)");
          halo.addColorStop(0.38, "rgba(255,170,40,0.34)");
          halo.addColorStop(0.72, "rgba(215,95,12,0.14)");
          halo.addColorStop(1, "rgba(180,60,0,0)");
          ctx.fillStyle = halo;
          ctx.beginPath(); ctx.arc(cx, cy, haloR, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        const flame = assets.get("matchflame");
        if (U.isImgValid(flame)) {
          // Exact frame formula from RocketMania.RWG 0x41ec20
          const tick = this.tickCount || Math.floor(this.time * 100);
          const yi = Math.floor(cy);
          const frame = ((Math.floor((tick % 100) / 10) + (yi % 7) + (yi % 5) + (yi % 3)) % 10 + 10) % 10;
          const scale = (lit ? 1.06 : 0.72) * (1 + flash * 0.16);
          const dw = fw * scale, dh = fh * scale;
          // matchflame.png frame 0 opaque bbox center is (25, 32.5)
          const dx = cx - 25 * scale;
          const dy = cy - 32.5 * scale;
          ctx.save();
          if (lit) {
            ctx.globalAlpha = 0.88;
            U.drawFrameSafe(ctx, flame, frame * fw, 0, fw, fh, dx, dy, dw, dh);
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = 0.92;
            U.drawFrameSafe(ctx, flame, frame * fw, 0, fw, fh, dx, dy, dw, dh);
          } else {
            ctx.globalAlpha = 0.25;
            U.drawFrameSafe(ctx, flame, frame * fw, 0, fw, fh, dx, dy, dw, dh);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = lit ? "#ffd24a" : "#5b6b5a";
          ctx.beginPath(); ctx.ellipse(cx, cy, 11, 18, 0, 0, Math.PI * 2); ctx.fill();
        }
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
        // Align rocket stick bottom (png y=91) to poleright.png blue clips (96.5 + r*42)
        const y = C.GRID.y + r * this.tile - 75;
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
