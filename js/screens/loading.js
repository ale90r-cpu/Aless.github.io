/**
 * PANTALLA DE CARGA INICIAL (~6 SEGUNDOS) ANTES DE ABRIR EL JUEGO
 */

import { LOADING_CONFIG } from '../config.js';

export function mountLoadingScreen(container, { onFinished }) {
  let destroyed = false;
  let rafId = null;

  const durationMs = LOADING_CONFIG.durationMs ?? 6000;

  const screen = document.createElement('section');
  screen.className = 'screen loading-screen';

  const lyricsHTML = (LOADING_CONFIG.lyricLines || [])
    .map((line) => `<p class="loading-lyric-line">${line}</p>`)
    .join('');

  screen.innerHTML = `
    <!-- Cabecera de carga animada -->
    <header class="loading-top">
      <div class="loading-status-pill">
        <span class="loading-spinner-star" aria-hidden="true">⭐</span>
        <span class="loading-status-text">${LOADING_CONFIG.loadingLabel || 'Cargando...'}</span>
        <span class="loading-pct" id="loading-pct">0%</span>
      </div>
      <div class="loading-bar-track" aria-hidden="true">
        <div class="loading-bar-fill" id="loading-bar-fill"></div>
      </div>
    </header>

    <!-- Tarjeta central con el mensaje personal y la estrofa -->
    <article class="loading-card">
      <div class="loading-card__sparkles" aria-hidden="true">✨ 🎄 ✨</div>

      <p class="loading-main-msg">
        ${LOADING_CONFIG.mainMessage}
      </p>

      <div class="loading-divider" aria-hidden="true">
        <span></span>
        <em>🎶</em>
        <span></span>
      </div>

      <blockquote class="loading-lyrics-box">
        ${lyricsHTML}
      </blockquote>
    </article>

    <!-- Pie de autoría con corazón latiendo -->
    <footer class="loading-footer">
      <div class="loading-credit-pill">
        <span>${LOADING_CONFIG.creditText}</span>
        <img
          class="loading-heart-icon"
          src="assets/images/ui/corazon_lleno.svg"
          alt="❤️"
        />
      </div>
    </footer>
  `;

  container.appendChild(screen);

  const barFill = screen.querySelector('#loading-bar-fill');
  const pctEl = screen.querySelector('#loading-pct');

  const startTime = performance.now();

  function tick(now) {
    if (destroyed) return;
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    const pct = Math.round(progress * 100);

    if (barFill) barFill.style.width = `${(progress * 100).toFixed(1)}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;

    if (progress < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      screen.classList.add('screen-exit');
      setTimeout(() => {
        if (!destroyed) onFinished?.();
      }, 320);
    }
  }

  rafId = requestAnimationFrame(tick);

  return {
    unmount() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      screen.remove();
    },
  };
}
