/**
 * GESTIÓN DE ESTADO Y PERSISTENCIA EN LOCALSTORAGE
 */

const STORAGE_KEY = 'aless_navidad_v1';

const DEFAULT_STATE = {
  introOpened: false,
  unlockedNode: 1, // 1..7 (7 = Carta Final)
  completedLevels: [], // [1, 2, ...]
  currentNode: 1, // Posición actual de Aless en el mapa
  pendingUnlockAnimation: null, // { fromNode, toNode }
};

let state = loadState();

export function isDebugMode() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('debug') === '1';
  } catch {
    return false;
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredCloneSafe(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      introOpened: Boolean(parsed.introOpened),
      unlockedNode: clampNode(parsed.unlockedNode ?? 1),
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((n) => Number.isInteger(n) && n >= 1 && n <= 6)
        : [],
      currentNode: clampNode(parsed.currentNode ?? 1),
      pendingUnlockAnimation: parsed.pendingUnlockAnimation || null,
    };
  } catch {
    return structuredCloneSafe(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Safari Private Mode o cuota llena: continuar en memoria sin fallar
  }
}

function structuredCloneSafe(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function clampNode(n) {
  const num = Number(n) || 1;
  return Math.max(1, Math.min(7, num));
}

export function getState() {
  return structuredCloneSafe(state);
}

export function markIntroOpened() {
  state.introOpened = true;
  saveState();
}

export function isNodeUnlocked(nodeId) {
  if (isDebugMode() && state._debugUnlockAll) return true;
  return nodeId <= state.unlockedNode;
}

export function isLevelCompleted(levelId) {
  return state.completedLevels.includes(levelId);
}

export function setCurrentNode(nodeId) {
  state.currentNode = clampNode(nodeId);
  saveState();
}

/**
 * Marca un nivel (1..6) como completado.
 * Si desbloquea el siguiente nodo por primera vez, agenda la animación
 * de descongelado + caminata de Aless al regresar al Mapa.
 */
export function completeLevel(levelId) {
  const lvl = Number(levelId);
  if (lvl < 1 || lvl > 6) return;

  if (!state.completedLevels.includes(lvl)) {
    state.completedLevels.push(lvl);
    state.completedLevels.sort((a, b) => a - b);
  }

  const nextNode = clampNode(lvl + 1);
  if (nextNode > state.unlockedNode) {
    state.pendingUnlockAnimation = {
      fromNode: lvl,
      toNode: nextNode,
    };
    state.unlockedNode = nextNode;
    // Mantenemos temporalmente currentNode en lvl hasta que la caminata termine
    state.currentNode = lvl;
  } else {
    state.currentNode = lvl;
  }

  saveState();
}

export function consumePendingUnlock() {
  const pending = state.pendingUnlockAnimation;
  if (pending) {
    state.pendingUnlockAnimation = null;
    state.currentNode = clampNode(pending.toNode);
    saveState();
  }
  return pending;
}

export function unlockAllForDebug() {
  state.introOpened = true;
  state.unlockedNode = 7;
  state.completedLevels = [1, 2, 3, 4, 5, 6];
  state.pendingUnlockAnimation = null;
  saveState();
}

export function triggerTestUnlockAnimation(fromNode = 1) {
  const from = Math.max(1, Math.min(6, Number(fromNode) || 1));
  const to = from + 1;
  state.introOpened = true;
  state.unlockedNode = to;
  state.currentNode = from;
  state.pendingUnlockAnimation = { fromNode: from, toNode: to };
  saveState();
}

export function resetProgress() {
  state = structuredCloneSafe(DEFAULT_STATE);
  saveState();
}
