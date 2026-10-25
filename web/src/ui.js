/* Canvas screens, HUD, panels and buttons */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = RM.U;
  const C = RM.CONFIG;

  const INK = "#2b190c";
  const CREAM = "#f6e7c1";
  const GOLD = "#ffd24a";
  const ORANGE = "#f6a021";
  const GREEN = "#1f5d4f";

  class UI {
    constructor(app) {
      this.app = app;
      this.petals = [];
      for (let i = 0; i < 26; i++) {
        this.petals.push({
          x: Math.random() * 640, y: Math.random() * 480,
          vx: U.rand(-8, 8), vy: U.rand(10, 26), s: U.rand(2, 5), a: U.rand(0, 6.28),
        });
      }
      this.menuTime = 0;
      this.highscoresCache = null;
      this.highscoresMode = null;
    }

    refreshHighScores(mode) {
      try {
        this.highscoresCache = (RM.Storage.getHighScores()[mode] || []).slice();
        this.highscoresMode = mode;
      } catch (e) {
        this.highscoresCache = [];
      }
    }

    assets() { return this.app.assets; }
    game() { return this.app.game; }
    t(k, v) { return RM.I18N.t(k, v); }
    font(kind) { return RM.I18N.font(kind); }

    /* ---------- primitives ---------- */

    btn(x, y, w, h, label, action, opts) {
      const o = opts || {};
      const p = this.app.pointer || { x: -99, y: -99 };
      const hitPad = o.hitPad || 0;
      const hit = { x: x - hitPad, y: y - hitPad, w: w + hitPad * 2, h: h + hitPad * 2 };
      const hover = U.hit(p.x, p.y, hit) && !o.disabled;
      const pressed = hover && this.app.pressedButton === action && this.app.pointerDown;
      const dx = pressed ? 1 : 0, dy = pressed ? 2 : 0;
      ctxSave(this.app.ctx);
      const ctx = this.app.ctx;
      const style = o.style || "stone";
      if (style === "paper") {
        this.paperButton(ctx, x + dx, y + dy, w, h, label, hover, o);
      } else if (style === "gold") {
        this.goldButton(ctx, x + dx, y + dy, w, h, label, hover, o);
      } else if (style === "ghost") {
        U.text(ctx, label, x + w / 2, y + h / 2 + 5, {
          font: (o.font || "bold 15px " + this.font("display")), align: "center",
          fill: hover ? "#fff2b8" : GOLD, stroke: "rgba(20,8,2,.8)", strokeWidth: 3,
        });
      } else {
        this.stoneButton(ctx, x + dx, y + dy, w, h, label, hover, o);
      }
      ctxRestore(this.app.ctx);
      if (!o.disabled) {
        this.app.buttons.push({
          x: hit.x, y: hit.y, w: hit.w, h: hit.h, action,
          label, drawRect: { x, y, w, h }, cursor: "pointer",
        });
      }
      return hover;
    }

    stoneButton(ctx, x, y, w, h, label, hover, o) {
      const img = this.assets().get("darkbutton");
      if (U.isImgValid(img)) {
        ctx.save();
        ctx.globalAlpha = o.disabled ? 0.5 : 1;
        U.drawImageSafe(ctx, img, x, y, w, h);
        ctx.restore();
      } else {
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, "#4d7d87"); g.addColorStop(0.5, "#315b66"); g.addColorStop(1, "#23434e");
        ctx.fillStyle = g;
        U.roundRect(ctx, x, y, w, h, 6); ctx.fill();
        ctx.strokeStyle = "rgba(8,24,26,.8)"; ctx.lineWidth = 2; ctx.stroke();
      }
      if (hover) {
        ctx.save();
        ctx.fillStyle = "rgba(255,230,150,.16)";
        U.roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 5); ctx.fill();
        ctx.restore();
      }
      U.text(ctx, label, x + w / 2, y + h / 2 + (o.fontSize ? o.fontSize * 0.35 : 5), {
        font: (o.font || "bold " + (o.fontSize || 14) + "px " + this.font("display")),
        align: "center", fill: o.disabled ? "#ad9d80" : GOLD,
        stroke: "rgba(18,8,3,.9)", strokeWidth: 3,
      });
    }

    paperButton(ctx, x, y, w, h, label, hover, o) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, hover ? "#fff4d6" : "#f8ebc8");
      g.addColorStop(1, hover ? "#efd9a7" : "#e2c994");
      ctx.fillStyle = g;
      U.roundRect(ctx, x, y, w, h, 7); ctx.fill();
      ctx.strokeStyle = hover ? "#d98b23" : "#7a5a2a"; ctx.lineWidth = 2; ctx.stroke();
      U.text(ctx, label, x + w / 2, y + h / 2 + (o.fontSize || 14) * 0.35, {
        font: (o.font || "bold " + (o.fontSize || 14) + "px " + this.font("display")),
        align: "center", fill: INK,
      });
    }

    goldButton(ctx, x, y, w, h, label, hover, o) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, hover ? "#ffe486" : "#ffca51");
      g.addColorStop(0.5, hover ? "#ffad2f" : "#f39a1f");
      g.addColorStop(1, hover ? "#e47a12" : "#c9660d");
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
      ctx.fillStyle = g;
      U.roundRect(ctx, x, y, w, h, 8); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(90,35,5,.9)"; ctx.lineWidth = 2;
      U.roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 7); ctx.stroke();
      U.text(ctx, label, x + w / 2, y + h / 2 + (o.fontSize || 16) * 0.35, {
        font: (o.font || "bold " + (o.fontSize || 16) + "px " + this.font("display")),
        align: "center", fill: "#3b1704", stroke: "rgba(255,239,180,.55)", strokeWidth: 2,
      });
    }

    panel(x, y, w, h, opts) {
      const ctx = this.app.ctx, o = opts || {};
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, o.c1 || "#fbf0d2");
      g.addColorStop(0.6, o.c2 || "#f2e0b6");
      g.addColorStop(1, o.c3 || "#e6cf9e");
      ctx.fillStyle = g;
      U.roundRect(ctx, x, y, w, h, o.r || 12); ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = o.border || "#1f5d4f"; ctx.lineWidth = o.borderW || 4;
      U.roundRect(ctx, x + 2, y + 2, w - 4, h - 4, (o.r || 12) - 2); ctx.stroke();
      ctx.strokeStyle = "rgba(120,84,30,.35)"; ctx.lineWidth = 1;
      U.roundRect(ctx, x + 7, y + 7, w - 14, h - 14, (o.r || 12) - 5); ctx.stroke();
      // Subtle paper fibers.
      ctx.globalAlpha = 0.08;
      ctx.strokeStyle = "#7a5a2a";
      for (let i = 0; i < 14; i++) {
        const yy = y + 16 + ((i * 37) % (h - 30));
        ctx.beginPath(); ctx.moveTo(x + 14, yy); ctx.lineTo(x + w - 14, yy + ((i * 13) % 7) - 3); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      if (o.title) {
        this.ribbon(x + w / 2, y - 14, o.title);
      }
    }

    ribbon(cx, cy, text) {
      const ctx = this.app.ctx;
      const w = Math.max(180, text.length * 12 + 60);
      const g = ctx.createLinearGradient(cx - w / 2, cy, cx + w / 2, cy);
      g.addColorStop(0, "#8f1f12"); g.addColorStop(0.5, "#c33a1c"); g.addColorStop(1, "#8f1f12");
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2 - 14, cy);
      ctx.lineTo(cx - w / 2, cy - 14);
      ctx.lineTo(cx + w / 2, cy - 14);
      ctx.lineTo(cx + w / 2 + 14, cy);
      ctx.lineTo(cx + w / 2, cy + 16);
      ctx.lineTo(cx - w / 2, cy + 16);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      U.text(ctx, text, cx, cy + 8, {
        font: "bold 17px " + this.font("display"), align: "center",
        fill: "#ffe7a8", stroke: "rgba(60,10,2,.65)", strokeWidth: 2,
      });
    }

    vignette(ctx) {
      const g = ctx.createRadialGradient(320, 240, 160, 320, 240, 440);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,.34)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 480);
    }

    /* ---------- backgrounds ---------- */

    drawSky(ctx, assets) {
      const img = assets.get("nightsky");
      if (!U.coverImage(ctx, img, 0, 0, 640, 480)) {
        const g = ctx.createLinearGradient(0, 0, 0, 480);
        g.addColorStop(0, "#0a1830"); g.addColorStop(0.55, "#1a3150"); g.addColorStop(1, "#5b2d2a");
        ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 480);
        for (let i = 0; i < 70; i++) {
          ctx.fillStyle = "rgba(255,245,220," + (0.2 + (i % 5) * 0.12) + ")";
          ctx.fillRect((i * 97) % 640, (i * 53) % 300, 1.5, 1.5);
        }
      } else {
        // The original night-sky plate is pure black in its upper half. Lift it
        // with an additive dusk gradient so the scene stays readable and alive.
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const lift = ctx.createLinearGradient(0, 0, 0, 480);
        lift.addColorStop(0, "rgba(16, 36, 74, 0.95)");
        lift.addColorStop(0.5, "rgba(10, 24, 48, 0.45)");
        lift.addColorStop(0.82, "rgba(30, 14, 14, 0.18)");
        lift.addColorStop(1, "rgba(40, 18, 10, 0.10)");
        ctx.fillStyle = lift;
        ctx.fillRect(0, 0, 640, 480);
        ctx.restore();
        // A soft moon glow in the open sky.
        const glow = assets.get("coinglow");
        if (U.isImgValid(glow)) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.22;
          U.drawImageSafe(ctx, glow, 545, 36, 120, 120);
          ctx.restore();
        }
        if (U.isImgValid(assets.get("sun"))) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          U.drawImageSafe(ctx, assets.get("sun"), 580, 62, 42, 42);
          ctx.restore();
        }
      }
      const city = assets.get("city");
      if (U.isImgValid(city)) U.drawImageSafe(ctx, city, 58, 300, 524, 65);
      const ground = assets.get("ground");
      if (U.isImgValid(ground)) U.drawImageSafe(ctx, ground, 58, 358, 524, 98);
      else { ctx.fillStyle = "#1a2a20"; ctx.fillRect(0, 360, 640, 120); }
      ctx.fillStyle = "rgba(4,12,22,.10)"; ctx.fillRect(0, 0, 640, 480);
    }

    drawDragon(ctx, assets, x, y, scale, time) {
      const bob = Math.sin(time * 1.8) * 4;
      const body = assets.get("body");
      const head = assets.get("headrotate1");
      const shadow = assets.get("shadow");
      if (U.isImgValid(shadow)) {
        ctx.save(); ctx.globalAlpha = 0.3;
        U.drawImageSafe(ctx, shadow, x - 20, y - 10 + bob, 220 * scale, 360 * scale);
        ctx.restore();
      }
      if (U.isImgValid(body)) U.drawImageSafe(ctx, body, x, y + bob, 220 * scale, 360 * scale);
      else {
        ctx.fillStyle = "#3fbf8a";
        ctx.beginPath(); ctx.ellipse(x + 110 * scale, y + 260 * scale, 75 * scale, 95 * scale, 0, 0, 6.28); ctx.fill();
      }
      if (U.isImgValid(head)) {
        ctx.save();
        ctx.translate(x + 40 * scale, y + 50 * scale + bob * 1.4);
        ctx.rotate(Math.sin(time * 0.9) * 0.04);
        U.drawImageSafe(ctx, head, 0, 0, 180 * scale, 175 * scale);
        ctx.restore();
      }
    }

    /* ---------- screens ---------- */

    draw() {
      const app = this.app, ctx = app.ctx;
      app.buttons.length = 0;
      ctx.save();
      try {
        if (app.state === "boot") this.drawLoading();
        else if (app.state === "menu") this.drawMenu();
        else if (app.state === "difficulty") this.drawDifficulty();
        else if (app.state === "playing") this.drawPlaying();
        else if (app.state === "paused") this.drawPlaying();
        else if (app.state === "levelclear") this.drawLevelClearCinematic();
        else if (app.state === "levelup") this.drawLevelUp();
        else if (app.state === "gameover") this.drawGameOver();
        else if (app.state === "highscores") this.drawHighScores();
        else this.drawMenu();
        if (app.showPause && app.state === "playing") { this.drawPauseOverlay(); }
      } catch (e) {
        // Never let a render error kill the loop; show a legible fallback.
        try {
          ctx.fillStyle = "#143027"; ctx.fillRect(0, 0, 640, 480);
          U.text(ctx, "Rocket Mania", 320, 240, { font: "bold 42px " + this.font("title"), align: "center", fill: GOLD, stroke: "#3a1a0a", strokeWidth: 6 });
        } catch (e2) {}
      }
      ctx.restore();
    }

    drawLoading() {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const g = ctx.createLinearGradient(0, 0, 0, 480);
      g.addColorStop(0, "#08152b"); g.addColorStop(0.55, "#274b72"); g.addColorStop(1, "#5a3a2a");
      ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 480);
      for (let i = 0; i < 50; i++) {
        ctx.fillStyle = "rgba(255,245,220," + (0.15 + (i % 4) * 0.15) + ")";
        ctx.fillRect((i * 131) % 640, (i * 79) % 300, 1.5, 1.5);
      }
      this.drawDragon(ctx, assets, 250, 120, 1.1, app.time);
      U.text(ctx, this.t("appTitle"), 320, 82, {
        font: "bold 54px " + this.font("title"), align: "center",
        fill: GOLD, stroke: "#3a1206", strokeWidth: 9, shadow: "rgba(0,0,0,.5)", shadowY: 5,
      });
      U.text(ctx, this.t("loadingAssets"), 320, 380, {
        font: "16px " + this.font("display"), align: "center", fill: CREAM,
        stroke: "rgba(0,0,0,.6)", strokeWidth: 3,
      });
      const pct = app.loadTotal ? app.loadLoaded / app.loadTotal : 0;
      ctx.fillStyle = "rgba(10,20,16,.65)";
      U.roundRect(ctx, 190, 400, 260, 24, 12); ctx.fill();
      ctx.strokeStyle = "rgba(255,220,140,.6)"; ctx.lineWidth = 2; ctx.stroke();
      const bg = ctx.createLinearGradient(194, 0, 446, 0);
      bg.addColorStop(0, "#ffb43a"); bg.addColorStop(1, "#ffe68a");
      ctx.fillStyle = bg;
      U.roundRect(ctx, 194, 404, Math.max(4, 252 * pct), 16, 8); ctx.fill();
      U.text(ctx, Math.round(pct * 100) + "%", 320, 447, {
        font: "bold 13px " + this.font("display"), align: "center", fill: CREAM,
      });
    }

    drawMenu() {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      this.menuTime += 1 / 60;
      const bg = assets.get("selectback");
      if (!U.coverImage(ctx, bg, 0, 0, 640, 480)) {
        const g = ctx.createLinearGradient(0, 0, 0, 480);
        g.addColorStop(0, "#2c537f"); g.addColorStop(0.6, "#a08d84"); g.addColorStop(1, "#2a2a22");
        ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 480);
      }
      // Falling cherry petals from the original tree.
      for (const p of this.petals) {
        p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.a += 0.01;
        if (p.y > 490) { p.y = -10; p.x = U.rand(250, 640); }
        if (p.x < 240) p.x = 640;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.fillStyle = "rgba(255,170,205,.75)";
        ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, 6.28); ctx.fill();
        ctx.restore();
      }
      // Left menu wall tint.
      const lg = ctx.createLinearGradient(0, 0, 260, 0);
      lg.addColorStop(0, "rgba(6,18,18,.82)"); lg.addColorStop(1, "rgba(6,18,18,0)");
      ctx.fillStyle = lg; ctx.fillRect(0, 0, 300, 480);

      this.drawDragon(ctx, assets, 235, 130, 1.05, app.time);

      U.text(ctx, this.t("appTitle"), 320, 62, {
        font: "bold 56px " + this.font("title"), align: "center",
        fill: GOLD, stroke: "#3a1206", strokeWidth: 10, shadow: "rgba(0,0,0,.55)", shadowY: 5,
      });
      U.text(ctx, this.t("appSubtitle"), 320, 88, {
        font: "bold 15px " + this.font("display"), align: "center", fill: "#ffe9b8",
        stroke: "rgba(20,8,2,.8)", strokeWidth: 3,
      });
      // Title is a 3-click easter egg trigger.
      this.app.buttons.push({ x: 120, y: 18, w: 400, h: 80, action: "titleClick", invisible: true });

      const items = [
        ["menuClassic", "menuClassic"], ["menuArcade", "menuArcade"], ["menuStrategy", "menuStrategy"],
        ["menuOptions", "settings"], ["menuHelp", "help"],
      ];
      let y = 156;
      for (const [key, action] of items) {
        this.btn(26, y, 188, 40, this.t(key), action, { fontSize: 15, style: "stone" });
        y += 50;
      }
      this.btn(26, 424, 118, 30, this.t("about"), "about", { fontSize: 12, style: "ghost" });
      this.btn(420, 452, 210, 18, this.t("poweredBy"), "easter", { fontSize: 8.5, style: "ghost" });
      U.text(ctx, this.t("tagline"), 320, 440, {
        font: "13px " + this.font("display"), align: "center", fill: "rgba(255,240,205,.9)",
        stroke: "rgba(0,0,0,.7)", strokeWidth: 3,
      });
      this.vignette(ctx);
    }

    drawDifficulty() {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      U.coverImage(ctx, assets.get("selectback"), 0, 0, 640, 480);
      ctx.fillStyle = "rgba(4,14,18,.66)"; ctx.fillRect(0, 0, 640, 480);
      this.panel(104, 74, 432, 340, { title: this.t(BRAND_MODE(this.app.pendingMode)) });
      const mode = C.MODES[this.app.pendingMode] || C.MODES.classic;
      U.text(ctx, this.t(mode.key === "classic" ? "goalClassic" : mode.key === "arcade" ? "goalArcade" : "goalStrategy"),
        320, 122, { font: "13px " + this.font("display"), align: "center", fill: "#3b2412" });
      // three big rows
      let y = 150;
      for (const d of ["easy", "medium", "hard"]) {
        const cfg = C.DIFFICULTY[d];
        this.btn(146, y, 348, 48, this.t(cfg.labelKey) + "   ×" + cfg.mult + (cfg.timer ? "   " + U.formatTime(cfg.timer) : ""),
          (function (dd) { return function () { app.startGame(app.pendingMode, dd); }; })(d),
          { style: "gold", fontSize: 18 });
        y += 58;
      }
      this.btn(218, 344, 204, 38, this.t("back"), "menu", { style: "paper", fontSize: 15 });
    }

    drawPlaying() {
      const app = this.app, ctx = app.ctx, g = app.game, assets = app.assets;
      this.drawSky(ctx, assets);
      // Poles behind the board.
      const pl = assets.get("poleleft"), pr = assets.get("poleright");
      if (U.isImgValid(pl)) U.drawImageSafe(ctx, pl, C.POLE_L.x, C.POLE_L.y, C.POLE_L.w, C.POLE_L.h);
      if (U.isImgValid(pr)) U.drawImageSafe(ctx, pr, C.POLE_R.x, C.POLE_R.y, C.POLE_R.w, C.POLE_R.h);
      if (g.board) g.board.draw(ctx, assets);
      g.fx.draw(ctx, assets);
      this.vignette(ctx);
      this.drawHUD(ctx, g, assets);
      this.drawSidebar(ctx, g, assets);
      if (g.state === "playing" && g.board && g.board.overDropZone(app.pointer.x, app.pointer.y) && g.modeCfg.falling) {
        U.text(ctx, this.t("dropTiles"), 366, 54, {
          font: "bold 13px " + this.font("display"), align: "center", fill: "#fff2b8",
          stroke: "rgba(20,8,2,.85)", strokeWidth: 3,
        });
      }
    }

    drawHUD(ctx, g, assets) {
      if (g.modeCfg.timer) {
        const lit = Math.ceil((g.timeLeft / Math.max(1, g.timeMax)) * 9);
        const frozen = g.freezeTime > 0;
        ctx.save();
        ctx.strokeStyle = "rgba(245,215,150,.4)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(C.GRID.x + 2, 22); ctx.lineTo(C.GRID.x + 250, 22); ctx.stroke();
        for (let i = 0; i < 9; i++) {
          const x = C.GRID.x + 5 + i * 27.5;
          const y = 24;
          const glow = assets.get("coinglow");
          if (i < lit) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = frozen ? 0.4 : 0.4 + 0.15 * Math.sin(this.app.time * 4 + i);
            if (U.isImgValid(glow)) U.drawImageSafe(ctx, glow, x - 9, y - 8, 38, 38);
            ctx.restore();
          }
          const img = assets.get(frozen && i < lit ? "lanternfrozen" : i < lit ? "lanternon" : "lanterndim");
          if (U.isImgValid(img)) U.drawImageSafe(ctx, img, x, y, 18, 25);
          else {
            ctx.fillStyle = i < lit ? "#ffd24a" : "#4d5d5a";
            ctx.fillRect(x + 3, y + 5, 12, 15);
          }
        }
        ctx.restore();
      }
      if (g.modeCfg.falling) {
        // Arcade drop zone affordance.
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.2 * Math.sin(this.app.time * 3);
        ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(C.GRID.x + 4, 26, C.GRID.x + 244 - C.GRID.x - 4, 30);
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (g.mode === "strategy") {
        U.text(ctx, this.t("matchesLeft", { n: g.matchCount }), C.GRID.x + 126, 54, {
          font: "bold 14px " + this.font("display"), align: "center",
          fill: g.matchCount <= 3 ? "#ff8a6a" : "#ffe9b8", stroke: "rgba(10,4,2,.9)", strokeWidth: 3,
        });
      }
      if (g.combo > 1) {
        const pulse = 1 + 0.06 * Math.sin(this.app.time * 8);
        ctx.save();
        ctx.translate(500, 92); ctx.scale(pulse, pulse);
        U.text(ctx, this.t("combo", { n: g.combo }), 0, 0, {
          font: "bold 18px " + this.font("display"), align: "center",
          fill: "#8ef0b8", stroke: "rgba(8,28,16,.9)", strokeWidth: 4,
        });
        ctx.restore();
      }
      if (g.freezeTime > 0) {
        ctx.fillStyle = "rgba(125,225,255,.08)"; ctx.fillRect(0, 0, 640, 480);
      }
    }

    sidebarDragonFrame(t) {
      const cycle = 6.0;
      const tt = ((t % cycle) + cycle) % cycle;
      if (tt < 0.8) return 0;
      if (tt < 1.3) return Math.min(5, Math.floor(((tt - 0.8) / 0.5) * 6));
      if (tt < 4.8) return 5;
      if (tt < 5.3) return Math.max(0, 5 - Math.floor(((tt - 4.8) / 0.5) * 6));
      return 0;
    }

    sidebarDragonOut(t) {
      // 0 = inside the hole, 1 = fully out, matching sidebarDragonFrame timing.
      const cycle = 6.0;
      const tt = ((t % cycle) + cycle) % cycle;
      if (tt < 0.8) return 0;
      if (tt < 1.3) return U.easeOutCubic((tt - 0.8) / 0.5);
      if (tt < 4.8) return 1;
      if (tt < 5.3) return 1 - U.easeOutCubic((tt - 4.8) / 0.5);
      return 0;
    }

    coinChestLevel(n) {
      // 0 coins = empty crate; then one plate per five banked coins.
      return n <= 0 ? 0 : n <= 5 ? 1 : n <= 10 ? 2 : n <= 15 ? 3 : 4;
    }

    drawSidebarDragon(ctx, assets) {
      // The six out-of-hole plates are an emerge/hold/retract loop (104×102 at 13,329).
      const idx = this.sidebarDragonFrame(this.app.time);
      const out = this.sidebarDragonOut(this.app.time);
      const img = assets.get("outofhole" + String(idx + 1).padStart(2, "0"));
      if (U.isImgValid(img)) U.drawImageSafe(ctx, img, 13, 329, 104, 102);
      else {
        ctx.fillStyle = "rgba(4,12,10,.85)";
        ctx.beginPath(); ctx.arc(65, 380, 44, 0, Math.PI * 2); ctx.fill();
      }
      // The wide talking head sits on top of the hole plate so the dragon
      // reaches well outside the frame, like the original sidebar art.
      const head = assets.get("talkinghead");
      if (!U.isImgValid(head) || out < 0.03) return;
      const hh = 84 + 50 * out;
      const hw = hh * (180 / 175);
      const hx = 62 - hw / 2 + 3 * out;
      const hy = 433 - hh + Math.sin(this.app.time * 2.2) * 1.5 * out;
      ctx.save();
      ctx.globalAlpha = Math.min(1, out * 1.5);
      U.drawImageSafe(ctx, head, hx, hy, hw, hh);
      const mouths = assets.get("talkingheadmouths");
      if (U.isImgValid(mouths) && out > 0.85) {
        // Five snout plates give the head a chattering, alive mouth.
        const frame = Math.floor(this.app.time * 6) % 5;
        U.drawFrameSafe(ctx, mouths, frame * 180, 0, 180, 175, hx, hy, hw, hh);
      }
      ctx.restore();
    }

    drawSidebar(ctx, g, assets) {
      const col = assets.get("column");
      if (U.isImgValid(col)) U.drawImageSafe(ctx, col, 0, 0, 128, 480);
      else {
        ctx.fillStyle = "#123c3a"; ctx.fillRect(0, 0, 128, 480);
        ctx.strokeStyle = "#0b2624"; ctx.lineWidth = 3; ctx.strokeRect(2, 2, 124, 476);
      }
      this.drawSidebarDragon(ctx, assets);
      // Score plate.
      U.text(ctx, this.t("score"), 64, 90, {
        font: "bold 11px " + this.font("display"), align: "center", fill: "#6b2408",
      });
      U.text(ctx, U.formatScore(g.score), 64, 110, {
        font: "bold " + (g.score >= 1000000 ? 14 : g.score >= 100000 ? 17 : 20) + "px " + this.font("title"),
        align: "center", fill: "#7a1f05", stroke: "rgba(255,225,150,.45)", strokeWidth: 2,
      });
      // Level / mode plate.
      U.text(ctx, g.mode === "strategy" ? this.t("modeStrategy") : this.t("levelN", { n: g.level }),
        64, 140, { font: "bold 14px " + this.font("display"), align: "center", fill: "#ffe7a8" });
      U.text(ctx, this.t(g.modeCfg.nameKey) + " · " + this.t(g.diff.labelKey), 64, 157, {
        font: "10px " + this.font("display"), align: "center", fill: "#f3d6a0",
      });
      // Timer / progress strip.
      if (g.modeCfg.timer && !g.levelComplete) {
        const frac = U.clamp(g.timeLeft / Math.max(1, g.timeMax), 0, 1);
        ctx.fillStyle = "rgba(20,10,4,.55)";
        U.roundRect(ctx, 8, 167, 112, 7, 3); ctx.fill();
        const tg = ctx.createLinearGradient(8, 0, 120, 0);
        tg.addColorStop(0, frac < 0.25 ? "#ff5b3a" : "#ffb43a");
        tg.addColorStop(1, "#ffe68a");
        ctx.fillStyle = tg;
        U.roundRect(ctx, 8, 167, Math.max(3, 112 * frac), 7, 3); ctx.fill();
      } else {
        const prog = g.mode === "strategy" ? 1 : Math.min(1, g.launchedThisLevel / Math.max(1, g.target));
        ctx.fillStyle = "rgba(20,10,4,.55)";
        U.roundRect(ctx, 8, 167, 112, 7, 3); ctx.fill();
        const pg = ctx.createLinearGradient(8, 0, 120, 0);
        pg.addColorStop(0, "#ff9c24"); pg.addColorStop(1, "#ffe27a");
        ctx.fillStyle = pg;
        U.roundRect(ctx, 8, 167, Math.max(3, 112 * prog), 7, 3); ctx.fill();
      }
      // Counter line.
      const rocketIcon = assets.get("rocketx");
      if (g.mode === "strategy") {
        const torch = assets.get("torch");
        if (U.isImgValid(torch)) {
          const frame = Math.floor(this.app.time * 7) % 3;
          U.drawFrameSafe(ctx, torch, frame * 42, 0, 42, 42, 3, 169, 34, 34);
        } else {
          const flame = assets.get("matchflame");
          if (U.isImgValid(flame)) {
            const frame = Math.floor(this.app.time * 12) % 10;
            U.drawFrameSafe(ctx, flame, frame * 50, 0, 50, 60, 6, 172, 26, 31);
          }
        }
        U.text(ctx, this.t("matchesLeft", { n: g.matchCount }), 82, 194, {
          font: "bold 11.5px " + this.font("display"), align: "center", fill: GOLD,
          stroke: "rgba(10,4,2,.85)", strokeWidth: 3,
        });
      } else {
        if (U.isImgValid(rocketIcon)) U.drawImageSafe(ctx, rocketIcon, 6, 172, 30, 30);
        const left = Math.max(0, g.target - g.launchedThisLevel);
        U.text(ctx, this.t("rocketsToLaunch", { n: left }), 82, 194, {
          font: "bold 11.5px " + this.font("display"), align: "center", fill: GOLD,
          stroke: "rgba(10,4,2,.85)", strokeWidth: 3,
        });
      }
      // Buttons (cover the baked English labels).
      this.btn(2, 208, 124, 32, this.t("options"), "settings", { fontSize: 13, hitPad: 7 });
      this.btn(2, 249, 124, 32, this.t("pause"), "pause", { fontSize: 13, hitPad: 7 });
      this.btn(2, 442, 124, 27, this.t("mainMenu"), "confirmMenu", { fontSize: 11, hitPad: 8 });
      // Coin chest. The five plates fill up as coins are banked.
      if (g.modeCfg.coins) {
        const cx = 139, cy = 383, cw = 57, ch = 74;
        const n = g.coinBox;
        const level = this.coinChestLevel(n);
        const chest = assets.get("chest" + level);
        if (U.isImgValid(chest)) {
          U.drawImageSafe(ctx, chest, cx, cy, cw, ch);
        } else {
          ctx.fillStyle = "#b98a35"; U.roundRect(ctx, cx, cy, cw, ch, 6); ctx.fill();
        }
        U.text(ctx, String(n), cx + cw / 2, cy + ch * 0.74, {
          font: "bold 15px " + this.font("title"), align: "center", fill: "#fff6d6",
          stroke: "rgba(64,32,4,.95)", strokeWidth: 3,
        });
        U.text(ctx, this.t("coinsShort"), cx + cw / 2, cy + ch + 9, {
          font: "8px " + this.font("display"), align: "center", fill: "#f6e7c1",
          stroke: "rgba(0,0,0,.6)", strokeWidth: 2,
        });
      }
    }

    drawPauseOverlay() {
      const app = this.app, ctx = app.ctx;
      const g = app.game;
      ctx.fillStyle = "rgba(2,10,10,.62)"; ctx.fillRect(0, 0, 640, 480);
      this.panel(150, 110, 340, 270, { title: this.t("pauseTitle") });
      const info = g.mode === "strategy"
        ? this.t("modeStrategy") + " · " + this.t("matchesLeft", { n: g.matchCount })
        : this.t("levelN", { n: g.level }) + " · " + this.t(g.modeCfg.nameKey) +
          (g.modeCfg.timer ? " · " + U.formatTime(g.timeLeft) : "");
      U.text(ctx, info, 320, 146, {
        font: "bold 12px " + this.font("display"), align: "center", fill: "#6b4a22",
      });
      this.btn(190, 170, 260, 42, this.t("resume"), "resume", { style: "gold", fontSize: 17 });
      this.btn(190, 222, 260, 38, this.t("restart"), "restart", { style: "paper", fontSize: 15 });
      this.btn(190, 268, 260, 38, this.t("settings"), "settings", { style: "paper", fontSize: 15 });
      this.btn(190, 314, 260, 38, this.t("mainMenu"), "confirmMenu", { style: "paper", fontSize: 15 });
    }

    drawLevelClearCinematic() {
      const app = this.app, ctx = app.ctx, assets = app.assets, g = app.game;
      const c = app.cinematic || { t: 0, dur: 4.2 };
      const t = c.t;
      this.drawSky(ctx, assets);
      if (U.isImgValid(assets.get("poleleft"))) U.drawImageSafe(ctx, assets.get("poleleft"), C.POLE_L.x, C.POLE_L.y, C.POLE_L.w, C.POLE_L.h);
      if (U.isImgValid(assets.get("poleright"))) U.drawImageSafe(ctx, assets.get("poleright"), C.POLE_R.x, C.POLE_R.y, C.POLE_R.w, C.POLE_R.h);
      if (g.board) g.board.draw(ctx, assets);
      g.fx.draw(ctx, assets);
      this.vignette(ctx);
      const col = assets.get("column");
      if (U.isImgValid(col)) U.drawImageSafe(ctx, col, 0, 0, 128, 480);
      // Cover the baked English sidebar labels with localized, non-interactive
      // plates during the cinematic.
      this.stoneButton(ctx, 2, 208, 124, 32, this.t("options"), false, { fontSize: 13 });
      this.stoneButton(ctx, 2, 249, 124, 32, this.t("pause"), false, { fontSize: 13 });
      this.stoneButton(ctx, 2, 442, 124, 27, this.t("mainMenu"), false, { fontSize: 11 });
      const emptyHole = assets.get("outofhole01");
      if (U.isImgValid(emptyHole)) U.drawImageSafe(ctx, emptyHole, 13, 329, 104, 102);
      ctx.fillStyle = "rgba(2,8,12,.28)";
      ctx.fillRect(0, 0, 640, 480);

      // The breath sweeps the board one row at a time; this band marks (and
      // lights up) the row currently being consumed.
      const sweepStart = c.sweepStart != null ? c.sweepStart : 1.05;
      const rowSweep = c.rowSweep || 0.19;
      const rowIdx = Math.floor((t - sweepStart) / rowSweep);
      if (g.board && rowIdx >= 0 && rowIdx < g.board.rows) {
        const bx = C.GRID.x, bw = g.cols * g.board.tile;
        const by = C.GRID.y + rowIdx * g.board.tile;
        const th = g.board.tile;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        bg.addColorStop(0, "rgba(255,250,210,.18)");
        bg.addColorStop(0.45, "rgba(255,220,120,.6)");
        bg.addColorStop(0.8, "rgba(255,150,50,.4)");
        bg.addColorStop(1, "rgba(255,90,20,.08)");
        ctx.fillStyle = bg;
        ctx.fillRect(bx, by, bw, th);
        ctx.fillStyle = "rgba(255,255,235,.85)";
        ctx.fillRect(bx, by + th / 2 - 1, bw, 2);
        const flame = assets.get("matchflame");
        if (U.isImgValid(flame)) {
          const frame = Math.floor(t * 18) % 10;
          for (let i = 0; i < 9; i++) {
            const size = 34 + (i % 3) * 9;
            ctx.globalAlpha = 0.75;
            U.drawFrameSafe(ctx, flame, frame * 50, 0, 50, 60,
              bx + 8 + i * 32 - size / 2, by + th / 2 - size * 0.58, size, size * 1.2);
          }
        }
        ctx.restore();
      }

      const p = U.clamp(t / 0.85, 0, 1);
      const scale = U.clamp(U.lerp(0.35, 1.3, U.easeOutBack(p)), 0.35, 1.5);
      const hx = U.lerp(8, 6, U.easeOutCubic(p));
      const hy = U.lerp(360, 110, U.easeOutBack(p));
      const head = assets.get(t < 0.92 ? "headrotate1" : "headrotate2");
      const sh = app.fx.offset();
      ctx.save();
      ctx.translate(sh.x, sh.y);
      const glow = assets.get("coinglow");
      if (U.isImgValid(glow)) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.28 + 0.12 * Math.sin(t * 8);
        U.drawImageSafe(ctx, glow, hx - 60, hy - 50, 300, 300);
        ctx.restore();
      }
      const body = assets.get("body");
      if (U.isImgValid(body)) {
        // Crop the coiled body to its left portion so its small baked head does
        // not compete with the large profile head used for the fire breath.
        U.drawFrameSafe(ctx, body, 0, 0, 120, 294,
          hx - 92, hy + 66 * scale, 120 * scale, 294 * scale);
      }
      if (U.isImgValid(head)) {
        U.drawImageSafe(ctx, head, hx, hy, 180 * scale, 175 * scale);
      } else {
        ctx.fillStyle = "#3fbf8a";
        ctx.beginPath(); ctx.ellipse(190, 220, 140, 110, 0, 0, 6.28); ctx.fill();
      }

      if (t >= 0.95 && t < 3.0) {
        const fadeIn = U.clamp((t - 0.95) / 0.22, 0, 1);
        const fadeOut = U.clamp((3.0 - t) / 0.3, 0, 1);
        const intensity = Math.min(fadeIn, fadeOut);
        if (intensity > 0) {
          this.drawDragonFire(ctx, assets, hx + 152 * scale, hy + 118 * scale, intensity, t);
        }
      }
      ctx.restore();

      // Leap flash and the warm light spilling across the screen.
      if (t < 1.15) {
        const flash = Math.max(0, 1 - Math.abs(t - 0.92) / 0.23) * 0.4;
        if (flash > 0) {
          ctx.fillStyle = "rgba(255,236,170," + flash + ")";
          ctx.fillRect(0, 0, 640, 480);
        }
      }
      if (t >= 1.0 && t < 3.0) {
        const alpha = 0.055 * Math.min(1, (t - 1.0) / 0.2) * Math.min(1, (3.0 - t) / 0.3);
        ctx.fillStyle = "rgba(255,112,30," + alpha + ")";
        ctx.fillRect(0, 0, 640, 480);
      }
      if (t > 4.0) {
        ctx.fillStyle = "rgba(18,10,6," + U.clamp((t - 4.0) / 0.45, 0, 1) * 0.85 + ")";
        ctx.fillRect(0, 0, 640, 480);
      }
    }

    drawDragonFire(ctx, assets, ox, oy, intensity, t) {
      const flare = 0.82 + 0.18 * Math.sin(t * 28);
      const spread = (96 + 128 * intensity) * flare;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const glow = assets.get("coinglow");
      if (U.isImgValid(glow)) {
        ctx.globalAlpha = 0.9 * intensity;
        U.drawImageSafe(ctx, glow, ox - 55, oy - 55, 110, 110);
        ctx.globalAlpha = 1;
      }
      const g = ctx.createLinearGradient(ox, oy, 650, oy);
      g.addColorStop(0, "rgba(255,250,205," + 0.96 * intensity + ")");
      g.addColorStop(0.22, "rgba(255,210,90," + 0.86 * intensity + ")");
      g.addColorStop(0.62, "rgba(255,112,28," + 0.58 * intensity + ")");
      g.addColorStop(1, "rgba(255,40,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox, oy - 8);
      ctx.lineTo(650, oy - spread);
      ctx.lineTo(650, oy + spread);
      ctx.lineTo(ox, oy + 8);
      ctx.closePath();
      ctx.fill();

      const core = ctx.createLinearGradient(ox, oy, 650, oy);
      core.addColorStop(0, "rgba(255,255,238," + 0.95 * intensity + ")");
      core.addColorStop(0.45, "rgba(255,236,150," + 0.55 * intensity + ")");
      core.addColorStop(1, "rgba(255,170,40,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.moveTo(ox, oy - 3);
      ctx.lineTo(650, oy - spread * 0.34);
      ctx.lineTo(650, oy + spread * 0.34);
      ctx.lineTo(ox, oy + 3);
      ctx.closePath();
      ctx.fill();

      const flame = assets.get("matchflame");
      if (U.isImgValid(flame)) {
        for (let i = 0; i < 10; i++) {
          const x = ox + 18 + i * 30;
          const y = oy + Math.sin(t * 15 + i * 1.7) * (9 + i * 4);
          const size = 34 + i * 9 * intensity;
          const frame = (Math.floor(t * 18) + i) % 10;
          ctx.globalAlpha = 0.85 * intensity;
          U.drawFrameSafe(ctx, flame, frame * 50, 0, 50, 60,
            x - size / 2, y - size * 0.62, size, size * 1.2);
        }
        const big = 128 * intensity;
        ctx.globalAlpha = 0.75 * intensity;
        const bigFrame = (Math.floor(t * 18) + 3) % 10;
        U.drawFrameSafe(ctx, flame, bigFrame * 50, 0, 50, 60,
          640 - big * 0.55, oy - big * 0.55, big, big * 1.2);
      }
      ctx.restore();
    }

    drawLevelUp() {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const r = app.levelResult || (app.game.result || {});
      U.coverImage(ctx, assets.get("RankBackground"), 0, 0, 640, 480);
      ctx.fillStyle = "rgba(4,10,12,.35)"; ctx.fillRect(0, 0, 640, 480);
      this.vignette(ctx);
      this.drawDragon(ctx, assets, 486, 196, 0.72, app.time);
      U.text(ctx, this.t("wellDone"), 320, 56, {
        font: "bold 52px " + this.font("title"), align: "center",
        fill: "#ffb52e", stroke: "#5a1406", strokeWidth: 9, shadow: "rgba(0,0,0,.6)", shadowY: 5,
      });
      U.text(ctx, this.t("nextRank", { n: U.formatScore(r.nextRank ? r.nextRank.t : 0) }), 320, 82, {
        font: "bold 13px " + this.font("display"), align: "center", fill: "#fff0c8",
        stroke: "rgba(0,0,0,.7)", strokeWidth: 3,
      });
      this.panel(92, 102, 456, 272, {});
      const s = r.stats || {};
      const cells = [
        [this.t("score"), U.formatScore(r.score)],
        [this.t("levelReached"), String(r.level)],
        [this.t("longestFuse"), String(s.longest || 0)],
        [this.t("rocketsLaunched"), String(r.launched || 0)],
        [this.t("timeBonus"), "+" + U.formatScore(r.timeBonus || 0)],
        [this.t("coinBonus"), "+" + U.formatScore(r.coinBonus || 0)],
        [this.t("upgradeBonus"), "+" + (r.upgrades || 0)],
        [this.t("rank"), this.t(r.rankKey || U.rankKey(r.score || 0))],
      ];
      for (let i = 0; i < cells.length; i += 2) {
        const y = 142 + (i / 2) * 52;
        for (let j = 0; j < 2; j++) {
          const c = cells[i + j];
          if (!c) continue;
          const x = j === 0 ? 118 : 344;
          U.text(ctx, c[0], x, y, { font: "12px " + this.font("display"), fill: "#6b4a22" });
          U.text(ctx, String(c[1]), x, y + 20, {
            font: "bold 17px " + this.font("display"), fill: "#2b190c",
          });
        }
      }
      this.btn(166, 390, 308, 46, this.t("nextLevel"), "nextLevel", { style: "gold", fontSize: 18 });
    }

    drawGameOver() {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const r = app.overResult || (app.game.result || {});
      U.coverImage(ctx, assets.get("RankBackground"), 0, 0, 640, 480);
      ctx.fillStyle = "rgba(4,8,10,.62)"; ctx.fillRect(0, 0, 640, 480);
      this.vignette(ctx);
      const reason = r.reasonKey ? this.t(r.reasonKey) : this.t("gameOver");
      U.text(ctx, this.t("gameOver"), 320, 54, {
        font: "bold 50px " + this.font("title"), align: "center",
        fill: "#ff6a48", stroke: "#4a0c06", strokeWidth: 9, shadow: "rgba(0,0,0,.7)", shadowY: 4,
      });
      U.text(ctx, reason, 320, 82, {
        font: "bold 14px " + this.font("display"), align: "center", fill: "#ffe0bc",
        stroke: "rgba(0,0,0,.7)", strokeWidth: 3,
      });
      this.panel(132, 100, 376, 252, {});
      U.text(ctx, U.formatScore(r.score), 320, 172, {
        font: "bold 42px " + this.font("title"), align: "center",
        fill: "#7a1f05", stroke: "rgba(255,230,160,.5)", strokeWidth: 2,
      });
      U.text(ctx, this.t("levelReached") + ": " + r.level + "   ·   " + this.t("rocketsLaunched") + ": " + (r.launched || 0),
        320, 200, { font: "13px " + this.font("display"), align: "center", fill: "#4a2e14" });
      U.text(ctx, this.t("rank") + ": " + this.t(r.rankKey || "rankNovice"), 320, 232, {
        font: "bold 16px " + this.font("display"), align: "center", fill: "#3b2412",
      });
      const st = r.stats || {};
      U.text(ctx, this.t("longestFuse") + ": " + (st.longest || 0) + "   ·   " + this.t("coinsCollected") + ": " + (st.coins || 0),
        320, 260, { font: "12px " + this.font("display"), align: "center", fill: "#4a2e14" });
      if (r.qualified) {
        U.text(ctx, this.t("newHighScore"), 320, 290, {
          font: "bold 18px " + this.font("display"), align: "center", fill: "#c2261a",
        });
      } else if (r.nextRank) {
        U.text(ctx, this.t("nextRank", { n: U.formatScore(r.nextRank.t) }), 320, 290, {
          font: "12px " + this.font("display"), align: "center", fill: "#5a3a18",
        });
      }
      this.btn(96, 374, 150, 44, this.t("playAgain"), "restart", { style: "gold", fontSize: 15 });
      this.btn(256, 374, 136, 44, this.t("menuHighScores"), "highscores", { style: "paper", fontSize: 13 });
      this.btn(402, 374, 142, 44, this.t("mainMenu"), "menu", { style: "paper", fontSize: 13 });
    }

    drawHighScores() {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      U.coverImage(ctx, assets.get("halloffame03"), 0, 0, 640, 480);
      ctx.fillStyle = "rgba(6,8,10,.52)"; ctx.fillRect(0, 0, 640, 480);
      this.vignette(ctx);
      U.text(ctx, this.t("highScoresTitle"), 320, 52, {
        font: "bold 42px " + this.font("title"), align: "center",
        fill: GOLD, stroke: "#3a1206", strokeWidth: 8,
      });
      const tabs = [["classic", "classicHighScores"], ["arcade", "arcadeHighScores"], ["strategy", "strategyHighScores"]];
      let tx = 152;
      for (const [mode, key] of tabs) {
        const active = app.highscoreTab === mode;
        this.btn(tx, 74, 112, 34, this.t(key), (function (m) { return function () { app.highscoreTab = m; }; })(mode), {
          style: active ? "gold" : "paper", fontSize: 13,
        });
        tx += 118;
      }
      this.panel(92, 118, 456, 294, {});
      if (this.highscoresMode !== app.highscoreTab || !this.highscoresCache) {
        this.refreshHighScores(app.highscoreTab);
      }
      const list = this.highscoresCache || [];
      const heads = ["#", this.t("nameLabel"), this.t("score"), this.t("level")];
      const xs = [116, 150, 430, 500];
      for (let i = 0; i < heads.length; i++) {
        U.text(ctx, heads[i], xs[i], 148, {
          font: "bold 12px " + this.font("display"), fill: "#5a3a18",
          align: i === 0 ? "left" : i === 1 ? "left" : "right",
        });
      }
      ctx.strokeStyle = "rgba(90,58,24,.35)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(112, 154); ctx.lineTo(528, 154); ctx.stroke();
      if (!list.length) {
        U.text(ctx, this.t("noScores"), 320, 280, {
          font: "14px " + this.font("display"), align: "center", fill: "#5a3a18",
        });
      } else {
        let yy = 180;
        for (let i = 0; i < list.length && i < 8; i++) {
          const e = list[i];
          const highlight = i === 0;
          if (highlight) {
            ctx.fillStyle = "rgba(255,200,80,.18)";
            U.roundRect(ctx, 108, yy - 18, 424, 28, 5); ctx.fill();
          }
          U.text(ctx, String(i + 1), xs[0], yy, {
            font: "bold 13px " + this.font("display"), fill: highlight ? "#a35408" : "#5a3a18",
          });
          U.text(ctx, e.name, xs[1], yy, {
            font: "13px " + this.font("display"), fill: highlight ? "#2b190c" : "#4a2e14",
          });
          U.text(ctx, U.formatScore(e.score), xs[2], yy, {
            font: "bold 14px " + this.font("display"), fill: "#2b190c", align: "right",
          });
          U.text(ctx, String(e.level || 1), xs[3], yy, {
            font: "12px " + this.font("display"), fill: "#5a3a18", align: "right",
          });
          yy += 28;
        }
      }
      this.btn(246, 426, 148, 38, this.t("back"), "menu", { style: "gold", fontSize: 15 });
    }
  }

  function ctxSave(ctx) { try { ctx.save(); } catch (e) {} }
  function ctxRestore(ctx) { try { ctx.restore(); } catch (e) {} }
  function BRAND_MODE(mode) {
    return mode === "arcade" ? "modeArcade" : mode === "strategy" ? "modeStrategy" : "modeClassic";
  }

  RM.UI = UI;
})();
