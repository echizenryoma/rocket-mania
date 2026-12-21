/* Application bootstrap, render loop, input routing and debug stages */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = RM.U;
  const C = RM.CONFIG;

  class App {
    constructor() {
      this.canvas = document.getElementById("game");
      this.ctx = this.canvas.getContext("2d", { alpha: false });
      this.W = C.W;
      this.H = C.H;
      this.dpr = 2;
      this.canvas.width = C.W * this.dpr;
      this.canvas.height = C.H * this.dpr;
      this.assets = RM.Assets;
      this.fx = new RM.FX();
      this.buttons = [];
      this.state = "boot";
      this.pendingMode = "classic";
      this.highscoreTab = "classic";
      this.pointer = { x: -99, y: -99 };
      this.pressedAction = null;
      this.pressedRect = null;
      this.pointerDown = false;
      this.activeCell = null;
      this.pointerStart = null;
      this.rotateDir = -1;
      this.time = 0;
      this.loadLoaded = 0;
      this.loadTotal = 0;
      this.showPause = false;
      this.levelResult = null;
      this.overResult = null;
      this.isVerify = false;
      this.verifyStage = null;
      this.modalPausedGame = false;
      this.namePrompted = false;
      this.menuFireworkTimer = 1.5;
      this.lastFrame = performance.now();
      this.fps = 60;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      this.ready = false;

      this.game = new RM.Game(this);
      this.ui = new RM.UI(this);

      const settings = RM.Storage.getSettings();
      this.rotateDir = settings.rotateDir === 1 ? 1 : -1;
      const qlang = U.query("atb_lang");
      const lang = qlang || settings.lang || RM.I18N.detect();
      RM.I18N.setLang(lang);
      try { document.documentElement.lang = RM.I18N.lang; } catch (e) {}
      this.verifyStage = U.query("atb_verify_stage");
      this.isVerify = !!this.verifyStage;
      // Headless verification runs with a temp profile and stderr logging;
      // keeping audio completely off there makes Chrome exit cleanly and keeps
      // the snapshots deterministic.
      if (this.isVerify) RM.Audio.disabled = true;
      RM.Audio.init(settings);
      RM.Audio.setMusicVolume(settings.music);
      RM.Audio.setSfxVolume(settings.sfx);
      RM.Audio.setMuted(settings.muted);

      this.bindInput();
      this.ctx.scale(this.dpr, this.dpr);
      this.ctx.imageSmoothingEnabled = true;
    }

    async boot() {
      // Draw the loading screen immediately, before any image request completes.
      this.render();
      requestAnimationFrame(this.loop.bind(this));

      const names = C.IMAGES.slice();
      await this.assets.loadAll(names, (loaded, total) => {
        this.loadLoaded = loaded;
        this.loadTotal = total;
      });
      this.ready = true;
      this.loadedAt = performance.now();

      if (this.verifyStage === "gameplay") {
        this.startGame("classic", "easy", true);
        this.state = "playing";
        setTimeout(() => {
          try {
            if (this.game.board) {
              this.game.board.awardBonusCoins(2);
              this.game.fx.firework(430, 120, 1.2, false);
            }
          } catch (e) {}
        }, 700);
      } else if (this.verifyStage === "stage2") {
        const result = this.game.prepareStage2();
        this.levelResult = result;
        this.state = "levelup";
      } else {
        this.state = "menu";
        RM.Audio.playMusic("menu");
      }
      try { RM.Shell.init(this); } catch (e) {}
      const uiProbe = U.query("atb_ui");
      if (uiProbe) {
        setTimeout(() => {
          try {
            if (uiProbe === "settings") this.openSettings();
            else if (uiProbe === "help") this.openHelp();
            else if (uiProbe === "about") this.openAbout();
            else if (uiProbe === "easter") this.openEaster();
            else if (uiProbe === "highscores") this.showHighScores("classic");
            else if (uiProbe === "pause") {
              this.startGame("classic", "easy");
              this.showPause = true;
              this.game.paused = true;
            } else if (uiProbe === "gameover") {
              this.startGame("classic", "easy");
              this.game.score = 186420;
              this.game.launchedThisLevel = 7;
              this.namePrompted = true;
              this.game.gameOver("outOfTime");
            } else if (uiProbe === "dragonfire") {
              this.startGame("classic", "easy");
              this.game.score = 186420;
              this.startLevelClearCinematic({
                level: 1, score: 186420, launched: 16, target: 12,
                stats: { longest: 14, coins: 21, gems: 5, matches: 2 },
                timeBonus: 1240, coinBonus: 0, upgrades: 2,
                rankKey: "rankPerformer", nextRank: { t: 320000 },
              });
              for (let k = 0; k < 220; k++) this.stepCinematicTick(this.cinematic);
              this.cinematic.t = 2.2;
              this.cinematic.freeze = true;
            } else if (uiProbe === "dragon") {
              this.startGame("classic", "easy");
              this.game.coinBox = 22;
              this.ui.sidebarDragonOut = () => 1;
              this.ui.sidebarDragonFrame = () => 5;
            } else if (uiProbe === "strategy") {
              this.startGame("strategy", "easy");
              const bd = this.game.board;
              [[1, 2, 3], [2, 4, 2], [3, 6, 1]].forEach(([c, r, f]) => {
                const tt = bd.grid[r][c];
                if (tt) tt.item = { kind: "match", bonus: true, fizzle: f };
              });
            } else if (uiProbe === "name") {
              RM.Shell.promptName({ score: 186420, rankKey: "rankPerformer" }, () => {});
            }
          } catch (e) {}
        }, 350);
      }
      this.render();
    }

    setLanguage(lang) {
      RM.I18N.setLang(lang);
      RM.Storage.saveSettings({ lang: RM.I18N.lang });
      try { document.documentElement.lang = RM.I18N.lang; } catch (e) {}
      try { RM.Shell.syncLanguage(); } catch (e) {}
      this.toastKey("toastSaved", "good");
    }

    setVolume(kind, value) {
      const v = U.clamp(value, 0, 1);
      if (kind === "music") {
        RM.Audio.setMusicVolume(v);
        RM.Storage.saveSettings({ music: v });
      } else {
        RM.Audio.setSfxVolume(v);
        RM.Storage.saveSettings({ sfx: v });
      }
    }

    setMuted(muted) {
      RM.Storage.saveSettings({ muted: !!muted });
      RM.Audio.setMuted(!!muted);
      try { RM.Shell.syncSound(); } catch (e) {}
    }

    toggleMute() {
      const s = RM.Storage.getSettings();
      this.setMuted(!s.muted);
    }

    toggleFullscreen() {
      try {
        const el = document.documentElement;
        if (!document.fullscreenElement) {
          const p = el.requestFullscreen && el.requestFullscreen();
          if (p && p.catch) p.catch(() => {});
        } else {
          const p = document.exitFullscreen && document.exitFullscreen();
          if (p && p.catch) p.catch(() => {});
        }
      } catch (e) {}
    }

    startGame(mode, difficulty, demo) {
      this.pendingMode = mode;
      this.game.start(mode, difficulty, demo ? "gameplay" : null);
      this.state = "playing";
      this.showPause = false;
      this.levelResult = null;
      this.overResult = null;
      this.namePrompted = false;
      RM.Audio.playMusic("game");
    }

    showLevelUp(result) {
      this.levelResult = result;
      this.state = "levelup";
      this.showPause = false;
      this.game.paused = true;
      this.game.state = "levelup";
    }

    startLevelClearCinematic(result) {
      this.levelResult = result;
      this.state = "levelclear";
      this.showPause = false;
      this.game.state = "levelclear";
      this.game.paused = false;
      const b = this.game.board;
      if (b) {
        b.phase = "idle"; b.burn = null; b.sparks = []; b.ready = false; b.igniteTimer = 0;
        // RocketMania.RWG 0x425940: board+0x44c = 500 (5.0s tile jitter during clear)
        b.clearShake = 5.0;
      }
      // RocketMania.RWG 0x425940 + 0x4163a0 + 0x4166b0 + 0x4172f0 (preset 0):
      // 4.00s (400 ticks @ 100 Hz) cinematic; dragon swoops from (200,-200) -> (70,310)
      // on a damped spring (k=0.0025, damp=0.94), spraying 100/s explosion.png fireballs.
      this.cinematic = {
        t: 0, dur: 4.5, result,
        tickAccum: 0, tickCount: 0,
        fireStarted: false, roarCued: false, ended: false,
        clearedRows: 0,
        headX: 72, headY: -180,
        targetX: 72, targetY: 310,
        angle: 0,
        emitLeft: 0,
        fireParticles: [],
        puffs: [],
      };
      this.fx.shake(3, 0.3);
    }

    stepCinematicTick(c) {
      c.tickCount++;
      const t = c.tickCount * 0.01;
      // Exact firebreathing glide from RocketMania.RWG 0x4166b0 (branch param_1[0x29] == 1)
      // matched frame-by-frame to video/video1.mkv 59.0s-62.0s:
      // Starts entering early (0.25s), dives fast (3.0 px/tick while y < 0), then glides
      // steadily across rows 0..8 (1.33 px/tick) with gentle horizontal sway (20 * sin(y * 0.0125)).
      if (c.tickCount === 25 && !c.fireStarted) {
        c.fireStarted = true;
        c.headY = -150;
        c.targetX = 72; c.targetY = 310;
        c.emitLeft = 360; // 3.60s continuous billowing fire plume
        RM.Audio.play("dragon", { volume: 0.85, force: true });
        this.fx.shake(6, 0.55);
      }
      if (c.fireStarted && !c.ended) {
        if (c.headY < c.targetY) {
          c.headY += c.headY < 0 ? 3.0 : 1.33;
          if (c.headY > c.targetY) c.headY = c.targetY;
        }
        c.headX = c.targetX + Math.sin(c.headY * 0.0125) * 20.0;
        // Subtle pitch tilt as dragon sweeps down
        const norm = U.clamp(c.headY / 310, 0, 1);
        c.angle = U.lerp(-0.18, 0.04, norm);
      } else if (c.ended) {
        c.headY += 2.2;
        c.headX += 1.2;
      }

      // 0x416470 + video1.mkv c_05..c_11:
      // Lush white-hot-to-orange explosion.png plume blasting rightward & slightly upward
      // from dragon mouth (headX+148, headY+104). 2 particles/tick for thick billowing look.
      if (c.emitLeft > 0) {
        c.emitLeft--;
        const mx = c.headX + 148;
        const my = c.headY + 104;
        const heightNorm = U.clamp((c.headY + 20) / 260, 0, 1);
        const baseDy = U.lerp(-1.15, 0.05, heightNorm);
        const burst = 2;
        for (let b = 0; b < burst; b++) {
          if (c.fireParticles.length >= 280) break;
          let dx = 2.6 + U.rand(-0.35, 0.35);
          let dy = baseDy + U.rand(-0.45, 0.45);
          const len = Math.hypot(dx, dy) || 1;
          dx /= len; dy /= len;
          const spd = 2.9 + U.rand(-1.1, 1.2); // px/tick @ 100 Hz
          const life = 92 + U.randInt(-20, 20);
          c.fireParticles.push({
            x: mx + U.rand(-4, 4), y: my + U.rand(-5, 5),
            vx: dx * spd, vy: dy * spd,
            life, maxLife: life,
          });
        }
        // Clear rows top-to-bottom synced with descending mouth/fire front.
        this.applyRowSweep(c, c.headY + 150);
      }

      // 0x4192d0: integrate fire particles (drag = 1.0, gravity = 0)
      for (let i = c.fireParticles.length - 1; i >= 0; i--) {
        const p = c.fireParticles[i];
        p.life--;
        if (p.life < 0) { c.fireParticles.splice(i, 1); continue; }
        p.x += p.vx;
        p.y += p.vy;
      }

      // 0x41d420 state==3, subtype==2: dust puff 3 frames at 11 ticks/frame
      for (let i = c.puffs.length - 1; i >= 0; i--) {
        const pf = c.puffs[i];
        pf.ticks++;
        if (pf.ticks >= 33) c.puffs.splice(i, 1);
      }

      // 0x4164f0 + 0x425980: timer==0 (4.00s) sweep remaining rows & exit head
      if (c.tickCount === 400 && !c.ended) {
        c.ended = true;
        c.targetX = 420; c.targetY = 80;
        this.applyRowSweep(c, 1000);
        const b = this.game.board;
        if (b) b.clearShake = 0;
        this.fx.firework(500, 140, 1.3, false);
        this.fx.firework(570, 210, 1.1, true);
        this.game.sfx("crowd1", { volume: 0.4 });
      }
      if (t >= c.dur) return true;
      return false;
    }

    updateCinematic(dt) {
      const c = this.cinematic;
      if (!c) { this.showLevelUp(this.levelResult); return; }
      const b = this.game.board;
      if (b && b.clearShake > 0) b.clearShake = Math.max(0, b.clearShake - dt);
      if (c.freeze) {
        this.fx.update(dt);
        return;
      }
      c.t += dt;
      this.fx.update(dt);
      c.tickAccum += Math.min(dt, 0.15);
      let done = false;
      while (c.tickAccum >= 0.01) {
        c.tickAccum -= 0.01;
        if (this.stepCinematicTick(c)) { done = true; break; }
      }
      if (done || c.t >= c.dur) {
        const result = c.result;
        if (b) b.clearShake = 0;
        this.cinematic = null;
        this.showLevelUp(result);
      }
    }

    applyRowSweep(c, sweepY) {
      const b = this.game.board;
      if (!b) return;
      // Exact formula from RocketMania.RWG 0x428de0: floor((sweepY - 30) / 42)
      let target = Math.floor((sweepY - 30) / 42);
      if (target < 0) target = 0;
      if (target > b.rows) target = b.rows;
      while (c.clearedRows < target) {
        const r = c.clearedRows;
        for (let col = 0; col < b.cols; col++) {
          const tile = b.grid[r][col];
          if (!tile) continue;
          const x = C.GRID.x + col * b.tile;
          const y = C.GRID.y + r * b.tile;
          c.puffs.push({ x, y, ticks: 0 });
          if (col % 2 === 0) this.fx.spark(x + 21, y + 21, "#ffcf5a", 2, 85, { gravity: 120 });
          b.grid[r][col] = null;
        }
        c.clearedRows++;
        if (r % 2 === 0) this.game.sfx("ting", { volume: 0.25, rate: 1.12 + r * 0.02 });
      }
    }

    showGameOver(result) {
      this.overResult = result;
      this.state = "gameover";
      this.showPause = false;
      this.game.paused = false;
      this.game.state = "gameover";
      if (result.qualified && !this.isVerify && !this.namePrompted) {
        this.namePrompted = true;
        setTimeout(() => {
          if (this.state !== "gameover" || this.overResult !== result) return;
          try {
            RM.Shell.promptName(result, (name) => {
              if (name) {
                this.game.submitHighScore(name);
                this.overResult = this.game.result;
                this.overResult.qualified = false;
                this.overResult.savedName = name;
                this.toastKey("toastSaved", "good");
              }
            });
          } catch (e) {}
        }, 600);
      }
    }

    showHighScores(tab) {
      this.highscoreTab = tab || "classic";
      this.state = "highscores";
      this.game.state = "highscores";
      try { this.ui.refreshHighScores(this.highscoreTab); } catch (e) {}
      RM.Audio.playMusic("menu");
    }

    togglePause() {
      if (this.state !== "playing") return;
      this.showPause = !this.showPause;
      this.game.paused = this.showPause;
      this.game.sfx(this.showPause ? "click" : "click", { volume: 0.5 });
    }

    resume() {
      this.showPause = false;
      this.game.paused = false;
    }

    restart() {
      this.startGame(this.game.mode, this.game.difficulty);
    }

    quitToMenu() {
      this.showPause = false;
      this.levelResult = null;
      this.overResult = null;
      this.game.quitToMenu();
      this.state = "menu";
      this.game.paused = false;
      RM.Audio.playMusic("menu");
    }

    confirmMenu() {
      if (this.state === "playing" || this.state === "paused") {
        if (this.state === "playing") {
          this.modalPausedGame = true;
          this.game.paused = true;
        }
        try {
          RM.Shell.confirm(RM.I18N.t("exitConfirm"), () => this.quitToMenu());
        } catch (e) { this.quitToMenu(); }
      } else {
        this.quitToMenu();
      }
    }

    openSettings() {
      if (this.state === "playing") { this.modalPausedGame = true; this.game.paused = true; }
      try { RM.Shell.openSettings(); } catch (e) {}
    }

    openHelp() {
      if (this.state === "playing") { this.modalPausedGame = true; this.game.paused = true; }
      try { RM.Shell.openHelp(); } catch (e) {}
    }

    openAbout() {
      try { RM.Shell.openAbout(); } catch (e) {}
    }

    openEaster() {
      try { RM.Shell.openEaster(); } catch (e) {}
    }

    onModalClosed() {
      if (this.modalPausedGame && this.state === "playing") {
        this.game.paused = this.showPause;
      }
      this.modalPausedGame = false;
    }

    toastKey(key, kind) {
      try { RM.Shell.toast(RM.I18N.t(key), kind); } catch (e) {}
    }

    toast(text, kind) {
      try { RM.Shell.toast(text, kind); } catch (e) {}
    }

    /* ---------- input ---------- */

    bindInput() {
      const cv = this.canvas;
      cv.addEventListener("contextmenu", (e) => e.preventDefault());
      cv.addEventListener("pointerdown", (e) => this.onPointerDown(e));
      cv.addEventListener("pointermove", (e) => this.onPointerMove(e));
      window.addEventListener("pointerup", (e) => this.onPointerUp(e));
      cv.addEventListener("pointercancel", () => { this.pointerDown = false; this.pressedAction = null; if (this.game.board) this.game.board.drag = null; });
      window.addEventListener("keydown", (e) => this.onKeyDown(e));
      window.addEventListener("resize", () => {});
      cv.addEventListener("pointerleave", () => { this.pointer.x = -99; this.pointer.y = -99; });
    }

    onPointerDown(e) {
      RM.Audio.unlock();
      const p = U.pointerPos(this.canvas, e, this.W, this.H);
      this.pointer = p;
      this.pointerDown = true;
      this.pressedAction = null;
      this.pressedRect = null;
      this.pointerStart = { x: p.x, y: p.y, t: performance.now(), button: e.button };

      const btn = this.findButton(p);
      if (btn) {
        this.pressedAction = btn.action;
        this.pressedRect = btn;
        return;
      }
      if (this.state === "playing" && !this.showPause) {
        const board = this.game.board;
        if (board) {
          if (board.overDropZone(p.x, p.y) && this.game.modeCfg.falling) {
            board.dropRow();
            return;
          }
          const cell = board.cellFromPoint(p.x, p.y);
          if (cell) {
            this.activeCell = cell;
            if (e.button === 2) {
              board.rotate(cell.c, cell.r, 1);
              this.activeCell = null;
            } else if (this.game.modeCfg.drag) {
              board.beginDrag(cell.c, cell.r, p.x, p.y);
            }
          }
        }
      }
    }

    onPointerMove(e) {
      const p = U.pointerPos(this.canvas, e, this.W, this.H);
      this.pointer = p;
      if (this.state === "playing" && this.game.board) {
        const board = this.game.board;
        board.hover = board.cellFromPoint(p.x, p.y);
        if (this.pointerDown && board.drag) board.updateDrag(p.x, p.y);
      }
      this.updateCursor();
    }

    onPointerUp(e) {
      if (!this.pointerDown) return;
      const p = U.pointerPos(this.canvas, e, this.W, this.H);
      this.pointer = p;
      this.pointerDown = false;
      const wasButton = this.pressedAction;
      if (wasButton && this.pressedRect && U.hit(p.x, p.y, this.pressedRect)) {
        this.pressedAction = null;
        this.pressedRect = null;
        this.invoke(wasButton);
        return;
      }
      this.pressedAction = null;
      this.pressedRect = null;
      if (this.state === "playing" && !this.showPause && this.game.board) {
        const board = this.game.board;
        if (board.drag) {
          const moved = board.drag.moved;
          const handled = board.endDrag();
          if (handled) { this.activeCell = null; return; }
          board.drag = null;
          if (moved) { this.activeCell = null; return; }
        }
        if (this.activeCell) {
          const cell = this.activeCell;
          this.activeCell = null;
          if (e.button !== 2) board.rotate(cell.c, cell.r, this.rotateDir);
        }
      }
    }

    findButton(p) {
      for (let i = this.buttons.length - 1; i >= 0; i--) {
        const b = this.buttons[i];
        if (U.hit(p.x, p.y, b)) return b;
      }
      return null;
    }

    updateCursor() {
      let cursor = "default";
      if (this.state === "playing" && !this.showPause && this.game.board) {
        const p = this.pointer;
        if (this.game.board.drag) cursor = "grabbing";
        else {
          if (this.game.board.cellFromPoint(p.x, p.y)) cursor = "pointer";
        }
      }
      if (this.findButton(p)) cursor = "pointer";
      try { this.canvas.style.cursor = cursor; } catch (e) {}
    }

    invoke(action) {
      const g = this.game;
      if (typeof action === "function") { action(); return; }
      switch (action) {
        case "menuClassic": this.pendingMode = "classic"; this.state = "difficulty"; break;
        case "menuArcade": this.pendingMode = "arcade"; this.state = "difficulty"; break;
        case "menuStrategy": this.pendingMode = "strategy"; this.state = "difficulty"; break;
        case "highscores": this.showHighScores(this.game.mode || "classic"); break;
        case "settings": this.openSettings(); break;
        case "help": this.openHelp(); break;
        case "about": this.openAbout(); break;
        case "easter": this.openEaster(); break;
        case "titleClick": {
          this.titleClicks = (this.titleClicks || 0) + 1;
          if (this.titleClicks >= 3) { this.titleClicks = 0; this.openEaster(); }
          break;
        }
        case "pause": this.togglePause(); break;
        case "resume": this.resume(); break;
        case "restart": this.restart(); break;
        case "nextLevel": {
          if (g.state === "levelup") {
            g.nextLevel();
            this.state = "playing";
            this.levelResult = null;
            this.game.paused = false;
          }
          break;
        }
        case "menu": this.quitToMenu(); break;
        case "confirmMenu": this.confirmMenu(); break;
        default: break;
      }
    }

    onKeyDown(e) {
      RM.Audio.unlock();
      if (RM.Shell && RM.Shell.activeModal) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      const k = e.key;
      if (k === " " || k === "Spacebar") {
        if (this.state === "playing") { e.preventDefault(); this.togglePause(); }
      } else if (k === "Escape") {
        if (this.state === "difficulty") { this.state = "menu"; }
        else if (this.state === "playing") this.togglePause();
        else if (this.state === "highscores") this.quitToMenu();
      } else if (k === "m" || k === "M") {
        this.toggleMute();
      } else if (k === "f" || k === "F") {
        this.toggleFullscreen();
      } else if (k === "l" || k === "L") {
        const langs = RM.I18N.LANGS.map((x) => x.id);
        const i = langs.indexOf(RM.I18N.lang);
        this.setLanguage(langs[(i + 1) % langs.length]);
      } else if (k === "1" || k === "2" || k === "3") {
        if (this.state === "menu") {
          this.pendingMode = k === "1" ? "classic" : k === "2" ? "arcade" : "strategy";
          this.state = "difficulty";
        }
      }
    }

    /* ---------- loop ---------- */

    loop(ts) {
      const dtRaw = (ts - this.lastFrame) / 1000;
      this.lastFrame = ts;
      const dt = Math.min(0.05, Math.max(0, dtRaw || 0.016));
      this.time += dt;
      this.fpsAccum += dt; this.fpsFrames++;
      if (this.fpsAccum >= 0.5) {
        this.fps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsAccum = 0; this.fpsFrames = 0;
      }

      try {
        if (this.state === "playing" && !this.showPause) {
          this.game.update(dt);
        } else if (this.state === "levelclear") {
          this.updateCinematic(dt);
        } else {
          this.fx.update(dt);
          if (this.state === "menu" || this.state === "levelup" || this.state === "gameover" || this.state === "highscores") {
            this.menuFireworkTimer -= dt;
            if (this.menuFireworkTimer <= 0) {
              this.menuFireworkTimer = U.rand(2.2, 4.4);
              this.fx.firework(U.rand(80, 600), U.rand(60, 200), U.rand(0.45, 0.95), Math.random() < 0.5);
            }
          }
        }
        this.render();
      } catch (e) {
        // Defensive: keep the loop alive and never blank the canvas.
        try { this.renderFallback(); } catch (e2) {}
      }
      requestAnimationFrame(this.loop.bind(this));
    }

    render() {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      this.ui.draw();
    }

    renderFallback() {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = "#143027";
      ctx.fillRect(0, 0, C.W, C.H);
      U.text(ctx, "Rocket Mania", 320, 240, {
        font: "bold 44px " + RM.I18N.font("title"), align: "center",
        fill: "#ffd24a", stroke: "#3a1206", strokeWidth: 8,
      });
    }
  }

  RM.App = App;

  function boot() {
    try {
      console.log(
        "%c🎮 Ported with atb-game-porting skill | Powered by fun.aitobox.com (https://fun.aitobox.com)",
        "background:#111827;color:#38bdf8;padding:6px 12px;border-radius:6px;font-weight:bold;"
      );
      const app = new App();
      RM.app = app;
      window.__RM_APP__ = app;
      app.boot();
    } catch (e) {
      try {
        const cv = document.getElementById("game");
        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#143027"; ctx.fillRect(0, 0, 640, 480);
        ctx.fillStyle = "#ffd24a"; ctx.font = "bold 32px Impact, sans-serif";
        ctx.textAlign = "center"; ctx.fillText("Rocket Mania", 320, 240);
      } catch (e2) {}
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
