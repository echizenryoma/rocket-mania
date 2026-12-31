/* Particles, fireworks, floating score text and screen shake */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const U = RM.U;

  class FX {
    constructor() {
      this.particles = [];
      this.texts = [];
      this.bursts = [];
      this.rockets = [];
      this.shakeTime = 0;
      this.shakePower = 0;
      this.time = 0;
      this.maxParticles = 520;
    }

    reset() {
      this.particles.length = 0;
      this.texts.length = 0;
      this.bursts.length = 0;
      this.rockets.length = 0;
      this.shakeTime = 0;
      this.shakePower = 0;
    }

    shake(power, time) {
      this.shakePower = Math.max(this.shakePower, power || 4);
      this.shakeTime = Math.max(this.shakeTime, time || 0.25);
    }

    spark(x, y, color, count, speed, opts) {
      const o = opts || {};
      const n = count || 8;
      for (let i = 0; i < n; i++) {
        if (this.particles.length >= this.maxParticles) break;
        const a = o.angle != null ? o.angle + U.rand(-0.7, 0.7) : U.rand(0, Math.PI * 2);
        const v = U.rand(20, speed || 120);
        this.particles.push({
          kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0),
          life: U.rand(0.35, 0.9), max: 1, size: U.rand(1.4, 3.2), color,
          gravity: o.gravity != null ? o.gravity : 180, drag: 0.97,
        });
      }
    }

    smoke(x, y, color, count) {
      for (let i = 0; i < (count || 3); i++) {
        if (this.particles.length >= this.maxParticles) break;
        this.particles.push({
          kind: "smoke", x: x + U.rand(-8, 8), y: y + U.rand(-8, 8),
          vx: U.rand(-14, 14), vy: U.rand(-30, -8), life: U.rand(0.5, 1.1),
          max: 1, size: U.rand(6, 14), color: color || "rgba(220,220,210,0.35)",
          gravity: -8, drag: 0.95,
        });
      }
    }

    star(x, y, color) {
      if (this.particles.length >= this.maxParticles) return;
      this.particles.push({
        kind: "star", x, y, vx: U.rand(-40, 40), vy: U.rand(-60, -10),
        life: U.rand(0.4, 0.8), max: 1, size: U.rand(4, 8), color,
        gravity: 90, drag: 0.98,
      });
    }

    floating(x, y, str, color, size, delay) {
      this.texts.push({
        x, y, str: String(str), color: color || "#ffd24a", size: size || 16,
        life: 1.15, max: 1.15, delay: delay || 0,
      });
    }

    explosion(x, y, scale, color) {
      this.bursts.push({
        x, y, t: 0, dur: 0.55, scale: scale || 1, color: color || "#ffb347",
        kind: "explosion",
      });
      this.shake(3.5 * (scale || 1), 0.25);
    }

    firework(x, y, scale, variant) {
      this.bursts.push({
        x, y, t: 0, dur: 0.9, scale: scale || 1, color: "#fff",
        kind: variant ? "rotate" : "nova",
      });
      this.shake(2, 0.18);
    }

    launchRocket(fromX, fromY, size, sprite, angle, onApex) {
      // Exact flight path from RocketMania.RWG 0x425a80:
      // lerp (x, y) -> (x + 200, y - 200) at 0.015/tick @ 100 Hz (~0.667s).
      this.rockets.push({
        sx: fromX, sy: fromY,
        tx: fromX + 200, ty: fromY - 200,
        x: fromX, y: fromY,
        size: size || 64, sprite, t: 0, progress: 0,
        speed: 1.5, // 0x3f8eb851eb851eb8 = 0.015 per 100 Hz tick
        onApex, fired: false, trail: 0,
      });
    }

    update(dt) {
      this.time += dt;
      if (this.shakeTime > 0) this.shakeTime -= dt;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vy += (p.gravity || 0) * dt;
        p.vx *= p.drag || 0.98;
        p.vy *= p.drag || 0.98;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        if (t.delay > 0) { t.delay -= dt; continue; }
        t.life -= dt;
        t.y -= 26 * dt;
        if (t.life <= 0) this.texts.splice(i, 1);
      }
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.t += dt;
        if (b.t >= b.dur) this.bursts.splice(i, 1);
      }
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.t += dt;
        r.progress += r.speed * dt;
        const p = Math.min(1, r.progress);
        r.x = r.sx + (r.tx - r.sx) * p;
        r.y = r.sy + (r.ty - r.sy) * p;
        r.trail += dt;
        if (r.trail > 0.018) {
          r.trail = 0;
          // 0x425a80 + video1.mkv fire_01..02: blazing explosion.png fireball plume behind rocket
          const ex = r.x - r.size * 0.36, ey = r.y + r.size * 0.38;
          if (this.particles.length < this.maxParticles) {
            this.particles.push({
              kind: "fireball", x: ex + U.rand(-3, 3), y: ey + U.rand(-3, 3),
              vx: U.rand(-35, -10), vy: U.rand(15, 45),
              life: U.rand(0.28, 0.46), max: 0.46, size: U.rand(0.85, 1.15),
              gravity: 0, drag: 0.96,
            });
          }
          this.spark(ex, ey, "#ffc46b", 1, 45, { angle: Math.PI * 0.72, gravity: 40, up: 0 });
        }
        if (r.progress >= 1) {
          if (!r.fired) {
            r.fired = true;
            if (r.onApex) { try { r.onApex(); } catch (e) {} }
          }
          this.rockets.splice(i, 1);
        }
      }
    }

    drawRockets(ctx) {
      for (const r of this.rockets) {
        const sprite = r.sprite;
        if (U.isImgValid(sprite)) {
          ctx.save();
          ctx.translate(r.x, r.y);
          // rocket01..10.png are already oriented diagonally along the flight vector
          ctx.globalAlpha = Math.max(0, Math.min(1, 1.4 - r.t * 0.4));
          U.drawImageSafe(ctx, sprite, -r.size / 2, -r.size / 2, r.size, r.size);
          ctx.restore();
        } else {
          ctx.save();
          ctx.fillStyle = "#ffb347";
          U.roundRect(ctx, r.x - 4, r.y - 12, 8, 24, 4);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    draw(ctx, assets) {
      const t = this.time;
      for (const p of this.particles) {
        const a = Math.max(0, p.life / p.max);
        ctx.save();
        ctx.globalAlpha = a;
        if (p.kind === "spark") {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.6 + a * 0.6), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "fireball") {
          const expImg = assets && assets.get("explosion");
          const frame = Math.max(0, Math.min(14, 14 - Math.floor(a * 14)));
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.min(1, a * 1.4);
          if (U.isImgValid(expImg)) {
            const s = p.size || 1;
            const dw = 45 * s, dh = 91 * s;
            U.drawFrameSafe(ctx, expImg, frame * 45, 0, 45, 91,
              p.x - dw * 0.5, p.y - dh * 0.5, dw, dh);
          } else {
            ctx.fillStyle = "#ffae38";
            ctx.beginPath(); ctx.arc(p.x, p.y, 12 * (p.size || 1), 0, Math.PI * 2); ctx.fill();
          }
        } else if (p.kind === "smoke") {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.4 - a * 0.5), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "star") {
          ctx.translate(p.x, p.y);
          ctx.rotate(t * 4);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-p.size / 2, -1, p.size, 2);
            ctx.fillRect(-1, -p.size / 2, 2, p.size);
          }
        }
        ctx.restore();
      }

      for (const b of this.bursts) {
        const k = Math.min(1, b.t / b.dur);
        const idx = Math.min(8, Math.floor(k * 9));
        const img = b.kind === "nova" ? assets.get("fireworksnova1_glow")
          : b.kind === "rotate" ? assets.get("fireworksrotate1_glow")
            : assets.get("explosion-strip_glow");
        if (U.isImgValid(img)) {
          const fw = 128, fh = 128;
          const sx = b.kind === "explosion" ? idx * 128 : idx * 128;
          const size = b.scale * (b.kind === "explosion" ? 100 : 170);
          ctx.save();
          ctx.globalAlpha = 1 - Math.max(0, k - 0.65) / 0.35 * 0.8;
          ctx.globalCompositeOperation = "lighter";
          U.drawFrameSafe(ctx, img, sx, 0, fw, fh, b.x - size / 2, b.y - size / 2, size, size);
          ctx.restore();
        } else {
          const r = 10 + k * 46 * b.scale;
          ctx.save();
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
      this.drawRockets(ctx);

      for (const tx of this.texts) {
        if (tx.delay > 0) continue;
        const a = Math.max(0, tx.life / tx.max);
        ctx.save();
        ctx.globalAlpha = Math.min(1, a * 1.8);
        // Engine floating text (0x424370 -> FUN_00429ed0) uses DomoAregato14Bold
        // (tintable). Scale by size/14 to keep the port's emphasis hierarchy;
        // the dark outline is approximated with a 1px drop shadow (BF has no stroke).
        U.text(ctx, tx.str, tx.x, tx.y, {
          bf: "DomoAregato14Bold",
          align: "center", color: tx.color, scale: tx.size / 14,
          shadow: "rgba(30,12,4,.9)", shadowX: 1, shadowY: 1,
        });
        ctx.restore();
      }
    }

    offset() {
      if (this.shakeTime <= 0) return { x: 0, y: 0 };
      const k = this.shakePower * Math.min(1, this.shakeTime * 6);
      return { x: U.rand(-k, k), y: U.rand(-k, k) };
    }
  }

  RM.FX = FX;
})();
