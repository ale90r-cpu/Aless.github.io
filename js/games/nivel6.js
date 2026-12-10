/**
 * NIVEL 6 — ¿ALESS O ALE? (TARJETAS DESLIZABLES ESTILO TINDER + BOTONES TÁCTILES)
 * Reglas GDD:
 * - Deslizar tarjeta a la izquierda = Aless | derecha = Ale.
 * - Dos botones táctiles debajo (Aless / Ale) como alternativa accesible al gesto.
 * - 3 vidas (corazones). Si falla: pierde 1 vida, feedback de error y la tarjeta vuelve al centro.
 * - Victoria: completar correctamente las 7 tarjetas en orden.
 */

import { LEVEL6_CARDS, STAGE_VIEWBOX } from '../config.js';
import { navigateTo } from '../app.js';
import { preloadImages, renderHeartsHTML, spawnBurstParticles } from '../ui.js';

const SWIPE_THRESHOLD_PX = 76;

const L6_GARLAND_LIGHTS = [
  { x: 90, y: 78, delay: 0.0 },
  { x: 210, y: 95, delay: 0.3 },
  { x: 330, y: 84, delay: 0.6 },
  { x: 450, y: 64, delay: 0.9 },
  { x: 570, y: 84, delay: 1.2 },
  { x: 690, y: 95, delay: 1.5 },
  { x: 810, y: 78, delay: 1.8 },
];

