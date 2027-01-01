/* Game rules: classic timer, arcade stacking, strategy match economy, scoring */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = RM.U;
  const C = RM.CONFIG;

  class Game {
    constructor(app) {
      this.app = app;
      this.assets = RM.Assets;
      this.fx = app.fx;
      this.state = "menu";
      this.mode = "classic";
      this.modeCfg = C.MODES.classic;
      this.difficulty = "easy";
      this.diff = C.DIFFICULTY.easy;
      this.level = 1;
      this.score = 0;
      this.best = 0;
      this.levelComplete = false;
      this.paused = false;
      this.board = null;
      this.target = 12;
      this.launchedThisLevel = 0;
      this.timeLeft = 130;
      this.timeMax = 130;
      this.freezeTime = 0;
      this.matchCount = 10;
      this.coinBox = 0;
      this.rocketLevels = new Array(C.ROWS).fill(1);
      this.levelStats = null;
      this.dangerPlayed = false;
      this.roosterPlayed = false;
      this.timerStarted = true;
      this.ambientTimer = 2;
      this.sessionTime = 0;
      this.playerName = "Rocketeer";
      this.result = null;
      this.hints = {};
      this.combo = 0;
      this.scoreAtLevelStart = 0;
      this.renderAccent = 0;
    }

    /* ---------- lifecycle ---------- */

    start(mode, difficulty, demo) {
      this.mode = C.MODES[mode] ? mode : "classic";
      this.modeCfg = C.MODES[this.mode];
      this.difficulty = C.DIFFICULTY[difficulty] ? difficulty : "easy";
      this.diff = C.DIFFICULTY[this.difficulty];
      this.level = 1;
      this.score = 0;
      this.coinBox = 0;
      this.rocketLevels = new Array(C.ROWS).fill(1);
      this.launchedThisLevel = 0;
      this.levelComplete = false;
      this.paused = false;
      this.state = "playing";
      this.result = null;
      this.hints = {};
      this.combo = 0;
      this.sessionTime = 0;
      this.ambientTimer = 1.2;
      this.matchCount = this.mode === "strategy" ? (this.diff.startMatches || 10) : 0;
      this.timeMax = this.calcTimer();
      this.timeLeft = this.timeMax;
      this.freezeTime = 0;
      this.dangerPlayed = false;
      this.roosterPlayed = false;
      this.levelClearTimer = 0;
      this.target = this.calcTarget();
      this.scoreAtLevelStart = 0;
      this.levelStats = { fuse: 0, launched: 0, coins: 0, gems: 0, matches: 0, longest: 0, score: 0 };
      const settings = RM.Storage.getSettings();
      this.playerName = settings.playerName || "Rocketeer";
      this.board = new RM.Board(this);
      // RWG 0x41b18a / 0x4283bd: wait for interaction on the tutorial board.
      this.timerStarted = !this.board.openingHint || !!demo;
      this.board.setRocketLevels(this.rocketLevels);
      if (demo === "gameplay") this.setupDemo();
      this.fx.reset();
      RM.Audio.playMusic("game");
      return this;
    }

    calcTarget() {
      if (this.mode === "strategy") return 999999;
      // RocketMania.RWG 0x42a750: min(49, level0 + 10) == min(49, level + 9)
      const cap = this.modeCfg.maxTarget || 49;
      return Math.min(cap, this.modeCfg.baseTarget + (this.level - 1) * this.modeCfg.targetStep);
    }

    calcTimer() {
      if (!this.modeCfg.timer) return 0;
      // RocketMania.RWG 0x42a770: constant per difficulty (130 / 100 / 80 s)
      return this.diff.timer;
    }

    setupDemo() {
      this.score = 42850;
      this.timeLeft = 96;
      this.timeMax = 130;
      this.launchedThisLevel = 3;
      this.target = 12;
      this.coinBox = 7;
      this.rocketLevels = [1, 2, 3, 5, 7, 9, 10, 10, 4];
      this.board.setRocketLevels(this.rocketLevels);
      this.board.demoLevel();
      this.board.awardBonusCoins(3);
      this.scoreAtLevelStart = 0;
    }

    prepareStage2() {
      this.start("classic", "easy");
      this.level = 2;
      this.score = 186420;
      this.launchedThisLevel = 16;
      this.target = 12;
      this.coinBox = 12;
      this.rocketLevels = [4, 5, 6, 7, 8, 9, 10, 10, 10];
      this.board.setRocketLevels(this.rocketLevels);
      this.board.demoLevel();
      this.levelStats = { fuse: 37, launched: 16, coins: 21, gems: 5, matches: 2, longest: 14, score: 92340 };
      this.levelComplete = true;
      this.state = "levelup";
      this.result = {
        mode: this.mode, difficulty: this.difficulty, level: this.level,
        score: this.score, target: this.target, launched: this.launchedThisLevel,
        stats: this.levelStats, rankKey: U.rankKey(this.score),
        nextRank: U.nextRank(this.score),
        timeBonus: 1240, coinBonus: 0, upgrades: 2,
      };
      return this.result;
    }

    nextLevel() {
      this.level++;
      this.launchedThisLevel = 0;
      this.levelComplete = false;
      this.timeMax = this.calcTimer();
      this.timeLeft = this.timeMax;
      this.freezeTime = 0;
      this.levelClearTimer = 0;
      this.target = this.calcTarget();
      this.state = "playing";
      this.levelStats = { fuse: 0, launched: 0, coins: 0, gems: 0, matches: 0, longest: 0, score: 0 };
      this.scoreAtLevelStart = this.score;
      this.dangerPlayed = false;
      this.roosterPlayed = false;
      this.timerStarted = true;
      if (this.board) {
        this.board.resetBoard();
        this.board.setRocketLevels(this.rocketLevels);
      }
      RM.Audio.playMusic("game");
      this.app.toastKey("levelUpTitle", "good");
    }

    restart() {
      this.start(this.mode, this.difficulty);
      this.app.state = "playing";
      this.app.showPause = false;
    }

    quitToMenu() {
      this.state = "menu";
      this.paused = false;
      RM.Audio.playMusic("menu");
    }

    /* ---------- per-frame ---------- */

    update(dt) {
      this.renderAccent += dt;
      if (this.state !== "playing") {
        this.fx.update(dt);
        return;
      }
      this.sessionTime += dt;
      this.fx.update(dt);

      if (this.paused) return;

      if (this.board) this.board.update(dt);

      if (this.levelComplete && this.state === "playing") {
        // RocketMania.RWG 0x425490 settle gate (board+0x530 == 1): the clear is
        // armed at the final launch and fires the moment the board settles, not
        // after a fixed dead wait. The last volley's rockets can still be in
        // flight; their apex firework/ooh SFX (board_burn) then land just after
        // the cinematic starts, matching the original video (clear ~00:59.0,
        // apex burst ~00:59.1). levelClearTimer is only a fallback cap so a
        // board that never settles cannot stall the transition.
        if (!this.board || this.board.phase === "idle") { this.levelClear(); return; }
        this.levelClearTimer -= dt;
        if (this.levelClearTimer <= 0) { this.levelClear(); return; }
      }

      if (this.modeCfg.timer && this.timerStarted && !this.levelComplete) {
        this.updateTimer(dt);
        if (this.state === "gameover") return;
      }

      if (this.mode === "strategy" && this.matchCount <= 0 && this.board &&
          this.board.phase === "idle" && !this.levelComplete) {
        this.gameOver("outOfMatches");
        return;
      }

      if (!this.levelComplete && this.mode !== "strategy" && this.launchedThisLevel >= this.target) {
        this.levelComplete = true;
        this.levelClear();
        return;
      }

      // Ambient fireworks in the distant sky keep the scene alive.
      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        this.ambientTimer = U.rand(2.6, 5.2);
        const x = U.rand(300, 620);
        const y = U.rand(40, 170);
        this.fx.firework(x, y, U.rand(0.5, 1.0), Math.random() < 0.5);
      }
    }

    /* ---------- callbacks from the board ---------- */

    addScore(n) {
      const v = Math.max(0, Math.round(n || 0));
      this.score += v;
      if (this.score > this.best) this.best = this.score;
    }

    addCoins(value) {
      const v = Math.max(0, value || 0);
      const allMax = this.rocketLevels.every((l) => l >= 10);
      if (allMax) {
        this.addScore(Math.round(v * 500 * this.diff.mult));
      } else {
        this.coinBox += v;
      }
      RM.Storage.addStats({ coins: v });
    }

    updateTimer(dt) {
      // RWG 0x426620: frozen ticks bypass the countdown and its warnings.
      if (this.freezeTime > 0) {
        this.freezeTime = Math.max(0, this.freezeTime - dt);
        if (!this.freezeTime) this.sfx("ice", { volume: 0.72 });
        return;
      }
      const previous = this.timeLeft;
      this.timeLeft = Math.max(0, previous - dt);
      const lit = t => Math.ceil(10 * t / this.timeMax);
      if (lit(previous) > lit(this.timeLeft)) this.sfx("lantern", { volume: 0.55 });
      if (!this.timeLeft) { this.gameOver("outOfTime"); return; }
      if (this.timeLeft <= 10 && !this.roosterPlayed) {
        this.roosterPlayed = true;
        this.sfx("rooster", { volume: 0.7 });
      }
      if (this.timeLeft < this.timeMax * 0.1) {
        if (!this.dangerPlayed) {
          this.dangerPlayed = true;
          this.toastKey("lowTime", "warn");
        }
        if (Math.floor(this.sessionTime - dt) !== Math.floor(this.sessionTime)) {
          this.sfx("danger", { volume: 0.7 });
        }
      }
    }

    addFreeze(seconds) {
      // RocketMania.RWG 0x424730: clock adds 1000 ticks (10s), stackable; shows
      // "Time Frozen!" only when remaining freeze < 6s (1000 - freeze > 400).
      const showMsg = this.freezeTime < 6;
      this.freezeTime += (seconds || C.CLOCK_FREEZE_SEC || 10);
      if (showMsg) {
        this.fx.floating(C.W / 2, 110, "+" + Math.round(seconds || 10) + "s", "#8be9ff", 18);
      }
    }

    addMatches(n) {
      const room = Math.max(0, 20 - this.matchCount);
      const used = Math.min(room, n || 0);
      this.matchCount += used;
      const overflow = (n || 0) - used;
      // RocketMania.RWG 0x423787 + 0x424f2e: 300 on touch + 500 on arrival when >= 20
      if (overflow > 0) this.addScore(Math.round(overflow * 800 * this.diff.mult));
    }

    onLaunch(res) {
      this.launchedThisLevel += res.rockets;
      this.combo = res.combo;
      if (res.combo > this.combo) this.combo = res.combo;
      RM.Storage.addStats({ rockets: res.rockets, bestCombo: res.combo > 1 ? res.combo : 0 });
      if (this.mode === "strategy") {
        // RocketMania.RWG 0x425b50: combos/cascades do NOT consume a match.
        if (res.combo <= 1) {
          this.matchCount = Math.max(0, this.matchCount - 1);
          // Age existing bonus matches once per non-combo launch before dropping new ones.
          if (this.board) this.board.fizzleMatches();
        }
        // Note: Strategy bonus matches (n >= 3 -> n - 2) drop at finishBurn() via
        // board.awardBonusMatches() (0x425490 -> 0x42aa40 -> 0x428d10 -> 0x423e20).
      }
      if (this.launchedThisLevel >= this.target && this.mode !== "strategy") {
        // Arm the level clear; the update driver fires it once the board settles
        // (RocketMania.RWG 0x425490 settle gate), replacing the old fixed 2.4 s
        // dead wait. levelClearTimer is a fallback cap only.
        this.levelComplete = true;
        this.levelClearTimer = 5.0;
        if (this.board) this.board.levelComplete = true;
      }
    }

    dropBonusMatches(n) {
      // RocketMania.RWG 0x423e20: places bonus matches in the top half (rows 0..floor(rows/2)-1).
      const maxRow = Math.max(0, Math.floor(C.ROWS / 2) - 1);
      let placed = 0;
      for (let tries = 0; tries < 40 && placed < n; tries++) {
        const c = U.randInt(0, C.COLS - 1);
        const r = U.randInt(0, maxRow);
        const t = this.board.grid[r][c];
        if (t && !t.item && t.burn <= 0) {
          t.item = { kind: "match", bonus: true, fizzle: 3 };
          placed++;
          this.fx.floating(C.GRID.x + c * 42 + 21, C.GRID.y + r * 42 + 21, "+1 " + RM.I18N.t("bonusMatch").split(/[:：]/)[0], "#ffe27a", 12);
        }
      }
      if (placed) this.sfx("tinkle", { volume: 0.6 });
    }

    hintOnce(key) {
      if (this.hints[key]) return;
      this.hints[key] = true;
      this.app.toastKey("rotateHint", "info");
    }

    toastKey(key, kind) {
      if (this.app && this.app.toastKey) this.app.toastKey(key, kind);
    }

    sfx(id, opts) {
      try { RM.Audio.play(id, opts); } catch (e) {}
    }

    /* ---------- level progression ---------- */

    planRocketUpgrades() {
      // Pure upgrade planner matching RocketMania.RWG 0x42ae10, 0x42ada0 & 0x4e6990:
      // 5 coins per +1 tier, center-outward [4,5,3,6,2,7,1,8,0], balanced cap (>=3 rockets at tier).
      const order = C.UPGRADE_ORDER || [4, 5, 3, 6, 2, 7, 1, 8, 0];
      const maxBalancedTier = () => {
        for (let tier = 10; tier >= 1; tier--) {
          let cnt = 0;
          for (let i = 0; i < this.rocketLevels.length; i++) {
            if (this.rocketLevels[i] === tier) cnt++;
          }
          if (cnt >= 3) return tier;
        }
        return 10;
      };
      const capTier = maxBalancedTier();
      let rem = this.coinBox || 0;
      const rocketRows = [];
      for (const idx of order) {
        if (rem < 5) break;
        if (this.rocketLevels[idx] < 10 && this.rocketLevels[idx] <= capTier) {
          rem -= 5;
          rocketRows.push(idx);
        }
      }
      const allMax = this.rocketLevels.every((l) => l >= 10);
      const bonusCoins = allMax ? (this.coinBox || 0) : 0;
      const bonusScore = bonusCoins > 0 ? Math.round(bonusCoins * 500 * this.diff.mult) : 0;
      return { rocketRows, bonusCoins, bonusScore, allMax };
    }

    levelClear() {
      if (this.state !== "playing" || !this.levelComplete) return;
      this.state = "levelclear";
      this.levelComplete = true;
      const stats = Object.assign({}, this.levelStats || {});
      let timeBonus = 0;
      if (this.modeCfg.timer) {
        timeBonus = Math.round(this.timeLeft * 10 * this.diff.mult);
        this.addScore(timeBonus);
      }
      const plan = this.planRocketUpgrades();
      const upgrades = plan.rocketRows.length;
      const coinBonus = plan.bonusScore;
      // In browser app with BuyRocketsWidget animation, defer actual coin deduction & rocket
      // tier bumps until after LevelUpDialog so the player watches coins fly onto each rocket!
      if (this.app && typeof this.app.startUpgradeSequence === "function" && this.modeCfg.coins) {
        this.pendingUpgradePlan = plan;
      } else {
        for (const idx of plan.rocketRows) {
          if (this.coinBox < 5) break;
          this.rocketLevels[idx] = Math.min(10, this.rocketLevels[idx] + 1);
          this.coinBox -= 5;
        }
        if (coinBonus > 0) {
          this.addScore(coinBonus);
          this.coinBox = 0;
        }
        this.pendingUpgradePlan = null;
        if (this.board) this.board.setRocketLevels(this.rocketLevels);
      }
      RM.Storage.saveProgress(this.mode, this.level, this.score);
      RM.Storage.addStats({ levelsCleared: 1 });

      this.result = {
        mode: this.mode, difficulty: this.difficulty, level: this.level,
        score: this.score, target: this.target, launched: this.launchedThisLevel,
        stats, timeBonus, coinBonus, upgrades, nextRank: U.nextRank(this.score),
        rankKey: U.rankKey(this.score),
      };
      // RocketMania.RWG 0x425940 -> FUN_00416e50(snd, 0, ·): fade the game music
      // out at clear. The original plays NO tubetricks sting and NO "levelup" BGM
      // here (bgm_levelup = Tubetricks Level Up Loop One is never used in this
      // sequence); the firework/crowd sound at the clear moment comes from the
      // final ignition's rocket apex (board_burn), not a separate clear SFX.
      RM.Audio.fadeMusicOut(1.0);
      this.app.startLevelClearCinematic(this.result);
    }

    /* ---------- game over ---------- */

    gameOver(reasonKey) {
      if (this.state === "gameover" || this.state === "levelup") return;
      if (this.levelComplete && this.levelClearTimer > 0) return;
      this.state = "gameover";
      this.levelComplete = true;
      this.paused = false;
      if (this.modeCfg.timer && this.coinBox > 0) {
        this.addScore(Math.round(this.coinBox * 500 * this.diff.mult));
        this.coinBox = 0;
      }
      const stats = Object.assign({}, this.levelStats || {});
      const qualified = this.score > 0 && RM.Storage.qualifies(this.mode, this.score);
      RM.Storage.saveProgress(this.mode, this.level, this.score);
      RM.Storage.addStats({
        games: 1, rockets: stats.launched || 0,
        playTime: Math.round(this.sessionTime),
      });
      this.result = {
        mode: this.mode, difficulty: this.difficulty, level: this.level,
        score: this.score, target: this.target, launched: this.launchedThisLevel,
        stats, reasonKey, rankKey: U.rankKey(this.score), qualified,
        nextRank: U.nextRank(this.score),
      };
      RM.Audio.playMusic("gameover");
      this.sfx("sting2", { volume: 0.7 });
      this.app.showGameOver(this.result);
    }

    submitHighScore(name) {
      if (!this.result) return null;
      const nm = String(name || this.playerName || "Rocketeer").slice(0, 14) || "Rocketeer";
      this.playerName = nm;
      RM.Storage.saveSettings({ playerName: nm });
      RM.Storage.addHighScore(this.mode, {
        name: nm, score: this.score, level: this.level,
      });
      this.result.qualified = false;
      this.result.savedName = nm;
      return RM.Storage.getHighScores();
    }

    rankLabel() { return RM.I18N.t(U.rankKey(this.score)); }
    nextRankLabel() {
      const r = U.nextRank(this.score);
      return r ? RM.I18N.t(r.key) : "";
    }
  }

  RM.Game = Game;
})();
