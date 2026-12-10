/**
 * NIVEL 2 — EL PUENTE DE NIEVE (TRIVIA PERSONAL DE 6 TRAMOS)
 * Reglas GDD:
 * - 6 preguntas personales con opciones en orden fijo A-B-C (sin mezclar).
 * - 3 vidas (corazones).
 * - Acierto: feedback positivo y Aless salta al siguiente tramo del puente (y cruza a la meta tras la 6.ª).
 * - Error: pierde 1 corazón, opción fallada queda marcada/deshabilitada y reintenta la misma pregunta.
 */

import { LEVEL2_QUESTIONS } from '../config.js';
import { navigateTo } from '../app.js';
import {
  createAlessPuppet,
  setAlessPuppetMode,
  spawnBurstParticles,
  renderHeartsHTML,
} from '../ui.js';

const BRIDGE_VIEW_W = 900;
const BRIDGE_VIEW_H = 885;

// Coordenadas exactas de las paradas en fondo_nivel2.svg:
// 0 = orilla inicial, 1..6 = 6 tablones del puente, 7 = orilla de meta junto a la estrella
const BRIDGE_STOPS = [
  { x: 75, y: 560 },
  { x: 192, y: 564 },
  { x: 295, y: 564 },
  { x: 398, y: 564 },
  { x: 502, y: 564 },
  { x: 605, y: 564 },
  { x: 708, y: 564 },
  { x: 815, y: 560 },
];

// Bombillitos navideños sobre el cable del puente (se iluminan al superar cada tramo)
const BRIDGE_BULBS = [
  { x: 192, y: 503 },
  { x: 295, y: 520 },
  { x: 398, y: 528 },
  { x: 502, y: 528 },
  { x: 605, y: 520 },
  { x: 708, y: 503 },
];

