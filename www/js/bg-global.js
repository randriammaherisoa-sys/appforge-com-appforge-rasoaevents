/* ============================================================
   RASOA EVENTS — FOND ANIMÉ GLOBAL
   Fichier : js/bg-global.js
   À charger sur TOUTES les pages (avant les autres scripts)
   ============================================================ */
(function () {
  'use strict';

  function injectBackground() {
    if (document.querySelector('.rasoa-bg')) return;

    const bg = document.createElement('div');
    bg.className = 'rasoa-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = `
      <div class="rasoa-bg__grid"></div>
      <div class="rasoa-bg__glow rasoa-bg__glow--1"></div>
      <div class="rasoa-bg__glow rasoa-bg__glow--2"></div>
      <div class="rasoa-bg__glow rasoa-bg__glow--3"></div>
      <canvas class="rasoa-bg__particles" id="rasoaParticles"></canvas>
    `;
    document.body.insertBefore(bg, document.body.firstChild);
    document.body.classList.add('rasoa-has-bg');
  }

  function initParticles() {
    const canvas = document.getElementById('rasoaParticles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w, h, particles = [];

    const resize = () => {
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const COUNT = window.innerWidth < 700 ? 20 : 45;
    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.6 + 0.4,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        a: Math.random() * 0.5 + 0.15
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(196, 181, 253, ${p.a})`;
        ctx.fill();
      }
      requestAnimationFrame(draw);
    };
    draw();
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectBackground();
    initParticles();
  });
})();