/**
 * ORQUESTADOR CENTRAL DE LA APLICACIÓN — REGALO DE NAVIDAD PARA ALESS
 */

import { MAP_NODES } from './config.js';
import {
  getState,
  completeLevel,
  isDebugMode,
  unlockAllForDebug,
  triggerTestUnlockAnimation,
  resetProgress,
} from './state.js';
import { audio } from './audio.js';
import {
  initSnow,
  preloadImages,
  closeModal,
  showStartModal,
  showWinModal,
  showLoseModal,
  showDebugModal,
} from './ui.js';
import { mountLoadingScreen } from './screens/loading.js';
import { mountIntroScreen } from './screens/intro.js';
import { mountMapScreen } from './screens/map.js';
import { mountFinalScreen } from './screens/final.js';
import nivel1 from './games/nivel1.js';
import nivel2 from './games/nivel2.js';
import nivel3 from './games/nivel3.js';
import nivel4 from './games/nivel4.js';
import nivel5 from './games/nivel5.js';
import nivel6 from './games/nivel6.js';

// Registro completo de los 6 minijuegos
const GAME_REGISTRY = {
  1: nivel1,
  2: nivel2,
  3: nivel3,
  4: nivel4,
  5: nivel5,
  6: nivel6,
};

const stageEl = document.getElementById('stage');
const snowCanvas = document.getElementById('snow-canvas');
const globalControlsEl = document.getElementById('global-controls');
const btnSound = document.getElementById('btn-sound');
const soundIcon = document.getElementById('sound-icon');
const btnDebug = document.getElementById('btn-debug');

let activeScreenInstance = null;

/* ==========================================================================
   INICIALIZACIÓN GLOBAL
   ========================================================================== */

function bootstrap() {
  // 1. Nieve multicapa animada
  initSnow(snowCanvas);

  // 2. Audio (compatible con iPhone / Safari)
  audio.initGlobalUnlock();
  syncSoundButtonUI();

  btnSound?.addEventListener('click', () => {
    audio.toggleMute();
    syncSoundButtonUI();
  });

  // 3. Herramientas de prueba rápidas si la URL incluye ?debug=1
  if (isDebugMode() && btnDebug) {
    document.body.classList.add('has-debug');
    btnDebug.classList.remove('hidden');
    btnDebug.addEventListener('click', () => {
      audio.play('click');
      showDebugModal({
        onUnlockAll: () => {
          unlockAllForDebug();
          navigateTo('map');
        },
        onTestWalk: () => {
          const st = getState();
          const from = Math.min(6, Math.max(1, st.currentNode || 1));
          triggerTestUnlockAnimation(from);
          navigateTo('map');
        },
        onReset: () => {
          resetProgress();
          navigateTo('intro');
        },
      });
    });
  }

  // 4. Precarga no bloqueante de sprites clave de Inicio y Mapa
  preloadImages([
    'assets/images/inicio/fondo_inicio.jpg',
    'assets/images/inicio/sobre_cerrado.png',
    'assets/images/inicio/sobre_abierto.png',
    'assets/images/mapa/fondo_mapa.svg',
    'assets/images/mapa/candado_congelado.png',
    'assets/images/mapa/nodo_estrella.png',
    'assets/images/mapa/nodo_carta_final.png',
    'assets/images/personajes/aless_cara.png',
    'assets/images/personajes/aless_cuerpo_base.png',
    'assets/images/personajes/gorro_navidad.png',
    'assets/images/final/fondo_final.svg',
    'assets/images/final/papel_carta_final.svg',
  ]);

  // 5. Mostrar primero la pantalla de carga (~6 s) y luego abrir la pantalla correspondiente
  navigateTo('loading');
}

function syncSoundButtonUI() {
  const muted = audio.isMuted();
  if (soundIcon) {
    soundIcon.textContent = muted ? '🔇' : '🔊';
  }
  btnSound?.classList.toggle('is-muted', muted);
}

/* ==========================================================================
   NAVEGACIÓN LIMPIA ENTRE PANTALLAS
   ========================================================================== */

export function navigateTo(route, params = {}) {
  closeModal();

  if (activeScreenInstance) {
    try {
      activeScreenInstance.unmount?.();
    } catch (err) {
      console.error('Error al desmontar pantalla anterior:', err);
    }
    activeScreenInstance = null;
  }

  stageEl.innerHTML = '';
  globalControlsEl?.classList.toggle('hidden', route === 'loading');

  if (route === 'loading') {
    activeScreenInstance = mountLoadingScreen(stageEl, {
      onFinished: () => {
        const st = getState();
        navigateTo(st.introOpened ? 'map' : 'intro');
      },
    });
    return;
  }

  if (route === 'intro') {
    activeScreenInstance = mountIntroScreen(stageEl, {
      onUnlocked: () => navigateTo('map'),
    });
    return;
  }

  if (route === 'map') {
    activeScreenInstance = mountMapScreen(stageEl, {
      onSelectLevel: (levelId) => navigateTo('game', { levelId }),
      onSelectFinal: () => navigateTo('final'),
    });
    return;
  }

  if (route === 'final') {
    activeScreenInstance = mountFinalScreen(stageEl, {
      onBackToMap: () => navigateTo('map'),
    });
    return;
  }

  if (route === 'game') {
    activeScreenInstance = mountLevelFlow(stageEl, params.levelId);
  }
}

/* ==========================================================================
   CICLO DE VIDA ESTÁNDAR DE LOS 6 NIVELES (MODAL INICIO -> JUEGO -> VICTORIA/DERROTA)
   ========================================================================== */

function mountLevelFlow(container, levelId) {
  const nodeMeta = MAP_NODES.find((n) => n.id === levelId && n.type === 'level');
  if (!nodeMeta) {
    navigateTo('map');
    return { unmount() {} };
  }

  let gameInstance = null;
  let unmounted = false;

  const gameWrapper = document.createElement('section');
  gameWrapper.className = 'screen game-screen';
  container.appendChild(gameWrapper);

  const GameModule = GAME_REGISTRY[levelId];

  const handleWin = () => {
    if (unmounted) return;
    completeLevel(levelId);
    showWinModal({
      title: nodeMeta.winTitle,
      text: nodeMeta.winText,
      onBackToMap: () => navigateTo('map'),
    });
  };

  const handleLose = () => {
    if (unmounted) return;
    showLoseModal({
      title: nodeMeta.loseTitle,
      text: nodeMeta.loseText,
      onRetry: () => {
        startFreshAttempt(false);
      },
      onBackToMap: () => navigateTo('map'),
    });
  };

  function startFreshAttempt(showRulesFirst = true) {
    if (unmounted) return;

    if (gameInstance) {
      gameInstance.unmount?.();
      gameInstance = null;
    }
    gameWrapper.innerHTML = '';

    if (GameModule) {
      gameInstance = GameModule.mount(gameWrapper, {
        onWin: handleWin,
        onLose: handleLose,
        audio,
      });
    }

    if (showRulesFirst) {
      showStartModal({
        levelNumber: nodeMeta.id,
        title: nodeMeta.title,
        icon: nodeMeta.icon,
        text: nodeMeta.startText,
        onStart: () => {
          gameInstance?.start?.();
        },
        onBackToMap: () => navigateTo('map'),
      });
    } else {
      gameInstance?.start?.();
    }
  }

  startFreshAttempt(true);

  return {
    unmount() {
      unmounted = true;
      gameInstance?.unmount?.();
      gameWrapper.remove();
    },
  };
}

bootstrap();
