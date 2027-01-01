/* Dual-mode audio: Web Audio buffers over HTTP, HTMLAudio + synth fallback offline */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});

  const A = {
    ctx: null,
    master: null,
    musicGain: null,
    unlocked: false,
    fetchBlocked: false,
    buffers: new Map(),
    loading: new Map(),
    htmlCache: new Map(),
    musicBuffer: new Map(),
    musicSource: null,
    musicEl: null,
    musicKey: null,
    musicGen: 0,
    musicCache: new Map(),
    pendingMusic: null,
    musicVolume: 0.55,
    sfxVolume: 0.8,
    muted: false,
    active: 0,
    corePreloaded: false,
  };

  const CORE = ["fuseShort", "volley1", "volley2", "volley3", "volley4", "volley5", "rotate", "click", "launch", "fuse", "bomb", "coin1", "coin2", "coin5", "coin10", "gem", "gem1", "gem2", "gem3", "gem4", "tinkle", "ice2", "ting2", "ting4", "ting6", "ting8", "rocketBuy", "upgrade2", "voiceWelcome", "voiceClickTile", "voiceLaunchFireworks", "voiceLevelUp", "voiceGetReady"];

  function assetPaths(file) {
    return ["assets/audio/" + file, "../assets/audio/" + file, "./assets/audio/" + file];
  }

  function fileFor(id) {
    return (RM.CONFIG.SOUND_MAP && RM.CONFIG.SOUND_MAP[id]) || id;
  }

  A.disabled = false;

  A.init = function (settings) {
    if (A.disabled) { A.muted = true; return; }
    if (settings) {
      A.musicVolume = settings.music != null ? settings.music : A.musicVolume;
      A.sfxVolume = settings.sfx != null ? settings.sfx : A.sfxVolume;
      A.muted = !!settings.muted;
    }
    if (A._listenersAdded) return;
    A._listenersAdded = true;
    const unlock = () => { A.unlock(); };
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("touchstart", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true });
  };

  A.unlock = function () {
    if (A.disabled) return;
    try {
      if (!A.ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (Ctor) A.ctx = new Ctor();
      }
      if (A.ctx && A.ctx.state === "suspended") {
        const p = A.ctx.resume();
        if (p && p.catch) p.catch(() => {});
      }
      A.unlocked = true;
      if (!A.corePreloaded) {
        A.corePreloaded = true;
        preloadCore();
      }
      if (A.pendingMusic) {
        const k = A.pendingMusic;
        A.pendingMusic = null;
        A.playMusic(k);
      }
    } catch (e) { A.unlocked = true; }
  };

  function createGraph() {
    if (!A.ctx) return false;
    try {
      if (!A.master) {
        A.master = A.ctx.createGain();
        A.master.connect(A.ctx.destination);
        A.musicGain = A.ctx.createGain();
        A.musicGain.connect(A.master);
        applyGains();
      }
      return true;
    } catch (e) { return false; }
  }

  function applyGains() {
    try {
      if (A.master) A.master.gain.value = A.muted ? 0 : 1;
      if (A.musicGain) A.musicGain.gain.value = A.muted ? 0 : A.musicVolume;
      if (A.musicEl) A.musicEl.volume = A.muted ? 0 : A.musicVolume;
    } catch (e) {}
  }

  async function fetchBuffer(file) {
    if (A.fetchBlocked || !A.ctx) return null;
    if (A.buffers.has(file)) return A.buffers.get(file);
    if (A.loading.has(file)) return A.loading.get(file);
    const p = (async () => {
      for (const url of assetPaths(file)) {
        try {
          const res = await fetch(url, { cache: "force-cache" });
          if (!res.ok) continue;
          const data = await res.arrayBuffer();
          const buf = await new Promise((resolve, reject) => {
            try {
              const maybe = A.ctx.decodeAudioData(data, resolve, reject);
              if (maybe && maybe.catch) maybe.catch(reject);
            } catch (e) { reject(e); }
          });
          if (buf) {
            A.buffers.set(file, buf);
            return buf;
          }
        } catch (e) {
          // file:// or missing asset: stop trying network for this session.
          if (String(e && e.message || e).indexOf("fetch") >= 0) A.fetchBlocked = true;
        }
      }
      return null;
    })();
    A.loading.set(file, p);
    const out = await p;
    A.loading.delete(file);
    return out;
  }

  function preloadCore() {
    let i = 0;
    const run = async () => {
      while (i < CORE.length) {
        const id = CORE[i++];
        const file = "sfx/" + fileFor(id) + ".ogg";
        await fetchBuffer(file);
      }
    };
    for (let k = 0; k < 2; k++) run();
  }

  function htmlFor(file) {
    if (A.htmlCache.has(file)) return A.htmlCache.get(file);
    let el = null;
    try {
      el = new Audio();
      el.preload = "auto";
      el.src = assetPaths(file)[0];
      el.addEventListener("error", () => {
        try { el.src = assetPaths(file)[1]; } catch (e) {}
      }, { once: true });
    } catch (e) { el = null; }
    A.htmlCache.set(file, el);
    return el;
  }

  function playHtml(file, volume, rate, onFail) {
    try {
      const base = htmlFor(file);
      if (!base) { if (onFail) onFail(); return; }
      const el = new Audio(base.src);
      el.volume = Math.max(0, Math.min(1, volume));
      el.playbackRate = rate || 1;
      A.active++;
      let finished = false;
      const done = (failed) => {
        if (finished) return;
        finished = true;
        A.active = Math.max(0, A.active - 1);
        try { el.pause(); el.src = ""; } catch (e) {}
        if (failed && onFail) onFail();
      };
      el.addEventListener("ended", () => done(false), { once: true });
      el.addEventListener("error", () => done(true), { once: true });
      const p = el.play();
      if (p && p.catch) p.catch(() => done(true));
      setTimeout(() => done(false), 8000);
    } catch (e) { if (onFail) onFail(); }
  }

  function synth(kind, volume, rate) {
    if (!A.ctx) return;
    try {
      const t = A.ctx.currentTime;
      const o = A.ctx.createOscillator();
      const g = A.ctx.createGain();
      o.connect(g); g.connect(A.master || A.ctx.destination);
      let f0 = 660, f1 = 990, dur = 0.12, type = "triangle";
      if (kind === "click") { f0 = 520; f1 = 760; dur = 0.07; }
      else if (kind === "rotate") { f0 = 300; f1 = 210; dur = 0.08; type = "sine"; }
      else if (kind === "coin") { f0 = 880; f1 = 1500; dur = 0.16; }
      else if (kind === "launch") { f0 = 180; f1 = 720; dur = 0.42; type = "sawtooth"; }
      else if (kind === "bomb") { f0 = 90; f1 = 40; dur = 0.35; type = "square"; }
      else if (kind === "bad") { f0 = 220; f1 = 120; dur = 0.28; }
      o.type = type;
      o.frequency.setValueAtTime(f0 * (rate || 1), t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * (rate || 1)), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }

  A.play = function (id, opts) {
    if (A.disabled) return;
    const o = opts || {};
    const vol = (o.volume != null ? o.volume : 1) * A.sfxVolume;
    if (A.muted || vol <= 0) return;
    if (A.active > 10 && !o.force) return;
    const file = "sfx/" + fileFor(id) + ".ogg";
    const rate = o.rate || 1;

    const doHtml = () => {
      playHtml(file, vol, rate, () => {
        // The original purchase uses 0x26. Keep 0x27 as a web-only fallback.
        if (id === "upgrade2") {
          A.play("upgrade", o);
          return;
        }
        const synthKind = o.synth || id;
        const candidates = ["rotate", "click", "coin1", "coin5", "gem", "launch", "bomb", "ting"];
        if (candidates.indexOf(synthKind) >= 0 || candidates.indexOf(id) >= 0) {
          synth(synthKind === "coin5" ? "coin" : synthKind === "coin1" ? "coin" :
            synthKind === "gem" ? "coin" : synthKind === "ting" ? "click" : synthKind, vol, rate);
        }
      });
    };

    if (!A.ctx) { doHtml(); return; }
    if (A.buffers.has(file)) {
      try {
        const src = A.ctx.createBufferSource();
        src.buffer = A.buffers.get(file);
        src.playbackRate.value = rate;
        const g = A.ctx.createGain();
        g.gain.value = vol;
        let tail = g;
        if (A.ctx.createStereoPanner && o.pan != null) {
          const p = A.ctx.createStereoPanner();
          p.pan.value = Math.max(-1, Math.min(1, o.pan));
          g.connect(p); tail = p;
        }
        src.connect(g);
        tail.connect(A.master || A.ctx.destination);
        A.active++;
        src.onended = () => { A.active = Math.max(0, A.active - 1); };
        src.start(0);
        return;
      } catch (e) { /* fall through */ }
    }
    // Kick off a lazy load for next time, but play immediately via fallback.
    fetchBuffer(file);
    doHtml();
  };

  function stopCurrentMusic() {
    try {
      if (A.musicSource) {
        A.musicSource.stop(0);
        A.musicSource.disconnect();
      }
    } catch (e) {}
    A.musicSource = null;
    try {
      if (A.musicEl) {
        A.musicEl.pause();
        A.musicEl.src = "";
      }
    } catch (e) {}
    A.musicEl = null;
  }

  A.playMusic = function (key) {
    if (A.disabled) return;
    if (A.musicKey === key && (A.musicSource || A.musicEl)) return;
    const gen = ++A.musicGen;
    stopCurrentMusic();
    A.musicKey = key;
    if (!A.unlocked) { A.pendingMusic = key; return; }
    const rel = RM.CONFIG.MUSIC[key];
    if (!rel) return;
    const full = "music/" + rel.replace(/^.*\//, "");

    const useHtml = () => {
      if (A.musicGen !== gen) return;
      try {
        const el = new Audio();
        el.loop = true;
        el.preload = "auto";
        el.src = assetPaths(full)[0];
        el.volume = A.muted ? 0 : A.musicVolume;
        el.addEventListener("error", () => {
          try { el.src = assetPaths(full)[1]; } catch (e) {}
        }, { once: true });
        A.musicEl = el;
        const p = el.play();
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    };

    if (!A.ctx || A.fetchBlocked) { useHtml(); return; }
    (async () => {
      if (A.musicCache.has(full)) {
        const cached = A.musicCache.get(full);
        if (cached && A.musicGen === gen) startMusicBuffer(cached, gen, key);
        return;
      }
      for (const url of assetPaths(full)) {
        try {
          const res = await fetch(url, { cache: "force-cache" });
          if (!res.ok) continue;
          const data = await res.arrayBuffer();
          const buf = await new Promise((resolve, reject) => {
            try {
              const maybe = A.ctx.decodeAudioData(data, resolve, reject);
              if (maybe && maybe.catch) maybe.catch(reject);
            } catch (e) { reject(e); }
          });
          if (!buf) continue;
          A.musicCache.set(full, buf);
          if (A.musicGen === gen) startMusicBuffer(buf, gen, key);
          return;
        } catch (e) {
          A.fetchBlocked = true;
        }
      }
      useHtml();
    })();
  };

  function startMusicBuffer(buf, gen, key) {
    try {
      createGraph();
      if (A.musicGen !== gen || A.musicKey !== key) return;
      const src = A.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(A.musicGain || A.ctx.destination);
      src.start(0);
      A.musicSource = src;
      if (A.musicGain && A.ctx) A.musicGain.gain.cancelScheduledValues(A.ctx.currentTime);
      applyGains();
    } catch (e) { useHtmlFallback(); }
  }

  function useHtmlFallback() {
    // Last-resort loop, used only if the Web Audio graph cannot be built.
    try {
      const key = A.musicKey;
      const rel = key && RM.CONFIG.MUSIC[key];
      if (!rel) return;
      const full = "music/" + rel.replace(/^.*\//, "");
      const el = new Audio();
      el.loop = true;
      el.src = assetPaths(full)[0];
      el.volume = A.muted ? 0 : A.musicVolume;
      A.musicEl = el;
      const p = el.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }

  A.stopMusic = function () {
    A.musicGen++;
    stopCurrentMusic();
    A.musicKey = null;
  };

  // RocketMania.RWG FUN_00416e50(snd, 0, ·): fade the looping music out instead
  // of a hard cut at level clear. The music key is cleared so the next
  // playMusic() (next level start) begins fresh — in the original the BGM is
  // silent through the cinematic and the rank screen.
  A.fadeMusicOut = function (dur) {
    dur = dur > 0 ? dur : 1.0;
    const src = A.musicSource;
    const el = A.musicEl;
    A.musicKey = null;
    if (!src && !el) return;
    try {
      if (A.ctx && A.musicGain) {
        const now = A.ctx.currentTime;
        const g = A.musicGain.gain;
        const cur = A.muted ? 0 : A.musicVolume;
        g.cancelScheduledValues(now);
        g.setValueAtTime(cur, now);
        g.linearRampToValueAtTime(0.0001, now + dur);
        const gen = A.musicGen;
        setTimeout(() => {
          if (A.musicGen !== gen) return; // A new track already replaced it.
          if (A.musicSource === src) {
            try { src.stop(0); src.disconnect(); } catch (e) {}
            A.musicSource = null;
          }
          applyGains(); // Restore full gain for the next track.
        }, dur * 1000 + 60);
      } else if (el) {
        const start = A.muted ? 0 : A.musicVolume;
        const t0 = Date.now();
        const step = () => {
          if (A.musicEl !== el) return; // Replaced by a new track.
          const f = Math.max(0, 1 - (Date.now() - t0) / (dur * 1000));
          el.volume = start * f;
          if (f > 0) requestAnimationFrame(step);
          else {
            try { el.pause(); el.src = ""; } catch (e) {}
            if (A.musicEl === el) A.musicEl = null;
          }
        };
        requestAnimationFrame(step);
      }
    } catch (e) {}
  };

  A.setMusicVolume = function (v) {
    A.musicVolume = Math.max(0, Math.min(1, v));
    applyGains();
  };
  A.setSfxVolume = function (v) {
    A.sfxVolume = Math.max(0, Math.min(1, v));
  };
  A.setMuted = function (m) {
    A.muted = !!m;
    applyGains();
  };

  RM.Audio = A;
})();
