/* Namespaced localStorage persistence with in-memory fallback + JSON export/import */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const PREFIX = RM.CONFIG.STORAGE_PREFIX;
  const GAME_ID = RM.CONFIG.GAME_ID;
  const memory = new Map();
  let persistent = true;

  function key(name) { return PREFIX + name; }

  function rawGet(name) {
    try {
      const v = window.localStorage.getItem(key(name));
      return v;
    } catch (e) {
      persistent = false;
      return memory.has(name) ? memory.get(name) : null;
    }
  }

  function rawSet(name, value) {
    try {
      window.localStorage.setItem(key(name), value);
      memory.set(name, value);
      return true;
    } catch (e) {
      persistent = false;
      memory.set(name, value);
      return false;
    }
  }

  function rawRemove(name) {
    try { window.localStorage.removeItem(key(name)); } catch (e) {}
    memory.delete(name);
  }

  function read(name, fallback) {
    const v = rawGet(name);
    if (v === null || v === undefined) return clone(fallback);
    try {
      const parsed = JSON.parse(v);
      if (parsed && typeof parsed === "object" && fallback && typeof fallback === "object" &&
          !Array.isArray(fallback) && !Array.isArray(parsed)) {
        return Object.assign(clone(fallback), parsed);
      }
      return parsed;
    } catch (e) {
      return clone(fallback);
    }
  }

  function write(name, value) {
    try { return rawSet(name, JSON.stringify(value)); } catch (e) { return false; }
  }

  function clone(v) {
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
  }

  function settingsDefaults() {
    return {
      lang: null,
      music: 0.55,
      sfx: 0.8,
      muted: false,
      fullscreen: false,
      rotateDir: -1,
      hints: true,
      skipModeIntro: { classic: false, arcade: false, strategy: false, coinUpgrade: false },
      playerName: "Rocketeer",
    };
  }

  function progressDefaults() {
    return {
      classic: { bestLevel: 1, bestScore: 0 },
      arcade: { bestLevel: 1, bestScore: 0 },
      strategy: { bestLevel: 1, bestScore: 0 },
    };
  }

  function statsDefaults() {
    return { games: 0, rockets: 0, playTime: 0, coins: 0, levelsCleared: 0, bestCombo: 0 };
  }

  function seedScores() {
    const out = { classic: [], arcade: [], strategy: [] };
    const c = RM.CONFIG.SEED_SCORES || {};
    for (const mode of Object.keys(out)) {
      const rows = c[mode] || [];
      out[mode] = rows.map(([name, score, level], i) => ({
        name, score, level, date: "2003-08-08", seeded: true, rank: i + 1,
      }));
      out[mode].sort((a, b) => b.score - a.score);
      out[mode] = out[mode].slice(0, 10);
    }
    return out;
  }

  function getSettings() {
    const def = settingsDefaults();
    const s = read("settings", def);
    const out = Object.assign(def, s || {});
    out.skipModeIntro = Object.assign(
      { classic: false, arcade: false, strategy: false, coinUpgrade: false },
      (s && s.skipModeIntro && typeof s.skipModeIntro === "object") ? s.skipModeIntro : {}
    );
    return out;
  }

  function saveSettings(patch) {
    const cur = getSettings();
    const next = Object.assign(cur, patch || {});
    if (patch && patch.skipModeIntro && typeof patch.skipModeIntro === "object") {
      next.skipModeIntro = Object.assign({}, cur.skipModeIntro, patch.skipModeIntro);
    }
    write("settings", next);
    return next;
  }

  function getProgress() {
    return Object.assign(progressDefaults(), read("progress", progressDefaults()));
  }

  function saveProgress(mode, level, score) {
    const p = getProgress();
    if (!p[mode]) p[mode] = { bestLevel: 1, bestScore: 0 };
    p[mode].bestLevel = Math.max(p[mode].bestLevel || 1, level || 1);
    p[mode].bestScore = Math.max(p[mode].bestScore || 0, score || 0);
    write("progress", p);
    return p;
  }

  function getStats() {
    return Object.assign(statsDefaults(), read("stats", statsDefaults()));
  }

  function addStats(patch) {
    const s = getStats();
    for (const k of Object.keys(patch || {})) {
      s[k] = (s[k] || 0) + patch[k];
    }
    write("stats", s);
    return s;
  }

  function getHighScores() {
    const h = read("highscores", null);
    if (!h || !h.classic) {
      const seeded = seedScores();
      write("highscores", seeded);
      return seeded;
    }
    for (const mode of ["classic", "arcade", "strategy"]) {
      if (!Array.isArray(h[mode])) h[mode] = [];
      h[mode].sort((a, b) => b.score - a.score);
      h[mode] = h[mode].slice(0, 10);
    }
    return h;
  }

  function qualifies(mode, score) {
    const h = getHighScores();
    const list = h[mode] || [];
    return list.length < 10 || score > (list[list.length - 1]?.score || 0);
  }

  function addHighScore(mode, entry) {
    const h = getHighScores();
    if (!h[mode]) h[mode] = [];
    h[mode].push({
      name: String(entry.name || "Rocketeer").slice(0, 14),
      score: Math.max(0, Math.round(entry.score || 0)),
      level: Math.max(1, entry.level || 1),
      date: new Date().toISOString().slice(0, 10),
      mode,
    });
    h[mode].sort((a, b) => b.score - a.score);
    h[mode] = h[mode].slice(0, 10);
    h[mode].forEach((e, i) => { e.rank = i + 1; });
    write("highscores", h);
    return h;
  }

  function exportSave() {
    const data = {
      settings: getSettings(),
      progress: getProgress(),
      stats: getStats(),
      highscores: getHighScores(),
    };
    return {
      game_id: GAME_ID,
      version: RM.CONFIG.VERSION,
      timestamp: new Date().toISOString(),
      data,
    };
  }

  function importSave(json) {
    let env = json;
    if (typeof json === "string") {
      try { env = JSON.parse(json); } catch (e) { return { ok: false, message: "parse" }; }
    }
    if (!env || typeof env !== "object") return { ok: false, message: "schema" };
    if (env.game_id !== GAME_ID) return { ok: false, message: "game_id" };
    if (!env.data || typeof env.data !== "object") return { ok: false, message: "data" };

    const d = env.data;
    const allowed = ["settings", "progress", "stats", "highscores"];
    const staged = {};
    for (const k of allowed) {
      if (d[k] && typeof d[k] === "object") staged[k] = d[k];
    }
    if (!Object.keys(staged).length) return { ok: false, message: "empty" };

    // Validate high scores shape before mutating anything.
    if (staged.highscores) {
      for (const mode of ["classic", "arcade", "strategy"]) {
        if (staged.highscores[mode] && !Array.isArray(staged.highscores[mode])) {
          return { ok: false, message: "highscores" };
        }
      }
    }

    const backup = {};
    for (const k of allowed) backup[k] = read(k, k === "highscores" ? null : {});
    let ok = true;
    try {
      if (staged.settings) write("settings", Object.assign(settingsDefaults(), staged.settings));
      if (staged.progress) write("progress", Object.assign(progressDefaults(), staged.progress));
      if (staged.stats) write("stats", Object.assign(statsDefaults(), staged.stats));
      if (staged.highscores) {
        const merged = { classic: [], arcade: [], strategy: [] };
        for (const mode of Object.keys(merged)) {
          const list = Array.isArray(staged.highscores[mode]) ? staged.highscores[mode] : [];
          merged[mode] = list
            .filter((e) => e && typeof e.score === "number")
            .map((e, i) => ({
              name: String(e.name || "Rocketeer").slice(0, 14),
              score: Math.max(0, Math.round(e.score)),
              level: Math.max(1, e.level || 1),
              date: String(e.date || "").slice(0, 10),
              mode, rank: i + 1,
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 10);
        }
        write("highscores", merged);
      }
    } catch (e) {
      ok = false;
    }
    if (!ok) {
      for (const k of allowed) {
        if (backup[k] === null) rawRemove(k);
        else write(k, backup[k]);
      }
      return { ok: false, message: "write" };
    }
    return { ok: true };
  }

  function getSavedGame(mode) {
    const all = read("saved_games", {});
    const sg = all && all[mode];
    return sg && typeof sg === "object" && sg.grid ? sg : null;
  }

  function saveActiveGame(mode, snapshot) {
    const all = read("saved_games", {});
    if (!all || typeof all !== "object") return;
    if (snapshot) all[mode] = snapshot;
    else delete all[mode];
    write("saved_games", all);
  }

  function clearSavedGame(mode) {
    saveActiveGame(mode, null);
  }

  function resetAll() {
    for (const k of ["settings", "progress", "stats", "highscores", "saved_games"]) rawRemove(k);
    memory.clear();
  }

  function isPersistent() { return persistent; }

  RM.Storage = {
    getSettings, saveSettings, getProgress, saveProgress, getStats, addStats,
    getHighScores, addHighScore, qualifies, getSavedGame, saveActiveGame, clearSavedGame,
    exportSave, importSave, resetAll, isPersistent, read, write, clone,
  };
})();
