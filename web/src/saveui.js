/* HTML shell: toolbar, settings/help/about/easter/confirm/name modals, save I/O */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = RM.U;
  const S = {
    app: null,
    els: {},
    activeModal: null,
    confirmCb: null,
    nameCb: null,
    toastTimer: null,
    titleClicks: 0,
  };

  function $(id) { return document.getElementById(id); }
  function t(k, v) { return RM.I18N.t(k, v); }

  S.init = function (app) {
    S.app = app;
    const ids = [
      "langSelect", "langChips", "musicRange", "sfxRange", "musicValue", "sfxValue",
      "muteCheck", "fullscreenCheck", "statsBox", "btnExport", "btnImport", "btnReset",
      "btnEaster", "btnSound", "btnHelp", "btnSettings", "btnFullscreen", "brand",
      "settingsModal", "helpModal", "aboutModal", "easterModal", "confirmModal", "nameModal",
      "confirmText", "btnConfirmYes", "btnConfirmNo", "nameInput", "nameScore",
      "btnNameSubmit", "btnNameSkip", "fileInput", "toast", "rotateHint", "tutorialList",
      "bonusGrid", "hintRow", "helpGoal", "aboutCredits", "aboutMade", "aboutDisclaimer",
      "aboutSoundtrack", "easterBody", "dock", "frame",
    ];
    for (const id of ids) S.els[id] = $(id);

    buildLanguages();
    bind();
    S.syncLanguage();
    S.syncSound();
    S.refreshStats();
    S.updateRotateHint();
    S.updateDock();
  };

  function buildLanguages() {
    const sel = S.els.langSelect;
    const chips = S.els.langChips;
    sel.innerHTML = "";
    chips.innerHTML = "";
    for (const l of RM.I18N.LANGS) {
      const o = document.createElement("option");
      o.value = l.id;
      o.textContent = l.label;
      sel.appendChild(o);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.dataset.lang = l.id;
      b.textContent = l.label;
      b.addEventListener("click", () => {
        S.app.setLanguage(l.id);
        S.syncLanguage();
      });
      chips.appendChild(b);
    }
  }

  function bind() {
    const e = S.els;

    e.langSelect.addEventListener("change", () => {
      S.app.setLanguage(e.langSelect.value);
      S.syncLanguage();
    });
    e.btnSound.addEventListener("click", () => S.app.toggleMute());
    e.btnHelp.addEventListener("click", () => S.app.openHelp());
    e.btnSettings.addEventListener("click", () => S.app.openSettings());
    e.btnFullscreen.addEventListener("click", () => S.app.toggleFullscreen());
    e.brand.addEventListener("click", () => {
      S.titleClicks++;
      if (S.titleClicks >= 3) {
        S.titleClicks = 0;
        S.openEaster();
      } else {
        S.openAbout();
      }
    });

    document.querySelectorAll("[data-close]").forEach((b) => {
      b.addEventListener("click", () => S.closeModal(b.dataset.close));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (ev) => {
        if (ev.target === bd) S.closeModal(bd.id);
      });
    });

    e.musicRange.addEventListener("input", () => {
      const v = Number(e.musicRange.value) / 100;
      S.app.setVolume("music", v);
      S.syncVolumes();
    });
    e.sfxRange.addEventListener("input", () => {
      const v = Number(e.sfxRange.value) / 100;
      S.app.setVolume("sfx", v);
      S.syncVolumes();
    });
    e.muteCheck.addEventListener("change", () => {
      S.app.setMuted(e.muteCheck.checked);
      S.syncSound();
    });
    e.fullscreenCheck.addEventListener("change", () => S.app.toggleFullscreen());
    document.addEventListener("fullscreenchange", () => {
      e.fullscreenCheck.checked = !!document.fullscreenElement;
    });

    e.btnExport.addEventListener("click", () => {
      try {
        const env = RM.Storage.exportSave();
        const text = JSON.stringify(env, null, 2);
        const blob = new Blob([text], { type: "application/json" });
        U.downloadBlob(blob, "atb_rocket_mania_save_" + U.stamp() + ".json");
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(() => {});
          }
        } catch (err) {}
        S.toast(t("exportDone"), "good");
      } catch (err) { S.toast(t("importError"), "warn"); }
    });
    e.btnImport.addEventListener("click", () => {
      try { e.fileInput.value = ""; e.fileInput.click(); } catch (err) {}
    });
    e.fileInput.addEventListener("change", () => {
      const file = e.fileInput.files && e.fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        let res = { ok: false };
        try { res = RM.Storage.importSave(String(reader.result || "")); } catch (err) {}
        if (!res.ok) { S.toast(t("importError"), "warn"); return; }
        applyImportedSettings();
        S.refreshStats();
        S.syncLanguage();
        S.syncSound();
        if (S.app && S.app.ui) S.app.ui.highscoresCache = null;
        S.toast(t("importDone"), "good");
      };
      reader.onerror = () => S.toast(t("importError"), "warn");
      reader.readAsText(file);
    });
    e.btnReset.addEventListener("click", () => {
      S.confirm(t("resetConfirm"), () => {
        RM.Storage.resetAll();
        applyImportedSettings();
        S.refreshStats();
        S.syncLanguage();
        S.syncSound();
        if (S.app && S.app.ui) S.app.ui.highscoresCache = null;
        S.toast(t("resetDone"), "good");
      });
    });
    e.btnEaster.addEventListener("click", () => S.openAbout());

    e.btnConfirmYes.addEventListener("click", () => {
      const cb = S.confirmCb;
      S.confirmCb = null;
      S.closeModal("confirmModal");
      if (typeof cb === "function") cb();
    });
    e.btnConfirmNo.addEventListener("click", () => {
      S.confirmCb = null;
      S.closeModal("confirmModal");
    });

    e.btnNameSubmit.addEventListener("click", () => submitName());
    e.btnNameSkip.addEventListener("click", () => {
      const cb = S.nameCb;
      S.nameCb = null;
      S.closeModal("nameModal");
      if (typeof cb === "function") cb(null);
    });
    e.nameInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); submitName(); }
      if (ev.key === "Escape") { ev.preventDefault(); e.btnNameSkip.click(); }
    });

    const dock = S.els.dock;
    if (dock) {
      dock.addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-act]");
        if (!btn) return;
        const act = btn.dataset.act;
        if (act === "ccw" || act === "cw") {
          S.app.rotateDir = act === "ccw" ? -1 : 1;
          RM.Storage.saveSettings({ rotateDir: S.app.rotateDir });
          S.toast(t(act === "ccw" ? "rotateLeft" : "rotateRight"), "info");
          S.updateDock();
        } else if (act === "pause") {
          if (S.app.state === "playing") S.app.togglePause();
          else if (S.app.state === "paused") S.app.resume();
        } else if (act === "help") {
          S.app.openHelp();
        }
      });
    }

    window.addEventListener("resize", () => S.updateRotateHint());
    window.addEventListener("orientationchange", () => setTimeout(() => S.updateRotateHint(), 120));

    // Capture Escape so it closes a modal instead of pausing the game.
    window.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && S.activeModal) {
        ev.preventDefault();
        ev.stopPropagation();
        S.closeModal(S.activeModal);
      }
    }, true);
  }

  function applyImportedSettings() {
    const s = RM.Storage.getSettings();
    S.app.setLanguage(s.lang || RM.I18N.lang);
    RM.Audio.setMusicVolume(s.music);
    RM.Audio.setSfxVolume(s.sfx);
    RM.Audio.setMuted(!!s.muted);
    S.app.rotateDir = s.rotateDir === 1 ? 1 : -1;
  }

  function submitName() {
    const cb = S.nameCb;
    const val = String(S.els.nameInput.value || "").trim().slice(0, 14) || "Rocketeer";
    S.nameCb = null;
    S.closeModal("nameModal");
    if (typeof cb === "function") cb(val);
  }

  S.syncLanguage = function () {
    const lang = RM.I18N.lang;
    if (S.els.langSelect) S.els.langSelect.value = lang;
    if (S.els.langChips) {
      S.els.langChips.querySelectorAll(".chip").forEach((c) => {
        c.classList.toggle("active", c.dataset.lang === lang);
      });
    }
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key && !el.dataset.i18nDynamic) el.textContent = t(key);
    });
    try { document.documentElement.lang = lang; } catch (e) {}
    document.title = t("appTitle") + " · " + t("appSubtitle");
    S.refreshHelp();
    S.refreshAbout();
    S.refreshEaster();
    S.syncVolumes();
    S.syncSound();
    S.updateDock();
    S.updateRotateHint();
    if (S.els.btnHelp) S.els.btnHelp.title = t("menuHelp");
    if (S.els.btnSettings) S.els.btnSettings.title = t("settings");
    if (S.els.btnFullscreen) S.els.btnFullscreen.title = t("fullscreen");
    if (S.els.nameInput) {
      S.els.nameInput.placeholder = t("enterName");
    }
    if (S.els.btnNameSubmit) S.els.btnNameSubmit.textContent = t("submit");
    if (S.els.btnNameSkip) S.els.btnNameSkip.textContent = t("skip");
    if (S.els.btnConfirmYes) S.els.btnConfirmYes.textContent = t("yes");
    if (S.els.btnConfirmNo) S.els.btnConfirmNo.textContent = t("no");
    S.refreshStats();
  };

  S.syncVolumes = function () {
    const s = RM.Storage.getSettings();
    if (S.els.musicRange) S.els.musicRange.value = String(Math.round(s.music * 100));
    if (S.els.sfxRange) S.els.sfxRange.value = String(Math.round(s.sfx * 100));
    if (S.els.musicValue) S.els.musicValue.textContent = Math.round(s.music * 100) + "%";
    if (S.els.sfxValue) S.els.sfxValue.textContent = Math.round(s.sfx * 100) + "%";
    if (S.els.muteCheck) S.els.muteCheck.checked = !!s.muted;
    if (S.els.fullscreenCheck) S.els.fullscreenCheck.checked = !!document.fullscreenElement;
  };

  S.syncSound = function () {
    const s = RM.Storage.getSettings();
    if (!S.els.btnSound) return;
    S.els.btnSound.textContent = s.muted ? "🔇" : "🔊";
    S.els.btnSound.classList.toggle("muted", !!s.muted);
    S.els.btnSound.title = s.muted ? t("unmute") : t("mute");
    S.els.btnSound.setAttribute("aria-label", s.muted ? t("unmute") : t("mute"));
    if (S.els.muteCheck) S.els.muteCheck.checked = !!s.muted;
  };

  S.updateDock = function () {
    if (!S.els.dock) return;
    S.els.dock.querySelectorAll("[data-act]").forEach((b) => {
      if (b.dataset.act === "ccw") b.classList.toggle("active", S.app && S.app.rotateDir === -1);
      if (b.dataset.act === "cw") b.classList.toggle("active", S.app && S.app.rotateDir === 1);
    });
  };

  S.updateRotateHint = function () {
    if (!S.els.rotateHint) return;
    const portrait = window.innerHeight > window.innerWidth;
    const small = window.innerWidth <= 700;
    S.els.rotateHint.hidden = !(portrait && small);
  };

  S.refreshStats = function () {
    if (!S.els.statsBox) return;
    const stats = RM.Storage.getStats();
    const prog = RM.Storage.getProgress();
    const best = Math.max(
      (prog.classic && prog.classic.bestScore) || 0,
      (prog.arcade && prog.arcade.bestScore) || 0,
      (prog.strategy && prog.strategy.bestScore) || 0
    );
    const secs = stats.playTime || 0;
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const time = h > 0 ? h + "h " + m + "m" : m + "m " + (secs % 60) + "s";
    const rows = [
      [t("gamesPlayed"), stats.games || 0],
      [t("totalRockets"), stats.rockets || 0],
      [t("bestScore"), U.formatScore(best)],
      [t("playTime"), time],
    ];
    S.els.statsBox.innerHTML = rows.map(
      ([k, v]) => "<div><span>" + escapeHtml(k) + "</span><b>" + escapeHtml(String(v)) + "</b></div>"
    ).join("");
  };

  S.refreshHelp = function () {
    const app = S.app;
    if (!app) return;
    const mode = (app.state === "playing" || app.state === "paused") ? app.game.mode : app.pendingMode;
    const goalKey = mode === "arcade" ? "goalArcade" : mode === "strategy" ? "goalStrategy" : "goalClassic";
    if (S.els.helpGoal) S.els.helpGoal.textContent = t(goalKey);
    if (S.els.tutorialList) {
      S.els.tutorialList.innerHTML = "";
      for (let i = 1; i <= 6; i++) {
        const li = document.createElement("li");
        li.textContent = t("tutorial" + i);
        S.els.tutorialList.appendChild(li);
      }
    }
    if (S.els.bonusGrid) {
      const bonus = [
        ["bonusCoin", "💰"], ["bonusGem", "💎"], ["bonusBomb", "💣"],
        ["bonusClock", "⏱"], ["bonusMatch", "🔥"],
      ];
      S.els.bonusGrid.innerHTML = bonus.map(
        ([k, icon]) => {
          const full = t(k);
          const parts = full.split(/[:：]/);
          const name = (parts[0] || full).trim();
          const desc = parts.length > 1 ? parts.slice(1).join(":").trim() : "";
          return '<div class="bonus-card"><b>' + icon + " " + escapeHtml(name) + "</b>" +
            escapeHtml(desc || full) + "</div>";
        }
      ).join("");
    }
    if (S.els.hintRow) {
      S.els.hintRow.innerHTML = ["rotateHint", "rightClickHint", "dragHint", "pauseHint"].map(
        (k) => '<span class="hint-pill">' + escapeHtml(t(k)) + "</span>"
      ).join("");
    }
  };

  S.refreshAbout = function () {
    if (S.els.aboutCredits) S.els.aboutCredits.textContent = t("creditsTitle");
    if (S.els.aboutMade) S.els.aboutMade.textContent = t("madeWith") + " · " + t("webPort");
    if (S.els.aboutDisclaimer) S.els.aboutDisclaimer.textContent = t("disclaimer");
    if (S.els.aboutSoundtrack) S.els.aboutSoundtrack.textContent = t("soundTrack") + " · " + t("poweredBy");
  };

  S.refreshEaster = function () {
    if (S.els.easterBody) S.els.easterBody.textContent = t("easterEggBody");
  };

  S.openSettings = function () {
    S.refreshStats();
    S.syncVolumes();
    S.syncLanguage();
    S.showModal("settingsModal");
  };
  S.openHelp = function () {
    S.refreshHelp();
    S.showModal("helpModal");
  };
  S.openAbout = function () {
    S.refreshAbout();
    S.showModal("aboutModal");
  };
  S.openEaster = function () {
    S.refreshEaster();
    S.showModal("easterModal");
  };

  S.showModal = function (id) {
    const el = $(id);
    if (!el) return;
    el.hidden = false;
    S.modalStack = S.modalStack || [];
    if (S.modalStack.indexOf(id) < 0) S.modalStack.push(id);
    S.activeModal = id;
    try { document.body.classList.add("modal-open"); } catch (e) {}
    const focusable = el.querySelector("button, a, input, select");
    if (focusable) {
      setTimeout(() => { try { focusable.focus({ preventScroll: true }); } catch (e) {} }, 30);
    }
  };

  S.closeModal = function (id) {
    const el = $(id);
    if (!el) return;
    el.hidden = true;
    S.modalStack = (S.modalStack || []).filter((x) => x !== id);
    S.activeModal = S.modalStack.length ? S.modalStack[S.modalStack.length - 1] : null;
    if (!S.activeModal) {
      try { document.body.classList.remove("modal-open"); } catch (e) {}
      if (S.app && S.app.onModalClosed) S.app.onModalClosed();
    }
  };

  S.confirm = function (text, cb) {
    S.confirmCb = cb;
    if (S.els.confirmText) S.els.confirmText.textContent = text;
    if (S.els.btnConfirmYes) S.els.btnConfirmYes.textContent = t("yes");
    if (S.els.btnConfirmNo) S.els.btnConfirmNo.textContent = t("no");
    S.showModal("confirmModal");
  };

  S.promptName = function (result, cb) {
    S.nameCb = cb;
    const s = RM.Storage.getSettings();
    if (S.els.nameInput) {
      S.els.nameInput.value = s.playerName || "Rocketeer";
      S.els.nameInput.placeholder = t("enterName");
    }
    if (S.els.nameScore) {
      S.els.nameScore.textContent = t("finalScore") + ": " + U.formatScore(result.score) + "  ·  " + t("rank") + ": " + t(result.rankKey || "rankNovice");
    }
    if (S.els.btnNameSubmit) S.els.btnNameSubmit.textContent = t("submit");
    if (S.els.btnNameSkip) S.els.btnNameSkip.textContent = t("skip");
    S.showModal("nameModal");
    setTimeout(() => {
      try { S.els.nameInput.focus(); S.els.nameInput.select(); } catch (e) {}
    }, 50);
  };

  S.toast = function (text, kind) {
    const el = S.els.toast;
    if (!el) return;
    el.textContent = text;
    el.className = "toast show" + (kind ? " " + kind : "");
    el.hidden = false;
    if (S.toastTimer) clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => { el.hidden = true; }, 250);
    }, 2800);
  };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  RM.Shell = S;
})();
