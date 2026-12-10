/**
 * NIVEL 1 — LLUVIA DE FAVORITOS (REFLEJOS / ATRAPAR EN CANVAS)
 * Reglas GDD:
 * - Deslizar dedo de izquierda a derecha para mover a Aless.
 * - 5 objetos buenos (+1 pto), 6 objetos malos (-2 ptos).
 * - Puntaje inicial: 0 | Victoria: 30 ptos | Derrota: < 0 (-1 o menos).
 * - Personaje articulado en Canvas (cuerpo, cabeza y gorro con física secundaria, inclinación y pasos).
 */

import { navigateTo } from '../app.js';

const TARGET_SCORE = 30;

const GOOD_ITEMS = [
  { id: 'solera_azul', src: 'assets/images/nivel1/bueno_solera_azul.png', size: 68 },
  { id: 'empanada', src: 'assets/images/nivel1/bueno_empanada.png', size: 66 },
  { id: 'billete', src: 'assets/images/nivel1/bueno_billete.png', size: 74 },
  { id: 'postal', src: 'assets/images/nivel1/bueno_postal_polaroid.png', size: 72 },
  { id: 'cine', src: 'assets/images/nivel1/bueno_cine.png', size: 68 },
];

const BAD_ITEMS = [
  { id: 'factura', src: 'assets/images/nivel1/malo_factura.png', size: 64 },
  { id: 'buseta', src: 'assets/images/nivel1/malo_buseta.png', size: 72 },
  { id: 'lechuga', src: 'assets/images/nivel1/malo_lechuga.png', size: 64 },
  { id: 'solera_verde', src: 'assets/images/nivel1/malo_solera_verde.png', size: 66 },
  { id: 'lavadora', src: 'assets/images/nivel1/malo_lavadora.png', size: 66 },
  { id: 'gallo', src: 'assets/images/nivel1/malo_gallo_navidad.png', size: 70 },
];

const CHARACTER_SPRITES = {
  bg: 'assets/images/nivel1/fondo_nivel1.svg',
  head: 'assets/images/personajes/aless_cara.png',
  body: 'assets/images/personajes/aless_cuerpo_base.png',
  hat: 'assets/images/personajes/gorro_navidad.png',
};

