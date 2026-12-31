/* English-only runtime dictionary (the original ships a single English text table) */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});

  const DICT = {
    en: {
      appTitle: "Rocket Mania!", appSubtitle: "Deluxe · Web Edition", brand: "Rocket Mania · Web",
      menuClassic: "Classic", menuArcade: "Arcade", menuStrategy: "Strategy",
      menuHighScores: "High Scores", menuOptions: "Options", menuHelp: "How to Play", menuQuit: "Quit",
      menuCaption: "Select a game type from the list to the left. Try them all!",
      tagline: "Light the fuse. Launch the rockets!",
      selectDifficulty: "Choose Difficulty", diffEasy: "Easy", diffMedium: "Medium", diffHard: "Hard",
      back: "Back", start: "Start", continue: "Continue", next: "Next", done: "Done",
      yes: "Yes", no: "No", cancel: "Cancel", ok: "OK",
      modeClassic: "Classic", modeArcade: "Arcade", modeStrategy: "Strategy",
      score: "Score", level: "Level", levelN: "Level {n}",
      levelPlate: "Level  {n}",
      matchesLeft: "{n} left", coinsCollected: "Coins Collected", coinsShort: "Coins",
      time: "Time", timer: "Time", pause: "Pause", paused: "Paused", resume: "Resume",
      restart: "Restart", mainMenu: "Main Menu", options: "Options", help: "Help",
      audio: "Audio", musicVolume: "Music", sfxVolume: "Sound Effects",
      fullscreen: "Fullscreen", mute: "Mute", unmute: "Unmute", soundOn: "Sound On", soundOff: "Sound Off",
      settings: "Settings", close: "Close", apply: "Apply",
      saveData: "Save Data", exportSave: "Export Save", importSave: "Import Save", resetSave: "Reset Save",
      resetConfirm: "Erase all progress, high scores and settings?", exportDone: "Save file downloaded.",
      importDone: "Save restored successfully.", importError: "That file is not a valid Rocket Mania save.",
      saveHint: "Your progress is stored on this device. Export it to move to another device.",
      resetDone: "Save data erased.", copySave: "Copy JSON",
      getReady: "Get Ready!", levelUpTitle: "Level Up!", wellDone: "Well Done!",
      nextLevel: "Start the Next Level", gameOver: "Game Over", outOfTime: "Out of Time!",
      outOfMatches: "Out of Matches!", boardFull: "The tiles reached the top!",
      finalScore: "Final Score", highScore: "High Score", newHighScore: "New High Score!",
      rank: "Rank", nextRank: "Next Rank at {n} points!", enterName: "Enter your name", nameLabel: "Name",
      rankNovice: "Novice", rankJunior: "Junior Apprentice", rankApprentice: "Apprentice",
      rankAssistant: "Assistant to the Master", rankCrowd: "Crowd Pleaser",
      rankPerformer: "Master Performer", rankPyro: "Master of Pyrotechnics",
      rankFire: "Master of Fire", rankElements: "Master of the Elements",
      rankSage: "Master Sage", rankDragon: "Brother of Dragons",
      rankChild: "Inquisitive Child", rankBadger: "Curious Badger", rankSalamander: "Young Salamander",
      rankYoungster: "Promising Youngster", rankInitiate: "Initiate", rankFreshman: "Freshman",
      rankStudent: "Student", rankGraduate: "Graduate", rankWanderer: "Wanderer",
      rankPerformerMaster: "Performer", rankLotus: "Disciple of the Lotus", rankPearl: "Disciple of the Pearl",
      rankVirtuose: "Virtuose Pyrotechnist", rankImperial: "Imperial Pyrotechnist",
      rankEnlightened: "Enlightened Sage", rankMystifying: "Mystifying Sage",
      submit: "Submit", skip: "Skip", playAgain: "Play Again", quitToMenu: "Quit to Menu",
      howToPlay: "How to Play",
      tutorial1: "A lit match waits on the left, rockets on the right. Rotate the fuse tiles between them to build an unbroken path.",
      tutorial2: "Click or tap a tile to rotate it counter-clockwise. Right-click, or use the CW button, to rotate clockwise.",
      tutorial3: "When a fuse connects, it burns along the path and launches every rocket it touches. Side branches burn too!",
      tutorial4: "Launch 3 or more rockets at once to earn bonus matches. In Strategy mode, collect them within 3 launches or they fizzle.",
      tutorial5: "Coins upgrade your rockets between levels: five coins = one upgrade. Higher-tier rockets are worth far more.",
      tutorial6: "Bombs clear nearby tiles, clocks freeze the timer, gems are pure points. Burn their tile to collect them.",
      bonusTitle: "Bonus Items", bonusCoin: "Coins: upgrade rockets and multiply launch scores.",
      bonusGem: "Gems: 500 to 1000 bonus points.", bonusBomb: "Bombs: blow up the surrounding tiles.",
      bonusClock: "Clocks: freeze the timer for a few seconds.", bonusMatch: "Matches: extra fuse lighters in Strategy mode.",
      goalClassic: "Launch all your rockets before the lanterns burn out!",
      goalArcade: "Don't let the falling tiles fill up the screen!",
      goalStrategy: "Use your matches wisely to launch as many rockets as you can!",
      rotateLeft: "Rotate CCW", rotateRight: "Rotate CW", rotateHint: "Click a tile to rotate it",
      rightClickHint: "Right-click rotates the other way", dragHint: "Arcade: drag a tile onto a same-height or lower column",
      pauseHint: "Space pauses the game", touchHint: "Tap to rotate · use the dock for clockwise",
      loading: "Loading…", loadingAssets: "Warming up the fireworks", clickToStart: "Click to start",
      pressStart: "Press Space or click to start", combo: "Combo x{n}", multiLaunch: "{n} rocket launch!",
      launch: "Launch", fuse: "Fuse", longestFuse: "Longest Fuse", tilesBurned: "Tiles Burned",
      rocketsLaunched: "Rockets Launched", matchesCollected: "Matches Collected", totalScore: "Total Score",
      levelReached: "Level Reached", timeBonus: "Time Bonus", coinBonus: "Coin Bonus",
      upgradeBonus: "Rocket Upgrades", coinBox: "Coin Jar", upgrade: "Upgrade!", allUpgraded: "All rockets fully upgraded!",
      lowTime: "Hurry! The lanterns are dying!", lowMatches: "Low on matches!",
      danger: "Danger!", matchFizzle: "A bonus match fizzled out.", dropTiles: "Click above the board to drop more tiles",
      selectModeHint: "Choose a game mode", highScoresTitle: "High Scores", noScores: "No scores yet. Be the first!",
      classicHighScores: "Classic", arcadeHighScores: "Arcade", strategyHighScores: "Strategy",
      stats: "Statistics", gamesPlayed: "Games Played", totalRockets: "Rockets Launched",
      bestScore: "Best Score", bestLevel: "Best Level", playTime: "Play Time",
      toastSaved: "Settings saved.", toastImported: "Save imported.", toastReset: "Save reset.",
      toastCopied: "Save JSON copied.", toastExport: "Export ready.", invalidFile: "Invalid save file.",
      easterEggTitle: "Easter Egg Discovered!", easterEggBody: "This game was automatically reverse-engineered and ported to HTML5 by the atb-game-porting skill, powered by fun.aitobox.com.",
      visitPortal: "Visit fun.aitobox.com", poweredBy: "Powered by fun.aitobox.com",
      about: "About", credits: "Credits", disclaimer: "A fan-made HTML5 tribute. Original game © 2003 PopCap Games / Nuclide Games.",
      rotateDevice: "Rotate your device for the best experience", exitConfirm: "Leave the current game and return to the menu?",
      quitConfirm: "Quit Rocket Mania and return to Windows?",
      farewellTitle: "Thanks for playing!",
      farewellLine: "Rocket Mania! Deluxe has closed. You may close this tab.",
      backToGame: "Back to Game", version: "Version", soundTrack: "Tubetricks · Ian Livingstone",
      levelClear: "Level Clear", bonusMatches: "Bonus Matches", fireworks: "Fireworks", pauseTitle: "Paused",
      restoreDefaults: "Restore Defaults", copied: "Copied",
      clickToDrop: "Drop row", creditsTitle: "Rocket Mania! Deluxe was created by Nuclide Games and published by PopCap Games in 2003.",
      webPort: "HTML5 port · zero dependencies · 60 FPS", madeWith: "Reverse-engineered with the atb-game-porting skill",
      clickHereToPlay: "Click Here To Play", dontShowAgain: "Don't show\nthis again",
      introClassic1: "Click the tiles\nto rotate them.\n\nCreate fuses to\nlight the rockets.",
      introClassic2: "Launch this many\nrockets before\ntime runs out.",
      introClassic3: "Watch the lanterns!\n\nTime is up when\nthey are all out.",
      introArcade2: "Launch this many\nrockets before\ntime runs out.",
      introArcadeDrag: "Drag tiles\nleft and right by\nholding the mouse\nbutton.",
      introArcade3: "Don't let the screen\nfill up, or it's\ngame over!",
      introStrategy2: "You only have\na limited number\nof matches!",
      introStrategy3: "Launch 3 or more\nrockets at the same\ntime to receive\nextra matches.",
      introStrategy4: "Pick up the matches\nbefore they\ndisappear!",
      introGoalArcade: "Tiles fall from the top, don't let them fill up!",
      introGoalStrategy: "Launch as many rockets as you can before you run out of matches!",
      hintRotateToLaunch: "Click on the tile\nto rotate it.\n\nThis will complete\nthe fuse and\nlaunch the rocket!",
      continueTitle: "CONTINUE?",
      continueLine1: "Your game was saved when you quit.",
      continueLine2: "If you do not continue now,",
      continueLine3: "that game will be lost.",
      continueLine4: "Do you want to continue your last game?",
      newGameBtn: "NEW GAME",
      continueSavedBtn: "CONTINUE SAVED GAME",
      savedSummary: "( Level {l}, Score {s}, Difficulty {d} )",
      savedSummaryNoLvl: "( Score {s}, Difficulty {d} )",
      difficultyTitle: "DIFFICULTY",
      vasePoints: "points",
      vaseTiles: "tiles",
      vaseNextRank: "Next Rank\nat",
      vaseLongestFuse: "Longest Fuse\nCreated",
      hintCoinTitle: "Collect coins to upgrade rockets!",
      hintCoinLine1: "Coins drop when you launch many rockets at once.",
      hintCoinLine2: "Five coins will upgrade one rocket.",
      upgradingRockets: "Upgrading\nRockets!",
      bonusPointsTitle: "Bonus\nPoints!",
    },
  };

  // English-only build: the original Rocket Mania! Deluxe ships a single
  // English text table, so localized languages were removed for fidelity.
  const LANGS = [
    { id: "en", label: "English", flag: "EN" },
  ];

  let current = "en";

  function detect() {
    return "en";
  }

  function t(key, vars, lang) {
    let s = DICT.en[key] || key;
    if (vars) {
      for (const k of Object.keys(vars)) {
        s = s.split("{" + k + "}").join(String(vars[k]));
      }
    }
    return s;
  }

  function setLang(lang) {
    current = "en";
    return current;
  }

  // CSS font families used only by the few text elements that are NOT rendered
  // with the original bitmap atlases (see src/bitmap_font.js). CJK branches
  // removed along with the localized languages.
  function font(kind, lang) {
    if (kind === "title") {
      return 'Impact, "Arial Black", "Trebuchet MS", sans-serif';
    }
    if (kind === "display") {
      return 'Georgia, "Trebuchet MS", serif';
    }
    return '"Trebuchet MS", Verdana, Arial, sans-serif';
  }

  RM.I18N = { DICT, LANGS, detect, t, setLang, font, get lang() { return current; } };
})();
