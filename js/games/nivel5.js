/**
 * NIVEL 5 — NO DERRITAS AL MUÑECO DE NIEVE (ADIVINA LA FRASE)
 * Reglas GDD:
 * - Frase secreta única: "QUE RICA EL AGUA" en 2 líneas ("QUE RICA" / "EL AGUA").
 * - 2 letras fijas ya reveladas como pista inicial (deshabilitadas en el teclado desde el inicio).
 * - 3 intentos (errores permitidos): cada error derrite al muñeco hasta quedar en muneco_6.svg (charquito).
 * - Al completar la frase celebra mostrando "¡QUÉ RICA EL AGUA!".
 */

import { LEVEL5_CONFIG } from '../config.js';
import { navigateTo } from '../app.js';
import { preloadImages, spawnBurstParticles } from '../ui.js';

const KEYBOARD_ROWS = [
  ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'],
  ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'],
  ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'],
];

const SNOWMAN_STATES = [
  'assets/images/nivel5/muneco_0.svg',
  'assets/images/nivel5/muneco_1.svg',
  'assets/images/nivel5/muneco_2.svg',
  'assets/images/nivel5/muneco_3.svg',
  'assets/images/nivel5/muneco_4.svg',
  'assets/images/nivel5/muneco_5.svg',
  'assets/images/nivel5/muneco_6.svg',
];

