/* Rocket Mania! Deluxe — Web Edition · configuration and static data */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});

  const W = 640;
  const H = 480;
  const TILE = 42;
  const COLS = 6;
  const ROWS = 9;

  RM.CONFIG = {
    W, H, TILE, COLS, ROWS,
    VERSION: "1.0.0",
    GAME_ID: "atb_rocket_mania",
    STORAGE_PREFIX: "atb_rocket_mania_",
    SIDEBAR_W: 128,
    GRID: { x: 250, y: 78, cols: COLS, rows: ROWS, tile: TILE },
    POLE_L: { x: 195, y: 24, w: 63, h: 441 },
    POLE_R: { x: 492, y: 24, w: 63, h: 441 },
    WIRE: { x: 258, y: 36, w: 234, h: 17 },
    ROCKET_X: 502,
    ROCKET_W: 100,
    MATCH_X: 221,
    TIMER: { x: 250, y: 40, w: 252, h: 36 },
    JAR: { x: 138, y: 384, w: 58, h: 68 },
    BURN_GRACE: 0.66, // 66 ticks @ 100 Hz (FUN_00425410: 0x42)
    TILE_TYPES: {
      straight: { row: 0, mask: 5 },   // N | S  (0x4c78b8: [5,10,5,10])
      corner:   { row: 1, mask: 3 },   // N | E  (0x4c78b8: [3,6,12,9])
      tee:      { row: 2, mask: 14 },  // E | S | W (0x4c78b8: [14,13,11,7])
      cross:    { row: 3, mask: 15 },  // N|E|S|W (0x4c78b8: [15,15,15,15])
      stub:     { row: 4, mask: 1 },   // N (0x4c78b8: [1,2,4,8])
    },
    // Exact linear tile-shape weight ramp from RocketMania.RWG 0x4e6800 & 0x4e6828
    PIPE_WEIGHT_RAMP: { easy: 40, medium: 30, hard: 20 },
    PIPE_WEIGHTS: {
      start: [160, 120, 40, 20, 0], // straight, corner, tee, cross, stub
      end: {
        classic:  { easy: [130, 150, 20, 10, 4], medium: [130, 150, 20, 10, 8], hard: [130, 150, 20, 10, 8] },
        arcade:   { easy: [130, 150, 20, 10, 4], medium: [130, 150, 20, 10, 8], hard: [130, 150, 20, 10, 8] },
        strategy: { easy: [174, 130, 20, 8, 8],  medium: [174, 130, 20, 8, 8],  hard: [174, 130, 20, 8, 8] },
      },
    },
    DIR: { N: 1, E: 2, S: 4, W: 8 },
    OPPOSITE: { 1: 4, 2: 8, 4: 1, 8: 2 },
    DX: { 1: 0, 2: 1, 4: 0, 8: -1 },
    DY: { 1: -1, 2: 0, 4: 1, 8: 0 },
    COLORS: {
      ink: "#2c1a0e",
      cream: "#f6e7c1",
      orange: "#f6a021",
      gold: "#ffd24a",
      red: "#b3271b",
      green: "#3fbf6a",
      teal: "#1f5d4f",
      sky: "#10233b",
      fuseWhite: "#f3efe2",
      fuseGreen: "#4ee36b",
      fuseOrange: "#ff9a2e",
      fuseRed: "#f43b2e",
    },
    // Exact 27 ranks recovered from RocketMania.RWG 0x4c7848 & 0x4e62e8
    RANKS: [
      { t: 0, key: "rankChild" },
      { t: 6000, key: "rankBadger" },
      { t: 12000, key: "rankSalamander" },
      { t: 18000, key: "rankYoungster" },
      { t: 24000, key: "rankJunior" },
      { t: 30000, key: "rankApprentice" },
      { t: 36000, key: "rankNovice" },
      { t: 42000, key: "rankInitiate" },
      { t: 48000, key: "rankAssistant" },
      { t: 54000, key: "rankFreshman" },
      { t: 60000, key: "rankStudent" },
      { t: 69000, key: "rankGraduate" },
      { t: 78000, key: "rankWanderer" },
      { t: 90000, key: "rankPerformerMaster" },
      { t: 120000, key: "rankCrowd" },
      { t: 180000, key: "rankPerformer" },
      { t: 240000, key: "rankLotus" },
      { t: 300000, key: "rankPearl" },
      { t: 360000, key: "rankPyro" },
      { t: 420000, key: "rankVirtuose" },
      { t: 480000, key: "rankImperial" },
      { t: 600000, key: "rankFire" },
      { t: 750000, key: "rankElements" },
      { t: 900000, key: "rankEnlightened" },
      { t: 1200000, key: "rankMystifying" },
      { t: 1800000, key: "rankSage" },
      { t: 3000000, key: "rankDragon" },
    ],
    MODES: {
      classic: {
        key: "classic", nameKey: "modeClassic", baseTarget: 10, targetStep: 1, maxTarget: 49,
        timer: true, coins: true, bombs: true, clocks: true, gems: true,
        matches: true, drag: false, falling: false,
      },
      arcade: {
        key: "arcade", nameKey: "modeArcade", baseTarget: 10, targetStep: 1, maxTarget: 49,
        timer: false, coins: true, bombs: true, clocks: false, gems: true,
        matches: true, drag: true, falling: true,
      },
      strategy: {
        key: "strategy", nameKey: "modeStrategy", baseTarget: 0, targetStep: 0, maxTarget: 0,
        timer: false, coins: false, bombs: false, clocks: false, gems: false,
        matches: false, drag: false, falling: false, startMatches: { easy: 10, medium: 8, hard: 6 },
      },
    },
    // Exact timers & multipliers from RocketMania.RWG 0x42a770 & 0x425990
    DIFFICULTY: {
      easy: { key: "easy", mult: 1, timer: 130, startMatches: 10, labelKey: "diffEasy" },
      medium: { key: "medium", mult: 1.5, timer: 100, startMatches: 8, labelKey: "diffMedium" },
      hard: { key: "hard", mult: 2, timer: 80, startMatches: 6, labelKey: "diffHard" },
    },
    MULTI_BONUS: { 5: 1000, 6: 2500, 7: 10000, 8: 25000, 9: 100000 },
    COIN_VALUES: [1, 2, 5, 10],
    // Exact gem values from RocketMania.RWG 0x4231a0
    GEM_VALUES: [500, 600, 700, 800, 1000],
    // Exact rocket upgrade priority order (center-outward) from 0x4e6990
    UPGRADE_ORDER: [4, 5, 3, 6, 2, 7, 1, 8, 0],
    BOMB_RADIUS_SQ: 12, // 0x427c50: dr*dr + dc*dc <= 12
    CLOCK_FREEZE_SEC: 10, // 0x424730: +1000 ticks @ 100 Hz
    COMBO_WINDOW: 2.5, // 0x425490: 250 ticks @ 100 Hz
    ITEM_WEIGHTS: [
      ["coin1", 24], ["coin2", 14], ["coin5", 7], ["coin10", 3],
      ["gem1", 6], ["gem2", 5], ["gem3", 4], ["gem4", 3], ["gem5", 2],
      ["bomb", 8], ["clock", 8], ["match", 6],
    ],
    // Exact item spawn rate from 0x42a570 / 0x42a720:
    // level 1 (0-idx 0) = 0; level 2..21 (0-idx 1..20) = 1/(56-lvl0); lvl>=22 = 1/30
    ITEM_DROP: { maxDenom: 56, minDenom: 30 },
    // Exact Arcade drop intervals (seconds, @ 100 Hz) from 0x42a890
    FALL_INTERVAL: { easy: 0.80, medium: 0.60, hard: 0.40 },
    FALL_SPEEDUP_FROM_LEVEL: 11, // 0-indexed level >= 10
    FALL_SPEEDUP_STEP: 0.05,
    FALL_INTERVAL_MIN: 0.20,
    SEED_SCORES: {
      classic: [
        ["Ryoma", 186420, 9], ["Alien", 121000, 7], ["Lexi", 84250, 6],
        ["brennX", 51000, 5], ["BlueSky", 27500, 4],
      ],
      arcade: [
        ["Tuco", 154300, 8], ["FaereMoon", 97300, 6], ["Tysen4", 66000, 5],
        ["Syrinx", 31200, 4], ["Ryoma", 12800, 3],
      ],
      strategy: [
        ["BlueSky", 222500, 1], ["Lexi", 165800, 1], ["Alien", 112400, 1],
        ["Tuco", 74200, 1], ["Syrinx", 38800, 1],
      ],
    },
    // Native sound mapping (1:1 with source filenames, sanitized).
    SOUND_MAP: {
      rotate: "block_rotating_03",
      fuse: "fuse_burning_01",
      fuseShort: "fuse_burning_01d_short",
      launch: "rocket_launch_woosh_03b",
      firework1: "firework_explosion_01",
      firework2: "firework_explosion_03",
      firework3: "firework_explosion_04",
      firework4: "firework_explosion_05",
      firework5: "firework_explosion_06",
      firework6: "firework_explosion_07",
      bomb: "explosion_01",
      coin1: "ching_01",
      coin2: "ching_02",
      coin5: "ching_05",
      coin10: "coin_leaving_treasure_chest_05",
      gem: "gem_picked_up",
      gem1: "gem_picked_up_shift_1",
      gem2: "gem_picked_up_shift_2",
      gem3: "gem_picked_up_shift_3",
      gem4: "gem_picked_up_shift_4",
      click: "ui_little_beep_05b",
      hint: "hint_popup_01",
      lantern: "lantern_01",
      danger: "timer_danger_06",
      rooster: "cockeral_crowing_03",
      rocketBuy: "rocket_being_bought_02",
      upgrade: "magic_rocket_upgraded_02",
      upgrade2: "magic_rocket_upgraded_03",
      crowd1: "crowd_applause_01",
      crowd2: "crowd_applause_02",
      crowd3: "crowd_applause_04",
      ooh04c: "crowd_oohs_04c",
      ooh05: "crowd_oohs_05",
      ooh07b: "crowd_oohs_07b",
      ooh08b: "crowd_oohs_08b",
      ooh11: "crowd_oohs_11",
      volley1: "ba_ding_01b",
      volley2: "ba_ding_02b",
      volley3: "ba_ding_03b",
      volley4: "ba_ding_04b",
      volley5: "ba_ding_05b",
      ting: "ting_02b",
      ting2: "ting_02b_shift_2",
      ting4: "ting_02b_shift_4",
      ting6: "ting_02b_shift_6",
      ting8: "ting_02b_shift_8",
      tube: "tube_glow_01",
      bump: "tubebump",
      sting1: "tubetricks_sting_one_v01",
      sting2: "tubetricks_sting_two_v01",
      dragon: "dragon_breathing_fire_05",
      tinkle: "magic_tinkeling_sound_with_ping_01b",
      ice: "ot_new_ice_cubes_01b",
      ice2: "ot_new_ice_cubes_02b",
      // Original dragon voice lines recovered from RWG sound table 0x004e6c48 (IDs 0x36..0x40)
      voiceClickTile: "click_on_the_tile_to_rotate_it_01",
      voiceGameOver: "game_over_02",
      voiceGetReady: "get_ready_02",
      voiceLaunchFireworks: "lets_launch_some_fireworks_01",
      voiceLevelUp: "level_up_02",
      voiceOutOfTime: "out_of_time_02",
      voiceHighScores: "these_are_the_master_rocketeers_06",
      voiceFinalRank: "this_is_your_final_rank_07",
      voiceWelcome: "welcome_to_rocket_mania_03",
      voiceWellDone: "well_done_01",
      voiceNewHighScore: "you_have_got_a_high_score_04",
    },
    MUSIC: {
      menu: "music/bgm_menu.ogg",
      game: "music/bgm_game.ogg",
      levelup: "music/bgm_levelup.ogg",
      gameover: "music/bgm_gameover.ogg",
    },
    // Ordered sprite manifest used by AssetManager (paths under assets/images).
    IMAGES: [
      "loadinggraphic", "loadingbarempty", "loadingbar",
      "nightsky", "daysky", "selectback", "RankBackground", "halloffame03", "column",
      "matchesleft",
      "optionroll", "optionpress", "pauseroll", "pausepress", "quitroll", "quitpress",
      "tile2", "ground", "city", "poleleft", "poleright", "dialog", "dialogbutton", "darkbutton",
      "checkboxes", "slidertrack", "sliderthumb", "editbox", "wire", "jar", "sun",
      "help0", "help1", "help2", "help3", "help4", "help5", "help6", "help7", "help8", "hintbubble",
      "body", "headrotate1", "headrotate2", "talkinghead", "talkingheadmouths",
      "shadow", "rocketx", "rocket01", "rocket02", "rocket03", "rocket04", "rocket05",
      "rocket06", "rocket07", "rocket08", "rocket09", "rocket10", "rocket-glow_glow",
      "match-glow_glow", "matchflame", "explosion", "explosion-strip_glow", "fireworksnova1_glow",
      "fireworksrotate1_glow", "sparkle_glow", "dust_glow", "rankstrip",
      "lanternon", "lanterndim", "lanternoff", "lanternfrozen",
      "highlight", "highlightwarning", "highlightdanger", "hintonpiece", "greenbox",
      "bomb", "clock", "gem01", "gem02", "gem03", "gem04", "gem05",
      "coinbronze", "coinsilver", "coingold", "coinplatinum", "coinglow",
      "chest0", "chest1", "chest2", "chest3", "chest4", "multi", "torch",
      "pipes_white", "pipes_green", "pipes_orange", "pipes_red", "pipes_gold",
      "pipes_shadow", "outofhole01", "outofhole02", "outofhole03", "outofhole04",
      "outofhole05", "outofhole06",
    ],
    // Original Sexy::Font atlas strips (paths under assets/images). Loaded
    // alongside IMAGES; rendered pixel-perfect by src/bitmap_font.js. These are
    // the 12 fonts the engine loads at runtime slots 0x5b4..0x5e0 (see
    // analysis/build_font_data.py); ArialBlack10/levelfont/garamondfonttiny are
    // NOT loaded by the game and are intentionally absent.
    FONT_IMAGES: [
      "Arial8", "Arial8Bold", "Arial10", "Arial10Bold",
      "Verdana12Bold", "Verdana18Bold", "ShowcardGothic22",
      "DomoAregato11Bold", "DomoAregato14Bold", "DomoAregato22Bold",
      "DomoAregato36Bold", "MyriadCondensedWeb11",
    ],
    // Original Win32 cursor artwork. REA: FUN_0042b9b0 (0x42b9b0) loads the
    // four cursor_*.png names (table @0x4e6a80, loader FUN_0042b7d0) into the
    // image pool; the framework shows widget-hover cursors from WM_SETCURSOR
    // (WndProc FUN_0046a005 -> app vtable+0x20) using two embedded 32x32 hand
    // cursors built by CreateCursor in FUN_0046d0d0 with hotspots (11,4) and
    // (15,10). The PNG hotspots below are the measured tip pixels of each
    // source image: pointer 54x54 tip (27,26); hand 58x58 fingertip (26,25);
    // dragging 37x37 palm-top (17,10); text 9x21 I-beam top (4,0).
    CURSORS: {
      pointer: 'url("assets/images/cursor_pointer.png") 27 26, auto',
      hand: 'url("assets/images/cursor_hand.png") 26 25, pointer',
      dragging: 'url("assets/images/cursor_dragging.png") 17 10, grabbing',
      text: 'url("assets/images/cursor_text.png") 4 0, text',
    },
  };
})();
