/**
 * PANTALLA DEL MAPA — RECORRIDO ESTILO MARIO DS (VERTICAL 900x1600)
 * Incluye descongelado animado de candados y caminata articulada de Aless sobre la curva dorada.
 */

import { MAP_NODES, MAP_WINDING_PATH_D, STAGE_VIEWBOX } from '../config.js';
import {
  getState,
  consumePendingUnlock,
  isNodeUnlocked,
  isLevelCompleted,
  setCurrentNode,
} from '../state.js';
import { audio } from '../audio.js';
import {
  createAlessPuppet,
  setAlessPuppetMode,
  spawnBurstParticles,
} from '../ui.js';

export function mountMapScreen(container, { onSelectLevel, onSelectFinal }) {
  let destroyed = false;
  let interactionLocked = false;
  let walkRafId = null;
  const timers = [];

  const currentState = getState();
  const pendingUnlock = consumePendingUnlock();

  // Si hay una animación pendiente (ej. acaba de ganar Nivel 1 y se desbloquea Nodo 2),
  // renderizamos inicialmente el Nodo 2 aún con candado congelado y a Aless en el Nodo 1.
  const visualUnlockedMax = pendingUnlock
    ? Math.max(1, pendingUnlock.toNode - 1)
    : currentState.unlockedNode;

  const initialCharNodeId = pendingUnlock
    ? pendingUnlock.fromNode
    : currentState.currentNode;

  const completedCount = currentState.completedLevels.length;

  const screen = document.createElement('section');
  screen.className = 'screen map-screen';

  screen.innerHTML = `
    <!-- Banner superior discreto alineado con los controles globales -->
    <div class="map-title-banner">
      <span>🎄 Nuestro Camino</span>
      <span class="map-progress-chip">${completedCount}/6</span>
    </div>

    <div class="map-world" id="map-world">
      <img
        class="map-bg"
        src="assets/images/mapa/fondo_mapa.svg"
        alt="Mapa navideño nevado"
      />

      <!-- Humo y brillo ambiental vivo sobre la cabaña del mapa -->
      <div class="chimney-smoke-anchor" aria-hidden="true">
        <span class="smoke-puff"></span>
        <span class="smoke-puff"></span>
        <span class="smoke-puff"></span>
      </div>
      <div class="cottage-window-glow" aria-hidden="true"></div>

      <!-- SVG invisible con la curva exacta del camino dorado para interpolar caminata -->
      <svg
        class="map-path-svg"
        viewBox="0 0 ${STAGE_VIEWBOX.width} ${STAGE_VIEWBOX.height}"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path id="map-curve-path" d="${MAP_WINDING_PATH_D}" fill="none" />
      </svg>

      <!-- Capa de los 7 nodos -->
      <div class="map-nodes-layer" id="map-nodes-layer"></div>

      <!-- Personaje articulado de Aless -->
      <div class="map-character-anchor" id="map-char-anchor"></div>
    </div>
  `;

  container.appendChild(screen);

  const mapWorld = screen.querySelector('#map-world');
  const nodesLayer = screen.querySelector('#map-nodes-layer');
  const charAnchor = screen.querySelector('#map-char-anchor');
  const pathEl = screen.querySelector('#map-curve-path');

  // Insertar la marioneta articulada de Aless
  const puppet = createAlessPuppet('is-idle');
  charAnchor.appendChild(puppet);

  // Precalcular longitud sobre la curva SVG correspondiente a cada nodo (1..7)
  const nodePathLengths = computeNodePathLengths(pathEl, MAP_NODES);

  // Mapa de elementos DOM por id de nodo
  const nodeElements = new Map();

  // Determinar cuál es el siguiente objetivo sugerido para resaltar con anillo dorado
  const getNextTargetNodeId = (maxUnlocked) => {
    for (let id = 1; id <= 6; id++) {
      if (id <= maxUnlocked && !isLevelCompleted(id)) return id;
    }
    return maxUnlocked >= 7 ? 7 : maxUnlocked;
  };

  let activeTargetId = getNextTargetNodeId(visualUnlockedMax);

  for (const node of MAP_NODES) {
    const unlockedNow = node.id <= visualUnlockedMax || (isNodeUnlocked(node.id) && !pendingUnlock);
    const completed = node.type === 'level' && isLevelCompleted(node.id);
    const nodeEl = createNodeElement(node, {
      unlocked: unlockedNow,
      completed,
      isNextTarget: node.id === activeTargetId && unlockedNow,
    });

    nodeEl.addEventListener('click', () => handleNodeTap(node));
    nodesLayer.appendChild(nodeEl);
    nodeElements.set(node.id, nodeEl);
  }

  // Posicionar inicialmente a Aless en el nodo correspondiente
  let currentCharNodeId = initialCharNodeId;
  placeCharacterAtNode(currentCharNodeId);

  // Si venimos de ganar un nivel nuevo, ejecutar secuencia coreografiada:
  // 1) Descongelado del candado -> 2) Caminata de Aless por el camino dorado
  if (pendingUnlock) {
    interactionLocked = true;
    const { fromNode, toNode } = pendingUnlock;

    timers.push(
      setTimeout(() => {
        if (destroyed) return;
        runThawAndWalkSequence(fromNode, toNode);
      }, 380)
    );
  }

  /* ------------------------------------------------------------------------
     FUNCIONES INTERNAS DE POSICIONAMIENTO Y ANIMACIÓN
     ------------------------------------------------------------------------ */

  function toPercentCoords(x, y) {
    return {
      xPct: (x / STAGE_VIEWBOX.width) * 100,
      yPct: (y / STAGE_VIEWBOX.height) * 100,
    };
  }

  function placeCharacterAtCoords(x, y) {
    const { xPct, yPct } = toPercentCoords(x, y);
    // Pequeño offset vertical (+10 unidades lógicas) para que sus botas pisen el centro de la plataforma
    charAnchor.style.left = `${xPct.toFixed(3)}%`;
    charAnchor.style.top = `${(yPct + 0.7).toFixed(3)}%`;
  }

  function placeCharacterAtNode(nodeId) {
    const node = MAP_NODES.find((n) => n.id === nodeId) || MAP_NODES[0];
    placeCharacterAtCoords(node.x, node.y);
  }

  function spawnStepSnowPuff(x, y) {
    const { xPct, yPct } = toPercentCoords(x, y);
    const puff = document.createElement('span');
    puff.className = 'snow-step-puff';
    puff.style.left = `${xPct.toFixed(2)}%`;
    puff.style.top = `${(yPct + 0.5).toFixed(2)}%`;
    mapWorld.appendChild(puff);
    setTimeout(() => puff.remove(), 760);
  }

  function walkCharacterBetweenNodes(fromId, toId, durationMs = 1300) {
    return new Promise((resolve) => {
      if (destroyed || fromId === toId) {
        placeCharacterAtNode(toId);
        resolve();
        return;
      }

      const startLen = nodePathLengths.get(fromId) ?? 0;
      const endLen = nodePathLengths.get(toId) ?? startLen;
      const startTime = performance.now();
      let lastStepSoundAt = 0;

      setAlessPuppetMode(puppet, 'is-walking');

      function frame(now) {
        if (destroyed) {
          resolve();
          return;
        }

        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        // EaseInOutCubic suave
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

        const currentLen = startLen + (endLen - startLen) * eased;
        const pt = pathEl.getPointAtLength(currentLen);
        placeCharacterAtCoords(pt.x, pt.y);

        // Huellitas de nieve y sonido sutil de pasitos cada ~210ms
        if (now - lastStepSoundAt > 210 && t > 0.05 && t < 0.96) {
          lastStepSoundAt = now;
          spawnStepSnowPuff(pt.x, pt.y);
          audio.play('step');
        }

        if (t < 1) {
          walkRafId = requestAnimationFrame(frame);
        } else {
          currentCharNodeId = toId;
          setCurrentNode(toId);
          placeCharacterAtNode(toId);
          setAlessPuppetMode(puppet, 'is-celebrating');

          const targetNode = MAP_NODES.find((n) => n.id === toId);
          if (targetNode) {
            const { xPct, yPct } = toPercentCoords(targetNode.x, targetNode.y);
            spawnBurstParticles(mapWorld, {
              xPercent: xPct,
              yPercent: yPct - 4,
              count: 10,
              symbols: ['✨', '⭐', '❄️'],
              spread: 70,
            });
          }

          timers.push(
            setTimeout(() => {
              if (!destroyed) setAlessPuppetMode(puppet, 'is-idle');
              resolve();
            }, 620)
          );
        }
      }

      walkRafId = requestAnimationFrame(frame);
    });
  }

  async function runThawAndWalkSequence(fromId, toId) {
    const targetEl = nodeElements.get(toId);
    const targetNode = MAP_NODES.find((n) => n.id === toId);

    if (targetEl && targetNode) {
      const { xPct, yPct } = toPercentCoords(targetNode.x, targetNode.y);

      // Paso 1: Temblor y rotura del candado congelado
      audio.play('thaw');
      targetEl.classList.add('is-thawing');

      spawnBurstParticles(mapWorld, {
        xPercent: xPct,
        yPercent: yPct - 2,
        count: 14,
        symbols: ['❄️', '💎', '✨', '🧊'],
        spread: 95,
      });

      await waitMs(740);
      if (destroyed) return;

      // Paso 2: Revelar estrella desbloqueada (o regalo de Carta Final)
      updateNodeVisualAsUnlocked(targetEl, targetNode);

      // Actualizar anillo de objetivo
      nodeElements.forEach((el) => el.classList.remove('is-next-target'));
      targetEl.classList.add('is-next-target');

      spawnBurstParticles(mapWorld, {
        xPercent: xPct,
        yPercent: yPct - 3,
        count: 14,
        symbols: ['🌟', '✨', '💛'],
        spread: 105,
      });

      await waitMs(280);
      if (destroyed) return;
    }

    // Paso 3: Aless camina desde el nodo anterior hasta el recién desbloqueado
    await walkCharacterBetweenNodes(fromId, toId, 1380);
    if (destroyed) return;

    interactionLocked = false;
  }

  async function handleNodeTap(node) {
    if (interactionLocked || destroyed) return;

    const unlocked = isNodeUnlocked(node.id);
    const nodeEl = nodeElements.get(node.id);

    if (!unlocked) {
      // Feedback vivo cuando toca un candado aún congelado
      audio.play('locked');
      if (nodeEl) {
        const wrap = nodeEl.querySelector('.map-node__sprite-wrap');
        wrap?.classList.remove('shake');
        void wrap?.offsetWidth;
        wrap?.classList.add('shake');

        const { xPct, yPct } = toPercentCoords(node.x, node.y);
        spawnBurstParticles(mapWorld, {
          xPercent: xPct,
          yPercent: yPct - 2,
          count: 6,
          symbols: ['❄️', '🧊'],
          spread: 55,
        });
      }
      return;
    }

    audio.play('click');

    // Si Aless está parada en otro nodo distinto, que camine ágilmente hasta el nodo elegido
    if (currentCharNodeId !== node.id) {
      interactionLocked = true;
      const distNodes = Math.abs(node.id - currentCharNodeId);
      const walkTime = Math.min(1350, 480 + distNodes * 240);
      await walkCharacterBetweenNodes(currentCharNodeId, node.id, walkTime);
      if (destroyed) return;
      interactionLocked = false;
    } else {
      setCurrentNode(node.id);
    }

    if (node.type === 'final') {
      onSelectFinal?.();
    } else {
      onSelectLevel?.(node.id);
    }
  }

  function waitMs(ms) {
    return new Promise((resolve) => {
      const id = setTimeout(resolve, ms);
      timers.push(id);
    });
  }

  return {
    unmount() {
      destroyed = true;
      if (walkRafId) cancelAnimationFrame(walkRafId);
      timers.forEach((t) => clearTimeout(t));
      screen.remove();
    },
  };
}

