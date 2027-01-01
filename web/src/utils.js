/* Shared helpers */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = {};

  U.isImgValid = function (img) {
    return !!(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
  };

  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
  U.easeInOutCubic = function (t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
  U.easeOutBack = function (t) {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  };
  U.easeOutElastic = function (t) {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
  };

  U.rand = function (a, b) { return a + Math.random() * (b - a); };
  U.randInt = function (a, b) { return Math.floor(U.rand(a, b + 1)); };
  U.choice = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  U.shuffle = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  U.weighted = function (list) {
    let total = 0;
    for (const [, w] of list) total += w;
    let r = Math.random() * total;
    for (const [k, w] of list) {
      r -= w;
      if (r <= 0) return k;
    }
    return list[list.length - 1][0];
  };
  U.deepClone = function (o) {
    try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; }
  };

  U.formatScore = function (n) {
    const v = Math.max(0, Math.round(n || 0));
    try { return v.toLocaleString("en-US"); } catch (e) { return String(v); }
  };
  U.formatTime = function (s) {
    s = Math.max(0, s);
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  };

  U.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  U.drawImageSafe = function (ctx, img, x, y, w, h) {
    if (!U.isImgValid(img)) return false;
    try {
      if (w === undefined) ctx.drawImage(img, x, y);
      else ctx.drawImage(img, x, y, w, h);
      return true;
    } catch (e) { return false; }
  };

  U.drawFrameSafe = function (ctx, img, sx, sy, sw, sh, dx, dy, dw, dh) {
    if (!U.isImgValid(img)) return false;
    try {
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
      return true;
    } catch (e) { return false; }
  };

  U.coverImage = function (ctx, img, x, y, w, h) {
    if (!U.isImgValid(img)) return false;
    const ir = img.naturalWidth / img.naturalHeight;
    const r = w / h;
    let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
    if (ir > r) { sw = img.naturalHeight * r; sx = (img.naturalWidth - sw) / 2; }
    else { sh = img.naturalWidth / r; sy = (img.naturalHeight - sh) / 2; }
    try {
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
      return true;
    } catch (e) { return false; }
  };

  U.text = function (ctx, str, x, y, opt) {
    const o = opt || {};
    // Bitmap-font path: render with the original Sexy::Font atlas (pixel-perfect).
    if (o.bf && RM.BF) {
      RM.BF.draw(ctx, o.bf, str, x, y, {
        align: o.align,
        color: o.color || o.fill || "#ffffff",
        shadow: o.shadow,
        shadowX: o.shadowX,
        shadowY: o.shadowY,
        scale: o.scale,
        alpha: o.alpha,
        spacing: o.spacing,
      });
      return;
    }
    ctx.save();
    ctx.font = o.font || "16px Georgia, serif";
    ctx.textAlign = o.align || "left";
    ctx.textBaseline = o.baseline || "alphabetic";
    if (o.shadow) {
      ctx.fillStyle = o.shadow;
      ctx.fillText(str, x + (o.shadowX || 2), y + (o.shadowY || 2));
    }
    if (o.stroke) {
      ctx.lineWidth = o.strokeWidth || 3;
      ctx.strokeStyle = o.stroke;
      ctx.lineJoin = "round";
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.fill || "#fff";
    ctx.fillText(str, x, y);
    ctx.restore();
  };

  U.wrapText = function (ctx, str, maxWidth, opt) {
    const o = opt || {};
    const useBF = o.bf && RM.BF;
    const measure = (s) => (useBF ? RM.BF.measure(o.bf, s) : ctx.measureText(s).width);
    const words = String(str).split(/\s+/);
    const lines = [];
    let line = "";
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (measure(test) > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  U.paragraph = function (ctx, str, x, y, maxWidth, lineHeight, opt) {
    const o = Object.assign({ font: "16px Georgia, serif", fill: "#f6e7c1" }, opt || {});
    ctx.save();
    if (!o.bf) ctx.font = o.font;
    const lines = U.wrapText(ctx, str, maxWidth, o);
    for (let i = 0; i < lines.length; i++) {
      U.text(ctx, lines[i], x, y + i * lineHeight, o);
    }
    ctx.restore();
    return lines.length * lineHeight;
  };

  U.hit = function (px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  };

  U.rankIndex = function (score) {
    const ranks = RM.CONFIG.RANKS;
    let idx = 0;
    for (let i = 0; i < ranks.length; i++) {
      if (score >= ranks[i].t) idx = i;
    }
    return idx;
  };
  U.rankKey = function (score) {
    const c = RM.CONFIG;
    return c.RANKS[U.rankIndex(score)].key;
  };
  U.nextRank = function (score) {
    const ranks = RM.CONFIG.RANKS;
    for (let i = 0; i < ranks.length; i++) {
      if (score < ranks[i].t) return ranks[i];
    }
    return null;
  };

  U.now = function () { return performance.now(); };

  U.downloadBlob = function (blob, filename) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { URL.revokeObjectURL(url); } catch (e) {}
        a.remove();
      }, 800);
    } catch (e) {}
  };

  U.stamp = function () {
    const d = new Date();
    const p = (n) => (n < 10 ? "0" : "") + n;
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "_" +
      p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  };

  U.query = function (name) {
    try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; }
  };

  U.pointerPos = function (canvas, ev, W, H) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (W / rect.width),
      y: (ev.clientY - rect.top) * (H / rect.height),
    };
  };

  U.safe = function (fn, fallback) {
    try { return fn(); } catch (e) { return fallback; }
  };

  RM.U = U;
})();