export default {
  id: 1,
  title: 'Lluvia de Favoritos',

  mount(container, { onWin, onLose, audio }) {
    let running = false;
    let finished = false;
    let rafId = null;

    let score = 0;
    let consecutiveBadCount = 0;

    // Dimensiones lógicas del canvas (en px CSS)
    let width = 390;
    let height = 844;
    let dpr = 1;

    // Estado articulado de Aless
    const player = {
      x: 195,
      targetX: 195,
      vx: 0,
      width: 92,
      height: 132,
      walkPhase: 0,
      idlePhase: 0,
      tilt: 0,
      hatAngle: 0,
      hatVel: 0,
      catchSquash: 0, // >0 rebote alegre
      hitFlash: 0, // >0 parpadeo daño
    };

    const items = [];
    const floatingTexts = [];
    const snowPuffs = [];
    let spawnTimer = 0.45;
    let hintHidden = false;

    // Construir DOM del nivel
    const root = document.createElement('div');
    root.className = 'l1-root';
    root.innerHTML = `
      <div class="game-hud">
        <button type="button" class="hud-back-btn" id="l1-btn-back" aria-label="Volver al mapa">
          ←
        </button>
        <div class="hud-stat-pill" id="l1-score-pill">
          <div class="l1-score-bar-wrap">
            <span>⭐</span>
            <span id="l1-score-text">0 / ${TARGET_SCORE}</span>
            <div class="l1-mini-bar">
              <div class="l1-mini-bar__fill" id="l1-score-fill"></div>
            </div>
          </div>
        </div>
      </div>

      <canvas class="l1-canvas" id="l1-canvas"></canvas>

      <div class="l1-touch-hint" id="l1-touch-hint">
        ⟷ Desliza tu dedo para mover a Aless
      </div>
    `;

    container.appendChild(root);

    const canvas = root.querySelector('#l1-canvas');
    const ctx = canvas.getContext('2d');
    const scoreTextEl = root.querySelector('#l1-score-text');
    const scoreFillEl = root.querySelector('#l1-score-fill');
    const scorePillEl = root.querySelector('#l1-score-pill');
    const hintEl = root.querySelector('#l1-touch-hint');

    root.querySelector('#l1-btn-back')?.addEventListener('click', () => {
      audio.play('click');
      navigateTo('map');
    });

    // Cargar imágenes en memoria
    const loadedImages = new Map();
    const allSources = [
      CHARACTER_SPRITES.bg,
      CHARACTER_SPRITES.head,
      CHARACTER_SPRITES.body,
      CHARACTER_SPRITES.hat,
      ...GOOD_ITEMS.map((i) => i.src),
      ...BAD_ITEMS.map((i) => i.src),
    ];

    allSources.forEach((src) => {
      const img = new Image();
      img.onload = () => {
        loadedImages.set(src, img);
        if (!running && !finished) renderFrame(0);
      };
      img.src = src;
    });

    /* ----------------------------------------------------------------------
       DIMENSIONAMIENTO Y CONTROLES TÁCTILES FLUIDOS (SIN SCROLL EN SAFARI)
       ---------------------------------------------------------------------- */

    function resize() {
      const rect = root.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(300, rect.width);
      height = Math.max(500, rect.height);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Ajustar escala del personaje proporcional al ancho del teléfono
      player.width = Math.round(Math.min(104, Math.max(82, width * 0.24)));
      player.height = Math.round(player.width * 1.43);

      player.x = clampPlayerX(player.x || width / 2);
      player.targetX = clampPlayerX(player.targetX || width / 2);

      if (!running && !finished) renderFrame(0);
    }

    function clampPlayerX(x) {
      const half = player.width * 0.42;
      return Math.max(half, Math.min(width - half, x));
    }

    let isPointerActive = false;

    function updateTargetFromClientX(clientX) {
      const rect = canvas.getBoundingClientRect();
      const relX = clientX - rect.left;
      player.targetX = clampPlayerX(relX);

      if (!hintHidden && running) {
        hintHidden = true;
        hintEl?.classList.add('is-faded');
      }
    }

    const onPointerDown = (e) => {
      isPointerActive = true;
      updateTargetFromClientX(e.clientX);
    };

    const onPointerMove = (e) => {
      if (!isPointerActive && e.pointerType === 'mouse' && e.buttons === 0) return;
      updateTargetFromClientX(e.clientX);
    };

    const onPointerUp = () => {
      isPointerActive = false;
    };

    const onTouchMove = (e) => {
      if (e.touches && e.touches.length > 0) {
        e.preventDefault();
        updateTargetFromClientX(e.touches[0].clientX);
      }
    };

    const onKeyDown = (e) => {
      if (!running || finished) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') {
        player.targetX = clampPlayerX(player.targetX - 42);
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        player.targetX = clampPlayerX(player.targetX + 42);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('touchstart', onTouchMove, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', resize);

    resize();
    player.x = width / 2;
    player.targetX = width / 2;
    updateHud();

    /* ----------------------------------------------------------------------
       SPAWN Y BALANCE PROGRESIVO DE OBJETOS
       ---------------------------------------------------------------------- */

    function spawnItem() {
      const progress = Math.max(0, Math.min(1, score / TARGET_SCORE));

      // ~63% buenos al inicio -> ~55% buenos cerca de los 30 puntos, evitando >2 malos seguidos
      let isGood = Math.random() < 0.63 - progress * 0.08;
      if (consecutiveBadCount >= 2) {
        isGood = true;
      }

      if (isGood) {
        consecutiveBadCount = 0;
      } else {
        consecutiveBadCount += 1;
      }

      const pool = isGood ? GOOD_ITEMS : BAD_ITEMS;
      const template = pool[Math.floor(Math.random() * pool.length)];

      const scaleFactor = Math.min(1.08, Math.max(0.88, width / 390));
      const drawSize = template.size * scaleFactor;
      const margin = drawSize * 0.6 + 12;

      // Elegir X evitando encimarse con el último ítem recién creado arriba
      let x = margin + Math.random() * (width - margin * 2);
      const recentTop = items.find((it) => it.y < 110);
      if (recentTop && Math.abs(recentTop.x - x) < drawSize * 1.15) {
        x = x < width / 2 ? Math.min(width - margin, x + drawSize * 1.35) : Math.max(margin, x - drawSize * 1.35);
      }

      const baseSpeed = height * (0.28 + progress * 0.14); // px/s cómodos y crecientes
      const speedVar = 0.9 + Math.random() * 0.22;

      items.push({
        isGood,
        src: template.src,
        x,
        y: -drawSize * 0.8,
        size: drawSize,
        vy: baseSpeed * speedVar,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleSpeed: 2.2 + Math.random() * 1.8,
        wobbleAmp: 0.12 + Math.random() * 0.08,
        driftX: (Math.random() - 0.5) * 22,
      });
    }

    function addFloatingFeedback(x, y, text, isGood) {
      floatingTexts.push({
        x,
        y,
        text,
        color: isGood ? '#1f9d45' : '#e63946',
        life: 0,
        maxLife: 0.78,
      });

      // Estrellitas / chispitas alrededor
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
        const spd = 45 + Math.random() * 55;
        snowPuffs.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          r: isGood ? 4.5 : 3.8,
          color: isGood ? '#ffd43b' : '#ff5c6a',
          life: 0,
          maxLife: 0.45,
        });
      }
    }

    function updateHud() {
      if (scoreTextEl) {
        scoreTextEl.textContent = `${Math.max(0, score)} / ${TARGET_SCORE}`;
      }
      if (scoreFillEl) {
        const pct = Math.max(0, Math.min(100, (score / TARGET_SCORE) * 100));
        scoreFillEl.style.width = `${pct.toFixed(1)}%`;
      }
      // Avisar visualmente si está en 0 puntos (un objeto malo de -2 causaría derrota < 0)
      scorePillEl?.classList.toggle('is-danger', running && score === 0 && player.hitFlash > 0);
    }

    /* ----------------------------------------------------------------------
       BUCLE DE JUEGO Y FÍSICA SECUNDARIA DEL PERSONAJE
       ---------------------------------------------------------------------- */

    let lastTimestamp = 0;

    function loop(now) {
      if (!running || finished) return;
      const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
      lastTimestamp = now;

      update(dt);
      renderFrame(dt);

      if (!finished) {
        rafId = requestAnimationFrame(loop);
      }
    }

    function getGroundY() {
      // Alinea los pies de Aless sobre la franja de nieve inferior
      return height - Math.max(54, height * 0.082);
    }

    function update(dt) {
      const progress = Math.max(0, Math.min(1, score / TARGET_SCORE));

      // 1. Movimiento horizontal suave y responsivo hacia el dedo
      const prevX = player.x;
      const followRate = 1 - Math.pow(0.00015, dt);
      player.x += (player.targetX - player.x) * followRate;
      player.vx = (player.x - prevX) / Math.max(0.001, dt);

      // Inclinación dinámica del cuerpo y física de resorte en el gorro navideño
      const targetTilt = Math.max(-0.18, Math.min(0.18, player.vx * 0.00042));
      player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 14);

      const hatSpringTarget = Math.max(-0.08, Math.min(0.08, -player.vx * 0.00025));
      const hatForce = (hatSpringTarget - player.hatAngle) * 110;
      player.hatVel = (player.hatVel + hatForce * dt) * Math.pow(0.08, dt);
      player.hatAngle = Math.max(-0.09, Math.min(0.09, player.hatAngle + player.hatVel * dt));

      // Fases de animación (caminata vs respiración idle)
      const speedAbs = Math.abs(player.vx);
      player.idlePhase += dt * 2.6;
      if (speedAbs > 18) {
        player.walkPhase += dt * Math.min(18, 7 + speedAbs * 0.028);
        if (Math.random() < dt * 9) {
          snowPuffs.push({
            x: player.x + (Math.random() - 0.5) * 26,
            y: getGroundY() - 4,
            vx: -player.vx * 0.08 + (Math.random() - 0.5) * 20,
            vy: -18 - Math.random() * 22,
            r: 3 + Math.random() * 2.5,
            color: '#ffffff',
            life: 0,
            maxLife: 0.38,
          });
        }
      }

      if (player.catchSquash > 0) player.catchSquash = Math.max(0, player.catchSquash - dt * 3.2);
      if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - dt * 2.5);

      // 2. Spawning de objetos
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnItem();
        // Intervalo cómodo: ~0.92s al inicio bajando hasta ~0.58s cerca de la meta
        const minInterval = 0.58;
        const maxInterval = 0.92;
        const base = maxInterval - (maxInterval - minInterval) * progress;
        spawnTimer = base * (0.85 + Math.random() * 0.3);
      }

      // 3. Actualizar objetos que caen y colisiones
      const groundY = getGroundY();
      // Centro de captura de Aless (manos/pecho/cabeza)
      const catchCenterX = player.x;
      const catchCenterY = groundY - player.height * 0.52;
      const catchHalfW = player.width * 0.38;
      const catchHalfH = player.height * 0.42;

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += it.vy * dt;
        it.x += it.driftX * dt;
        it.wobblePhase += it.wobbleSpeed * dt;

        // Mantener dentro de los márgenes laterales
        const halfS = it.size * 0.5;
        if (it.x < halfS + 6) {
          it.x = halfS + 6;
          it.driftX = Math.abs(it.driftX);
        } else if (it.x > width - halfS - 6) {
          it.x = width - halfS - 6;
          it.driftX = -Math.abs(it.driftX);
        }

        // Hitbox amigable: un poco más amplia para buenos, más justa para malos
        const itemRadius = it.isGood ? it.size * 0.38 : it.size * 0.28;
        const dx = Math.abs(it.x - catchCenterX);
        const dy = Math.abs(it.y - catchCenterY);

        if (dx < catchHalfW + itemRadius && dy < catchHalfH + itemRadius * 0.85) {
          items.splice(i, 1);

          if (it.isGood) {
            score += 1;
            player.catchSquash = 1;
            audio.play('catchGood');
            addFloatingFeedback(it.x, it.y - 10, '+1', true);
            updateHud();

            if (score >= TARGET_SCORE) {
              finished = true;
              running = false;
              setTimeout(() => onWin(), 280);
              return;
            }
          } else {
            score -= 2;
            player.hitFlash = 1;
            audio.play('hit');
            addFloatingFeedback(it.x, it.y - 10, '-2', false);

            scorePillEl?.classList.remove('shake');
            void scorePillEl?.offsetWidth;
            scorePillEl?.classList.add('shake');

            if (score < 0) {
              if (scoreTextEl) scoreTextEl.textContent = `${score} / ${TARGET_SCORE}`;
              if (scoreFillEl) scoreFillEl.style.width = '0%';
              finished = true;
              running = false;
              setTimeout(() => onLose(), 340);
              return;
            }
            updateHud();
          }
          continue;
        }

        // Si pasó el piso, eliminar
        if (it.y - it.size > height + 20) {
          items.splice(i, 1);
        }
      }

      // 4. Partículas y textos flotantes
      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life += dt;
        ft.y -= 52 * dt;
        if (ft.life >= ft.maxLife) floatingTexts.splice(i, 1);
      }

      for (let i = snowPuffs.length - 1; i >= 0; i--) {
        const p = snowPuffs[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life >= p.maxLife) snowPuffs.splice(i, 1);
      }
    }

    /* ----------------------------------------------------------------------
       RENDERIZADO EN CANVAS (FONDO + ÍTEMS CON WOBBLE + ALESS ARTICULADA)
       ---------------------------------------------------------------------- */

    function renderFrame() {
      ctx.clearRect(0, 0, width, height);

      // 1. Fondo SVG alineado abajo para que el piso nevado coincida siempre con getGroundY()
      const bgImg = loadedImages.get(CHARACTER_SPRITES.bg);
      if (bgImg) {
        const bgAspect = 900 / 1600;
        const drawW = Math.max(width, height * bgAspect);
        const drawH = drawW / bgAspect;
        const drawX = (width - drawW) / 2;
        const drawY = height - drawH; // Alinea el piso inferior siempre abajo
        ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
      }

      // 2. Puffs de nieve / chispitas
      for (const p of snowPuffs) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Dibujar a Aless articulada (sombra + cara + cuerpo + gorro con resorte)
      drawArticulatedAless();

      // 4. Dibujar objetos cayendo con balanceo suave
      for (const it of items) {
        const img = loadedImages.get(it.src);
        if (!img) continue;

        const angle = Math.sin(it.wobblePhase) * it.wobbleAmp;
        const aspect = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
        let w = it.size;
        let h = it.size;
        if (aspect > 1) {
          h = it.size / aspect;
        } else {
          w = it.size * aspect;
        }

        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(angle);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
      }

      // 5. Textos flotantes (+1 / -2 estilo sticker)
      for (const ft of floatingTexts) {
        const t = ft.life / ft.maxLife;
        const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        const scale = t < 0.2 ? 0.7 + (t / 0.2) * 0.45 : 1.15 - t * 0.15;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(ft.x, ft.y);
        ctx.scale(scale, scale);
        ctx.font = "900 26px 'Fredoka', system-ui, sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(ft.text, 0, 0);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
        ctx.restore();
      }
    }

    function drawArticulatedAless() {
      const headImg = loadedImages.get(CHARACTER_SPRITES.head);
      const bodyImg = loadedImages.get(CHARACTER_SPRITES.body);
      const hatImg = loadedImages.get(CHARACTER_SPRITES.hat);

      const groundY = getGroundY();
      const pw = player.width;
      const ph = player.height;

      const isMoving = Math.abs(player.vx) > 18;
      const bobY = isMoving
        ? -Math.abs(Math.sin(player.walkPhase)) * 6
        : Math.sin(player.idlePhase) * 2.5;
      const stepRock = isMoving ? Math.sin(player.walkPhase) * 0.06 : 0;

      // Squash & stretch al atrapar
      const squash = Math.sin(player.catchSquash * Math.PI) * 0.11;
      const scaleX = 1 + squash;
      const scaleY = 1 - squash * 0.8;

      // Sombra en la nieve
      ctx.save();
      ctx.fillStyle = 'rgba(20, 44, 78, 0.26)';
      ctx.beginPath();
      const shadowScale = 1 - Math.abs(bobY) * 0.018;
      ctx.ellipse(player.x, groundY - 3, pw * 0.33 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(player.x, groundY);
      ctx.rotate(player.tilt + stepRock);
      ctx.scale(scaleX, scaleY);
      ctx.translate(0, bobY);

      if (player.hitFlash > 0 && Math.floor(player.hitFlash * 16) % 2 === 0) {
        ctx.globalAlpha = 0.68;
      }

      // Contorno sticker blanco suave en canvas
      ctx.shadowColor = 'rgba(24, 34, 48, 0.24)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;

      // Capa 1: Cabeza (aless_cara.png) bien visible encima de la bufanda
      if (headImg) {
        const hh = ph * 0.41;
        const hw = hh * 1.188;
        const headBobAngle = Math.sin(player.idlePhase * 1.1) * 0.03 - player.tilt * 0.22;
        ctx.save();
        ctx.translate(pw * 0.03, -ph * 0.52);
        ctx.rotate(headBobAngle);
        ctx.drawImage(headImg, -hw * 0.5, -hh * 0.84, hw, hh);
        ctx.restore();
      }

      // Capa 2: Cuerpo (aless_cuerpo_base.png)
      if (bodyImg) {
        const bh = ph * 0.56;
        const bw = bh * 0.968;
        ctx.drawImage(bodyImg, -bw / 2, -bh - ph * 0.03, bw, bh);
      }

      // Capa 3: Gorro navideño (gorro_navidad.png) alto en la coronilla sin tapar frente ni lentes
      if (hatImg) {
        const gh = ph * 0.31;
        const gw = gh * 1.288;
        ctx.save();
        ctx.translate(-pw * 0.03, -ph * 0.785);
        ctx.rotate(0.1 + player.hatAngle);
        ctx.drawImage(hatImg, -gw * 0.5, -gh * 0.96, gw, gh);
        ctx.restore();
      }

      ctx.restore();
    }

    return {
      start() {
        if (finished) return;
        running = true;
        lastTimestamp = performance.now();
        rafId = requestAnimationFrame(loop);
      },

      unmount() {
        running = false;
        finished = true;
        if (rafId) cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('touchstart', onTouchMove);
        canvas.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('resize', resize);
        root.remove();
      },
    };
  },
};