/* ==========================================================================
   HELPERS DE NODOS Y GEOMETRÍA DEL CAMINO SVG
   ========================================================================== */

function createNodeElement(node, { unlocked, completed, isNextTarget }) {
  const isFinal = node.type === 'final';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = [
    'map-node',
    isFinal ? 'node-final' : '',
    unlocked ? 'is-unlocked' : 'is-locked',
    completed ? 'is-completed' : '',
    isNextTarget ? 'is-next-target' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const xPct = (node.x / STAGE_VIEWBOX.width) * 100;
  const yPct = (node.y / STAGE_VIEWBOX.height) * 100;
  btn.style.left = `${xPct.toFixed(3)}%`;
  btn.style.top = `${yPct.toFixed(3)}%`;
  btn.setAttribute(
    'aria-label',
    unlocked ? `${node.title} (Desbloqueado)` : `${node.title} (Bloqueado)`
  );

  const imgSrc = !unlocked
    ? 'assets/images/mapa/candado_congelado.png'
    : isFinal
    ? 'assets/images/mapa/nodo_carta_final.png'
    : 'assets/images/mapa/nodo_estrella.png';

  const badgeText = isFinal
    ? unlocked
      ? '💌'
      : '🔒'
    : completed
    ? '✓'
    : `${node.id}`;

  btn.innerHTML = `
    <span class="map-node__ring" aria-hidden="true"></span>
    ${
      isFinal && unlocked
        ? '<span class="final-ready-pill">¡Ábreme!</span>'
        : ''
    }
    <span class="map-node__sprite-wrap">
      <img class="map-node__img" src="${imgSrc}" alt="${node.title}" />
    </span>
    <span class="map-node__badge">${badgeText}</span>
  `;

  return btn;
}

function updateNodeVisualAsUnlocked(nodeEl, node) {
  const isFinal = node.type === 'final';
  nodeEl.classList.remove('is-locked', 'is-thawing');
  nodeEl.classList.add('is-unlocked', 'just-unlocked');
  nodeEl.setAttribute('aria-label', `${node.title} (Desbloqueado)`);

  const img = nodeEl.querySelector('.map-node__img');
  if (img) {
    img.src = isFinal
      ? 'assets/images/mapa/nodo_carta_final.png'
      : 'assets/images/mapa/nodo_estrella.png';
  }

  const badge = nodeEl.querySelector('.map-node__badge');
  if (badge) {
    badge.textContent = isFinal ? '💌' : `${node.id}`;
  }

  if (isFinal && !nodeEl.querySelector('.final-ready-pill')) {
    const pill = document.createElement('span');
    pill.className = 'final-ready-pill';
    pill.textContent = '¡Ábreme!';
    nodeEl.prepend(pill);
  }
}

function computeNodePathLengths(pathEl, nodes) {
  const result = new Map();
  if (!pathEl || typeof pathEl.getTotalLength !== 'function') {
    nodes.forEach((n) => result.set(n.id, 0));
    return result;
  }

  const total = pathEl.getTotalLength();
  const SAMPLES = 450;
  const sampled = [];

  for (let i = 0; i <= SAMPLES; i++) {
    const len = (total * i) / SAMPLES;
    const pt = pathEl.getPointAtLength(len);
    sampled.push({ len, x: pt.x, y: pt.y });
  }

  for (const node of nodes) {
    let bestLen = 0;
    let bestDistSq = Infinity;
    for (const s of sampled) {
      const dx = s.x - node.x;
      const dy = s.y - node.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestLen = s.len;
      }
    }
    result.set(node.id, bestLen);
  }

  return result;
}