export default {
  id: 2,
  title: 'El Puente de Nieve',

  mount(container, { onWin, onLose, audio }) {
    let started = false;
    let finished = false;
    let lockedInput = false;
    let jumpRafId = null;
    const timers = [];

    let lives = 3;
    const maxLives = 3;
    let questionIndex = 0;
    let currentStopIndex = 0;

    const root = document.createElement('div');
    root.className = 'l2-root';

    const bulbsHTML = BRIDGE_BULBS.map((b, idx) => {
      const leftPct = ((b.x / BRIDGE_VIEW_W) * 100).toFixed(2);
      const topPct = ((b.y / BRIDGE_VIEW_H) * 100).toFixed(2);
      return `<span class="l2-bulb-glow" data-bulb="${idx}" style="left:${leftPct}%;top:${topPct}%"></span>`;
    }).join('');

    root.innerHTML = `
      <div class="game-hud">
        <button type="button" class="hud-back-btn" id="l2-btn-back" aria-label="Volver al mapa">
          ←
        </button>
        <div class="hud-stat-pill" id="l2-hearts-pill">
          ${renderHeartsHTML(lives, maxLives)}
        </div>
      </div>

      <!-- Escena superior del puente nevado -->
      <div class="l2-bridge-stage">
        <div class="l2-bridge-viewport" id="l2-bridge-viewport">
          <img
            class="l2-bg-cropped"
            src="assets/images/nivel2/fondo_nivel2.svg"
            alt="Puente nevado de 6 tramos"
          />
          ${bulbsHTML}
          <div class="l2-char-anchor" id="l2-char-anchor"></div>
        </div>
      </div>

      <!-- Panel inferior de pregunta y opciones A-B-C fijas -->
      <div class="l2-trivia-panel">
        <div class="l2-question-card" id="l2-question-card">
          <span class="l2-step-chip" id="l2-step-chip">Tramo 1 de 6</span>
          <h2 class="l2-question-text" id="l2-question-text"></h2>
        </div>

        <div class="l2-options-list" id="l2-options-list"></div>
      </div>
    `;

    container.appendChild(root);

    const bridgeViewport = root.querySelector('#l2-bridge-viewport');
    const charAnchor = root.querySelector('#l2-char-anchor');
    const heartsPill = root.querySelector('#l2-hearts-pill');
    const questionCard = root.querySelector('#l2-question-card');
    const stepChip = root.querySelector('#l2-step-chip');
    const questionText = root.querySelector('#l2-question-text');
    const optionsList = root.querySelector('#l2-options-list');

    const puppet = createAlessPuppet('is-idle');
    charAnchor.appendChild(puppet);

    root.querySelector('#l2-btn-back')?.addEventListener('click', () => {
      audio.play('click');
      navigateTo('map');
    });

    placeAlessAtStop(0);
    renderQuestion();

    /* ----------------------------------------------------------------------
       POSICIONAMIENTO Y SALTO PARABÓLICO EN EL PUENTE
       ---------------------------------------------------------------------- */

    function toBridgePercent(x, y) {
      return {
        xPct: (x / BRIDGE_VIEW_W) * 100,
        yPct: (y / BRIDGE_VIEW_H) * 100,
      };
    }

    function placeAlessCoords(x, y) {
      const { xPct, yPct } = toBridgePercent(x, y);
      charAnchor.style.left = `${xPct.toFixed(3)}%`;
      charAnchor.style.top = `${(yPct + 1.2).toFixed(3)}%`;
    }

    function placeAlessAtStop(stopIdx) {
      const stop = BRIDGE_STOPS[stopIdx] || BRIDGE_STOPS[0];
      placeAlessCoords(stop.x, stop.y);
    }

    function hopAlessToStop(fromIdx, toIdx, durationMs = 460) {
      return new Promise((resolve) => {
        const from = BRIDGE_STOPS[fromIdx];
        const to = BRIDGE_STOPS[toIdx];
        if (!from || !to) {
          resolve();
          return;
        }

        const startTime = performance.now();
        setAlessPuppetMode(puppet, 'is-walking');
        audio.play('jump');

        function frame(now) {
          if (finished) {
            resolve();
            return;
          }

          const t = Math.min(1, (now - startTime) / durationMs);
          const easeX = 1 - Math.pow(1 - t, 2);
          const x = from.x + (to.x - from.x) * easeX;
          // Arco parabólico de salto en unidades del puente
          const arcHeight = 64;
          const y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * arcHeight;

          placeAlessCoords(x, y);

          if (t < 1) {
            jumpRafId = requestAnimationFrame(frame);
          } else {
            currentStopIndex = toIdx;
            placeAlessAtStop(toIdx);
            setAlessPuppetMode(puppet, 'is-idle');
            resolve();
          }
        }

        jumpRafId = requestAnimationFrame(frame);
      });
    }

    /* ----------------------------------------------------------------------
       RENDERIZADO Y VALIDACIÓN DE PREGUNTAS (ORDEN FIJO A-B-C)
       ---------------------------------------------------------------------- */

    function renderQuestion() {
      const qData = LEVEL2_QUESTIONS[questionIndex];
      if (!qData) return;

      stepChip.textContent = `Pregunta ${questionIndex + 1} de ${LEVEL2_QUESTIONS.length}`;
      questionText.textContent = qData.question;

      optionsList.innerHTML = '';
      qData.options.forEach((optLabel, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'l2-option-btn';
        btn.innerHTML = `
          <span>${optLabel}</span>
          <span class="l2-option-status" aria-hidden="true"></span>
        `;
        btn.addEventListener('click', () => handleOptionSelect(idx, btn));
        optionsList.appendChild(btn);
      });
    }

    async function handleOptionSelect(selectedIndex, btnEl) {
      if (!started || finished || lockedInput || btnEl.disabled) return;

      const qData = LEVEL2_QUESTIONS[questionIndex];
      if (!qData) return;

      const statusSpan = btnEl.querySelector('.l2-option-status');

      if (selectedIndex === qData.correctIndex) {
        // ¡Respuesta correcta!
        lockedInput = true;
        btnEl.classList.add('is-correct');
        if (statusSpan) statusSpan.textContent = '✓';
        audio.play('correct');

        // Encender el bombillo del tramo correspondiente
        const bulbEl = root.querySelector(`[data-bulb="${questionIndex}"]`);
        bulbEl?.classList.add('is-lit');

        // Saltar al tramo correspondiente (1..6)
        const targetPlankStop = questionIndex + 1;
        await hopAlessToStop(currentStopIndex, targetPlankStop, 450);
        if (finished) return;

        const plankCoords = BRIDGE_STOPS[targetPlankStop];
        if (plankCoords) {
          const { xPct, yPct } = toBridgePercent(plankCoords.x, plankCoords.y);
          spawnBurstParticles(bridgeViewport, {
            xPercent: xPct,
            yPercent: yPct - 6,
            count: 10,
            symbols: ['✨', '⭐', '❄️'],
            spread: 65,
          });
        }

        // ¿Era la última pregunta (6/6)?
        if (questionIndex >= LEVEL2_QUESTIONS.length - 1) {
          // Salto final desde el Tramo 6 hasta la orilla derecha donde está la estrella de meta
          await waitMs(160);
          if (finished) return;
          await hopAlessToStop(6, 7, 450);
          if (finished) return;

          setAlessPuppetMode(puppet, 'is-celebrating');
          const finishCoords = BRIDGE_STOPS[7];
          const { xPct, yPct } = toBridgePercent(finishCoords.x, finishCoords.y);
          spawnBurstParticles(bridgeViewport, {
            xPercent: xPct,
            yPercent: yPct - 8,
            count: 16,
            symbols: ['🌟', '✨', '🎄', '💛'],
            spread: 95,
          });

          finished = true;
          timers.push(setTimeout(() => onWin(), 650));
          return;
        }

        // Pasar a la siguiente pregunta
        await waitMs(320);
        if (finished) return;
        questionIndex += 1;
        renderQuestion();
        lockedInput = false;
      } else {
        // Respuesta incorrecta: resta 1 vida y deshabilita esa opción
        lives = Math.max(0, lives - 1);
        audio.play('wrong');

        btnEl.disabled = true;
        btnEl.classList.add('is-wrong');
        if (statusSpan) statusSpan.textContent = '✕';

        // Actualizar corazones con animación de pérdida
        heartsPill.innerHTML = renderHeartsHTML(lives, maxLives);
        const allHearts = heartsPill.querySelectorAll('.heart-icon');
        const lostHeartEl = allHearts[lives];
        lostHeartEl?.classList.add('heart-lost');

        // Sacudida de feedback en tarjeta y personaje
        questionCard.classList.remove('shake');
        charAnchor.querySelector('.aless-puppet')?.classList.remove('shake');
        void questionCard.offsetWidth;
        questionCard.classList.add('shake');
        charAnchor.querySelector('.aless-puppet')?.classList.add('shake');

        timers.push(
          setTimeout(() => {
            questionCard.classList.remove('shake');
            charAnchor.querySelector('.aless-puppet')?.classList.remove('shake');
          }, 540)
        );

        if (lives <= 0) {
          lockedInput = true;
          finished = true;
          timers.push(setTimeout(() => onLose(), 580));
        }
      }
    }

    function waitMs(ms) {
      return new Promise((resolve) => {
        const id = setTimeout(resolve, ms);
        timers.push(id);
      });
    }

    return {
      start() {
        started = true;
      },

      unmount() {
        finished = true;
        if (jumpRafId) cancelAnimationFrame(jumpRafId);
        timers.forEach((t) => clearTimeout(t));
        root.remove();
      },
    };
  },
};
