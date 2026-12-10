/**
 * NODO FINAL — LA CARTA FINAL PARA ALESS
 */

import { FINAL_LETTER, STAGE_VIEWBOX } from '../config.js';
import { audio } from '../audio.js';
import { spawnBurstParticles } from '../ui.js';

// Coordenadas exactas de las 7 luces de la guirnalda en assets/images/final/fondo_final.svg
const FINAL_GARLAND_LIGHTS = [
  { x: 90, y: 74, delay: 0.0 },
  { x: 210, y: 90, delay: 0.3 },
  { x: 330, y: 78, delay: 0.6 },
  { x: 450, y: 54, delay: 0.9 },
  { x: 570, y: 78, delay: 1.2 },
  { x: 690, y: 90, delay: 1.5 },
  { x: 810, y: 74, delay: 1.8 },
];

export function mountFinalScreen(container, { onBackToMap }) {
  const screen = document.createElement('section');
  screen.className = 'screen final-screen';

  const lightsHTML = FINAL_GARLAND_LIGHTS.map((l) => {
    const xPct = ((l.x / STAGE_VIEWBOX.width) * 100).toFixed(2);
    const yPct = ((l.y / STAGE_VIEWBOX.height) * 100).toFixed(2);
    return `<span class="garland-bulb-glow" style="left:${xPct}%;top:${yPct}%;animation-delay:${l.delay}s"></span>`;
  }).join('');

  const paragraphsHTML = FINAL_LETTER.paragraphs
    .map((p) => `<p class="final-letter-paragraph">${p}</p>`)
    .join('');

  const photoHTML = FINAL_LETTER.photoSrc
    ? `
      <div class="final-polaroid-wrap">
        <img
          class="final-polaroid"
          src="${FINAL_LETTER.photoSrc}"
          alt="${FINAL_LETTER.photoAlt || 'Nuestro recuerdo'}"
        />
      </div>
    `
    : '';

  screen.innerHTML = `
    <div class="final-lights-layer" aria-hidden="true">${lightsHTML}</div>

    <article class="final-letter-shell" id="final-letter-shell">
      <img
        class="final-letter-bg"
        src="assets/images/final/papel_carta_final.svg"
        alt=""
      />

      <div class="final-letter-scroll">
        ${photoHTML}
        ${FINAL_LETTER.dateLabel ? `<p class="final-letter-date">${FINAL_LETTER.dateLabel}</p>` : ''}
        <h1 class="final-letter-heading">${FINAL_LETTER.heading}</h1>
        ${paragraphsHTML}
        <p class="final-letter-signature">${FINAL_LETTER.signature}</p>
      </div>
    </article>

    <div class="final-actions">
      <button type="button" class="btn-sticker btn-gold" id="btn-final-back">
        Volver al mapa
      </button>
    </div>
  `;

  container.appendChild(screen);

  // Sonido festivo y destellos al abrir la carta final
  audio.play('openLetter');
  const burstTimer = setTimeout(() => {
    spawnBurstParticles(screen, {
      xPercent: 50,
      yPercent: 26,
      count: 18,
      symbols: ['✨', '💛', '⭐', '🎄', '❤️'],
      spread: 150,
    });
  }, 220);

  screen.querySelector('#btn-final-back')?.addEventListener('click', () => {
    audio.play('click');
    onBackToMap?.();
  });

  return {
    unmount() {
      clearTimeout(burstTimer);
      screen.remove();
    },
  };
}
