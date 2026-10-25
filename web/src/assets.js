/* Image asset loader with dual-path resolution + graceful failures */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});

  function pathCandidates(folder, file) {
    return [
      "assets/" + folder + "/" + file,
      "../assets/" + folder + "/" + file,
      "./assets/" + folder + "/" + file,
      "images/" + file,
    ];
  }

  class AssetManager {
    constructor() {
      this.images = {};
      this.failed = [];
      this.total = 0;
      this.loaded = 0;
      this.ready = false;
    }

    loadImage(name) {
      if (this.images[name]) return Promise.resolve(this.images[name]);
      return new Promise((resolve) => {
        const img = new Image();
        const paths = pathCandidates("images", name + ".png");
        let attempt = 0;
        let settled = false;
        const finish = (ok) => {
          if (settled) return;
          settled = true;
          if (!ok) this.failed.push(name);
          this.images[name] = img;
          this.loaded++;
          resolve(img);
        };
        img.onload = () => {
          if (img.naturalWidth > 0) finish(true);
          else next();
        };
        img.onerror = next;
        function next() {
          attempt++;
          if (attempt >= paths.length) { finish(false); return; }
          try { img.src = paths[attempt]; } catch (e) { finish(false); }
        }
        try { img.src = paths[0]; } catch (e) { finish(false); }
      });
    }

    async loadAll(names, onProgress) {
      this.total = names.length;
      const queue = names.slice();
      const worker = async () => {
        while (queue.length) {
          const name = queue.shift();
          await this.loadImage(name);
          if (onProgress) {
            try { onProgress(this.loaded, this.total); } catch (e) {}
          }
        }
      };
      const workers = [];
      for (let i = 0; i < 6; i++) workers.push(worker());
      await Promise.all(workers);
      this.ready = true;
      return this.images;
    }

    get(name) { return this.images[name] || null; }
  }

  function makePlaceholder(w, h, draw) {
    try {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const x = c.getContext("2d");
      draw(x, w, h);
      return c;
    } catch (e) { return null; }
  }

  RM.Assets = new AssetManager();

  // A few procedural placeholders guarantee a rich first frame even if a file
  // is still decoding or unavailable.
  RM.Assets.fallbacks = {
    tile: makePlaceholder(42, 42, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#2f6b4f"); g.addColorStop(1, "#1d4a37");
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.strokeStyle = "rgba(0,0,0,.28)"; x.strokeRect(0.5, 0.5, w - 1, h - 1);
    }),
    sky: makePlaceholder(640, 480, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#0b1730"); g.addColorStop(0.6, "#1b2f4d"); g.addColorStop(1, "#582c2c");
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        x.fillStyle = "rgba(255,245,210," + (0.2 + Math.random() * 0.6) + ")";
        x.fillRect(Math.random() * w, Math.random() * h * 0.65, 1.5, 1.5);
      }
    }),
    menu: makePlaceholder(640, 480, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#274e7b"); g.addColorStop(0.55, "#7c7a86"); g.addColorStop(1, "#2a2a22");
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }),
  };
})();
