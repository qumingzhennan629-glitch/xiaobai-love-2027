(function (global) {
  'use strict';

  const PuppyLove = (global.PuppyLove = global.PuppyLove || {});

  const PALETTE = [
    '#FFD166',
    '#FF9AA2',
    '#FFB7B2',
    '#FFE599',
    '#FF8E72',
    '#FFF3B0',
    '#B5EAD7',
    '#F9C6D0'
  ];

  function playGentleChime(freq) {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      if (!PuppyLove._audioCtx) PuppyLove._audioCtx = new AudioCtx();
      const ctx = PuppyLove._audioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq || 523.25, now);
      osc.frequency.exponentialRampToValueAtTime((freq || 523.25) * 1.01, now + 0.35);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.68);
    } catch (_) {}
  }

  function playCelebrationMelody() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => playGentleChime(n), idx * 140);
    });
  }

  class FireworksController {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.rockets = [];
      this.running = false;
      this.rafId = null;
      this.autoTimer = null;
      this.resize = this.resize.bind(this);
      this.loop = this.loop.bind(this);
    }

    resize() {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.width = global.innerWidth;
      this.height = global.innerHeight;
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.canvas.style.width = this.width + 'px';
      this.canvas.style.height = this.height + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.particles = [];
      this.rockets = [];
      this.resize();
      global.addEventListener('resize', this.resize);

      this.burst(this.width * 0.5, this.height * 0.3, true);
      setTimeout(() => {
        if (this.running) this.burst(this.width * 0.28, this.height * 0.26, false);
      }, 280);
      setTimeout(() => {
        if (this.running) this.burst(this.width * 0.72, this.height * 0.28, false);
      }, 540);

      this.autoTimer = setInterval(() => {
        if (!this.running) return;
        this.launchRocket();
      }, 720);

      this.loop();
    }

    stop() {
      this.running = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.autoTimer) clearInterval(this.autoTimer);
      global.removeEventListener('resize', this.resize);
      this.particles = [];
      this.rockets = [];
    }

    launchRocket(targetX, targetY) {
      const x = targetX != null ? targetX : this.width * (0.18 + Math.random() * 0.64);
      const y = targetY != null ? targetY : this.height * (0.16 + Math.random() * 0.34);
      const startX = x + (Math.random() - 0.5) * 60;
      const startY = this.height + 10;
      const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      this.rockets.push({
        x: startX,
        y: startY,
        tx: x,
        ty: y,
        color,
        heart: Math.random() < 0.32,
        speed: 0.08 + Math.random() * 0.03
      });
    }

    burst(x, y, isHeart) {
      const mainColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const secondColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];

      if (isHeart) {
        const count = 46;
        for (let i = 0; i < count; i++) {
          const t = (Math.PI * 2 * i) / count;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const scale = 0.24 + Math.random() * 0.04;
          this.particles.push({
            x,
            y,
            vx: hx * scale,
            vy: hy * scale,
            alpha: 1,
            decay: 0.011 + Math.random() * 0.006,
            size: 2.8 + Math.random() * 1.6,
            color: i % 2 === 0 ? '#FF9AA2' : '#FFD166',
            gravity: 0.028,
            drag: 0.965
          });
        }
      } else {
        const count = 56;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.4 + Math.random() * 4.8;
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            decay: 0.012 + Math.random() * 0.01,
            size: 2.2 + Math.random() * 2.2,
            color: i % 3 === 0 ? secondColor : mainColor,
            gravity: 0.045,
            drag: 0.96
          });
        }
      }
    }

    loop() {
      if (!this.running) return;
      const ctx = this.ctx;
      ctx.fillStyle = 'rgba(26, 20, 35, 0.22)';
      ctx.fillRect(0, 0, this.width, this.height);

      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.x += (r.tx - r.x) * r.speed * 2.2;
        r.y += (r.ty - r.y) * r.speed * 2.2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = r.color;
        ctx.fill();

        if (Math.hypot(r.tx - r.x, r.ty - r.y) < 16) {
          this.burst(r.tx, r.ty, r.heart);
          this.rockets.splice(i, 1);
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          this.particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.restore();
      }

      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  PuppyLove.Fireworks = {
    FireworksController,
    playGentleChime,
    playCelebrationMelody
  };
})(window);
