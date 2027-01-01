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
      this.loadAnimPct = 0;
      this.dragonTalkUntil = 0;
      this.welcomePlayed = false;
      this.pendingSaved = null;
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
      // English-only build: the original Rocket Mania! Deluxe has a single
      // baked-in English text table, so the language is forced to "en".
      RM.I18N.setLang("en");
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

      const names = C.IMAGES.concat(C.FONT_IMAGES || []);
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
      } else if (this.isVerify || this.isSelftest() || U.query("atb_ui")) {
        this.loadAnimPct = 1;
        this.state = "menu";
        RM.Audio.playMusic("menu");
      } else {
        // Stay on LoadingScreen until user clicks "CLICK HERE TO PLAY!" (0x4111b0)
        this.state = "boot";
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
            } else if (uiProbe === "upgrade") {
              this.startGame("classic", "easy", false, { noIntro: true });
              this.game.coinBox = 12;
              const plan = this.game.planRocketUpgrades();
              this.startUpgradeSequence(plan, () => this.triggerGetReady());
            } else if (uiProbe === "coinhint") {
              this.startGame("classic", "easy", false, { noIntro: true });
              this.game.level = 2;
              this.modeIntro = { mode: "coinUpgrade", t: 0, dontShow: false };
              this.game.paused = true;
            } else if (uiProbe === "dragonfire") {
              this.startGame("classic", "easy", false, { noIntro: true });
              this.game.score = 186420;
              this.startLevelClearCinematic({
                level: 1, score: 186420, launched: 16, target: 12,
                stats: { longest: 14, coins: 21, gems: 5, matches: 2 },
                timeBonus: 1240, coinBonus: 0, upgrades: 2,
                rankKey: "rankPerformer", nextRank: { t: 320000 },
              });
              for (let k = 0; k < 245; k++) this.stepCinematicTick(this.cinematic);
              this.cinematic.t = 2.45;
              this.cinematic.freeze = true;
            } else if (uiProbe === "dragon") {
              this.startGame("classic", "easy");
              this.game.coinBox = 22;
            } else if (uiProbe === "strategy") {
              this.startGame("strategy", "easy");
              const bd = this.game.board;
              [[1, 2, 3], [2, 4, 2], [3, 6, 1]].forEach(([c, r, f]) => {
                const tt = bd.grid[r][c];
                if (tt) tt.item = { kind: "match", bonus: true, fizzle: f };
              });
            } else if (uiProbe === "loading") {
              this.loadLoaded = this.loadTotal || 1;
              this.loadAnimPct = 1;
              this.state = "boot";
            } else if (uiProbe === "continue") {
              this.pendingMode = "classic";
              this.pendingSaved = { mode: "classic", difficulty: "easy", level: 2, score: 1940 };
              this.state = "continue";
            } else if (uiProbe === "difficulty") {
              this.pendingMode = "classic";
              this.state = "difficulty";
            } else if (uiProbe === "intro") {
              this.startGame("classic", "easy", false, { noIntro: true });
              this.modeIntro = { mode: "classic", t: 2.0, dontShow: false };
              this.game.paused = true;
            } else if (uiProbe === "hint") {
              this.startGame("classic", "easy", false, { noIntro: true });
              const bd = this.game.board;
              if (bd.openingHint) this.beginTileHint(bd.openingHint);
            } else if (uiProbe === "name") {
              RM.Shell.promptName({ score: 186420, rankKey: "rankPerformer" }, () => {});
            }
          } catch (e) {}
        }, 350);
      }
      this.render();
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

    isSelftest() {
      try {
        if (window.parent && window.parent !== window && /selftest/i.test(window.parent.location.pathname || "")) return true;
      } catch (e) {}
      return false;
    }

    findOneClickHint() {
      const b = this.game && this.game.board;
      if (!b || !b.grid) return null;
      for (let r = 0; r < b.rows; r++) {
        for (let c = 0; c < b.cols; c++) {
          const t = b.grid[r][c];
          if (!t || t.type === "cross") continue;
          const orig = t.rot;
          for (const d of [-1, 1]) {
            t.rot = (orig + d + 4) % 4;
            b.computeFlow();
            const ok = b.ready;
            t.rot = orig;
            if (ok) {
              b.computeFlow();
              return { c, r, t: 0 };
            }
          }
        }
      }
      b.computeFlow();
      return null;
    }

    playDragonVoice(id, durationSec) {
      if (this.isVerify) return;
      RM.Audio.play(id, { volume: 0.9, force: true });
      this.dragonTalkUntil = Math.max(this.dragonTalkUntil || 0, this.time + (durationSec || 2.0));
    }

    ensureFirstHint(mode) {
      if (this.firstHintDone[mode] || !RM.Storage.getSettings().hints) return false;
      const b = this.game && this.game.board;
      if (!b || !b.grid) return false;
      let found = b.openingHint ? { ...b.openingHint, t: 0 } : this.findOneClickHint();
      if (!found && mode === "strategy") {
        const r = 4;
        if (b.grid[r] && b.grid[r].every((t) => !!t)) {
          for (let c = 0; c < b.cols; c++) {
            const t = b.grid[r][c];
            t.type = "straight";
            t.rot = c === 3 ? 0 : 1; // vertical at col 3 -> 1 click completes the fuse!
          }
          b.computeFlow();
          found = { c: 3, r, t: 0 };
        }
      }
      this.firstHintDone[mode] = true;
      if (found) {
        this.beginTileHint(found);
        return true;
      }
      return false;
    }

    beginTileHint(cell) {
      this.hintBubble = { c: cell.c, r: cell.r };
      // Keep the return independent of the bubble: an early turn dismisses
      // the text, but the original board still counts down to voice 0x36.
      this.dragonReturn = { elapsed: 0, tick: 0, x: 420, y: 80, vx: 0, vy: 0 };
    }

    updateDragonReturn(dt) {
      const d = this.dragonReturn;
      if (!d) return;
      d.elapsed += dt;
      const ticks = Math.min(150, Math.floor(d.elapsed * 100 + 1e-8));
      // RWG 0x416520 and 0x4166b0: damped motion toward (-200, 100).
      while (d.tick < ticks) {
        d.tick++;
        d.vx = (d.vx + (-200 - d.x) * 0.0025) * 0.94;
        d.vy = (d.vy + (100 - d.y) * 0.0025) * 0.94;
        d.x += d.vx;
        d.y += d.vy;
      }
      if (d.tick === 150) {
        this.dragonReturn = null;
        this.playDragonVoice("voiceClickTile", 5.11);
      }
    }

    startUpgradeSequence(plan, onDone) {
      // Exact Sexy::BuyRocketsWidget (0x00401010 & 0x00402070):
      // 5 coins per rocket upgrade staggered -0.50 s (-0x32 ticks), start (140, 397),
      // flight 0.55 s (0x37 ticks), glow flash 0.30 s (0x37..0x55 = 0.85 s).
      const g = this.game;
      const coins = [];
      const isBonus = plan.rocketRows.length === 0 && plan.bonusCoins > 0;
      if (!isBonus) {
        for (const r of plan.rocketRows) {
          const tx = C.ROCKET_X + 10;
          const ty = C.GRID.y + r * C.TILE - 10;
          for (let i = 0; i < 5; i++) {
            coins.push({
              t: -i * 0.50,
              sx: 140, sy: 397, tx, ty,
              arc: (i + 1) * 18,
              launched: false, hit: false,
              rocketRow: r,
              upgradeRow: i === 4 ? r : null,
              bonusScore: 0,
            });
          }
        }
      } else {
        const count = Math.min(15, plan.bonusCoins);
        for (let i = 0; i < count; i++) {
          coins.push({
            t: -i * 0.14,
            sx: 140, sy: 397, tx: 60, ty: 45,
            arc: 22,
            launched: false, hit: false,
            rocketRow: null, upgradeRow: null,
            bonusScore: i === 0 ? plan.bonusScore : 0,
          });
        }
      }
      this.upgradeAnim = { coins, isBonus, onDone };
      this.state = "upgrading";
      g.paused = false;
    }

    finishUpgradeSequence(skipAll) {
      const anim = this.upgradeAnim;
      if (!anim) return;
      if (skipAll) {
        const g = this.game;
        for (const c of anim.coins) {
          if (!c.launched) {
            c.launched = true;
            if (!anim.isBonus && g.coinBox > 0) g.coinBox -= 1;
            else if (anim.isBonus) g.coinBox = 0;
          }
          if (!c.hit) {
            c.hit = true;
            if (c.upgradeRow != null && g.rocketLevels[c.upgradeRow] < 10) {
              g.rocketLevels[c.upgradeRow]++;
            }
            if (c.bonusScore > 0) g.addScore(c.bonusScore);
          }
        }
        if (g.board) g.board.setRocketLevels(g.rocketLevels);
      }
      const done = anim.onDone;
      this.upgradeAnim = null;
      this.state = "playing";
      if (done) done();
    }

    updateUpgradeAnim(dt) {
      const anim = this.upgradeAnim;
      if (!anim) { this.state = "playing"; return; }
      const g = this.game;
      let active = 0;
      for (const c of anim.coins) {
        if (c.t >= 0.85) continue;
        active++;
        const prevT = c.t;
        c.t += dt;
        // tick 0: deduct 1 coin & play coin_leaving_treasure_chest_05 (0x11)
        if (!c.launched && c.t >= 0) {
          c.launched = true;
          if (!anim.isBonus && g.coinBox > 0) g.coinBox -= 1;
          else if (anim.isBonus) g.coinBox = 0;
          RM.Audio.play("coin10", { volume: 0.65 });
        }
        // tick 0x37 (0.55 s): hit rocket, play rocket_being_bought_02 (0x1a);
        // 5th coin upgrades rocket level & plays magic_rocket_upgraded_03 (0x26)!
        if (!c.hit && c.t >= 0.55) {
          c.hit = true;
          RM.Audio.play("rocketBuy", { volume: 0.62 });
          this.fx.spark(c.tx, c.ty, "#ffe27a", 6, 80, { gravity: 50 });
          if (c.upgradeRow != null && g.rocketLevels[c.upgradeRow] < 10) {
            g.rocketLevels[c.upgradeRow]++;
            if (g.board) g.board.setRocketLevels(g.rocketLevels);
            RM.Audio.play("upgrade2", { volume: 0.8 });
            this.fx.spark(c.tx, c.ty, "#7effa8", 12, 110, { gravity: 35 });
          }
          if (c.bonusScore > 0) {
            g.addScore(c.bonusScore);
            this.fx.floating(64, 96, "+" + U.formatScore(c.bonusScore), "#ffe27a", 16, 0.05);
          }
        }
      }
      this.fx.update(dt);
      if (active === 0) this.finishUpgradeSequence(false);
    }

    triggerGetReady() {
      // Exact "Get Ready!" cue + get_ready_02.ogg (1.07s, video1.mkv 01:10-01:11, g_02.png)
      this.getReadyTimer = 1.5;
      this.playDragonVoice("voiceGetReady", 1.07);
    }

    dismissModeIntro() {
      const intro = this.modeIntro;
      if (!intro) return;
      if (intro.dontShow) {
        const cur = RM.Storage.getSettings().skipModeIntro || {};
        cur[intro.mode] = true;
        RM.Storage.saveSettings({ skipModeIntro: cur });
      }
      this.modeIntro = null;
      this.game.paused = this.showPause;
      if (intro.mode === "coinUpgrade") {
        this.triggerGetReady();
      } else if (!this.ensureFirstHint(intro.mode)) {
        this.playDragonVoice("voiceLaunchFireworks", 2.37);
      }
    }

    saveCurrentGame() {
      const g = this.game;
      if (!g || !g.board || (g.state !== "playing" && g.state !== "paused")) return;
      if (g.levelComplete) return;
      const b = g.board;
      const grid = [];
      for (let r = 0; r < b.rows; r++) {
        const row = [];
        for (let c = 0; c < b.cols; c++) {
          const t = b.grid[r][c];
          row.push(t ? { type: t.type, rot: t.rot, item: t.item ? Object.assign({}, t.item) : null } : null);
        }
        grid.push(row);
      }
      const rockets = b.rockets.map((rk) => ({ row: rk.row, level: rk.level || 1 }));
      RM.Storage.saveActiveGame(g.mode, {
        mode: g.mode,
        difficulty: g.difficulty,
        level: g.level,
        score: g.score,
        target: g.target,
        launchedThisLevel: g.launchedThisLevel,
        coinBox: g.coinBox,
        timeLeft: g.timeLeft,
        timerStarted: g.timerStarted,
        freezeTime: g.freezeTime,
        roosterPlayed: g.roosterPlayed,
        timeMax: g.timeMax,
        matchCount: g.matchCount,
        rockets,
        grid,
      });
    }

    openModeEntry(mode) {
      this.pendingMode = mode;
      const saved = RM.Storage.getSavedGame(mode);
      if (saved && !this.isVerify && !this.isSelftest()) {
        this.pendingSaved = saved;
        this.state = "continue";
      } else {
        this.pendingSaved = null;
        this.state = "difficulty";
      }
    }

    resumeSavedGame(mode) {
      const sv = this.pendingSaved || RM.Storage.getSavedGame(mode);
      if (!sv || !sv.grid) {
        this.state = "difficulty";
        return;
      }
      this.startGame(sv.mode || mode, sv.difficulty || "easy", false, { noIntro: true });
      const g = this.game, b = g.board;
      g.level = sv.level || 1;
      g.score = sv.score || 0;
      g.target = sv.target || g.target;
      g.launchedThisLevel = sv.launchedThisLevel || 0;
      g.coinBox = sv.coinBox || 0;
      if (sv.timeMax) g.timeMax = sv.timeMax;
      if (sv.timeLeft != null) g.timeLeft = sv.timeLeft;
      g.timerStarted = sv.timerStarted !== false;
      g.freezeTime = sv.freezeTime || 0;
      g.roosterPlayed = !!sv.roosterPlayed;
      if (sv.matchCount != null) g.matchCount = sv.matchCount;
      if (b && Array.isArray(sv.grid)) {
        for (let r = 0; r < b.rows; r++) {
          for (let c = 0; c < b.cols; c++) {
            const cell = sv.grid[r] && sv.grid[r][c];
            if (!cell) { b.grid[r][c] = null; continue; }
            const t = b.makeTile(c, r);
            t.type = cell.type;
            t.rot = cell.rot;
            t.item = cell.item ? Object.assign({}, cell.item) : null;
            b.grid[r][c] = t;
          }
        }
        if (Array.isArray(sv.rockets)) {
          for (let i = 0; i < b.rockets.length && i < sv.rockets.length; i++) {
            b.rockets[i].level = sv.rockets[i].level || 1;
            b.rockets[i].state = "idle";
          }
        }
        b.computeFlow();
      }
      this.pendingSaved = null;
    }

    startGame(mode, difficulty, demo, opts) {
      if (!demo && !this.isVerify && !this.isSelftest()) {
        RM.Storage.clearSavedGame(mode);
      }
      this.pendingMode = mode;
      this.game.start(mode, difficulty, demo ? "gameplay" : null);
      this.state = "playing";
      this.showPause = false;
      this.modeIntro = null;
      this.hintBubble = null;
      this.dragonReturn = null;
      this.getReadyTimer = 0;
      this.firstHintDone = this.firstHintDone || {};
      this.levelResult = null;
      this.overResult = null;
      this.namePrompted = false;
      RM.Audio.playMusic("game");
      const noIntro = !!(opts && opts.noIntro);
      if (!demo && !noIntro && !this.isVerify && !this.isSelftest()) {
        const skip = (RM.Storage.getSettings().skipModeIntro || {})[mode];
        if (!skip) {
          RM.Audio.play("hint", { volume: 0.65 });
          this.modeIntro = { mode, t: 0, dontShow: false };
          this.game.paused = true;
        } else {
          this.ensureFirstHint(mode);
        }
      }
    }

    showLevelUp(result) {
      this.levelResult = result;
      this.state = "levelup";
      this.showPause = false;
      this.game.paused = true;
      this.game.state = "levelup";
      this.playDragonVoice("voiceWellDone", 1.39);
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
      // Exact RocketMania.RWG 0x425940 + 0x426f40 + 0x4163a0 + 0x4166b0 + 0x4172f0 (preset 0):
      // 400 ticks (4.00s) @ 100 Hz; cue at tick 40 (timer=0x168), dragon enters & emits fire at tick 100 (timer=300).
      // Dragon starts at (200, -200), glides to (70, 310) (glideMode=1), angleVel=0.004.
      this.cinematic = {
        t: 0, dur: 4.0, result,
        tickAccum: 0, tickCount: 0,
        fireStarted: false, roarCued: false, ended: false,
        clearedRows: 0,
        headX: 200, headY: -200,
        targetX: 70, targetY: 310,
        angle: 0,
        angleVel: 0.004,
        emitLeft: 0,
        fireParticles: [],
        sparkles: [],
        puffs: [],
      };
      this.fx.shake(3, 0.3);
    }

    stepCinematicTick(c) {
      c.tickCount++;
      const t = c.tickCount * 0.01;
      // 0x426f40 line 386: timer == 0x168 (tick 40) -> voice 0x3a ("Level Up 02")
      if (c.tickCount === 40 && !c.roarCued) {
        c.roarCued = true;
        RM.Audio.play("voiceLevelUp", { volume: 0.9, force: true });
      }
      // 0x426f40 line 389 + 0x4163a0: timer == 300 (tick 100) -> dragon swoop & fire emitter preset 0
      // (emitRate = 2 particles/tick, emitLeft = 300 ticks = 3.00s)
      if (c.tickCount === 100 && !c.fireStarted) {
        c.fireStarted = true;
        c.headX = 200; c.headY = -200;
        c.targetX = 70; c.targetY = 310;
        c.emitLeft = 300;
        c.angle = 0; c.angleVel = 0.004;
        RM.Audio.play("dragon", { volume: 0.85, force: true });
        this.fx.shake(6, 0.55);
      }
      // Exact 0x4166b0 glideMode==1 branch (this+0xa4 = 1):
      if (c.fireStarted && !c.ended) {
        c.angle += c.angleVel;
        c.angleVel -= c.angle * 0.0004;
        c.angle *= 0.99;
        if (c.headY < c.targetY) {
          c.headY += c.headY < 0 ? 3.0 : 1.33;
          if (c.headY > c.targetY) c.headY = c.targetY;
        }
        c.headX = c.targetX + Math.sin(c.headY * 0.0125) * 20.0;
      } else if (c.ended) {
        // 0x4164f0: exit toward (420, 80)
        c.headX += (420 - c.headX) * 0.04;
        c.headY += (80 - c.headY) * 0.04;
      }

      // 0x416470 + 0x4163a0 + 0x4172f0 preset 0:
      // Mouth at (headX + 145, headY + 95); emitRate = 2 particles/tick;
      // dir = normalize(2.5±0.3, 1.0±0.4), speed = 2.5±1.0 px/tick, life = 100±20 ticks, drag=1.0, grav=0.
      if (c.emitLeft > 0) {
        c.emitLeft--;
        const mx = c.headX + 145;
        const my = c.headY + 95;
        const heightNorm = U.clamp((c.headY + 20) / 260, 0, 1);
        const baseDy = U.lerp(-1.0, 0.05, heightNorm);
        for (let b = 0; b < 2; b++) {
          if (c.fireParticles.length >= 280) break;
          let dx = 2.5 + U.rand(-0.3, 0.3);
          let dy = baseDy + U.rand(-0.4, 0.4);
          const len = Math.hypot(dx, dy) || 1;
          dx /= len; dy /= len;
          const spd = 2.5 + U.rand(-1.0, 1.0);
          const life = 100 + U.randInt(-20, 20);
          c.fireParticles.push({
            x: mx + U.rand(-4, 4), y: my + U.rand(-5, 5),
            vx: dx * spd, vy: dy * spd,
            life, maxLife: life,
          });
        }
        // 0x416470 + 0x428de0: clear rows synced with floor((headY + 75 - 30) / 42)
        this.applyRowSweep(c, c.headY + 75);
      }

      // 0x4192d0: integrate fire particles (drag = 1.0, gravity = 0)
      for (let i = c.fireParticles.length - 1; i >= 0; i--) {
        const p = c.fireParticles[i];
        p.life--;
        if (p.life < 0) { c.fireParticles.splice(i, 1); continue; }
        p.x += p.vx;
        p.y += p.vy;
      }

      // 0x427d00 preset 0xb (11): integrate multicolored tile-clear star sparkles (drag = 0.90)
      if (c.sparkles) {
        for (let i = c.sparkles.length - 1; i >= 0; i--) {
          const sp = c.sparkles[i];
          sp.life--;
          if (sp.life <= 0) { c.sparkles.splice(i, 1); continue; }
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vx *= 0.90;
          sp.vy *= 0.90;
        }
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
      const colors = ["#7dff7a", "#ff6c86", "#ffe86c", "#ff90d8", "#7cf2ff", "#ffffff"];
      while (c.clearedRows < target) {
        const r = c.clearedRows;
        for (let col = 0; col < b.cols; col++) {
          const tile = b.grid[r][col];
          if (!tile) continue;
          const x = C.GRID.x + col * b.tile;
          const y = C.GRID.y + r * b.tile;
          c.puffs.push({ x, y, ticks: 0 });
          // 0x427d00 emitter preset 0xb (11): multicolored star sparkle burst per cleared tile!
          if (c.sparkles && c.sparkles.length < 360) {
            const count = 4;
            for (let s = 0; s < count; s++) {
              const ang = U.rand(0, Math.PI * 2);
              const spd = U.rand(1.8, 5.5); // 0x40160000 = 5.5 px/tick max
              const life = 50 + U.randInt(0, 70); // 50 + rand(0..70) ticks
              c.sparkles.push({
                x: x + 21 + U.rand(-12, 12),
                y: y + 21 + U.rand(-12, 12),
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life, maxLife: life,
                color: colors[U.randInt(0, colors.length - 1)],
                size: U.rand(10, 18),
              });
            }
          }
          b.grid[r][col] = null;
        }
        c.clearedRows++;
        if (r % 2 === 0) this.game.sfx("ting", { volume: 0.25, rate: 1.12 + r * 0.02 });
      }
    }

    showGameOver(result) {
      if (this.game && this.game.mode) RM.Storage.clearSavedGame(this.game.mode);
      this.overResult = result;
      this.state = "gameover";
      this.showPause = false;
      this.game.paused = false;
      this.game.state = "gameover";
      if (result && result.qualified) this.playDragonVoice("voiceNewHighScore", 2.02);
      else if (result && result.reasonKey === "outOfTime") this.playDragonVoice("voiceOutOfTime", 1.48);
      else this.playDragonVoice("voiceGameOver", 1.06);
      // RWG 0x426d8c -> 0x40c50a: final rank follows the end-of-game cue.
      this.finalRankAt = this.dragonTalkUntil + 0.15;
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
      this.playDragonVoice("voiceHighScores", 2.37);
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
      this.saveCurrentGame();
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

    // Menu Quit: the original exits to Windows; browsers block window.close()
    // on ordinary tabs, so fall back to an in-page farewell screen.
    quitApp() {
      RM.Audio.stopMusic();
      try { window.close(); } catch (e) {}
      setTimeout(() => { this.state = "farewell"; }, 350);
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
      if (this.state === "playing" && !this.showPause && !this.modeIntro) {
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
              this.hintBubble = null;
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
      if (this.state === "playing" && !this.showPause && !this.modeIntro && this.game.board) {
        const board = this.game.board;
        if (board.drag) {
          const moved = board.drag.moved;
          const handled = board.endDrag();
          if (handled) { this.hintBubble = null; this.activeCell = null; return; }
          board.drag = null;
          if (moved) { this.activeCell = null; return; }
        }
        if (this.activeCell) {
          const cell = this.activeCell;
          this.activeCell = null;
          if (e.button !== 2) {
            board.rotate(cell.c, cell.r, this.rotateDir);
            this.hintBubble = null;
          }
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
      // Original cursor artwork (RM.Config.CURSORS): cream arrow by default,
      // pointing hand over clickable cells/buttons, open palm while dragging
      // a tile — matching the four cursor_*.png images the original loads.
      const C = (RM.Config && RM.Config.CURSORS) || {};
      let cursor = C.pointer || "default";
      if (this.state === "playing" && !this.showPause && this.game.board) {
        const p = this.pointer;
        if (this.game.board.drag) cursor = C.dragging || "grabbing";
        else {
          if (this.game.board.cellFromPoint(p.x, p.y)) cursor = C.hand || "pointer";
        }
      }
      if (this.findButton(this.pointer)) cursor = C.hand || "pointer";
      try { this.canvas.style.cursor = cursor; } catch (e) {}
    }

    invoke(action) {
      const g = this.game;
      if (typeof action === "function") { action(); return; }
      switch (action) {
        case "menuClassic": this.openModeEntry("classic"); break;
        case "menuArcade": this.openModeEntry("arcade"); break;
        case "menuStrategy": this.openModeEntry("strategy"); break;
        case "startFromLoading":
          this.state = "menu";
          RM.Audio.playMusic("menu");
          if (!this.welcomePlayed) {
            this.welcomePlayed = true;
            this.playDragonVoice("voiceWelcome", 2.77);
          }
          break;
        case "highscores": this.showHighScores(this.game.mode || "classic"); break;
        case "quit":
          try { RM.Shell.confirm(RM.I18N.t("quitConfirm"), () => this.quitApp()); }
          catch (e) { this.quitApp(); }
          break;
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
        case "dismissIntro": this.dismissModeIntro(); break;
        case "toggleIntroSkip": if (this.modeIntro) this.modeIntro.dontShow = !this.modeIntro.dontShow; break;
        case "vaseClick": this.vaseSlideOffset = (this.vaseSlideOffset || 0) + 1; break;
        case "skipUpgrade": this.finishUpgradeSequence(true); break;
        case "nextLevel": {
          if (g.state === "levelup") {
            const plan = g.pendingUpgradePlan;
            g.pendingUpgradePlan = null;
            g.nextLevel();
            this.state = "playing";
            this.levelResult = null;
            this.game.paused = false;
            const afterUpgrade = () => {
              const skipCoin = (RM.Storage.getSettings().skipModeIntro || {}).coinUpgrade;
              if (g.level === 2 && g.modeCfg && g.modeCfg.coins && !skipCoin && !this.isVerify && !this.isSelftest()) {
                RM.Audio.play("hint", { volume: 0.65 });
                this.modeIntro = { mode: "coinUpgrade", t: 0, dontShow: false };
                this.game.paused = true;
              } else {
                this.triggerGetReady();
              }
            };
            if (plan && (plan.rocketRows.length > 0 || plan.bonusCoins > 0) && !this.isVerify && !this.isSelftest()) {
              this.startUpgradeSequence(plan, afterUpgrade);
            } else {
              afterUpgrade();
            }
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
      if (this.modeIntro) {
        if (k === " " || k === "Spacebar" || k === "Enter" || k === "Escape") {
          e.preventDefault(); this.dismissModeIntro();
        }
        return;
      }
      if (k === " " || k === "Spacebar") {
        if (this.state === "playing") { e.preventDefault(); this.togglePause(); }
      } else if (k === "Escape") {
        if (this.state === "difficulty" || this.state === "continue") { this.state = "menu"; }
        else if (this.state === "playing") this.togglePause();
        else if (this.state === "highscores") this.quitToMenu();
      } else if (k === "m" || k === "M") {
        this.toggleMute();
      } else if (k === "f" || k === "F") {
        this.toggleFullscreen();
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
        if (this.state === "boot") {
          // Smooth loading bar sweep (~1.2s) with cosine-feathered leading edge (0x410bb0)
          const realPct = this.loadTotal ? U.clamp(this.loadLoaded / this.loadTotal, 0, 1) : 0;
          if (this.loadAnimPct < 1) {
            this.loadAnimPct = Math.min(1, this.loadAnimPct + dt * 0.85);
          }
          if (realPct >= 1 && this.loadAnimPct >= 1 && (this.isVerify || this.isSelftest())) {
            this.state = "menu";
            RM.Audio.playMusic("menu");
          }
        } else if (this.state === "playing" && this.modeIntro) {
          this.modeIntro.t += dt;
        } else if (this.state === "playing" && !this.showPause) {
          this.updateDragonReturn(dt);
          if (this.getReadyTimer > 0) this.getReadyTimer = Math.max(0, this.getReadyTimer - dt);
          this.game.update(dt);
        } else if (this.state === "levelclear") {
          this.updateCinematic(dt);
        } else if (this.state === "upgrading") {
          this.updateUpgradeAnim(dt);
        } else {
          this.fx.update(dt);
          if (this.state === "gameover" && this.finalRankAt && this.time >= this.finalRankAt) {
            this.finalRankAt = 0;
            this.playDragonVoice("voiceFinalRank", 2.08);
          }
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
      // Last-resort path (main loop threw): deliberately uses plain CSS text —
      // the bitmap atlas may be the failure source or may not have resolved yet.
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
