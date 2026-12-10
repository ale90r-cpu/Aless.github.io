/**
 * PANTALLA DE INICIO — LA CARTA CON CLAVE ('25')
 */

import { SECRET_CODE } from '../config.js';
import { markIntroOpened } from '../state.js';
import { audio } from '../audio.js';
import { spawnBurstParticles } from '../ui.js';

// Coordenadas aproximadas (%) de los bombillos navideños dibujados en fondo_inicio.jpg
const GARLAND_BULBS = [
  { x: 3.5, y: 8.2, delay: 0.0 },
  { x: 10.0, y: 7.8, delay: 0.35 },
  { x: 16.5, y: 6.7, delay: 0.7 },
  { x: 22.8, y: 5.0, delay: 1.05 },
  { x: 28.2, y: 2.9, delay: 1.4 },
  { x: 71.8, y: 2.9, delay: 0.2 },
  { x: 77.2, y: 5.0, delay: 0.55 },
  { x: 83.5, y: 6.7, delay: 0.9 },
  { x: 90.0, y: 7.8, delay: 1.25 },
  { x: 96.5, y: 8.2, delay: 1.6 },
];

export function mountIntroScreen(container, { onUnlocked }) {
  let isOpening = false;
  const timers = [];

  const screen = document.createElement('section');
  screen.className = 'screen intro-screen';

  const bulbsHTML = GARLAND_BULBS.map(
    (b) =>
      `<span class="garland-bulb-glow" style="left:${b.x}%;top:${b.y}%;animation-delay:${b.delay}s"></span>`
  ).join('');

  screen.innerHTML = `
    <div class="intro-garland-lights" aria-hidden="true">${bulbsHTML}</div>

    <div class="intro-header" aria-hidden="true"></div>

    <div class="intro-envelope-stage" id="envelope-stage">
      <div class="intro-aura"></div>
      <div class="intro-rays" id="intro-rays"></div>

      <div class="envelope-wrapper" id="envelope-wrapper" title="Ingresa la clave abajo">
        <div class="envelope-shadow"></div>
        <img
          id="envelope-img"
          class="envelope-img"
          src="assets/images/inicio/sobre_cerrado.png"
          alt="Sobre navideño cerrado para Aless"
        />
        <div class="seal-sparkle" id="seal-sparkle"></div>
      </div>
    </div>

    <div class="intro-card" id="intro-card">
      <h1 class="intro-title">Para: Aless</h1>
      <p class="intro-subtitle">
        Ingresa la clave secreta para abrir
      </p>

      <form class="intro-form" id="intro-form" autocomplete="off">
        <input
          id="secret-input"
          class="intro-input"
          type="text"
          inputmode="numeric"
          placeholder="Clave..."
          aria-label="Clave secreta"
          maxlength="20"
        />
        <button type="submit" class="btn-sticker" id="btn-open-letter">
          Abrir carta
        </button>
      </form>
    </div>
  `;

  container.appendChild(screen);

  const form = screen.querySelector('#intro-form');
  const input = screen.querySelector('#secret-input');
  const envelopeWrapper = screen.querySelector('#envelope-wrapper');
  const envelopeStage = screen.querySelector('#envelope-stage');
  const envelopeImg = screen.querySelector('#envelope-img');
  const sealSparkle = screen.querySelector('#seal-sparkle');
  const introRays = screen.querySelector('#intro-rays');
  const introCard = screen.querySelector('#intro-card');

  // Tocar el sobre enfoca suavemente el campo de clave
  envelopeWrapper.addEventListener('click', () => {
    if (isOpening) return;
    audio.play('click');
    input.focus();
  });

  input.addEventListener('input', () => {
    input.classList.remove('input-error');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isOpening) return;

    const value = input.value.trim();

    if (value !== SECRET_CODE) {
      // Clave incorrecta: shake en sobre + limpiar campo
      audio.play('wrong');
      input.value = '';
      input.classList.add('input-error');

      envelopeWrapper.classList.remove('shake');
      introCard.classList.remove('shake');
      // Forzar reflow para reiniciar animación CSS
      void envelopeWrapper.offsetWidth;
      envelopeWrapper.classList.add('shake');
      introCard.classList.add('shake');

      timers.push(
        setTimeout(() => {
          envelopeWrapper.classList.remove('shake');
          introCard.classList.remove('shake');
        }, 560)
      );

      input.focus();
      return;
    }

    // ¡Clave correcta ('25')!
    isOpening = true;
    input.blur();
    audio.play('openLetter');
    markIntroOpened();

    envelopeWrapper.classList.remove('shake');
    envelopeWrapper.classList.add('is-opening');
    introRays.classList.add('rays-burst');

    // Desvanecer suavemente la tarjeta del input para dar protagonismo al sobre abriéndose
    introCard.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    introCard.style.opacity = '0';
    introCard.style.transform = 'translateY(16px) scale(0.96)';
    introCard.style.pointerEvents = 'none';

    // Cambiar al sobre abierto en el pico de la animación elástica
    timers.push(
      setTimeout(() => {
        envelopeImg.src = 'assets/images/inicio/sobre_abierto.png';
        envelopeImg.alt = 'Sobre navideño abierto con estrella dorada';
        if (sealSparkle) sealSparkle.style.display = 'none';

        spawnBurstParticles(envelopeStage, {
          xPercent: 50,
          yPercent: 45,
          count: 18,
          symbols: ['⭐', '✨', '🎄', '💛', '❄️'],
          spread: 145,
        });
      }, 210)
    );

    // Transición al Mapa
    timers.push(
      setTimeout(() => {
        onUnlocked?.();
      }, 1400)
    );
  });

  return {
    unmount() {
      timers.forEach((t) => clearTimeout(t));
      screen.remove();
    },
  };
}