export default {
  id: 5,
  title: 'No derritas al Muñeco de Nieve',

  mount(container, { onWin, onLose, audio }) {
    let started = false;
    let finished = false;
    const timers = [];

    const maxErrors = LEVEL5_CONFIG.maxErrors ?? 3;
    let errors = 0;

    // Precargar las 7 etapas del muñeco para transiciones instantáneas
    preloadImages(['assets/images/nivel5/fondo_nivel5.svg', ...SNOWMAN_STATES]);

    // Conjunto de letras objetivo en la frase
    const lines = LEVEL5_CONFIG.lines || ['QUE RICA', 'EL AGUA'];
    const targetLetters = new Set(
      lines
        .join('')
        .replace(/[^A-Z]/g, '')
        .split('')
    );

    // Las 2 letras fijas de pista inicial siempre reveladas
    const initialHints = new Set(
      (LEVEL5_CONFIG.fixedHints || ['Q', 'L']).map((ch) => ch.toUpperCase())
    );
    const guessedLetters = new Set(initialHints);
    const usedKeys = new Set(initialHints);

    const root = document.createElement('div');
    root.className = 'l5-root';

    root.innerHTML = `
      <div class="game-hud">
        <button type="button" class="hud-back-btn" id="l5-btn-back" aria-label="Volver al mapa">
          ←
        </button>
        <div class="hud-stat-pill" id="l5-tries-pill">
          ⛄ <span id="l5-tries-text">${maxErrors - errors}/${maxErrors}</span>
        </div>
      </div>

      <!-- Escenario superior con el sol travieso y el muñeco de nieve -->
      <div class="l5-stage-top">
        <div class="l5-stage-viewport" id="l5-stage-viewport">
          <img
            class="l5-bg-cropped"
            src="assets/images/nivel5/fondo_nivel5.svg"
            alt="Paisaje soleado de invierno"
          />
          <div class="l5-sun-pulse" id="l5-sun-pulse" aria-hidden="true"></div>

          <div class="l5-snowman-wrap" id="l5-snowman-wrap">
            <img
              id="l5-snowman-img"
              class="l5-snowman-img"
              src="${SNOWMAN_STATES[0]}"
              alt="Muñeco de nieve navideño"
            />
          </div>
        </div>
      </div>

      <!-- Panel inferior con la frase en 2 líneas y el teclado táctil A-Z -->
      <div class="l5-panel-bottom">
        <div class="l5-phrase-box" id="l5-phrase-box" aria-live="polite"></div>
        <div class="l5-keyboard" id="l5-keyboard" role="group" aria-label="Teclado de letras A a Z"></div>
      </div>
    `;

    container.appendChild(root);

    const stageViewport = root.querySelector('#l5-stage-viewport');
    const sunPulse = root.querySelector('#l5-sun-pulse');
    const snowmanImg = root.querySelector('#l5-snowman-img');
    const triesPill = root.querySelector('#l5-tries-pill');
    const triesText = root.querySelector('#l5-tries-text');
    const phraseBox = root.querySelector('#l5-phrase-box');
    const keyboardEl = root.querySelector('#l5-keyboard');

    root.querySelector('#l5-btn-back')?.addEventListener('click', () => {
      audio.play('click');
      navigateTo('map');
    });

    // Mapa de botones del teclado para acceso directo
    const keyButtons = new Map();

    renderPhraseSlots();
    renderKeyboard();

    const onKeyDown = (e) => {
      if (!started || finished) return;
      const letter = (e.key || '').toUpperCase();
      if (/^[A-Z]$/.test(letter)) {
        handleLetterGuess(letter);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    /* ----------------------------------------------------------------------
       RENDERIZADO DE CASILLAS EN 2 LÍNEAS Y TECLADO TÁCTIL
       ---------------------------------------------------------------------- */

    function renderPhraseSlots() {
      phraseBox.innerHTML = '';

      lines.forEach((lineStr) => {
        const row = document.createElement('div');
        row.className = 'l5-phrase-line';

        for (const ch of lineStr) {
          if (ch === ' ') {
            const sp = document.createElement('span');
            sp.className = 'l5-slot-space';
            row.appendChild(sp);
          } else {
            const revealed = guessedLetters.has(ch);
            const isHint = initialHints.has(ch);
            const slot = document.createElement('span');
            slot.className = [
              'l5-slot',
              revealed ? 'is-revealed' : '',
              isHint ? 'is-hint' : '',
            ]
              .filter(Boolean)
              .join(' ');
            slot.dataset.letter = ch;
            slot.textContent = revealed ? ch : '';
            row.appendChild(slot);
          }
        }

        phraseBox.appendChild(row);
      });
    }

    function renderKeyboard() {
      keyboardEl.innerHTML = '';

      KEYBOARD_ROWS.forEach((rowLetters) => {
        const rowEl = document.createElement('div');
        rowEl.className = 'l5-kb-row';

        rowLetters.forEach((letter) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'l5-key';
          btn.textContent = letter;

          // Si es una de las 2 letras de pista inicial, deshabilitar desde el inicio
          if (initialHints.has(letter)) {
            btn.disabled = true;
            btn.classList.add('key-hit');
          }

          btn.addEventListener('click', () => handleLetterGuess(letter));
          rowEl.appendChild(btn);
          keyButtons.set(letter, btn);
        });

        keyboardEl.appendChild(rowEl);
      });
    }

    /* ----------------------------------------------------------------------
       LÓGICA DE ACIERTOS, DERRETIMIENTO Y VICTORIA/DERROTA
       ---------------------------------------------------------------------- */

    function handleLetterGuess(letter) {
      if (!started || finished || usedKeys.has(letter)) return;
      usedKeys.add(letter);

      const btn = keyButtons.get(letter);
      if (btn) btn.disabled = true;

      if (targetLetters.has(letter)) {
        // ¡Letra correcta!
        guessedLetters.add(letter);
        btn?.classList.add('key-hit');
        audio.play('correct');

        // Revelar todas las ocurrencias de esa letra con animación pop
        phraseBox.querySelectorAll(`.l5-slot[data-letter="${letter}"]`).forEach((slot) => {
          slot.textContent = letter;
          slot.classList.add('is-revealed');
        });

        // Saltito alegre del muñeco
        snowmanImg.classList.remove('is-happy', 'is-melting');
        void snowmanImg.offsetWidth;
        snowmanImg.classList.add('is-happy');

        spawnBurstParticles(stageViewport, {
          xPercent: 50,
          yPercent: 68,
          count: 8,
          symbols: ['❄️', '✨', '⭐'],
          spread: 75,
        });

        // ¿Completó toda la frase?
        const allRevealed = [...targetLetters].every((ch) => guessedLetters.has(ch));
        if (allRevealed) {
          finished = true;
          celebratePhraseCompletion();
        }
      } else {
        // Letra incorrecta -> derrite una etapa del muñeco
        errors = Math.min(maxErrors, errors + 1);
        btn?.classList.add('key-miss');
        audio.play('wrong');

        // Actualizar contador de intentos
        const left = Math.max(0, maxErrors - errors);
        if (triesText) triesText.textContent = `${left}/${maxErrors}`;
        if (left <= 1) {
          triesPill?.classList.add('is-danger');
        }

        // Destello de calor del sol + animación de derretimiento del muñeco (0 -> 2 -> 4 -> 6)
        sunPulse?.classList.remove('sun-flare');
        void sunPulse?.offsetWidth;
        sunPulse?.classList.add('sun-flare');

        const stageIdx = Math.min(
          SNOWMAN_STATES.length - 1,
          Math.round((errors / maxErrors) * (SNOWMAN_STATES.length - 1))
        );
        snowmanImg.src = SNOWMAN_STATES[stageIdx];
        snowmanImg.classList.remove('is-melting', 'is-happy');
        void snowmanImg.offsetWidth;
        snowmanImg.classList.add('is-melting');

        // Gotitas de agua saltando del muñeco
        spawnBurstParticles(stageViewport, {
          xPercent: 50,
          yPercent: 74,
          count: 9,
          symbols: ['💧', '💦', '☀️'],
          spread: 80,
        });

        phraseBox.classList.remove('shake');
        void phraseBox.offsetWidth;
        phraseBox.classList.add('shake');

        if (errors >= maxErrors) {
          finished = true;
          timers.push(setTimeout(() => onLose(), 720));
        }
      }
    }

    function celebratePhraseCompletion() {
      timers.push(
        setTimeout(() => {
          phraseBox.innerHTML = `
            <div class="l5-celebration-banner">
              ${LEVEL5_CONFIG.celebrationText || '¡QUÉ RICA EL AGUA!'} ❄️✨
            </div>
          `;

          spawnBurstParticles(stageViewport, {
            xPercent: 50,
            yPercent: 60,
            count: 18,
            symbols: ['❄️', '🌟', '✨', '🎄', '💛'],
            spread: 120,
          });
        }, 240)
      );

      timers.push(setTimeout(() => onWin(), 1050));
    }

    return {
      start() {
        started = true;
      },

      unmount() {
        finished = true;
        timers.forEach((t) => clearTimeout(t));
        window.removeEventListener('keydown', onKeyDown);
        root.remove();
      },
    };
  },
};
