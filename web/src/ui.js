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
      const pressed = hover && this.app.pressedAction === action && this.app.pointerDown;
      const dx = pressed ? 1 : 0, dy = pressed ? 2 : 0;
      // bare: register an invisible hit region only (used over baked-in art so the
      // original column.png labels stay visible, matching the original game).
      if (!o.bare) {
        ctxSave(this.app.ctx);
        const ctx = this.app.ctx;
        const style = o.style || "stone";
        if (style === "paper") {
          this.paperButton(ctx, x + dx, y + dy, w, h, label, hover, o);
        } else if (style === "gold") {
          this.goldButton(ctx, x + dx, y + dy, w, h, label, hover, o);
        } else if (style === "ghost") {
          const sc = o.bfScale || 1;
          U.text(ctx, label, x + w / 2, y + h / 2 + (RM.BF.ascent("Arial10Bold") * sc) / 2, {
            bf: "Arial10Bold", scale: sc, align: "center",
            color: hover ? "#fff2b8" : GOLD,
          });
        } else {
          this.stoneButton(ctx, x + dx, y + dy, w, h, label, hover, o);
        }
        ctxRestore(this.app.ctx);
      }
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
      const sc = o.bfScale || 1;
      U.text(ctx, label, x + w / 2, y + h / 2 + (RM.BF.ascent("Arial10Bold") * sc) / 2, {
        bf: "Arial10Bold", scale: sc, align: "center",
        color: o.disabled ? "#ad9d80" : GOLD,
        shadow: "rgba(18,8,3,.9)", shadowY: 1,
      });
    }

    paperButton(ctx, x, y, w, h, label, hover, o) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, hover ? "#fff4d6" : "#f8ebc8");
      g.addColorStop(1, hover ? "#efd9a7" : "#e2c994");
      ctx.fillStyle = g;
      U.roundRect(ctx, x, y, w, h, 7); ctx.fill();
      ctx.strokeStyle = hover ? "#d98b23" : "#7a5a2a"; ctx.lineWidth = 2; ctx.stroke();
      const sc = o.bfScale || 1;
      U.text(ctx, label, x + w / 2, y + h / 2 + (RM.BF.ascent("Arial10Bold") * sc) / 2, {
        bf: "Arial10Bold", scale: sc, align: "center", color: INK,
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
      const sc = o.bfScale || 1;
      U.text(ctx, label, x + w / 2, y + h / 2 + (RM.BF.ascent("Arial10Bold") * sc) / 2, {
        bf: "Arial10Bold", scale: sc, align: "center", color: "#3b1704",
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
        bf: "Arial10Bold", align: "center", color: "#ffe7a8",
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
      // Exact Board::Draw (0x41f540): city at (116, 317), ground at (116, 382)
      if (U.isImgValid(city)) U.drawImageSafe(ctx, city, 116, 317, city.naturalWidth || 524, city.naturalHeight || 65);
      const ground = assets.get("ground");
      if (U.isImgValid(ground)) U.drawImageSafe(ctx, ground, 116, 382, ground.naturalWidth || 524, ground.naturalHeight || 98);
      else { ctx.fillStyle = "#1a2a20"; ctx.fillRect(0, 382, 640, 98); }
      ctx.fillStyle = "rgba(4,12,22,.10)"; ctx.fillRect(0, 0, 640, 480);
    }

    drawDragon(ctx, assets, x, y, scale, time, opts) {
      // Exact sprite alignment recovered from TalkingHead::Draw (0x00416b10, asm) & 00:09 (n_02.png):
      //   shadow (+0x90) at (0, 40)
      //   body   (+0x88) at (headX, 20)
      //   head   (+0x828) at (headX, 40.0 - headX)   [0x004c7790 = 40.0, idle headX = 15.0]
      // Anchoring head at (0, 0) yields exact relative offsets: shadow (-15, 15), body (0, -5).
      const o = opts || {};
      const sc = scale || 1;
      const bob = o.noBob ? 0 : Math.sin(time * 1.8) * 3.5;
      const body = assets.get("body");
      const headName = o.head || "talkinghead";
      const head = assets.get(headName) || assets.get("headrotate1");
      const shadow = assets.get("shadow");
      const tilt = o.angle != null ? o.angle : Math.sin(time * 0.9) * 0.03;

      ctx.save();
      ctx.translate(x, y + bob);
      ctx.scale(sc, sc);

      if (o.aura) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const aura = ctx.createRadialGradient(90, 140, 25, 90, 140, 130);
        aura.addColorStop(0, "rgba(255,250,240,0.22)");
        aura.addColorStop(1, "rgba(255,250,240,0)");
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(90, 140, 130, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (U.isImgValid(shadow)) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        U.drawImageSafe(ctx, shadow, -15, 15, 180, 294);
        ctx.restore();
      }
      if (U.isImgValid(body)) {
        U.drawImageSafe(ctx, body, 0, -5, 180, 294);
      } else {
        ctx.fillStyle = "#3fbf8a";
        ctx.beginPath(); ctx.ellipse(90, 180, 62, 82, 0, 0, 6.28); ctx.fill();
      }
      if (U.isImgValid(head)) {
        ctx.save();
        ctx.translate(90, 108);
        ctx.rotate(tilt);
        U.drawImageSafe(ctx, head, -90, -108, 180, 175);
        // Animate dragon mouth when speaking a voice line (talkingheadmouths.png, 5 frames @ 180x175)
        if (o.talking && headName === "talkinghead") {
          const mouths = assets.get("talkingheadmouths");
          if (U.isImgValid(mouths)) {
            const frame = Math.floor(time * 9) % 5;
            U.drawFrameSafe(ctx, mouths, frame * 180, 0, 180, 175, -90, -108, 180, 175);
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }

    /* ---------- screens ---------- */

    draw() {
      const app = this.app, ctx = app.ctx;
      app.buttons.length = 0;
      ctx.save();
      try {
        if (app.state === "boot") this.drawLoading();
        else if (app.state === "menu") this.drawMenu();
        else if (app.state === "continue") this.drawContinue();
        else if (app.state === "difficulty") this.drawDifficulty();
        else if (app.state === "playing") this.drawPlaying();
        else if (app.state === "paused") this.drawPlaying();
        else if (app.state === "levelclear") this.drawLevelClearCinematic();
        else if (app.state === "upgrading") this.drawUpgrading();
        else if (app.state === "levelup") this.drawLevelUp();
        else if (app.state === "gameover") this.drawGameOver();
        else if (app.state === "highscores") this.drawHighScores();
        else if (app.state === "farewell") this.drawFarewell();
        else this.drawMenu();
        if (app.showPause && app.state === "playing") { this.drawPauseOverlay(); }
      } catch (e) {
        // Never let a render error kill the loop; show a legible fallback.
        try { console.error("RM render error", ((e && e.stack) || String(e)).replace(/\n/g, " | ")); } catch (e3) {}
        try {
          ctx.fillStyle = "#143027"; ctx.fillRect(0, 0, 640, 480);
          U.text(ctx, "Rocket Mania", 320, 240, { font: "bold 42px " + this.font("title"), align: "center", fill: GOLD, stroke: "#3a1a0a", strokeWidth: 6 });
        } catch (e2) {}
      }
      ctx.restore();
    }

    drawLoading() {
      // Exact Sexy::LoadingScreen::Draw (0x410bb0) & Update (0x4111b0) + video1.mkv 00:05-00:07
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const splash = assets.get("loadinggraphic");
      if (U.isImgValid(splash)) {
        U.coverImage(ctx, splash, 0, 0, 640, 480);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, 480);
        g.addColorStop(0, "#e9dcc0"); g.addColorStop(1, "#cbb892");
        ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 480);
        U.text(ctx, this.t("appTitle"), 320, 82, {
          font: "bold 54px " + this.font("title"), align: "center",
          fill: "#b82214", stroke: "#ffe7a8", strokeWidth: 6,
        });
      }
      const realPct = app.loadTotal ? U.clamp(app.loadLoaded / app.loadTotal, 0, 1) : 0;
      const animPct = app.loadAnimPct != null ? app.loadAnimPct : realPct;
      const pct = Math.min(realPct, animPct);
      const ready = realPct >= 1 && animPct >= 1;

      // RWG 0x410bb0: center both 370x52 sheets and reveal the filled one.
      const empty = assets.get("loadingbarempty");
      const full = assets.get("loadingbar");
      const bx = 135, by = 390;
      if (U.isImgValid(empty)) ctx.drawImage(empty, bx, by);
      if (U.isImgValid(full) && (ready || U.isImgValid(empty))) {
        if (ready) {
          ctx.drawImage(full, bx, by);
        } else {
          const edge = Math.floor(20 + 332 * pct);
          ctx.drawImage(full, 0, 0, edge, 52, bx, by, edge, 52);
          ctx.save();
          for (let i = 0; i < 16; i++) {
            ctx.globalAlpha = Math.cos(i * Math.PI / 32);
            ctx.drawImage(full, edge + i, 0, 1, 52, bx + edge + i, by, 1, 52);
          }
          ctx.restore();
        }
      }

      // Exact "CLICK HERE TO PLAY!" button from 0x4104b0 & 0x4111b0:
      // centered at x=320, y=438 (0x1b6), h=26 (0x1a); normal #b40000, hover #eb7d05.
      // Constructor FUN_004104b0 gives the caption widget (param_1[0x25], drawn
      // at y=0x1b6 by FUN_004111b0) font slot 0x5d8 = DomoAregato14Bold; the
      // video1fps f_006..f_008 caption ink (device rows 496..513, x 222..495)
      // matches 14Bold at logical scale 1 with baseline 456 (cap top 439).
      if (ready) {
        const p = app.pointer || { x: -99, y: -99 };
        const rect = { x: 170, y: 432, w: 300, h: 32 };
        const hover = U.hit(p.x, p.y, rect);
        U.text(ctx, this.t("clickToStart").toUpperCase(), 320, 456, {
          bf: "DomoAregato14Bold", align: "center",
          color: hover ? "#eb7d05" : "#b40000",
        });
        app.buttons.push({ x: 0, y: 0, w: 640, h: 480, action: "startFromLoading", cursor: "pointer" });
      } else {
        U.text(ctx, this.t("loadingAssets"), 320, 454, {
          bf: "Arial8", align: "center", color: "#8f3218",
        });
      }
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
      // No left-wall tint and no vignette here: selectback.png already carries
      // the original cliff-wall shading (video f_010 sky at (60,60) is
      // (73,104,159), matching the art at (57,99,173); extra darkening made
      // the menu side 35-40% as bright as the footage).

      // Opening swoop matching video/video1.mkv open_sheet.png row 3:
      // dragon glides in softly from left to sit at (165, 86) beside menu buttons.
      const enter = U.easeOutBack(U.clamp(this.menuTime / 0.75, 0, 1));
      const dx = U.lerp(130, 165, enter);
      const dy = U.lerp(42, 86, enter);
      this.drawDragon(ctx, assets, dx, dy, 1.0, app.time, {
        head: "talkinghead", aura: true, talking: (app.dragonTalkUntil || 0) > app.time,
      });

      // GameSelector menu, verified against video1.mkv f_009-f_011 and the
      // binary hint table: no title on the menu (the title belongs to the
      // loading screen), six stone slabs set into the selectback cliff wall,
      // and no Help/About buttons -- the original has neither.
      const items = [
        ["menuClassic", "menuClassic", "mint"], ["menuArcade", "menuArcade", "mint"],
        ["menuStrategy", "menuStrategy", "mint"], ["menuHighScores", "highscores", "pale"],
        ["menuOptions", "settings", "pale"], ["menuQuit", "quit", "pale"],
      ];
      const tops = [168, 211, 253, 304, 347, 390];
      for (let i = 0; i < items.length; i++) {
        this.menuSlab(items[i][0], items[i][1], tops[i], items[i][2]);
      }
      // Caption baseline 459: atlas ink rows 3..18 (Verdana12Bold, ascent 16)
      // against video ink 446.2..461.3 solve to 459.2/459.3 from both ends.
      U.text(ctx, this.t("menuCaption"), 320, 459, {
        bf: "Verdana12Bold", align: "center", color: "#74c3c3",
      });
      // Title easter egg stays reachable but invisible: the original menu has
      // no title art to click.
      this.app.buttons.push({ x: 120, y: 18, w: 400, h: 80, action: "titleClick", invisible: true });
    }

    // One stone-slab menu button. Rects measured from video1.mkv f_010:
    // darkbutton.png (124x35) stretched to 128x32 at x=6; the DomoAregato14Bold
    // baseline sits at top+22: atlas ink rows (rows 1..17, ascent 17) against
    // the video ink tops solve to top+22.2..top+23.4 (mean 22.8), and cell
    // centering would give top+21 but the footage sits ~1px lower than that.
    // Game modes use the measured mint #97bcab, the system group the pale
    // #92a8bd.
    menuSlab(key, action, top, tone) {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const x = 6, w = 128, h = 32;
      const p = app.pointer || { x: -99, y: -99 };
      const hover = U.hit(p.x, p.y, { x, y: top, w, h });
      ctx.save();
      const img = assets.get("darkbutton");
      if (U.isImgValid(img)) {
        U.drawImageSafe(ctx, img, x, top, w, h);
      } else {
        const g = ctx.createLinearGradient(0, top, 0, top + h);
        g.addColorStop(0, "#68788f"); g.addColorStop(1, "#4b5a70");
        ctx.fillStyle = g; ctx.fillRect(x, top, w, h);
      }
      if (hover) {
        ctx.fillStyle = "rgba(255,244,214,.10)";
        ctx.fillRect(x + 3, top + 3, w - 6, h - 6);
      }
      U.text(ctx, this.t(key), x + w / 2, top + 22, {
        bf: "DomoAregato14Bold", align: "center",
        color: tone === "mint" ? "#97bcab" : "#92a8bd",
      });
      ctx.restore();
      app.buttons.push({ x, y: top, w, h, action, cursor: "pointer" });
    }

    // Farewell shown when the browser blocks window.close() (ordinary tabs);
    // the original Quit simply exits to Windows.
    drawFarewell() {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const bg = assets.get("selectback");
      if (!U.coverImage(ctx, bg, 0, 0, 640, 480)) {
        ctx.fillStyle = "#16202c"; ctx.fillRect(0, 0, 640, 480);
      }
      ctx.fillStyle = "rgba(8,12,20,.66)"; ctx.fillRect(0, 0, 640, 480);
      U.text(ctx, this.t("farewellTitle"), 320, 232, { bf: "DomoAregato22Bold", align: "center" });
      U.text(ctx, this.t("farewellLine"), 320, 268, {
        bf: "Verdana12Bold", align: "center", color: "#74c3c3",
      });
    }

    // Procedural notched slab (see drawSlab). The dialogbutton.png sprite in
    // the asset dump does not carry the measured video palette (weak sage
    // border on the (184,179,173) fill), so both dialog buttons are drawn
    // procedurally from the native corner template. The opts API is kept
    // (bf/bfScale/color/hoverColor); hovering tints the LABEL only (ivory),
    // never the slab fill — the f_014 EASY region probe settled this.
    drawSteppedDialogButton(ctx, assets, x, y, w, h, label, action, opts) {
      const o = opts || {};
      const p = this.app.pointer || { x: -99, y: -99 };
      const hover = U.hit(p.x, p.y, { x, y, w, h });
      this.drawSlab(ctx, x, y, w, h, hover);
      const sc = o.bfScale || 1;
      const bf = o.bf || "ShowcardGothic22";
      U.text(ctx, label, x + w / 2, y + h / 2 + (RM.BF.ascent(bf) * sc) / 2, {
        bf: bf, scale: sc, align: "center",
        color: hover ? (o.hoverColor || "#c3c3c3") : (o.color || "#5a8b7d"),
      });
      this.app.buttons.push({ x, y, w, h, action, cursor: "pointer" });
    }

    // Difficulty slab: procedural notched rectangle measured on f_014. The
    // silhouette follows dialogbutton.png's native corner template at native
    // scale — a 4-row band inset 8px per side, joined to the full-width body
    // by a 1-row step — but NO sprite in the asset dump carries the measured
    // palette (weak sage border ~(122,138,124) on (184,179,173) fill, with
    // the (187,185,179) inner highlight below the top border and inside the
    // right border, mirroring dialogbutton.png's own bevel). So the slab is
    // drawn procedurally; the notched corners are true cutouts and the
    // panel's parchment shows through. Hover tints the LABEL only (ivory),
    // never the slab fill — the EASY region probe on f_014 settled this.
    drawSlab(ctx, x, y, w, h, hover) {
      const IN = 8, BAND = 4, STEP = 2;
      // Silhouette: body rect + top/bottom bands (inset IN, BAND rows) +
      // STEP-row ledges between band and body. Built as stacked rects so
      // every edge stays pixel-crisp (no stroke AA).
      const P = [
        [x + IN, y, w - 2 * IN, BAND],            // top band
        [x + IN, y + h - BAND, w - 2 * IN, BAND], // bottom band
        [x + 2, y + BAND, w - 4, STEP],           // top step ledge
        [x + 2, y + h - BAND - STEP, w - 4, STEP], // bottom step ledge
        [x, y + BAND + STEP, w, h - 2 * (BAND + STEP)], // body
      ];
      ctx.save();
      ctx.fillStyle = "#b8b3ad"; // (184,179,173) measured fill
      for (const [rx, ry, rw, rh] of P) ctx.fillRect(rx, ry, rw, rh);
      // 1px sage border tracing the notched silhouette (core range measured
      // (114..134, 129..149, 114..134); CANCEL's bottom reads weaker but is
      // the same palette at a different AA phase). Top/bottom edges span the
      // band (measured core x48..379.5 on MEDIUM = IN+1 .. w-IN-2); band
      // sides run one row past the band into the step so the corner stays
      // connected; the step runs border only the notch-side segments (the
      // middle sits under the filled band and is interior).
      ctx.fillStyle = "#7a8a7c"; // (122,138,124)
      const B = [
        [x + IN + 1, y, w - 2 * IN - 2, 1],        // top edge
        [x + IN, y + 1, 1, BAND],                  // top band sides (+1 row into step)
        [x + w - IN - 1, y + 1, 1, BAND],
        [x + 2, y + BAND, IN - 2, 1],              // top step runs (notch side)
        [x + w - IN, y + BAND, IN - 2, 1],
        [x + 2, y + BAND + 1, 1, STEP - 1],        // step inner drops
        [x + w - 3, y + BAND + 1, 1, STEP - 1],
        [x, y + BAND + STEP, 1, h - 2 * (BAND + STEP)],   // body sides
        [x + w - 1, y + BAND + STEP, 1, h - 2 * (BAND + STEP)],
        [x + 2, y + h - BAND - STEP, 1, STEP],     // bottom step inner drops
        [x + w - 3, y + h - BAND - STEP, 1, STEP],
        [x + 2, y + h - BAND - 1, IN - 2, 1],      // bottom step runs
        [x + w - IN, y + h - BAND - 1, IN - 2, 1],
        [x + IN, y + h - BAND - 1, 1, BAND + 1],   // bottom band sides (+1 row up)
        [x + w - IN - 1, y + h - BAND - 1, 1, BAND + 1],
        [x + IN + 1, y + h - 1, w - 2 * IN - 2, 1], // bottom edge
      ];
      for (const [rx, ry, rw, rh] of B) ctx.fillRect(rx, ry, rw, rh);
      // Inner bevel highlights (dialogbutton.png has bright rows/cols inside
      // the top and right borders): measured (187,185,179) row below the top
      // border (MEDIUM y215 = y+2) and a bright column inside the right
      // border (x386..388 = w-4..w-2), body rows only.
      ctx.fillStyle = "#bbb9b3"; // (187,185,179)
      ctx.fillRect(x + IN + 1, y + 2, w - 2 * IN - 2, 1);
      ctx.fillRect(x + w - 4, y + BAND + STEP, 3, h - 2 * (BAND + STEP));
      ctx.restore();
    }

    // Shared dialog panel (ContinueDialog f_013 / DifficultyDialog f_014).
    // Structure decoded on the video cross-sections: edge cells = 8px border
    // (video y30..38 / x6..13) + 2px bevel (y39..40 / x14..15); corner cells
    // = 12px L-shaped border tab + diagonal bevel (inset 12..15) — the video
    // corners MATCH dialog.png's native 16x16 corner cells. The ONLY mismatch
    // is the interior: the video is flat (175,171,162) #AFABA2, not
    // dialog.png's parchment. So: 9-slice the ring at native scale (corners
    // native, edges stretched on one axis only — a uniform stretch would
    // fatten the 8px border to ~18px), then paint the flat interior from
    // inset 10 (past border+bevel, covering the edge-cell parchment band at
    // inset 10..15 and the stretched center), then redraw the four corner
    // cells on top so corners keep their tab + bevel.
    drawDialogPanel(ctx, assets, dx, dy, dw, dh) {
      const dlg = assets.get("dialog");
      if (U.isImgValid(dlg)) {
        const c = 16, iw = dlg.naturalWidth, ih = dlg.naturalHeight;
        const cells = [
          [0, 0, c, c, dx, dy, c, c],
          [c, 0, iw - 2 * c, c, dx + c, dy, dw - 2 * c, c],
          [iw - c, 0, c, c, dx + dw - c, dy, c, c],
          [0, c, c, ih - 2 * c, dx, dy + c, c, dh - 2 * c],
          [c, c, iw - 2 * c, ih - 2 * c, dx + c, dy + c, dw - 2 * c, dh - 2 * c],
          [iw - c, c, c, ih - 2 * c, dx + dw - c, dy + c, c, dh - 2 * c],
          [0, ih - c, c, c, dx, dy + dh - c, c, c],
          [c, ih - c, iw - 2 * c, c, dx + c, dy + dh - c, dw - 2 * c, c],
          [iw - c, ih - c, c, c, dx + dw - c, dy + dh - c, c, c],
        ];
        for (const [sx, sy, sw, sh, ox, oy, ow, oh] of cells) {
          U.drawFrameSafe(ctx, dlg, sx, sy, sw, sh, ox, oy, ow, oh);
        }
        // Flat video interior (4 clean probes: (175,171,162)); the (130,158,143)
        // probe at (100,460) is dragon-aura/edge and ignored.
        ctx.fillStyle = "#AFABA2";
        ctx.fillRect(dx + 10, dy + 10, dw - 20, dh - 20);
        // Redraw native corner cells so the flat fill does not eat the
        // corner border tab (rows/cols 0..11) or the diagonal bevel (12..15).
        const corners = [
          [0, 0, dx, dy],
          [iw - c, 0, dx + dw - c, dy],
          [0, ih - c, dx, dy + dh - c],
          [iw - c, ih - c, dx + dw - c, dy + dh - c],
        ];
        for (const [sx, sy, ox, oy] of corners) {
          U.drawFrameSafe(ctx, dlg, sx, sy, c, c, ox, oy, c, c);
        }
      } else {
        this.panel(dx, dy, dw, dh, { c1: "#d8d1be", c2: "#cec7b4", c3: "#c0b8a2", border: "#2f6d61", borderW: 6, r: 6 });
      }
    }

    drawContinue() {
      // Exact Sexy::ContinueDialog (0x402630, 0x402ba0, 0x402b20), pixel-
      // aligned to video1.mkv f_013 (content scale 1.125). Identical wide
      // parchment panel + dragon framing as the DifficultyDialog; f_013 is
      // the non-hover state (arrow cursor, nothing hovered). No dim overlay,
      // no vignette: the f_013 sky probes match selectback.png undimmed.
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const bg = assets.get("selectback");
      U.coverImage(ctx, bg, 0, 0, 640, 480);

      // Panel edge census (f_013/f_014): left border video x6..13, right
      // x470..476 (x477 dark AA), top y30..38, bottom y500..506 -> logical
      // rect (5, 27, 418, 423); right edge 423 puts the panel center at 214,
      // which the title and body ink-center fits independently confirm.
      this.drawDialogPanel(ctx, assets, 5, 27, 418, 423);

      const cx = 5 + 418 / 2; // 214, panel center

      // Title: ShowcardGothic22 (REA font slot 0x5c8) at native scale 1.0,
      // natural letter-spacing (no tracking). Correlation fit over the f_013
      // title ink with merged glyph runs: baseline B=91.5 is best (corr
      // 0.968; center cross-check CONTINUE? X0=136 -> cx 214.5). Color
      // (47,101,84) = #2f6554.
      U.text(ctx, this.t("continueTitle"), cx, 91.5, {
        bf: "ShowcardGothic22", align: "center", color: "#2f6554",
      });

      // Body: Verdana12Bold (REA font slot 0x5c0) at native scale 1.0.
      // Correlation fits of the four ink rows peak at baselines
      // [151.5, 181.5, 211.5, 261.5] (corr 0.96-0.99; pitches 30/30/50).
      // Color #2f6554, same dark teal as the title.
      const body = {
        bf: "Verdana12Bold", align: "center", color: "#2f6554",
      };
      const baselines = [151.5, 181.5, 211.5, 261.5];
      const keys = ["continueLine1", "continueLine2", "continueLine3", "continueLine4"];
      for (let i = 0; i < keys.length; i++) {
        U.text(ctx, this.t(keys[i]), cx, baselines[i], body);
      }

      // Slabs measured on the f_013 corner dumps: body left border video x44
      // -> logical 39, band edge x53 (= 39 + IN), width 351; NEW GAME
      // (39, 303, 351, 48) and CONTINUE SAVED GAME (39, 363, 351, 48),
      // pitch 60. Labels: ShowcardGothic22 native scale (REA slot 0x5c8);
      // baseline formula B = y + h/2 + ascent*sc/2 verified on all 6 slabs.
      // Hover tints the LABEL only (ivory), never the slab fill.
      const mode = app.pendingMode || "classic";
      const btn = {
        color: "#5a8b7d", hoverColor: "#c3c3c3",
      };
      this.drawSteppedDialogButton(ctx, assets, 39, 303, 351, 48,
        this.t("newGameBtn"), () => { app.state = "difficulty"; }, btn);
      this.drawSteppedDialogButton(ctx, assets, 39, 363, 351, 48,
        this.t("continueSavedBtn"), () => { app.resumeSavedGame(mode); }, btn);

      // Footer summary "( Level %d, Score %d, Difficulty %s )": Arial10 at
      // native scale — the only candidate whose height-implied (1.03) and
      // width-implied (0.99) scales agree (ink 218.7 x 13.3 logical vs
      // advance 221, paren span 13). Ink video y473..487, gray core
      // (129,138,127) -> baseline ~431.
      const sv = app.pendingSaved || { level: 1, score: 0, difficulty: "easy" };
      const diffLbl = this.t(C.DIFFICULTY[sv.difficulty || "easy"].labelKey);
      const summary = mode === "strategy"
        ? this.t("savedSummaryNoLvl", { s: sv.score || 0, d: diffLbl })
        : this.t("savedSummary", { l: sv.level || 1, s: sv.score || 0, d: diffLbl });
      U.text(ctx, summary, cx, 431, {
        bf: "Arial10", align: "center", color: "#818a7f",
      });

      // Dragon floating beside dialog overlapping its right edge, drawn last
      // so its whisker glow washes over the panel border — same framing as
      // the DifficultyDialog on f_013.
      this.drawDragon(ctx, assets, 412, 98, 0.99, app.time, {
        head: "talkinghead", aura: true, talking: (app.dragonTalkUntil || 0) > app.time,
      });
    }

    drawDifficulty() {
      // Exact Sexy::DifficultyDialog (0x404380, 0x404b20, 0x404a70), pixel-
      // aligned to video1.mkv f_014 (content scale 1.125): a WIDE parchment
      // panel, four notched slabs, ShowcardGothic22 labels, and the dragon
      // hovering at the right edge with its whisker glow washing over the
      // panel border (so it is drawn last). No dim overlay: the f_014 sky
      // probes match selectback.png undimmed (same call as the menu).
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const bg = assets.get("selectback");
      U.coverImage(ctx, bg, 0, 0, 640, 480);

      // Panel edge census (f_013/f_014): left border video x6..13, right
      // x470..476 (x477 dark AA), top y30..38, bottom y500..506 -> logical
      // rect (5, 27, 418, 423); center x 214 (title and body ink-center
      // fits agree independently).
      this.drawDialogPanel(ctx, assets, 5, 27, 418, 423);

      const cx = 5 + 418 / 2;
      // Title: ShowcardGothic22 (REA font slot 0x5c8) native scale 1.0, no
      // tracking. Correlation fit on the f_014 title ink (merged runs):
      // baseline B=91.5 best (corr 0.968); DIFFICULTY X0=129.75 -> implied
      // center 214.75, panel center 214. Color #2f6554.
      U.text(ctx, this.t("difficultyTitle"), cx, 91.5, {
        bf: "ShowcardGothic22", align: "center", color: "#2f6554",
      });

      // Slabs locked from the f_013/f_014 corner dumps: body left border
      // video x44 -> logical 39, band edge x53 (= 39 + IN), width 351.
      // EASY (39, 152, 351, 50), MEDIUM (39, 213, 351, 48), HARD
      // (39, 272, 351, 49); CANCEL is shorter: (39, 368, 351, 37). Labels:
      // ShowcardGothic22 native scale (REA slot 0x5c8); baseline formula
      // B = y + h/2 + ascent*sc/2 verified on all 6 slabs. Hover tints the
      // LABEL only (ivory) — f_014 EASY is hovered and shows ivory text.
      const mode = app.pendingMode || "classic";
      const btn = {
        color: "#5a8b7d", hoverColor: "#c3c3c3",
      };
      const rows = [
        ["easy", 152, 50],
        ["medium", 213, 48],
        ["hard", 272, 49],
      ];
      for (const [d, ry, rh] of rows) {
        const cfg = C.DIFFICULTY[d];
        this.drawSteppedDialogButton(ctx, assets, 39, ry, 351, rh,
          this.t(cfg.labelKey).toUpperCase(),
          (function (dd) { return function () { app.startGame(mode, dd); }; })(d),
          btn);
      }
      this.drawSteppedDialogButton(ctx, assets, 39, 368, 351, 37,
        this.t("cancel").toUpperCase(), "menu", btn);

      // Dragon: crimson bbox on f_014 x 419.6..585.8 y 65.8..379.6; first
      // port capture at (416, 98, 0.96) landed x 422..590.5 y 64..369 ->
      // nudge left 4px and scale to 0.99 to match the tail depth.
      this.drawDragon(ctx, assets, 412, 98, 0.99, app.time, {
        head: "talkinghead", aura: true, talking: (app.dragonTalkUntil || 0) > app.time,
      });
    }

    drawPlaying() {
      const app = this.app, ctx = app.ctx, g = app.game, assets = app.assets;
      this.drawSky(ctx, assets);
      // Poles behind the board (video1.mkv t22_02.png).
      const pl = assets.get("poleleft"), pr = assets.get("poleright");
      if (U.isImgValid(pl)) U.drawImageSafe(ctx, pl, C.POLE_L.x, C.POLE_L.y, C.POLE_L.w, C.POLE_L.h);
      if (U.isImgValid(pr)) U.drawImageSafe(ctx, pr, C.POLE_R.x, C.POLE_R.y, C.POLE_R.w, C.POLE_R.h);
      if (g.board) g.board.draw(ctx, assets);
      g.fx.draw(ctx, assets);
      this.vignette(ctx);
      this.drawHUD(ctx, g, assets);
      this.drawSidebar(ctx, g, assets);
      if (app.hintBubble && g.state === "playing" && !app.showPause && !app.modeIntro) {
        this.drawHintBubble(ctx, g, assets, app.hintBubble);
      }
      const returning = app.dragonReturn;
      if (returning && returning.tick < 100 && returning.x > -200) {
        this.drawDragon(ctx, assets, returning.x + 15, returning.y + 25, 1, app.time, {
          head: "talkinghead", aura: true, noBob: true, angle: 0,
        });
      }
      // Golden "Get Ready!" banner synced with get_ready_02.ogg (video1.mkv g_02.png, 0x41f540)
      if ((app.getReadyTimer || 0) > 0 && g.state === "playing" && !app.modeIntro && !app.showPause) {
        const gt = app.getReadyTimer;
        const alpha = gt < 0.35 ? U.clamp(gt / 0.35, 0, 1) : 1;
        const pop = U.easeOutBack(U.clamp((1.5 - gt) / 0.25, 0, 1));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(C.GRID.x + (C.COLS * C.TILE) / 2, 226);
        ctx.scale(pop, pop);
        U.text(ctx, this.t("getReady"), 0, 0, {
          bf: "DomoAregato36Bold", align: "center",
          shadow: "#5a1406", shadowY: 4,
        });
        ctx.restore();
      }
      if (app.modeIntro && app.state === "playing") {
        this.drawModeIntro(ctx, assets, app.modeIntro);
      }
      if (g.state === "playing" && !app.modeIntro && g.board && g.board.overDropZone(app.pointer.x, app.pointer.y) && g.modeCfg.falling) {
        U.text(ctx, this.t("dropTiles"), C.GRID.x + (C.COLS * C.TILE) / 2, 66, {
          bf: "Arial10Bold", align: "center", color: "#fff2b8",
        });
      }
    }

    drawHUD(ctx, g, assets) {
      // Top wire connecting pole arches (video1.mkv t22_02.png).
      const wire = assets.get("wire");
      const wcfg = C.WIRE || { x: 257, y: 36, w: 234, h: 17 };
      if (g.modeCfg.timer || g.mode === "classic") {
        if (U.isImgValid(wire)) {
          U.drawImageSafe(ctx, wire, wcfg.x, wcfg.y, wcfg.w, wcfg.h);
        } else {
          ctx.save();
          ctx.strokeStyle = "rgba(210,195,180,.55)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(C.GRID.x + 2, 38); ctx.quadraticCurveTo(C.GRID.x + 126, 44, C.GRID.x + 250, 38); ctx.stroke();
          ctx.restore();
        }
      }
      if (g.modeCfg.timer) {
        const count = 10;
        const lit = Math.ceil((g.timeLeft / Math.max(1, g.timeMax)) * count);
        const frozen = g.freezeTime > 0;
        ctx.save();
        const glow = assets.get("coinglow");
        for (let i = 0; i < count; i++) {
          // Exact measured centers on t22_02.png: 273.5, 295.5, ... 471.5 (22px spacing)
          const x = 263 + i * 22;
          const sag = Math.sin(((i + 0.5) / count) * Math.PI) * 3.5;
          const y = 41 + sag;
          if (i < lit) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = frozen ? 0.38 : 0.42 + 0.14 * Math.sin(this.app.time * 4 + i);
            if (U.isImgValid(glow)) U.drawImageSafe(ctx, glow, x - 9, y - 6, 40, 40);
            ctx.restore();
          }
          const img = assets.get(frozen && i < lit ? "lanternfrozen" : i < lit ? "lanternon" : "lanterndim");
          if (U.isImgValid(img)) U.drawImageSafe(ctx, img, x, y, 22, 30);
          else {
            ctx.fillStyle = i < lit ? "#ffd24a" : "#4d5d5a";
            ctx.fillRect(x + 4, y + 6, 14, 18);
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
        ctx.strokeRect(C.GRID.x + 4, 34, C.COLS * C.TILE - 8, 36);
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (g.mode === "strategy") {
        U.text(ctx, this.t("matchesLeft", { n: g.matchCount }), C.GRID.x + (C.COLS * C.TILE) / 2, 66, {
          bf: "Arial10Bold", align: "center",
          color: g.matchCount <= 3 ? "#ff8a6a" : "#ffe9b8",
        });
      }
      if (g.combo > 1) {
        const pulse = 1 + 0.06 * Math.sin(this.app.time * 8);
        ctx.save();
        ctx.translate(514, 92); ctx.scale(pulse, pulse);
        U.text(ctx, this.t("combo", { n: g.combo }), 0, 0, {
          bf: "DomoAregato14Bold", align: "center", color: "#8ef0b8",
        });
        ctx.restore();
      }
      if (g.freezeTime > 0) {
        ctx.fillStyle = "rgba(125,225,255,.08)"; ctx.fillRect(0, 0, 640, 480);
      }
    }

    coinChestLevel(n) {
      // 0 coins = empty crate; then one plate per five banked coins.
      return n <= 0 ? 0 : n <= 5 ? 1 : n <= 10 ? 2 : n <= 15 ? 3 : 4;
    }

    drawSidebarDragon(ctx, assets) {
      // RWG 0x416e50 / 0x416d50: wait 100 ticks, then advance 12 units
      // per tick through six 100-unit frames before drawing the talking head.
      const returning = this.app.dragonReturn;
      const frame = returning ? Math.min(5, Math.floor(Math.max(0, returning.tick - 100) * 12 / 100)) : 5;
      const img = assets.get("outofhole0" + (frame + 1));
      if (U.isImgValid(img)) U.drawImageSafe(ctx, img, 12, 323, 104, 102);
      else {
        ctx.fillStyle = "rgba(4,12,10,.85)";
        ctx.beginPath(); ctx.arc(64, 374, 44, 0, Math.PI * 2); ctx.fill();
      }
      if (returning) return;
      const tick = this.app.time * 100;
      const sway = Math.sin((tick + 0x1bb) * 0.02);
      const bob = Math.sin(tick * 0.027777777777777776);
      const head = assets.get("talkinghead");
      if (!U.isImgValid(head)) return;
      const hh = 134;
      const hw = hh * (180 / 175);
      const hx = 65 - hw / 2 + sway * 4.0;
      const hy = 299 + bob * 1.8;
      ctx.save();
      // Soft white aura around peeking dragon matching video1.mkv t22_02.png / strip.png
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const aura = ctx.createRadialGradient(hx + hw * 0.5, hy + hh * 0.56, 12, hx + hw * 0.5, hy + hh * 0.56, hw * 0.62);
      aura.addColorStop(0, "rgba(255,250,240,0.34)");
      aura.addColorStop(1, "rgba(255,250,240,0)");
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(hx + hw * 0.5, hy + hh * 0.56, hw * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.translate(hx + hw * 0.5, hy + hh * 0.62);
      ctx.rotate(sway * 0.03);
      U.drawImageSafe(ctx, head, -hw * 0.5, -hh * 0.62, hw, hh);
      const mouths = assets.get("talkingheadmouths");
      if (U.isImgValid(mouths)) {
        // Default resting mouth frame is 4 (closed smile, 0x004166b0 line 111);
        // only animate mouth frames while a voice line is actively speaking!
        const talking = (this.app.dragonTalkUntil || 0) > this.app.time;
        const frame = talking ? (Math.floor(this.app.time * 9) % 5) : 4;
        U.drawFrameSafe(ctx, mouths, frame * 180, 0, 180, 175, -hw * 0.5, -hh * 0.62, hw, hh);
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
      // Score plate — Sexy::Draw (FUN_0041f540, digit loop @0x41fd6e): the plate
      // art in column.png is an EMPTY frame, so digits only (no "Score" label,
      // confirmed by video1.mkv f25/f45). DomoAregato14Bold dark red, baseline
      // y=98; digits run right-to-left on a fixed 13px pen with the rightmost
      // digit starting at x = 101 - trunc((8 - len) * 13 / 2). The red blink
      // (255,20,20) belongs to the end-of-game states 4/5 of the original.
      const scoreStr = String(g.score);
      const nDig = scoreStr.length;
      const xLast = 101 - Math.trunc(((8 - nDig) * 13) / 2);
      const scoreFlash = this.app.state === "gameover" && (Math.floor(this.app.time * 2) % 2) === 0;
      for (let i = 0; i < nDig; i++) {
        U.text(ctx, scoreStr.charAt(i), xLast - (nDig - 1 - i) * 13, 98, {
          bf: "DomoAregato14Bold", align: "left",
          color: scoreFlash ? "#ff1414" : "#c00a0a",
        });
      }
      // Level / mode plate — sprintf("Level  %d") @0x41fdf5 and "%s %s" @0x41ffbd
      // (single space, no middle dot): Arial8Bold pale yellow (255,255,128),
      // centered on x=64. The binary skips the level line in strategy mode
      // (mode==2 check at 0x41ffd7); strategy then centers its single mode
      // line on y=0x8a=138 with alpha 0xb4=180, while classic/arcade stack the
      // mode line at y=0x92=146 alpha 0xa0=160 under the level line at
      // y=0x82=130 alpha 200.
      if (g.mode !== "strategy") {
        U.text(ctx, this.t("levelPlate", { n: g.level }), 64, 130, {
          bf: "Arial8Bold", align: "center", color: "#ffff80", alpha: 200 / 255,
        });
      }
      U.text(ctx, this.t(g.modeCfg.nameKey) + " " + this.t(g.diff.labelKey),
        64, g.mode === "strategy" ? 138 : 146, {
          bf: "Arial8Bold", align: "center", color: "#ffff80",
          alpha: (g.mode === "strategy" ? 180 : 160) / 255,
        });
      // Counter band — classic/arcade keep column.png's baked rocket +
      // "to launch"; strategy swaps in matchesleft.png (128x44, torch + "left"
      // baked in the same recess frame) over y=160..204. The dynamic count is
      // one gold DomoAregato11Bold digit right-aligned at x=34 (video f25 digit
      // bbox x~26-33), left of the baked icon (rocket x>=40, torch x>=54).
      if (g.mode === "strategy") {
        const ml = assets.get("matchesleft");
        if (U.isImgValid(ml)) U.drawImageSafe(ctx, ml, 0, 160, 128, 44);
      }
      const rocketsLeft = g.mode === "strategy" ? g.matchCount
        : Math.max(0, g.target - g.launchedThisLevel);
      U.text(ctx, String(rocketsLeft), 34, 193, {
        bf: "DomoAregato11Bold", align: "right", color: "#eeb122",
      });
      // Interactive hit regions over the baked-in column.png labels (Options /
      // Pause / Quit). bare keeps the original art visible; on hover/press the
      // original swaps in the optionroll/pauseroll/quitroll (and *press) banner
      // art — 107x35 overlays anchored at the measured baked-banner positions
      // (Options 10,209 / Pause 10,245 / Quit 10,440; verified by overlaying
      // the source PNGs on column.png, analysis/snapshots/overlay_test_*.png).
      const bannerBtn = (x, y, w, h, hitPad, labelKey, action, roll, press, ox, oy) => {
        const hov = this.btn(x, y, w, h, this.t(labelKey), action,
          { bare: true, hitPad });
        if (!hov) return;
        const art = assets.get(this.app.pressedAction === action && this.app.pointerDown
          ? press : roll);
        if (U.isImgValid(art)) U.drawImageSafe(ctx, art, ox, oy, 107, 35);
      };
      bannerBtn(2, 208, 124, 32, 7, "options", "settings",
        "optionroll", "optionpress", 10, 209);
      bannerBtn(2, 249, 124, 32, 7, "pause", "pause",
        "pauseroll", "pausepress", 10, 245);
      bannerBtn(2, 442, 124, 27, 8, "mainMenu", "confirmMenu",
        "quitroll", "quitpress", 10, 440);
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
        U.text(ctx, String(n), 167, 447, {
          bf: "DomoAregato14Bold", align: "center", color: "#edf8e8",
        });
        U.text(ctx, this.t("coinsCollected"), 129, 468, {
          bf: "Arial8", align: "left", color: "#d9e4d4",
        });
      }
    }

    wrapLines(ctx, text, maxW, o) {
      const opt = o || {};
      // Measure with the bitmap atlas when a bf font is requested and ready,
      // otherwise fall back to the canvas CSS metrics.
      const measure = (s) => {
        if (opt.bf && RM.BF.isReady(opt.bf)) {
          return RM.BF.measure(opt.bf, s) * (opt.scale || 1);
        }
        return ctx.measureText(s).width;
      };
      const out = [];
      const paras = String(text || "").split("\n");
      for (const para of paras) {
        if (!para.trim()) { out.push(""); continue; }
        if (/\s/.test(para)) {
          let line = "";
          for (const word of para.split(/\s+/)) {
            const test = line ? line + " " + word : word;
            if (line && measure(test) > maxW) {
              out.push(line); line = word;
            } else line = test;
          }
          if (line) out.push(line);
        } else {
          let line = "";
          for (const ch of para) {
            const test = line + ch;
            if (line && measure(test) > maxW) {
              out.push(line); line = ch;
            } else line = test;
          }
          if (line) out.push(line);
        }
      }
      return out;
    }

    drawModeIntro(ctx, assets, intro) {
      // Exact Sexy::HintDialog::Draw (0x40aef0, 0x409b60, 0x409ef0, 0x40a890, 0x40acc0, 0x40a3c0, 0x40a0e0, 0x40a210)
      const mode = intro.mode || "classic";
      const t = intro.t || 0;
      const ticks = Math.floor(t * 100);
      const app = this.app;

      // Compact single-topic HintDialog case 6: "Collect coins to upgrade rockets!" (0x40aef0 + video1.mkv h_02/h_04.png)
      if (mode === "coinUpgrade") {
        const dx = 52, dy = 78, dw = 536, dh = 262;
        ctx.save();
        ctx.fillStyle = "rgba(4,12,14,0.36)";
        ctx.fillRect(0, 0, 640, 480);
        const dlg = assets.get("dialog");
        if (U.isImgValid(dlg)) {
          U.drawImageSafe(ctx, dlg, dx, dy, dw, dh);
        } else {
          this.panel(dx, dy, dw, dh, { c1: "#d8d1be", c2: "#cec7b4", c3: "#c0b8a2", border: "#2f6d61", borderW: 6, r: 8 });
        }
        U.text(ctx, this.t("hintCoinTitle"), dx + dw / 2, dy + 54, {
          bf: "Verdana18Bold", align: "center", color: "#215c50",
        });
        // Fading golden 5 coin icon (h_02 translucent -> h_04 solid)
        const coinImg = assets.get("coingold");
        const coinAlpha = U.clamp(0.25 + t * 0.9, 0, 1);
        ctx.save();
        ctx.globalAlpha = coinAlpha;
        if (U.isImgValid(coinImg)) {
          U.drawImageSafe(ctx, coinImg, dx + dw / 2 - 19, dy + 78, 38, 38);
        } else {
          ctx.fillStyle = "#f4c430";
          ctx.beginPath(); ctx.arc(dx + dw / 2, dy + 97, 17, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        U.text(ctx, this.t("hintCoinLine1"), dx + dw / 2, dy + 146, {
          bf: "Verdana12Bold", align: "center", color: "#384a45",
        });
        U.text(ctx, this.t("hintCoinLine2"), dx + dw / 2, dy + 169, {
          bf: "Verdana12Bold", align: "center", color: "#384a45",
        });
        // "Click Here To Play" button (dialogbutton.png)
        const bx = dx + 130, by = dy + dh - 62, bw = 264, bh = 40;
        const p = app.pointer || { x: -99, y: -99 };
        const hover = U.hit(p.x, p.y, { x: bx, y: by, w: bw, h: bh });
        const dbtn = assets.get("dialogbutton");
        if (U.isImgValid(dbtn)) {
          U.drawImageSafe(ctx, dbtn, bx, by, bw, bh);
          if (hover) {
            ctx.fillStyle = "rgba(255,250,220,0.28)";
            ctx.fillRect(bx + 6, by + 4, bw - 12, bh - 8);
          }
        } else {
          this.paperButton(ctx, bx, by, bw, bh, "", hover, {});
        }
        U.text(ctx, this.t("clickHereToPlay"), bx + bw / 2, by + 26, {
          bf: "Arial10Bold", align: "center",
          color: hover ? "#195246" : "#3a6b60",
        });
        app.buttons.push({ x: bx, y: by, w: bw, h: bh, action: "dismissIntro", cursor: "pointer" });
        // "Don't show this again" checkbox (checkboxes.png)
        const cbx = bx + bw + 14, cby = by + 8;
        const cbImg = assets.get("checkboxes");
        if (U.isImgValid(cbImg)) {
          U.drawFrameSafe(ctx, cbImg, intro.dontShow ? 24 : 0, 0, 24, 24, cbx, cby, 24, 24);
        } else {
          ctx.fillStyle = "#1f2422"; ctx.fillRect(cbx + 4, cby + 4, 16, 16);
        }
        const dLines = this.t("dontShowAgain").split("\n");
        U.text(ctx, dLines[0] || "", cbx + 29, cby + 10, {
          bf: "Arial8Bold", color: "#2e5f55",
        });
        if (dLines[1]) {
          U.text(ctx, dLines[1], cbx + 29, cby + 22, {
            bf: "Arial8Bold", color: "#2e5f55",
          });
        }
        app.buttons.push({ x: cbx - 2, y: cby - 4, w: 108, h: 32, action: "toggleIntroSkip", cursor: "pointer" });
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.fillStyle = "rgba(4,12,14,0.48)";
      ctx.fillRect(0, 0, 640, 480);

      // Outer parchment dialog frame (dialog.png)
      const dlg = assets.get("dialog");
      if (U.isImgValid(dlg)) {
        U.drawImageSafe(ctx, dlg, 12, 10, 616, 460);
      } else {
        this.panel(12, 10, 616, 460, { c1: "#d8d1be", c2: "#cec7b4", c3: "#c0b8a2", border: "#2f6d61", borderW: 6, r: 8 });
      }

      // Title (y=50 per 0x40aef0) + subtitle in teal
      const modeLabel = this.t(BRAND_MODE(mode));
      const baseTitle = this.t("appTitle").replace(/[!！]+$/, "");
      U.text(ctx, baseTitle + " " + modeLabel, 320, 56, {
        bf: "Verdana18Bold", align: "center", color: "#215c50",
      });
      const subKey = mode === "arcade" ? "introGoalArcade" : mode === "strategy" ? "introGoalStrategy" : "goalClassic";
      U.text(ctx, this.t(subKey), 320, 86, {
        bf: "Verdana12Bold", align: "center", color: "#386b60",
      });

      // Exact inner teal tray rects from 0x40aef0:
      // Classic (case 2): 3 cards inside CRect(30, 100, 560, 280)
      // Arcade  (case 0) & Strategy (case 1): 4 cards inside CRect(24, 110, 572, 260)
      const isFour = mode === "arcade" || mode === "strategy";
      const tray = isFour ? { x: 34, y: 110, w: 572, h: 266 } : { x: 40, y: 100, w: 560, h: 280 };
      ctx.fillStyle = "#427f72";
      U.roundRect(ctx, tray.x, tray.y, tray.w, tray.h, 12);
      ctx.fill();

      const cards = mode === "arcade"
        ? [
            { img: "help1", key: "introClassic1", anim: "spin" },
            { img: "help5", key: "introArcadeDrag", anim: "drag" },
            { img: "help8", key: "introArcade2", anim: "count", countText: "12" },
            { img: "help0", key: "introArcade3", anim: "danger" },
          ]
        : mode === "strategy"
        ? [
            { img: "help1", key: "introClassic1", anim: "spin" },
            { img: "help4", key: "introStrategy2", anim: "count", countText: "10" },
            { img: "help6", key: "introStrategy3" },
            { img: "help7", key: "introStrategy4", anim: "torch" },
          ]
        : [
            { img: "help1", key: "introClassic1", anim: "spin" },
            { img: "help3", key: "introClassic2", anim: "count", countText: "12" },
            { img: "help2", key: "introClassic3", anim: "lantern" },
          ];

      const nCards = cards.length;
      const cw = 130, ch = 236;
      const gap = (tray.w - nCards * cw) / (nCards + 1);
      const cardY = isFour ? 124 : 122;

      for (let i = 0; i < nCards; i++) {
        // Exact HintDialog fade-in schedule: card i starts at i*100 ticks (i*1.0s), fades over 100 ticks (1.0s)
        const cardTicks = ticks - i * 100;
        if (cardTicks < 0) continue;
        const alpha = U.clamp(cardTicks / 100, 0, 1);
        const cx = tray.x + gap + i * (cw + gap);
        const card = cards[i];
        ctx.save();
        ctx.globalAlpha = alpha;
        const img = assets.get(card.img);
        if (U.isImgValid(img)) {
          U.drawImageSafe(ctx, img, cx, cardY, cw, ch);
        } else {
          ctx.fillStyle = "#dfd7c4";
          U.roundRect(ctx, cx + 10, cardY + 124, 110, 102, 8); ctx.fill();
        }
        // Card 0 (0x409b60): animated rotating corner tile inside help1.png's 42x42 black cutout (x=43, y=41)
        if (card.anim === "spin") {
          const pipes = assets.get("pipes_white");
          const local = cardTicks % 800;
          const phase = Math.floor(local / 25) % 8;
          const rotIdx = 3 - Math.floor(Math.floor(local / 25) / 8) % 4;
          const ang = phase === 0 ? -Math.min(1, (local % 25) * 0.04) * Math.PI * 0.5 : 0;
          ctx.save();
          ctx.beginPath(); ctx.rect(cx + 43, cardY + 41, 42, 42); ctx.clip();
          ctx.fillStyle = "#2d5d43"; ctx.fillRect(cx + 43, cardY + 41, 42, 42);
          if (U.isImgValid(pipes)) {
            ctx.translate(cx + 64, cardY + 62);
            ctx.rotate(ang);
            U.drawFrameSafe(ctx, pipes, ((rotIdx % 4) * 42), 42, 42, 42, -21, -21, 42, 42);
          }
          ctx.restore();
        } else if (card.anim === "drag") {
          // 0x40acc0: tile slides left-right every 400 ticks over 100 ticks
          const local = Math.max(0, cardTicks) % 800;
          const slide = local < 400 ? Math.min(1, local / 100) : Math.max(0, 1 - (local - 400) / 100);
          const ox = cx + 24 + slide * 42;
          const pipes = assets.get("pipes_white");
          if (U.isImgValid(pipes)) {
            U.drawFrameSafe(ctx, pipes, 0, 0, 42, 42, ox, cardY + 43, 42, 42);
          }
        } else if (card.anim === "danger") {
          // 0x40a3c0: highlightwarning flashes every 50/100 ticks
          if (cardTicks >= 100 && (cardTicks % 100) < 50) {
            const hl = assets.get("highlightdanger");
            if (U.isImgValid(hl)) {
              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              ctx.globalAlpha = alpha * 0.55;
              U.drawImageSafe(ctx, hl, cx + 20, cardY + 26, 42, 42);
              U.drawImageSafe(ctx, hl, cx + 62, cardY + 26, 42, 42);
              U.drawImageSafe(ctx, hl, cx + 20, cardY + 68, 42, 42);
              U.drawImageSafe(ctx, hl, cx + 62, cardY + 68, 42, 42);
              ctx.restore();
            }
          }
        } else if (card.anim === "torch") {
          // 0x40a210: animated blue torch (row 2 of torch.png, 3 frames at 15 ticks/frame)
          const torch = assets.get("torch");
          if (U.isImgValid(torch)) {
            const frame = Math.floor((Math.max(0, cardTicks) % 45) / 15);
            U.drawFrameSafe(ctx, torch, frame * 42, 84, 42, 42, cx + 48, cardY + 35, 42, 42);
          }
        }
        // Localized caption inside the bottom cream panel of the card.
        // Narrow centered card caption => MyriadCondensedWeb11 (generic centered
        // helper 0x409880), condensed so it fits the 98px panel.
        const capBf = "MyriadCondensedWeb11";
        const lines = this.wrapLines(ctx, this.t(card.key), 98, { bf: capBf, scale: 1 });
        const lh = isFour ? 13.5 : 14.5;
        const totalH = lines.length * lh;
        let ly = cardY + 178 - totalH / 2 + 10;
        for (const line of lines) {
          if (line) {
            U.text(ctx, line, cx + 65, ly, {
              bf: capBf, align: "center", color: "#384a45",
            });
          }
          ly += lh;
        }
        ctx.restore();
      }

      // Bottom "Click Here To Play" button using dialogbutton.png
      const bx = 148, by = 411, bw = 344, bh = 42;
      const p = app.pointer || { x: -99, y: -99 };
      const hover = U.hit(p.x, p.y, { x: bx, y: by, w: bw, h: bh });
      const dbtn = assets.get("dialogbutton");
      if (U.isImgValid(dbtn)) {
        ctx.save();
        U.drawImageSafe(ctx, dbtn, bx, by, bw, bh);
        if (hover) {
          ctx.fillStyle = "rgba(255,250,220,0.22)";
          ctx.fillRect(bx + 6, by + 4, bw - 12, bh - 8);
        }
        ctx.restore();
      } else {
        this.paperButton(ctx, bx, by, bw, bh, "", hover, {});
      }
      U.text(ctx, this.t("clickHereToPlay"), bx + bw / 2, by + bh / 2 + (RM.BF.ascent("Arial10Bold") * 1.5) / 2, {
        bf: "Arial10Bold", scale: 1.5, align: "center",
        color: hover ? "#195246" : "#3a6b60",
      });
      app.buttons.push({ x: bx, y: by, w: bw, h: bh, action: "dismissIntro", cursor: "pointer" });

      // "Don't show this again" checkbox using checkboxes.png (48x24, 2 frames)
      const cbx = 502, cby = 420;
      const cbImg = assets.get("checkboxes");
      if (U.isImgValid(cbImg)) {
        U.drawFrameSafe(ctx, cbImg, intro.dontShow ? 24 : 0, 0, 24, 24, cbx, cby, 24, 24);
      } else {
        ctx.fillStyle = "#1f2422"; ctx.fillRect(cbx + 4, cby + 4, 16, 16);
        if (intro.dontShow) {
          ctx.strokeStyle = "#5cf2c8"; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(cbx + 6, cby + 12); ctx.lineTo(cbx + 11, cby + 17); ctx.lineTo(cbx + 19, cby + 7); ctx.stroke();
        }
      }
      const dLines = this.t("dontShowAgain").split("\n");
      U.text(ctx, dLines[0] || "", cbx + 29, cby + 10, {
        bf: "Arial8Bold", color: "#2e5f55",
      });
      if (dLines[1]) {
        U.text(ctx, dLines[1], cbx + 29, cby + 23, {
          bf: "Arial8Bold", color: "#2e5f55",
        });
      }
      app.buttons.push({ x: cbx - 2, y: cby - 4, w: 112, h: 34, action: "toggleIntroSkip", cursor: "pointer" });
      ctx.restore();
    }

    drawHintBubble(ctx, g, assets, hint) {
      // First-move in-game dragon + localized speech bubble matching video1.mkv t16_03.png
      const ts = C.TILE;
      const tx = C.GRID.x + hint.c * ts;
      const ty = C.GRID.y + hint.r * ts;
      const tcx = tx + ts / 2, tcy = ty + ts / 2;
      ctx.save();

      // Pulsing highlight on the target tile
      const hp = assets.get("hintonpiece");
      if (U.isImgValid(hp)) {
        ctx.save();
        ctx.globalAlpha = 0.68 + 0.28 * Math.sin(this.app.time * 6);
        U.drawImageSafe(ctx, hp, tx, ty, ts, ts);
        ctx.restore();
      } else {
        ctx.strokeStyle = "#ffe070"; ctx.lineWidth = 3;
        ctx.strokeRect(tx + 2, ty + 2, ts - 4, ts - 4);
      }

      // Speech bubble: the original ships hintbubble.png (176x180) with the
      // tutorial text baked in ("Click on the tile to rotate it. This will
      // complete the fuse and launch the rocket!" — identical to the i18n
      // string hintRotateToLaunch) and a downward tail aimed at the target
      // tile, so the original art is pixel-perfect by construction. The tail
      // tip sits at (88,177) inside the art; the procedural bubble below is
      // only a fallback if the image fails to load.
      const hb = assets.get("hintbubble");
      if (U.isImgValid(hb)) {
        const bw = 176, bh = 180;
        const bx = U.clamp(tcx - bw / 2, C.GRID.x + 4, C.GRID.x + C.COLS * ts - bw - 4);
        const by = Math.max(6, ty - 181);
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
        U.drawImageSafe(ctx, hb, bx, by, bw, bh);
        ctx.restore();
      } else {
        const bw = 164, bh = 114;
        const bx = U.clamp(tcx - bw / 2, C.GRID.x + 8, C.GRID.x + C.COLS * ts - bw - 8);
        const by = Math.max(82, ty - bh - 34);
        const tailX = U.clamp(tcx, bx + 26, bx + bw - 26);

        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
        ctx.fillStyle = "#e6dbc2";
        ctx.strokeStyle = "#4c8074";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bx + 12, by);
        ctx.lineTo(bx + bw - 12, by);
        ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + 12);
        ctx.lineTo(bx + bw, by + bh - 12);
        ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - 12, by + bh);
        ctx.lineTo(tailX + 10, by + bh);
        ctx.lineTo(tailX + 10, by + bh + 18);
        ctx.lineTo(tailX + 19, by + bh + 18);
        ctx.lineTo(tailX, by + bh + 34);
        ctx.lineTo(tailX - 19, by + bh + 18);
        ctx.lineTo(tailX - 10, by + bh + 18);
        ctx.lineTo(tailX - 10, by + bh);
        ctx.lineTo(bx + 12, by + bh);
        ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - 12);
        ctx.lineTo(bx, by + 12);
        ctx.quadraticCurveTo(bx, by, bx + 12, by);
        ctx.closePath();
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.stroke();
        ctx.restore();

        // Localized hint text inside the bubble (HintDialog body => Verdana12Bold).
        const bubbleBf = "Verdana12Bold";
        const lines = this.wrapLines(ctx, this.t("hintRotateToLaunch"), bw - 22, { bf: bubbleBf, scale: 1 });
        const lh = 15.5;
        let ly = by + bh / 2 - (lines.length * lh) / 2 + 11;
        for (const line of lines) {
          if (line) {
            U.text(ctx, line, bx + bw / 2, ly, {
              bf: bubbleBf, align: "center", color: "#304842",
            });
          }
          ly += lh;
        }

        // Friendly curved rotation arrow on the target tile (fallback only —
        // the original art already carries its own downward tail).
        ctx.save();
        ctx.translate(tcx, tcy);
        ctx.rotate(this.app.time * 2.2);
        ctx.strokeStyle = "#76d8c4"; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, 22, -Math.PI * 0.25, Math.PI * 0.35); ctx.stroke();
        ctx.fillStyle = "#76d8c4";
        ctx.beginPath();
        ctx.moveTo(10, 24); ctx.lineTo(4, 15); ctx.lineTo(17, 17); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      ctx.restore();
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
        bf: "Verdana12Bold", align: "center", color: "#6b4a22",
      });
      this.btn(190, 170, 260, 42, this.t("resume"), "resume", { style: "gold", fontSize: 17 });
      this.btn(190, 222, 260, 38, this.t("restart"), "restart", { style: "paper", fontSize: 15 });
      this.btn(190, 268, 260, 38, this.t("settings"), "settings", { style: "paper", fontSize: 15 });
      this.btn(190, 314, 260, 38, this.t("mainMenu"), "confirmMenu", { style: "paper", fontSize: 15 });
    }

    drawUpgrading() {
      // Exact Sexy::BuyRocketsWidget::Draw (0x00401530, 0x00402070, 0x00401010):
      // Shows cleared board behind flying coins (140, 397) -> rocket (512, 68+r*42)
      // with additive rocket-glow flash (ticks 0x38..0x55 = 0.55..0.85 s).
      const app = this.app, ctx = app.ctx, g = app.game, assets = app.assets;
      const anim = app.upgradeAnim || { coins: [], isBonus: false };
      this.drawSky(ctx, assets);
      const pl = assets.get("poleleft"), pr = assets.get("poleright");
      if (U.isImgValid(pl)) U.drawImageSafe(ctx, pl, C.POLE_L.x, C.POLE_L.y, C.POLE_L.w, C.POLE_L.h);
      if (U.isImgValid(pr)) U.drawImageSafe(ctx, pr, C.POLE_R.x, C.POLE_R.y, C.POLE_R.w, C.POLE_R.h);
      if (g.board) g.board.draw(ctx, assets);
      g.fx.draw(ctx, assets);
      this.vignette(ctx);
      this.drawHUD(ctx, g, assets);
      this.drawSidebar(ctx, g, assets);

      // Headline text centered over board (Upgrading Rockets! / Bonus Points!)
      const titleKey = anim.isBonus ? "bonusPointsTitle" : "upgradingRockets";
      const lines = this.t(titleKey).split("\n");
      const cx = C.GRID.x + (C.COLS * C.TILE) / 2;
      ctx.save();
      lines.forEach((line, i) => {
        U.text(ctx, line, cx, 195 + i * 44, {
          bf: "DomoAregato36Bold", align: "center",
          shadow: "#5a1406", shadowY: 4,
        });
      });
      ctx.restore();

      // Flying upgrade coins & additive upgraded-rocket glow flashes
      const coinImg = assets.get("coingold");
      const glowImg = assets.get("rocket-glow_glow");
      for (const c of anim.coins) {
        if (c.t < 0 || c.t >= 0.85) continue;
        if (c.t < 0.55) {
          const p = c.t / 0.55;
          const x = c.sx + (c.tx - c.sx) * p;
          const y = c.sy + (c.ty - c.sy) * p - Math.sin(p * Math.PI) * c.arc;
          if (U.isImgValid(coinImg)) {
            U.drawImageSafe(ctx, coinImg, x - 14, y - 14, 28, 28);
          } else {
            ctx.fillStyle = "#ffd24a";
            ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
          }
        } else if (c.upgradeRow != null && U.isImgValid(glowImg)) {
          // 0x401530 ticks 0x38..0x55: additive glow flash behind upgraded rocket
          const gp = (c.t - 0.55) / 0.30;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.max(0, 1 - gp);
          U.drawImageSafe(ctx, glowImg, c.tx - 24, c.ty - 24, 52, 66);
          ctx.restore();
        }
      }
      // Allow clicking anywhere to skip remaining wait
      app.buttons.push({ x: 0, y: 0, w: 640, h: 480, action: "skipUpgrade", cursor: "pointer" });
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
      // Baked-in sidebar labels (Options / Pause / Level Clear / Main Menu) are
      // part of column.png and stay visible for fidelity — no covering plates.
      const emptyHole = assets.get("outofhole01");
      if (U.isImgValid(emptyHole)) U.drawImageSafe(ctx, emptyHole, 13, 329, 104, 102);

      const sh = app.fx.offset();
      ctx.save();
      ctx.translate(sh.x, sh.y);

      // Dust puffs spawned on cleared rows (RocketMania.RWG 0x41d420 state==3, subtype==2)
      const dust = assets.get("dust_glow");
      if (c.puffs && c.puffs.length) {
        for (const pf of c.puffs) {
          const frame = Math.min(2, Math.floor(pf.ticks / 11));
          if (U.isImgValid(dust)) {
            ctx.save();
            ctx.globalAlpha = Math.max(0.1, 1 - pf.ticks / 33);
            U.drawFrameSafe(ctx, dust, frame * 42, 0, 42, 42, pf.x, pf.y, 42, 42);
            ctx.restore();
          }
        }
      }

      // Multicolored tile-clear star sparkles (RocketMania.RWG 0x427d00 preset 0xb, video1.mkv c_08..c_10)
      if (c.sparkles && c.sparkles.length) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const sp of c.sparkles) {
          const r = Math.max(0, Math.min(1, sp.life / Math.max(1, sp.maxLife)));
          const rad = sp.size * (0.45 + 0.55 * r);
          const alpha = r < 0.25 ? r / 0.25 : 0.9;
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sp.color;
          // Crisp 4-point star sparkle matching original night-sky bursts
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4;
            const len = k % 2 === 0 ? rad * 0.58 : rad * 0.16;
            const px = Math.cos(ang) * len, py = Math.sin(ang) * len;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // Authentic dragon fire particle stream (RocketMania.RWG 0x4194d0 case 0):
      // additive 15-frame explosion.png (675x91, 45x91 per frame), frame = 14 - ftol(life/maxLife * 14).
      const expImg = assets.get("explosion");
      const particles = c.fireParticles || [];
      if (particles.length) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const p of particles) {
          const ratio = Math.max(0, Math.min(1, p.life / Math.max(1, p.maxLife)));
          const frame = Math.max(0, Math.min(14, 14 - Math.floor(ratio * 14)));
          if (U.isImgValid(expImg)) {
            const fw = 45, fh = 91;
            // Lush overlapping plume matching video1.mkv c_05..c_11
            const scale = 1.25 + (1 - ratio) * 0.72;
            const dw = fw * scale, dh = fh * scale;
            U.drawFrameSafe(ctx, expImg, frame * fw, 0, fw, fh,
              p.x - dw * 0.5, p.y - dh * 0.55, dw, dh);
          } else {
            const rad = 10 + (1 - ratio) * 28;
            ctx.fillStyle = "rgba(255," + Math.floor(100 + ratio * 155) + ",30," + (ratio * 0.7) + ")";
            ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }

      // Full dragon body + side-profile head (matching video1.mkv fire_05..fire_12.png):
      // body.png (180x294) sits right behind headrotate2.png (180x175) with white aura.
      const hx = c.headX != null ? c.headX : 48;
      const hy = c.headY != null ? c.headY : 180;
      this.drawDragon(ctx, assets, hx, hy, 1.0, t, {
        head: c.fireStarted && c.emitLeft > 0 ? "headrotate2" : "headrotate1",
        angle: c.angle || 0,
        noBob: true,
        aura: true,
      });
      if (c.fireStarted && c.emitLeft > 0) {
        const glow = assets.get("coinglow");
        if (U.isImgValid(glow)) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.48 + 0.14 * Math.sin(t * 22);
          U.drawImageSafe(ctx, glow, hx + 90, hy + 46, 130, 130);
          ctx.restore();
        }
      }
      ctx.restore();

      // Bold golden "Level Up!" banner floating across the board (0x425940 + video1.mkv c_01..c_11)
      if (t >= 0.0 && t < 4.0) {
        const pop = U.easeOutBack(U.clamp(t / 0.35, 0, 1));
        ctx.save();
        ctx.translate(C.GRID.x + (C.COLS * C.TILE) / 2, 200);
        ctx.scale(pop, pop);
        U.text(ctx, this.t("levelUpTitle"), 0, 0, {
          bf: "DomoAregato36Bold", align: "center",
          shadow: "#5a1406", shadowY: 4,
        });
        ctx.restore();
      }

      // Leap flash and warm ambient firelight spill
      if (c.fireStarted && t < 1.25) {
        const flash = Math.max(0, 1 - Math.abs(t - 1.02) / 0.23) * 0.35;
        if (flash > 0) {
          ctx.fillStyle = "rgba(255,236,170," + flash + ")";
          ctx.fillRect(0, 0, 640, 480);
        }
      }
      if (c.emitLeft > 0) {
        ctx.fillStyle = "rgba(255,112,30,0.06)";
        ctx.fillRect(0, 0, 640, 480);
      }
      if (t > 4.0) {
        ctx.fillStyle = "rgba(18,10,6," + U.clamp((t - 4.0) / 0.48, 0, 1) * 0.85 + ")";
        ctx.fillRect(0, 0, 640, 480);
      }
    }

    drawLevelUp() {
      // Exact Sexy::LevelUpDialog layout recovered via REA/Ghidra (0x0040f660, 0x00410340,
      // 0x0040f5a0) & video1.mkv 01:04 (l_11.png, l_13.png, l_16.png).
      const app = this.app, ctx = app.ctx, assets = app.assets, g = app.game;
      const r = app.levelResult || (g.result || {});
      const s = r.stats || {};
      const bg = assets.get("RankBackground");
      if (U.isImgValid(bg)) U.drawImageSafe(ctx, bg, 0, 0, 640, 480);
      else { ctx.fillStyle = "#162030"; ctx.fillRect(0, 0, 640, 480); }

      // Attic window fireworks clip: CRect(0x5b, 0x3c, 0x1cf, 0xa9) = (91, 60, 372x109)
      ctx.save();
      ctx.beginPath();
      ctx.rect(91, 60, 372, 109);
      ctx.clip();
      g.fx.draw(ctx, assets);
      const city = assets.get("city");
      if (U.isImgValid(city)) U.drawImageSafe(ctx, city, 91, 122, city.naturalWidth || 524, city.naturalHeight || 65);
      ctx.restore();

      // Top banner "Well Done!" centered at y=45 (0x2d) — LevelUpDialog banner
      // font is DomoAregato36Bold (baked fire gradient, 0x40f660).
      U.text(ctx, this.t("wellDone"), 320, 48, {
        bf: "DomoAregato36Bold", align: "center",
        shadow: "#5a1406", shadowY: 4,
      });

      // Rank character illustration from rankstrip.png (200x6000 = 30 frames of 200x200)
      // centered at x=(640-200)/2=220, y=90 (0x5a), sitting squarely atop the bronze urn!
      const score = r.score != null ? r.score : (g.score || 0);
      const rankIdx = U.clamp(U.rankIndex(score), 0, 29);
      const strip = assets.get("rankstrip");
      if (U.isImgValid(strip)) {
        U.drawFrameSafe(ctx, strip, 0, rankIdx * 200, 200, 200, 220, 90, 200, 200);
      }

      // Rank title centered at (306, 355) = (0x132, 0x163). LevelUpDialog rank
      // font is DomoAregato22Bold (0x5d4) — a baked fire-gradient atlas that is
      // not tintable, so it renders in its original orange/yellow fire colors
      // (the port's old hue-cycle shimmer was not faithful to the engine).
      const rankLabel = this.t(r.rankKey || U.rankKey(score));
      U.text(ctx, rankLabel, 306, 355, {
        bf: "DomoAregato22Bold", align: "center",
        shadow: "#261206", shadowY: 2,
      });

      // Rotating ceramic vase stats centered at x=97 (0x61), cycling every 1.50 s (0x96 ticks)
      const slides = [
        { top: [this.t("score")], val: U.formatScore(score), bot: this.t("vasePoints") },
      ];
      if (r.nextRank) {
        slides.push({
          top: this.t("vaseNextRank").split("\n"),
          val: U.formatScore(r.nextRank.t),
          bot: this.t("vasePoints") + "!",
        });
      }
      if ((s.longest || 0) > 0) {
        slides.push({
          top: this.t("vaseLongestFuse").split("\n"),
          val: (s.longest || 0) + " " + this.t("vaseTiles"),
          bot: "",
        });
      }
      slides.push({
        top: [this.t("rocketsLaunched")],
        val: String(r.launched != null ? r.launched : (s.launched || 0)),
        bot: "",
      });
      if (g.modeCfg && g.modeCfg.coins) {
        slides.push({
          top: [this.t("coinsCollected")],
          val: String(s.coins || 0),
          bot: "",
        });
      }
      if ((r.timeBonus || 0) > 0) {
        slides.push({
          top: [this.t("timeBonus")],
          val: "+" + U.formatScore(r.timeBonus),
          bot: this.t("vasePoints"),
        });
      }
      if ((r.upgrades || 0) > 0) {
        slides.push({
          top: [this.t("upgradeBonus")],
          val: "+" + r.upgrades,
          bot: "",
        });
      }
      const slideIdx = ((app.vaseSlideOffset || 0) + Math.floor(app.time / 1.5)) % slides.length;
      const slide = slides[slideIdx];
      const vx = 97;
      let vy = 224;
      // Vase stats use DomoAregato14Bold with the engine's two-tone ceramic
      // emboss: light-cyan highlight (#bff1f1) over a dark-navy shadow (#19304f).
      ctx.save();
      for (const line of slide.top) {
        U.text(ctx, line, vx, vy, {
          bf: "DomoAregato14Bold", align: "center",
          color: "#bff1f1", shadow: "#19304f", shadowX: 1, shadowY: 1,
        });
        vy += 18;
      }
      vy += 8;
      U.text(ctx, slide.val, vx, vy, {
        bf: "DomoAregato14Bold", align: "center", scale: 1.25,
        color: "#bff1f1", shadow: "#19304f", shadowX: 1, shadowY: 1,
      });
      if (slide.bot) {
        vy += 20;
        U.text(ctx, slide.bot, vx, vy, {
          bf: "DomoAregato14Bold", align: "center",
          color: "#bff1f1", shadow: "#19304f", shadowX: 1, shadowY: 1,
        });
      }
      ctx.restore();
      app.buttons.push({ x: 32, y: 170, w: 138, h: 175, action: "vaseClick", cursor: "pointer" });

      // Right floating dragon with aura + talking lip-sync (matching l_11.png & l_13.png)
      this.drawDragon(ctx, assets, 412, 108, 1.0, app.time, {
        head: "talkinghead", aura: true, talking: (app.dragonTalkUntil || 0) > app.time,
      });

      // Bottom baked parchment scroll button (RankBackground.png: x=178, y=433, w=250, h=43)
      const bx = 178, by = 433, bw = 250, bh = 43;
      const p = app.pointer || { x: -99, y: -99 };
      const hover = U.hit(p.x, p.y, { x: bx, y: by, w: bw, h: bh });
      if (hover) {
        ctx.save();
        ctx.fillStyle = "rgba(255,248,210,0.28)";
        U.roundRect(ctx, bx + 12, by + 5, bw - 24, bh - 10, 4);
        ctx.fill();
        ctx.restore();
      }
      // Label is NOT baked into the parchment (verified blank in the scroll band);
      // draw it with the engine's large-dialog button face Verdana12Bold (native
      // 16px matches the 15px port size, avoiding enlarged-bitmap blur).
      U.text(ctx, this.t("nextLevel").toUpperCase(), bx + bw / 2, by + 27, {
        bf: "Verdana12Bold", align: "center",
        color: hover ? "#2e1204" : "#5c2e14",
      });
      app.buttons.push({ x: bx, y: by, w: bw, h: bh, action: "nextLevel", cursor: "pointer" });
    }

    drawGameOver() {
      const app = this.app, ctx = app.ctx, assets = app.assets;
      const r = app.overResult || (app.game.result || {});
      U.coverImage(ctx, assets.get("RankBackground"), 0, 0, 640, 480);
      ctx.fillStyle = "rgba(4,8,10,.62)"; ctx.fillRect(0, 0, 640, 480);
      this.vignette(ctx);
      const reason = r.reasonKey ? this.t(r.reasonKey) : this.t("gameOver");
      // Dramatic screen title uses the engine's banner font DomoAregato36Bold
      // (baked fire) — the same font the engine draws the "Game Over!" banner in
      // (FUN_0041f540). Body/labels use the Arial/Verdana UI faces.
      U.text(ctx, this.t("gameOver"), 320, 54, {
        bf: "DomoAregato36Bold", align: "center",
        shadow: "#4a0c06", shadowY: 4,
      });
      U.text(ctx, reason, 320, 82, {
        bf: "Verdana12Bold", align: "center", color: "#ffe0bc",
        shadow: "rgba(0,0,0,.7)", shadowY: 2,
      });
      this.panel(132, 100, 376, 252, {});
      // Final score is a large numeral -> DomoAregato22Bold (the rank/numeral face).
      U.text(ctx, U.formatScore(r.score), 320, 172, {
        bf: "DomoAregato22Bold", align: "center", scale: 1.5,
        shadow: "#261206", shadowY: 2,
      });
      U.text(ctx, this.t("levelReached") + ": " + r.level + "   ·   " + this.t("rocketsLaunched") + ": " + (r.launched || 0),
        320, 200, { bf: "Arial10", align: "center", color: "#4a2e14" });
      U.text(ctx, this.t("rank") + ": " + this.t(r.rankKey || "rankNovice"), 320, 232, {
        bf: "Arial10Bold", align: "center", color: "#3b2412",
      });
      const st = r.stats || {};
      U.text(ctx, this.t("longestFuse") + ": " + (st.longest || 0) + "   ·   " + this.t("coinsCollected") + ": " + (st.coins || 0),
        320, 260, { bf: "Arial10", align: "center", color: "#4a2e14" });
      if (r.qualified) {
        U.text(ctx, this.t("newHighScore"), 320, 290, {
          bf: "Arial10Bold", align: "center", color: "#c2261a",
        });
      } else if (r.nextRank) {
        U.text(ctx, this.t("nextRank", { n: U.formatScore(r.nextRank.t) }), 320, 290, {
          bf: "Arial8", align: "center", color: "#5a3a18",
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
        bf: "DomoAregato36Bold", align: "center",
        shadow: "#3a1206", shadowY: 3,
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
          bf: "Arial10Bold", color: "#5a3a18",
          align: i === 0 ? "left" : i === 1 ? "left" : "right",
        });
      }
      ctx.strokeStyle = "rgba(90,58,24,.35)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(112, 154); ctx.lineTo(528, 154); ctx.stroke();
      if (!list.length) {
        U.text(ctx, this.t("noScores"), 320, 280, {
          bf: "Arial10", align: "center", color: "#5a3a18",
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
            bf: "Arial10Bold", color: highlight ? "#a35408" : "#5a3a18",
          });
          U.text(ctx, e.name, xs[1], yy, {
            bf: "Arial10", color: highlight ? "#2b190c" : "#4a2e14",
          });
          U.text(ctx, U.formatScore(e.score), xs[2], yy, {
            bf: "Arial10Bold", color: "#2b190c", align: "right",
          });
          U.text(ctx, String(e.level || 1), xs[3], yy, {
            bf: "Arial10", color: "#5a3a18", align: "right",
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