export default {
  id: 6,
  title: '¿Aless o Ale?',

  mount(container, { onWin, onLose, audio }) {
    let started = false;
    let finished = false;
    let lockedInput = false;
    const timers = [];

    const maxLives = 3;
    let lives = 3;
    let cardIndex = 0;

    preloadImages([
      'assets/images/nivel6/fondo_nivel6.svg',
      'assets/images/nivel6/marco_tarjeta.svg',
      'assets/images/nivel6/sticker_aless.png',
      'assets/images/nivel6/sticker_yo.png',
    ]);

    const root = document.createElement('div');
    root.className = 'l6-root';

    const lightsHTML = L6_GARLAND_LIGHTS.map((l) => {
      const xPct = ((l.x / STAGE_VIEWBOX.width) * 100).toFixed(2);
      const yPct = ((l.y / STAGE_VIEWBOX.height) * 100).toFixed(2);
      return `<span class="garland-bulb-glow" style="left:${xPct}%;top:${yPct}%;animation-delay:${l.delay}s"></span>`;
    }).join('');

    root.innerHTML = `
      <div class="final-lights-layer" aria-hidden="true">${lightsHTML}</div>

      <div class="game-hud">
        <button type="button" class="hud-back-btn" id="l6-btn-back" aria-label="Volver al mapa">
          ←
        </button>
        <div style="display:flex;align-items:center;gap:7px;">
          <div class="hud-stat-pill">
            💝 <span id="l6-progress-text">1/${LEVEL6_CARDS.length}</span>
          </div>
          <div class="hud-stat-pill" id="l6-hearts-pill">
            ${renderHeartsHTML(lives, maxLives)}
          </div>
        </div>
      </div>

      <!-- Área central de la pila de tarjetas -->
      <div class="l6-deck-area" id="l6-deck-area">
        <div class="l6-card-backstack" id="l6-backstack" aria-hidden="true">
          <img src="assets/images/nivel6/marco_tarjeta.svg" alt="" />
        </div>
        <div id="l6-active-slot" style="width:100%;height:100%;position:relative;"></div>
      </div>

      <!-- Botones táctiles alternativos al swipe -->
      <div class="l6-buttons-row">
        <button type="button" class="l6-choice-btn btn-aless" id="l6-btn-aless">
          <img src="assets/images/nivel6/sticker_aless.png" alt="" />
          <span>Aless</span>
        </button>
        <button type="button" class="l6-choice-btn btn-yo" id="l6-btn-yo">
          <span>Ale</span>
          <img src="assets/images/nivel6/sticker_yo.png" alt="" />
        </button>
      </div>
    `;

    container.appendChild(root);

    const progressText = root.querySelector('#l6-progress-text');
    const heartsPill = root.querySelector('#l6-hearts-pill');
    const backstackEl = root.querySelector('#l6-backstack');
    const activeSlot = root.querySelector('#l6-active-slot');
    const deckArea = root.querySelector('#l6-deck-area');

    root.querySelector('#l6-btn-back')?.addEventListener('click', () => {
      audio.play('click');
      navigateTo('map');
    });

    root.querySelector('#l6-btn-aless')?.addEventListener('click', () => {
      if (!started || finished || lockedInput) return;
      triggerChoice('aless', true);
    });

    root.querySelector('#l6-btn-yo')?.addEventListener('click', () => {
      if (!started || finished || lockedInput) return;
      triggerChoice('ale', true);
    });

    const onKeyDown = (e) => {
      if (!started || finished || lockedInput) return;
      if (e.key === 'ArrowLeft') triggerChoice('aless', true);
      if (e.key === 'ArrowRight') triggerChoice('ale', true);
    };
    window.addEventListener('keydown', onKeyDown);

    // Estado del gesto de arrastre sobre la tarjeta activa
    let activeCardEl = null;
    let stampAlessEl = null;
    let stampYoEl = null;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragDX = 0;
    let dragDY = 0;

    renderCurrentCard();

    /* ----------------------------------------------------------------------
       RENDERIZADO Y GESTOS DE SWIPE DE LA TARJETA ACTIVA
       ---------------------------------------------------------------------- */

    function renderCurrentCard() {
      const cardData = LEVEL6_CARDS[cardIndex];
      if (!cardData) return;

      if (progressText) {
        progressText.textContent = `${cardIndex + 1}/${LEVEL6_CARDS.length}`;
      }

      // Si es la última tarjeta, ocultar la carta trasera de la pila
      if (backstackEl) {
        backstackEl.style.opacity = cardIndex >= LEVEL6_CARDS.length - 1 ? '0' : '0.72';
      }

      activeSlot.innerHTML = '';

      const cardEl = document.createElement('div');
      cardEl.className = 'l6-card';
      cardEl.innerHTML = `
        <img
          class="l6-card__frame"
          src="assets/images/nivel6/marco_tarjeta.svg"
          alt=""
        />

        <div class="l6-choice-stamp stamp-aless" id="l6-stamp-aless">
          <img src="assets/images/nivel6/sticker_aless.png" alt="Aless" />
          <span>¡Aless!</span>
        </div>

        <div class="l6-choice-stamp stamp-yo" id="l6-stamp-yo">
          <img src="assets/images/nivel6/sticker_yo.png" alt="Ale" />
          <span>¡Ale!</span>
        </div>

        <div class="l6-card__body">
          <span class="l6-card__counter">Tarjeta ${cardIndex + 1} de ${LEVEL6_CARDS.length}</span>
          <h2 class="l6-card__question">${cardData.question}</h2>
          <div class="l6-card__dirs">
            <span>← Aless</span>
            <span>Ale →</span>
          </div>
        </div>
      `;

      activeSlot.appendChild(cardEl);
      activeCardEl = cardEl;
      stampAlessEl = cardEl.querySelector('#l6-stamp-aless');
      stampYoEl = cardEl.querySelector('#l6-stamp-yo');

      cardEl.addEventListener('pointerdown', onCardPointerDown);
    }

    function onCardPointerDown(e) {
      if (!started || finished || lockedInput || !activeCardEl) return;
      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragDX = 0;
      dragDY = 0;

      activeCardEl.classList.remove('shake');
      activeCardEl.style.transition = 'none';
      try {
        activeCardEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignorar si es evento sintético sin pointerId válido
      }
    }

    const onWindowPointerMove = (e) => {
      if (!dragging || !activeCardEl || lockedInput || finished) return;
      dragDX = e.clientX - dragStartX;
      dragDY = e.clientY - dragStartY;

      const rot = dragDX * 0.065;
      activeCardEl.style.transform = `translate(${dragDX.toFixed(1)}px, ${(dragDY * 0.22).toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`;

      updateStampsForDelta(dragDX);
    };

    const onWindowPointerUp = () => {
      if (!dragging || !activeCardEl) return;
      dragging = false;

      if (dragDX <= -SWIPE_THRESHOLD_PX) {
        triggerChoice('aless', false);
      } else if (dragDX >= SWIPE_THRESHOLD_PX) {
        triggerChoice('ale', false);
      } else {
        snapCardBackToCenter(false);
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);

    function updateStampsForDelta(dx) {
      if (!stampAlessEl || !stampYoEl) return;
      if (dx < -10) {
        const ratio = Math.min(1, (-dx - 10) / 62);
        stampAlessEl.style.opacity = ratio.toFixed(2);
        stampAlessEl.style.transform = `rotate(-12deg) scale(${(0.82 + ratio * 0.26).toFixed(2)})`;
        stampYoEl.style.opacity = '0';
      } else if (dx > 10) {
        const ratio = Math.min(1, (dx - 10) / 62);
        stampYoEl.style.opacity = ratio.toFixed(2);
        stampYoEl.style.transform = `rotate(12deg) scale(${(0.82 + ratio * 0.26).toFixed(2)})`;
        stampAlessEl.style.opacity = '0';
      } else {
        stampAlessEl.style.opacity = '0';
        stampYoEl.style.opacity = '0';
      }
    }

    function snapCardBackToCenter(withErrorShake = false) {
      if (!activeCardEl) return;
      if (stampAlessEl) stampAlessEl.style.opacity = '0';
      if (stampYoEl) stampYoEl.style.opacity = '0';

      activeCardEl.style.transition = 'transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1)';
      activeCardEl.style.transform = 'translate(0px, 0px) rotate(0deg)';

      if (withErrorShake) {
        timers.push(
          setTimeout(() => {
            if (!activeCardEl) return;
            activeCardEl.style.transition = '';
            activeCardEl.classList.remove('shake');
            void activeCardEl.offsetWidth;
            activeCardEl.classList.add('shake');
          }, 160)
        );
      }
    }

    /* ----------------------------------------------------------------------
       VALIDACIÓN DE RESPUESTA ('aless' vs 'yo')
       ---------------------------------------------------------------------- */

    function triggerChoice(choice, fromButton = false) {
      if (lockedInput || finished || !activeCardEl) return;
      const cardData = LEVEL6_CARDS[cardIndex];
      if (!cardData) return;

      lockedInput = true;
      const dir = choice === 'aless' ? -1 : 1;

      if (fromButton) {
        // Mostrar brevemente el sello correspondiente antes de animar
        updateStampsForDelta(dir * 90);
      }

      if (choice === cardData.answer) {
        // ¡Respuesta correcta! La tarjeta sale volando hacia el lado elegido
        audio.play('correct');

        activeCardEl.style.transition =
          'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.32s ease';
        activeCardEl.style.transform = `translate(${dir * 420}px, -24px) rotate(${dir * 24}deg)`;
        activeCardEl.style.opacity = '0';

        spawnBurstParticles(deckArea, {
          xPercent: choice === 'aless' ? 28 : 72,
          yPercent: 45,
          count: 12,
          symbols: ['💝', '✨', '❤️', '⭐'],
          spread: 110,
        });

        if (cardIndex >= LEVEL6_CARDS.length - 1) {
          // ¡Completó las 7 tarjetas!
          finished = true;
          timers.push(setTimeout(() => onWin(), 440));
          return;
        }

        timers.push(
          setTimeout(() => {
            if (finished) return;
            cardIndex += 1;
            renderCurrentCard();
            lockedInput = false;
          }, 330)
        );
      } else {
        // Respuesta incorrecta: pierde 1 corazón y la tarjeta vuelve al centro
        lives = Math.max(0, lives - 1);
        audio.play('wrong');

        if (heartsPill) {
          heartsPill.innerHTML = renderHeartsHTML(lives, maxLives);
          const allHearts = heartsPill.querySelectorAll('.heart-icon');
          allHearts[lives]?.classList.add('heart-lost');
        }

        snapCardBackToCenter(true);

        if (lives <= 0) {
          finished = true;
          timers.push(setTimeout(() => onLose(), 620));
          return;
        }

        timers.push(
          setTimeout(() => {
            if (!finished) lockedInput = false;
          }, 520)
        );
      }
    }

    return {
      start() {
        started = true;
      },

      unmount() {
        finished = true;
        timers.forEach((t) => clearTimeout(t));
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('pointermove', onWindowPointerMove);
        window.removeEventListener('pointerup', onWindowPointerUp);
        window.removeEventListener('pointercancel', onWindowPointerUp);
        root.remove();
      },
    };
  },
};
