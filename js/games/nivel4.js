/**
 * NIVEL 4 — ¡HUYE DEL GALLO HASTA EL GYM! (RUNNER LATERAL EN CANVAS)
 * Reglas GDD:
 * - Aless corre automáticamente de izquierda a derecha; tocar cualquier parte para saltar.
 * - Gallo con gorrito de Navidad la persigue desde la izquierda (se acerca con cada choque).
 * - Obstáculos: 1) Hueco en la calle, 2) Señora con tobo de agua, 3) Motorizado.
 * - Aguanta 3 choques (al 3.er choque el gallo la alcanza -> Derrota).
 * - Meta: llegar a la puerta del Gym (~40 s de recorrido con barra de progreso superior).
 */

import { navigateTo } from '../app.js';
import { renderHeartsHTML } from '../ui.js';

const RUN_DURATION_SEC = 38; // ~40s contando la entrada final a la puerta del Gym
const MAX_HITS = 3;

const SPRITES = {
  bg: 'assets/images/nivel4/fondo_nivel4.svg',
  rooster: 'assets/images/nivel4/gallo_persiguiendo.png',
  gym: 'assets/images/nivel4/meta_gym.svg',
  obsHueco: 'assets/images/nivel4/obs_hueco.svg',
  obsSenora: 'assets/images/nivel4/obs_senora_tobo.svg',
  obsMoto: 'assets/images/nivel4/obs_motorizado.png',
  head: 'assets/images/personajes/aless_cara.png',
  body: 'assets/images/personajes/aless_cuerpo_base.png',
  hat: 'assets/images/personajes/gorro_navidad.png',
};

const OBSTACLE_TYPES = [
  {
    type: 'hueco',
    src: SPRITES.obsHueco,
    drawW: 82,
    drawH: 52,
    hitW: 48,
    hitH: 22,
    yOffset: 6, // asentado en el asfalto
  },
  {
    type: 'senora',
    src: SPRITES.obsSenora,
    drawW: 78,
    drawH: 86,
    hitW: 40,
    hitH: 56,
    yOffset: 0,
  },
  {
    type: 'moto',
    src: SPRITES.obsMoto,
    drawW: 88,
    drawH: 82,
    hitW: 46,
    hitH: 54,
    yOffset: 0,
  },
];

