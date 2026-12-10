/**
 * NIVEL 3 — MEMORIA DE MOMENTOS (MEMORIA VISUAL 3x4)
 * Reglas GDD:
 * - Tablero 3x4 (12 cartas = 6 parejas con fotos reales memoria_1..memoria_6).
 * - Cuenta regresiva de 60 segundos (inicia al cerrar el modal de bienvenida).
 * - Giro 3D; si no coinciden, se voltean tras ~0.7 s bloqueando nuevos toques.
 * - Victoria: descubrir las 6 parejas antes de 0s | Derrota: llegar a 0s (al reiniciar se barajan de nuevo).
 */

import { STAGE_VIEWBOX } from '../config.js';
import { navigateTo } from '../app.js';
import { spawnBurstParticles, preloadImages } from '../ui.js';

const TOTAL_PAIRS = 6;
const TIME_LIMIT_SECONDS = 60;
const MISMATCH_PAUSE_MS = 700;

const PHOTO_SOURCES = [
  'assets/images/nivel3/memoria_1.png',
  'assets/images/nivel3/memoria_2.png',
  'assets/images/nivel3/memoria_3.png',
  'assets/images/nivel3/memoria_4.png',
  'assets/images/nivel3/memoria_5.png',
  'assets/images/nivel3/memoria_6.png',
];

const CARD_BACK_SRC = 'assets/images/nivel3/carta_dorso.svg';

// Bombillos superiores de fondo_nivel3.svg
const L3_GARLAND_BULBS = [
  { x: 95, y: 82, delay: 0.0 },
  { x: 215, y: 96, delay: 0.3 },
  { x: 335, y: 84, delay: 0.6 },
  { x: 450, y: 64, delay: 0.9 },
  { x: 565, y: 84, delay: 1.2 },
  { x: 685, y: 96, delay: 1.5 },
  { x: 805, y: 82, delay: 1.8 },
];

