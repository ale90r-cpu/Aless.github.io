/**
 * UI GLOBAL COMPARTIDA: NIEVE ANIMADA, MODALES, MARIONETA DE ALESS Y PARTÍCULAS
 */

import { audio } from './audio.js';

/* ==========================================================================
   1. NIEVE MULTICAPA EN CANVAS (3 PLANOS DE PROFUNDIDAD FLUIDOS)
   ========================================================================== */

export function initSnow(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;

  const flakes = [];
  const FLAKE_COUNT = 58;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createFlake(randomY = true) {
    const layer = Math.random(); // profundidad 0..1
    return {
      x: Math.random() * (width || 390),
      y: randomY ? Math.random() * (height || 844) : -12,
      r: 1.6 + layer * 3.4,
      speedY: 18 + layer * 36,
      driftAmp: 10 + layer * 20,
      driftFreq: 0.7 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + layer * 0.5,
    };
  }

  resize();
  for (let i = 0; i < FLAKE_COUNT; i++) {
    flakes.push(createFlake(true));
  }

  window.addEventListener('resize', resize);

  let lastTime = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.speedY * dt;
      f.phase += f.driftFreq * dt;
      const drawX = f.x + Math.sin(f.phase) * f.driftAmp;

      if (f.y > height + 12) {
        f.x = Math.random() * width;
        f.y = -10;
      }

      ctx.beginPath();
      ctx.arc(drawX, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(2)})`;
      ctx.fill();
    }

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
  };
}

/* ==========================================================================
   2. MARIONETA ARTICULADA DE ALESS (3 CAPAS VIVAS + SOMBRA REACTIVA)
   ========================================================================== */

export function createAlessPuppet(initialMode = 'is-idle') {
  const el = document.createElement('div');
  el.className = `aless-puppet ${initialMode}`;
  el.innerHTML = `
    <div class="aless-puppet__shadow"></div>
    <div class="aless-puppet__inner">
      <div class="aless-puppet__head-wrap">
        <img
          class="aless-puppet__head"
          src="assets/images/personajes/aless_cara.png"
          alt="Aless"
        />
      </div>
      <img
        class="aless-puppet__body"
        src="assets/images/personajes/aless_cuerpo_base.png"
        alt=""
      />
      <img
        class="aless-puppet__hat"
        src="assets/images/personajes/gorro_navidad.png"
        alt=""
      />
    </div>
  `;
  return el;
}

export function setAlessPuppetMode(puppetEl, mode) {
  if (!puppetEl) return;
  puppetEl.classList.remove('is-idle', 'is-walking', 'is-celebrating');
  if (mode) puppetEl.classList.add(mode);
}

/* ==========================================================================
   3. PARTÍCULAS FESTIVAS (ESTRELLAS, CRISTALES DE HIELO, CORAZONES)
   ========================================================================== */

export function spawnBurstParticles(
  parent,
  {
    xPercent = 50,
    yPercent = 50,
    count = 14,
    symbols = ['✨', '⭐', '❄️', '💛'],
    spread = 115,
  } = {}
) {
  if (!parent) return;

  for (let i = 0; i < count; i++) {
    const span = document.createElement('span');
    span.className = 'burst-particle';
    span.textContent = symbols[i % symbols.length];

    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const dist = spread * (0.45 + Math.random() * 0.65);
    const tx = Math.cos(angle) * dist;
    const ty = Math.sin(angle) * dist - 14;
    const rot = (Math.random() - 0.5) * 160;

    span.style.left = `${xPercent}%`;
    span.style.top = `${yPercent}%`;
    span.style.setProperty('--tx', `${tx.toFixed(1)}px`);
    span.style.setProperty('--ty', `${ty.toFixed(1)}px`);
    span.style.setProperty('--rot', `${rot.toFixed(0)}deg`);

    parent.appendChild(span);
    setTimeout(() => span.remove(), 1000);
  }
}

/* ==========================================================================
   4. SISTEMA DE MODALES CONSISTENTES (REGLAS GLOBALES DEL GDD)
   ========================================================================== */

const modalRoot = () => document.getElementById('modal-root');

export function closeModal() {
  const root = modalRoot();
  if (!root) return;
  root.classList.add('hidden');
  root.innerHTML = '';
}

export function showStartModal({ levelNumber, title, icon = '🎄', text, onStart, onBackToMap }) {
  const root = modalRoot();
  if (!root) return;

  root.innerHTML = `
    <div class="modal-card">
      <div class="modal-badge">Nivel ${levelNumber}</div>
      <div class="modal-icon">${icon}</div>
      <h2 class="modal-title">${title}</h2>
      <p class="modal-text">${text}</p>
      <div class="modal-actions">
        <button type="button" class="btn-sticker btn-green" data-action="start">
          ¡Empezar!
        </button>
        ${
          onBackToMap
            ? `<button type="button" class="btn-sticker btn-secondary" data-action="map">
                 Volver al mapa
               </button>`
            : ''
        }
      </div>
    </div>
  `;

  root.classList.remove('hidden');

  root.querySelector('[data-action="start"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
    onStart?.();
  });

  root.querySelector('[data-action="map"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
    onBackToMap?.();
  });
}

export function showWinModal({ title = '¡Nivel completado!', text, onBackToMap }) {
  const root = modalRoot();
  if (!root) return;

  audio.play('win');

  root.innerHTML = `
    <div class="modal-card">
      <div class="modal-badge badge-win">¡Victoria!</div>
      <div class="modal-icon">🌟</div>
      <h2 class="modal-title">${title}</h2>
      <p class="modal-text">${text}</p>
      <div class="modal-actions">
        <button type="button" class="btn-sticker btn-gold" data-action="map">
          Volver al mapa
        </button>
      </div>
    </div>
  `;

  root.classList.remove('hidden');
  spawnBurstParticles(root.querySelector('.modal-card'), {
    count: 16,
    symbols: ['🌟', '✨', '🎄', '💛'],
    spread: 130,
  });

  root.querySelector('[data-action="map"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
    onBackToMap?.();
  });
}

export function showLoseModal({
  title = '¡Inténtalo de nuevo!',
  text,
  onRetry,
  onBackToMap,
}) {
  const root = modalRoot();
  if (!root) return;

  audio.play('lose');

  root.innerHTML = `
    <div class="modal-card">
      <div class="modal-badge badge-lose">¡Uy, casi!</div>
      <div class="modal-icon">❄️</div>
      <h2 class="modal-title">${title}</h2>
      <p class="modal-text">${text}</p>
      <div class="modal-actions">
        <button type="button" class="btn-sticker" data-action="retry">
          Reiniciar
        </button>
        <button type="button" class="btn-sticker btn-secondary" data-action="map">
          Volver al mapa
        </button>
      </div>
    </div>
  `;

  root.classList.remove('hidden');

  root.querySelector('[data-action="retry"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
    onRetry?.();
  });

  root.querySelector('[data-action="map"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
    onBackToMap?.();
  });
}

export function showDebugModal({ onUnlockAll, onTestWalk, onReset }) {
  const root = modalRoot();
  if (!root) return;

  root.innerHTML = `
    <div class="modal-card">
      <div class="modal-badge">Modo Prueba (?debug=1)</div>
      <h2 class="modal-title">Herramientas de Desarrollo</h2>
      <p class="modal-text">Usa estas opciones para probar rápidamente pantallas y animaciones.</p>
      <div class="modal-actions">
        <button type="button" class="btn-sticker btn-green" data-action="unlock">
          Desbloquear los 7 nodos
        </button>
        <button type="button" class="btn-sticker btn-gold" data-action="walk">
          Probar descongelado + caminata
        </button>
        <button type="button" class="btn-sticker" data-action="reset">
          Reiniciar progreso desde cero
        </button>
        <button type="button" class="btn-sticker btn-secondary" data-action="close">
          Cerrar
        </button>
      </div>
    </div>
  `;

  root.classList.remove('hidden');

  root.querySelector('[data-action="unlock"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
    onUnlockAll?.();
  });

  root.querySelector('[data-action="walk"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
    onTestWalk?.();
  });

  root.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
    onReset?.();
  });

  root.querySelector('[data-action="close"]')?.addEventListener('click', () => {
    audio.play('click');
    closeModal();
  });
}

/* ==========================================================================
   5. HUD DE CORAZONES Y PRECARGA DE IMÁGENES
   ========================================================================== */

export function renderHeartsHTML(current, max = 3) {
  let html = '<div class="hearts-row" aria-label="Vidas restantes">';
  for (let i = 0; i < max; i++) {
    const full = i < current;
    const src = full
      ? 'assets/images/ui/corazon_lleno.svg'
      : 'assets/images/ui/corazon_vacio.svg';
    html += `<img class="heart-icon" src="${src}" alt="${full ? 'Vida' : 'Vida perdida'}" />`;
  }
  html += '</div>';
  return html;
}

export function preloadImages(paths = []) {
  return Promise.all(
    paths.map(
      (src) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        })
    )
  );
}