export default {
  id: 4,
  title: '¡Huye del Gallo hasta el Gym!',

  mount(container, { onWin, onLose, audio }) {
    let running = false;
    let finished = false;
    let rafId = null;

    let width = 390;
    let height = 844;
    let dpr = 1;

    let elapsed = 0;
    let hits = 0;
    let roadScroll = 0;
    let hintHidden = false;

    // Física calibrada de Aless para esquivar con claridad todos los obstáculos
    const player = {
      x: 150,
      yOffset: 0, // <= 0 cuando está en el aire
      vy: 0,
      width: 78,
      height: 112,
      onGround: true,
      runPhase: 0,
      hatAngle: 0,
      hatVel: 0,
      invulnTimer: 0,
      jumpBuffer: 0,
      enteringGym: false,
    };

    // Estado vivo del Gallo perseguidor
    const rooster = {
      x: 42,
      targetX: 42,
      width: 72,
      height: 84,
      stridePhase: 0,
      lungeBoost: 0,
    };

    // Fachada del Gym al final del recorrido
    const gymGoal = {
      spawned: false,
      x: 0,
      width: 165,
      height: 200,
    };

    const obstacles = [];
    const particles = [];
    let spawnTimer = 1.25;
    let lastObstacleType = '';

    // Construir interfaz
    const root = document.createElement('div');
    root.className = 'l4-root';
    root.innerHTML = `
      <div class="game-hud">
        <button type="button" class="hud-back-btn" id="l4-btn-back" aria-label="Volver al mapa">
          ←
        </button>
        <div class="hud-stat-pill" id="l4-hearts-pill">
          ${renderHeartsHTML(MAX_HITS - hits, MAX_HITS)}
        </div>
      </div>

      <div class="l4-progress-strip">
        <span class="l4-progress-label">🐓</span>
        <div class="l4-progress-track">
          <div class="l4-progress-fill" id="l4-progress-fill"></div>
        </div>
        <span class="l4-progress-label">🏋️ GYM</span>
      </div>

      <canvas class="l4-canvas" id="l4-canvas"></canvas>

      <div class="l4-tap-zone-hint" id="l4-tap-hint">
        👆 Toca cualquier parte para saltar
      </div>
    `;

    container.appendChild(root);

    const canvas = root.querySelector('#l4-canvas');
    const ctx = canvas.getContext('2d');
    const heartsPill = root.querySelector('#l4-hearts-pill');
    const progressFill = root.querySelector('#l4-progress-fill');
    const tapHint = root.querySelector('#l4-tap-hint');

    root.querySelector('#l4-btn-back')?.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.play('click');
      navigateTo('map');
    });

    // Cargar sprites
    const images = new Map();
    Object.values(SPRITES).forEach((src) => {
      const img = new Image();
      img.onload = () => {
        images.set(src, img);
        if (!running && !finished) renderFrame();
      };
      img.src = src;
    });

    /* ----------------------------------------------------------------------
       DIMENSIONAMIENTO Y CÁLCULO DE CARRIL DE ASFALTO
       ---------------------------------------------------------------------- */

    function getBackgroundTransform() {
      // Mantiene proporción 900x1600 centrada verticalmente para alinear el asfalto
      const bgAspect = 900 / 1600;
      const drawW = Math.max(width, height * bgAspect);
      const drawH = drawW / bgAspect;
      const drawX = (width - drawW) / 2;
      const drawY = (height - drawH) / 2;
      return { drawX, drawY, drawW, drawH, scale: drawH / 1600 };
    }

    function getLaneMetrics() {
      const bg = getBackgroundTransform();
      // En fondo_nivel4.svg el asfalto va de y=932 a y=1235
      const asphaltTop = bg.drawY + 932 * bg.scale;
      const asphaltBottom = bg.drawY + 1235 * bg.scale;
      const centerLineY = bg.drawY + 1085 * bg.scale;
      const groundY = bg.drawY + 1185 * bg.scale;
      return { asphaltTop, asphaltBottom, centerLineY, groundY, scale: bg.scale };
    }

    function computeRoosterTargetX() {
      // Con cada choque (0, 1, 2, 3), el gallo se acerca más a Aless
      if (hits === 0) return player.x - width * 0.27;
      if (hits === 1) return player.x - width * 0.18;
      if (hits === 2) return player.x - width * 0.1;
      return player.x - width * 0.01;
    }

    function resize() {
      const rect = root.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(300, rect.width);
      height = Math.max(500, rect.height);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const s = Math.min(1.08, Math.max(0.86, width / 390));
      player.width = Math.round(76 * s);
      player.height = Math.round(110 * s);
      player.x = Math.round(width * 0.37);

      rooster.width = Math.round(72 * s);
      rooster.height = Math.round(84 * s);
      rooster.targetX = computeRoosterTargetX();
      if (!running) rooster.x = rooster.targetX;

      gymGoal.width = Math.round(162 * s);
      gymGoal.height = Math.round(196 * s);

      if (!running && !finished) renderFrame();
    }

    /* ----------------------------------------------------------------------
       CONTROL DE SALTO (TOQUE EN CUALQUIER PARTE + BUFFER RESPONSIVO)
       ---------------------------------------------------------------------- */

    function requestJump() {
      if (!running || finished || player.enteringGym) return;

      if (!hintHidden) {
        hintHidden = true;
        tapHint?.classList.add('is-faded');
      }

      if (player.onGround) {
        executeJump();
      } else {
        // Buffer de 130ms por si toca justo antes de tocar el suelo
        player.jumpBuffer = 0.13;
      }
    }

    function executeJump() {
      const jumpVelocity = -Math.max(520, height * 0.65);
      player.vy = jumpVelocity;
      player.onGround = false;
      player.jumpBuffer = 0;
      player.hatVel = -4.2;
      audio.play('jump');

      const { groundY } = getLaneMetrics();
      for (let i = 0; i < 6; i++) {
        particles.push({
          x: player.x - 6 + (Math.random() - 0.5) * 20,
          y: groundY - 2,
          vx: -60 - Math.random() * 60,
          vy: -20 - Math.random() * 45,
          r: 3 + Math.random() * 2.5,
          color: '#ffffff',
          life: 0,
          maxLife: 0.35,
        });
      }
    }

    const onPointerDown = (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      requestJump();
    };

    const onKeyDown = (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        requestJump();
      }
    };

    root.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', resize);

    resize();

    /* ----------------------------------------------------------------------
       BUCLE DE SIMULACIÓN DEL RUNNER
       ---------------------------------------------------------------------- */

    let lastTime = 0;

    function loop(now) {
      if (!running || finished) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      update(dt);
      renderFrame();

      if (!finished) {
        rafId = requestAnimationFrame(loop);
      }
    }

    function spawnObstacle() {
      // Elegir tipo variando respecto al anterior
      let candidates = OBSTACLE_TYPES.filter((o) => o.type !== lastObstacleType);
      if (candidates.length === 0) candidates = OBSTACLE_TYPES;
      const tpl = candidates[Math.floor(Math.random() * candidates.length)];
      lastObstacleType = tpl.type;

      const s = Math.min(1.08, Math.max(0.86, width / 390));
      obstacles.push({
        type: tpl.type,
        src: tpl.src,
        x: width + 70,
        drawW: tpl.drawW * s,
        drawH: tpl.drawH * s,
        hitW: tpl.hitW * s,
        hitH: tpl.hitH * s,
        yOffset: tpl.yOffset * s,
        animPhase: Math.random() * Math.PI * 2,
      });
    }

    function update(dt) {
      elapsed += dt;
      const progress = Math.min(1, elapsed / RUN_DURATION_SEC);
      if (progressFill) {
        progressFill.style.width = `${(progress * 100).toFixed(1)}%`;
      }

      // Velocidad de carrera cómoda y ligeramente creciente
      const runSpeed = width * (0.64 + progress * 0.12); // ~250 -> ~296 px/s en 390px
      if (!player.enteringGym) {
        roadScroll = (roadScroll + runSpeed * dt) % 10000;
      }

      // 1. Física de salto de Aless
      const gravity = Math.max(1520, height * 1.9);
      if (!player.onGround) {
        player.vy += gravity * dt;
        player.yOffset += player.vy * dt;

        if (player.yOffset >= 0) {
          player.yOffset = 0;
          player.vy = 0;
          player.onGround = true;
          player.hatVel = 3.5;

          if (player.jumpBuffer > 0) {
            executeJump();
          }
        }
      }

      if (player.jumpBuffer > 0) {
        player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);
      }

      if (player.invulnTimer > 0) {
        player.invulnTimer = Math.max(0, player.invulnTimer - dt);
      }

      // Animación de carrera y gorro con resorte suave sin bajar sobre la cara
      player.runPhase += dt * (player.onGround ? 15 : 6);
      const hatTarget = player.onGround ? -0.03 : Math.max(-0.09, Math.min(0.09, player.vy * 0.00018));
      player.hatVel = (player.hatVel + (hatTarget - player.hatAngle) * 95 * dt) * Math.pow(0.08, dt);
      player.hatAngle = Math.max(-0.1, Math.min(0.1, player.hatAngle + player.hatVel * dt));

      // Polvo/nieve bajo los pies al correr
      const { groundY } = getLaneMetrics();
      if (player.onGround && Math.random() < dt * 11) {
        particles.push({
          x: player.x - 10,
          y: groundY - 3,
          vx: -runSpeed * 0.45,
          vy: -14 - Math.random() * 20,
          r: 2.5 + Math.random() * 2,
          color: 'rgba(255,255,255,0.85)',
          life: 0,
          maxLife: 0.3,
        });
      }

      // 2. Animación del Gallo perseguidor
      rooster.stridePhase += dt * 18;
      if (!player.enteringGym) {
        rooster.targetX = computeRoosterTargetX();
      } else {
        // Cuando llega al Gym, el gallo se queda atrás cansado
        rooster.targetX = -rooster.width;
      }
      rooster.x += (rooster.targetX - rooster.x) * Math.min(1, dt * 6.5);
      if (rooster.lungeBoost > 0) rooster.lungeBoost = Math.max(0, rooster.lungeBoost - dt * 2.5);

      if (Math.random() < dt * 9 && rooster.x > -20) {
        particles.push({
          x: rooster.x - 12,
          y: groundY - 3,
          vx: -runSpeed * 0.4,
          vy: -12 - Math.random() * 18,
          r: 2.5 + Math.random() * 2,
          color: 'rgba(235,245,255,0.75)',
          life: 0,
          maxLife: 0.28,
        });
      }

      // 3. Spawning de obstáculos (se detiene 3.2 s antes de la meta para despejar la llegada al Gym)
      if (elapsed < RUN_DURATION_SEC - 3.2) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnObstacle();
          // Separación amplia garantizada (1.55s a 2.15s) para aterrizar y volver a saltar con calma
          spawnTimer = 1.55 + Math.random() * 0.6;
        }
      } else if (!gymGoal.spawned && obstacles.length === 0) {
        gymGoal.spawned = true;
        gymGoal.x = width + gymGoal.width * 0.65;
      }

      // 4. Movimiento y colisión con obstáculos
      const pHitX = player.x;
      const pHitBottom = groundY + player.yOffset;
      const pHitTop = pHitBottom - player.height * 0.78;
      const pHalfW = player.width * 0.24;

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        ob.x -= runSpeed * dt;
        ob.animPhase += dt * 8;

        // Efectos vivos por tipo de obstáculo (gotas de agua de la señora / humo de la moto)
        if (ob.type === 'senora' && Math.random() < dt * 10) {
          particles.push({
            x: ob.x - ob.drawW * 0.34,
            y: groundY - ob.drawH * 0.52,
            vx: -75 - Math.random() * 45,
            vy: -35 + Math.random() * 30,
            r: 3.2,
            color: '#69ccf5',
            life: 0,
            maxLife: 0.35,
          });
        } else if (ob.type === 'moto' && Math.random() < dt * 12) {
          particles.push({
            x: ob.x + ob.drawW * 0.36,
            y: groundY - ob.drawH * 0.2,
            vx: 35 + Math.random() * 30,
            vy: -18 - Math.random() * 15,
            r: 4 + Math.random() * 2.5,
            color: 'rgba(220, 230, 242, 0.7)',
            life: 0,
            maxLife: 0.38,
          });
        }

        // Comprobar colisión si no es invulnerable
        if (player.invulnTimer <= 0 && !player.enteringGym) {
          const obLeft = ob.x - ob.hitW * 0.5;
          const obRight = ob.x + ob.hitW * 0.5;
          const obBottom = groundY + ob.yOffset;
          const obTop = obBottom - ob.hitH;

          const overlapX = pHitX + pHalfW > obLeft && pHitX - pHalfW < obRight;
          const overlapY = pHitBottom > obTop + 6 && pHitTop < obBottom;

          if (overlapX && overlapY) {
            handleObstacleHit(ob);
            if (finished) return;
          }
        }

        if (ob.x < -ob.drawW) {
          obstacles.splice(i, 1);
        }
      }

      // 5. Llegada a la fachada del Gym
      if (gymGoal.spawned) {
        const targetGymStopX = width * 0.74;
        if (gymGoal.x > targetGymStopX) {
          gymGoal.x = Math.max(targetGymStopX, gymGoal.x - runSpeed * dt);
        } else {
          // El Gym ya llegó a la pantalla: Aless corre hacia su puerta de cristal para ganar
          player.enteringGym = true;
          player.x += width * 0.38 * dt;

          if (player.x >= gymGoal.x - 6) {
            finished = true;
            running = false;
            audio.play('correct');

            for (let k = 0; k < 14; k++) {
              const ang = (Math.PI * 2 * k) / 14;
              particles.push({
                x: gymGoal.x,
                y: groundY - 60,
                vx: Math.cos(ang) * 90,
                vy: Math.sin(ang) * 90 - 20,
                r: 5,
                color: k % 2 === 0 ? '#ffd43b' : '#4cd972',
                life: 0,
                maxLife: 0.6,
              });
            }
            renderFrame();
            setTimeout(() => onWin(), 420);
            return;
          }
        }
      }

      // 6. Actualizar partículas
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life >= p.maxLife) particles.splice(i, 1);
      }
    }

    function handleObstacleHit() {
      hits += 1;
      player.invulnTimer = 1.25;
      rooster.lungeBoost = 1;
      rooster.targetX = computeRoosterTargetX();
      audio.play('hit');

      const livesRemaining = Math.max(0, MAX_HITS - hits);
      if (heartsPill) {
        heartsPill.innerHTML = renderHeartsHTML(livesRemaining, MAX_HITS);
        const allHearts = heartsPill.querySelectorAll('.heart-icon');
        allHearts[livesRemaining]?.classList.add('heart-lost');
      }

      const { groundY } = getLaneMetrics();
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI * 2 * i) / 10;
        particles.push({
          x: player.x,
          y: groundY + player.yOffset - player.height * 0.45,
          vx: Math.cos(ang) * 85,
          vy: Math.sin(ang) * 85,
          r: 4.5,
          color: i % 2 === 0 ? '#ff4d5a' : '#ffd43b',
          life: 0,
          maxLife: 0.45,
        });
      }

      if (hits >= MAX_HITS) {
        // 3.er choque: el gallo la alcanza
        rooster.x = player.x - player.width * 0.18;
        finished = true;
        running = false;
        renderFrame();
        setTimeout(() => onLose(), 520);
      }
    }

    /* ----------------------------------------------------------------------
       RENDERIZADO EN CANVAS (CALLE CON MOVIMIENTO + GYM + OBSTÁCULOS + GALLO + ALESS)
       ---------------------------------------------------------------------- */

    function renderFrame() {
      ctx.clearRect(0, 0, width, height);

      const bg = getBackgroundTransform();
      const lane = getLaneMetrics();

      // 1. Fondo calle navideña
      const bgImg = images.get(SPRITES.bg);
      if (bgImg) {
        ctx.drawImage(bgImg, bg.drawX, bg.drawY, bg.drawW, bg.drawH);
      }

      // 2. Superponer carril de asfalto con líneas amarillas en movimiento continuo (sensación real de velocidad)
      const asphaltH = lane.asphaltBottom - lane.asphaltTop;
      const grad = ctx.createLinearGradient(0, lane.asphaltTop, 0, lane.asphaltBottom);
      grad.addColorStop(0, '#4e5968');
      grad.addColorStop(1, '#37404c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, lane.asphaltTop + 3, width, asphaltH - 6);

      // Línea central amarilla animada corriendo hacia la izquierda
      const dashLen = 38;
      const gapLen = 30;
      const period = dashLen + gapLen;
      const offset = -(roadScroll % period);

      ctx.save();
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = Math.max(5, 11 * lane.scale);
      ctx.lineCap = 'round';
      for (let x = offset - period; x < width + period; x += period) {
        ctx.beginPath();
        ctx.moveTo(x, lane.centerLineY);
        ctx.lineTo(x + dashLen, lane.centerLineY);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Fachada de Meta (Gym) si ya apareció
      if (gymGoal.spawned) {
        const gymImg = images.get(SPRITES.gym);
        if (gymImg) {
          ctx.drawImage(
            gymImg,
            gymGoal.x - gymGoal.width * 0.5,
            lane.groundY - gymGoal.height + 10,
            gymGoal.width,
            gymGoal.height
          );
        }
      }

      // 4. Obstáculos animados
      for (const ob of obstacles) {
        const img = images.get(ob.src);
        if (!img) continue;

        ctx.save();
        const baseY = lane.groundY + ob.yOffset;
        ctx.translate(ob.x, baseY);

        if (ob.type === 'moto') {
          // Vibración e inclinación de caballito
          const wheelieRock = Math.sin(ob.animPhase * 1.6) * 0.055;
          const bounceY = Math.sin(ob.animPhase * 2.4) * 2.5;
          ctx.translate(0, bounceY);
          ctx.rotate(wheelieRock);
        } else if (ob.type === 'senora') {
          // Balanceo echando el tobo de agua
          const sway = Math.sin(ob.animPhase) * 0.045;
          ctx.rotate(sway);
        }

        ctx.drawImage(img, -ob.drawW / 2, -ob.drawH, ob.drawW, ob.drawH);
        ctx.restore();
      }

      // 5. Partículas (polvo, gotas de agua, chispas)
      for (const p of particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Dibujar al Gallo Navideño persiguiendo con zancadas vivas
      drawChasingRooster(lane.groundY);

      // 7. Dibujar a Aless articulada corriendo y saltando
      drawRunningAless(lane.groundY);
    }

    function drawChasingRooster(groundY) {
      const rImg = images.get(SPRITES.rooster);
      if (!rImg || rooster.x < -rooster.width) return;

      const hop = -Math.abs(Math.sin(rooster.stridePhase)) * 7;
      const peckTilt = 0.08 + Math.sin(rooster.stridePhase * 2) * 0.07 + rooster.lungeBoost * 0.14;

      // Sombra del gallo
      ctx.save();
      ctx.fillStyle = 'rgba(18, 30, 48, 0.28)';
      ctx.beginPath();
      ctx.ellipse(rooster.x, groundY - 2, rooster.width * 0.3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(rooster.x, groundY + hop);
      ctx.rotate(peckTilt);
      ctx.drawImage(rImg, -rooster.width * 0.5, -rooster.height, rooster.width, rooster.height);
      ctx.restore();
    }

    function drawRunningAless(groundY) {
      const headImg = images.get(SPRITES.head);
      const bodyImg = images.get(SPRITES.body);
      const hatImg = images.get(SPRITES.hat);

      const pw = player.width;
      const ph = player.height;

      const strideBob = player.onGround ? -Math.abs(Math.sin(player.runPhase)) * 7 : 0;
      const runLean = player.onGround ? 0.09 + Math.sin(player.runPhase) * 0.04 : 0.05;

      // Sombra que se encoge cuando salta alto
      const jumpRatio = Math.min(1, Math.abs(player.yOffset) / 150);
      const shadowScale = 1 - jumpRatio * 0.48;

      ctx.save();
      ctx.fillStyle = `rgba(18, 30, 48, ${(0.3 * shadowScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(player.x, groundY - 2, pw * 0.34 * shadowScale, 6.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      // Parpadeo semitransparente de invulnerabilidad tras tropezar (nunca desaparece del todo)
      if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 14) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }
      ctx.translate(player.x, groundY + player.yOffset + strideBob);
      ctx.rotate(runLean);

      // Leve estiramiento vertical en el aire
      if (!player.onGround) {
        ctx.scale(0.96, 1.04);
      }

      ctx.shadowColor = 'rgba(18, 32, 56, 0.25)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;

      // Capa 1: Cara bien despejada encima de la bufanda
      if (headImg) {
        const hh = ph * 0.41;
        const hw = hh * 1.188;
        ctx.save();
        ctx.translate(pw * 0.03, -ph * 0.52);
        ctx.rotate(-0.02);
        ctx.drawImage(headImg, -hw * 0.5, -hh * 0.84, hw, hh);
        ctx.restore();
      }

      // Capa 2: Cuerpo
      if (bodyImg) {
        const bh = ph * 0.56;
        const bw = bh * 0.968;
        ctx.drawImage(bodyImg, -bw / 2, -bh - ph * 0.03, bw, bh);
      }

      // Capa 3: Gorro navideño alto en la coronilla sin tapar frente ni lentes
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
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      },

      unmount() {
        running = false;
        finished = true;
        if (rafId) cancelAnimationFrame(rafId);
        root.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('resize', resize);
        root.remove();
      },
    };
  },
};