export default {
  id: 3,
  title: 'Memoria de Momentos',

  mount(container, { onWin, onLose, audio }) {
    let started = false;
    let finished = false;
    let lockBoard = false;

    let firstPick = null;
    let matchedPairs = 0;
    let secondsLeft = TIME_LIMIT_SECONDS;
    let countdownInterval = null;
    const timers = [];

    // Precargar las 6 fotos y el dorso
    preloadImages([CARD_BACK_SRC, ...PHOTO_SOURCES]);

    // Crear y barajar el mazo de 12 cartas (Fisher-Yates)
    const deck = createShuffledDeck();

    const root = document.createElement('div');
    root.className = 'l3-root';

    const lightsHTML = L3_GARLAND_BULBS.map((l) => {
      const xPct = ((l.x / STAGE_VIEWBOX.width) * 100).toFixed(2);
      const yPct = ((l.y / STAGE_VIEWBOX.height) * 100).toFixed(2);
      return `<span class="garland-bulb-glow" style="left:${xPct}%;top:${yPct}%;animation-delay:${l.delay}s"></span>`;
    }).join('');

    root.innerHTML = `
      <div class="final-lights-layer" aria-hidden="true">${lightsHTML}</div>

      <div class="game-hud">
        <button type="button" class="hud-back-btn" id="l3-btn-back" aria-label="Volver al mapa">
          ←
        </button>
        <div style="display:flex;align-items:center;gap:7px;">
          <div class="hud-stat-pill" id="l3-pairs-pill">
            📸 <span id="l3-pairs-text">0/${TOTAL_PAIRS}</span>
          </div>
          <div class="hud-stat-pill" id="l3-timer-pill">
            ⏱️ <span id="l3-timer-text">${TIME_LIMIT_SECONDS}s</span>
          </div>
        </div>
      </div>

      <div class="l3-grid" id="l3-grid" role="grid" aria-label="Tablero de memoria"></div>
    `;

    container.appendChild(root);

    const gridEl = root.querySelector('#l3-grid');
    const pairsTextEl = root.querySelector('#l3-pairs-text');
    const timerTextEl = root.querySelector('#l3-timer-text');
    const timerPillEl = root.querySelector('#l3-timer-pill');

    root.querySelector('#l3-btn-back')?.addEventListener('click', () => {
      audio.play('click');
      navigateTo('map');
    });

    // Renderizar las 12 cartas con reparto escalonado
    const cardStateList = deck.map((cardData, index) => {
      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.className = 'l3-card';
      cardBtn.style.animationDelay = `${(index * 0.032).toFixed(3)}s`;
      cardBtn.setAttribute('aria-label', `Carta ${index + 1}`);

      cardBtn.innerHTML = `
        <div class="l3-card__inner">
          <div class="l3-card__face l3-card__back">
            <img src="${CARD_BACK_SRC}" alt="Dorso navideño" />
          </div>
          <div class="l3-card__face l3-card__front">
            <img src="${cardData.src}" alt="Recuerdo ${cardData.pairId + 1}" />
          </div>
        </div>
      `;

      const cardObj = {
        index,
        pairId: cardData.pairId,
        el: cardBtn,
        flipped: false,
        matched: false,
      };

      cardBtn.addEventListener('click', () => handleCardTap(cardObj));
      gridEl.appendChild(cardBtn);
      return cardObj;
    });

    function handleCardTap(card) {
      if (!started || finished || lockBoard || card.flipped || card.matched) return;

      card.flipped = true;
      card.el.classList.add('is-flipped');
      audio.play('flip');

      if (!firstPick) {
        firstPick = card;
        return;
      }

      const secondPick = card;
      const prevPick = firstPick;
      firstPick = null;

      if (prevPick.pairId === secondPick.pairId) {
        // ¡Pareja encontrada!
        prevPick.matched = true;
        secondPick.matched = true;
        prevPick.el.classList.add('is-matched');
        secondPick.el.classList.add('is-matched');

        matchedPairs += 1;
        if (pairsTextEl) pairsTextEl.textContent = `${matchedPairs}/${TOTAL_PAIRS}`;
        audio.play('match');

        emitCardParticles(prevPick.el);
        emitCardParticles(secondPick.el);

        if (matchedPairs >= TOTAL_PAIRS) {
          finished = true;
          stopTimer();
          timers.push(setTimeout(() => onWin(), 560));
        }
      } else {
        // No coinciden: bloquear nuevos toques ~0.7 s y voltear de nuevo
        lockBoard = true;
        timers.push(
          setTimeout(() => {
            if (finished) return;
            prevPick.flipped = false;
            secondPick.flipped = false;
            prevPick.el.classList.remove('is-flipped');
            secondPick.el.classList.remove('is-flipped');
            lockBoard = false;
          }, MISMATCH_PAUSE_MS)
        );
      }
    }

    function emitCardParticles(cardEl) {
      const rootRect = root.getBoundingClientRect();
      const cardRect = cardEl.getBoundingClientRect();
      if (!rootRect.width || !rootRect.height) return;

      const xPct = ((cardRect.left + cardRect.width / 2 - rootRect.left) / rootRect.width) * 100;
      const yPct = ((cardRect.top + cardRect.height / 2 - rootRect.top) / rootRect.height) * 100;

      spawnBurstParticles(root, {
        xPercent: xPct,
        yPercent: yPct,
        count: 8,
        symbols: ['✨', '❤️', '⭐', '🎄'],
        spread: 65,
      });
    }

    function startTimer() {
      stopTimer();
      countdownInterval = setInterval(() => {
        if (!started || finished) return;
        secondsLeft = Math.max(0, secondsLeft - 1);

        if (timerTextEl) timerTextEl.textContent = `${secondsLeft}s`;

        if (secondsLeft <= 10 && secondsLeft > 0) {
          timerPillEl?.classList.add('is-danger');
          audio.play('click');
        }

        if (secondsLeft <= 0) {
          finished = true;
          lockBoard = true;
          stopTimer();
          timers.push(setTimeout(() => onLose(), 320));
        }
      }, 1000);
    }

    function stopTimer() {
      if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
      }
    }

    return {
      start() {
        if (finished) return;
        started = true;
        startTimer();
      },

      unmount() {
        finished = true;
        stopTimer();
        timers.forEach((t) => clearTimeout(t));
        // Limpiar referencias
        cardStateList.length = 0;
        root.remove();
      },
    };
  },
};

function createShuffledDeck() {
  const cards = [];
  PHOTO_SOURCES.forEach((src, pairId) => {
    cards.push({ pairId, src });
    cards.push({ pairId, src });
  });

  // Fisher-Yates shuffle
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
