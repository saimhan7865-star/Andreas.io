import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  GameOverModal,
  InstructionsModal,
  InventoryModal,
  PauseModal,
  SettingsModal,
  VictoryModal,
} from './components/Overlays';
import { TitleMenu } from './components/TitleMenu';
import { WildSurvivalEngine } from './game/engine';
import { DEFAULT_SETTINGS, GameSettings, HudSnapshot } from './game/types';

const SETTINGS_KEY = 'wild_survival_3d_settings';

function loadSavedSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WildSurvivalEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    try {
      const engine = new WildSurvivalEngine(mount, loadSavedSettings(), (snapshot) => {
        setHud(snapshot);
      });
      engineRef.current = engine;
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed.');
    }

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.updateSettings(patch);
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // ignore if unsupported in iframe
    }
  };

  const mode = hud?.mode ?? 'menu';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e1311]">
      {/* Isolated WebGL canvas host */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Graceful fallback if WebGL is unavailable */}
      {webglError && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0e1311] p-8 text-center">
          <h1 className="font-display text-4xl font-bold tracking-wider text-[#e2a44d]">WILD SURVIVAL 3D</h1>
          <p className="mt-3 max-w-md text-sm text-[#d9dcd6]">
            Unable to start the 3D renderer in this browser ({webglError}). Try enabling hardware acceleration or using a modern WebGL-capable browser.
          </p>
        </div>
      )}

      {/* Main Menu overlay over live 3D valley camera pan */}
      {!webglError && mode === 'menu' && !showSettings && !showInstructions && (
        <TitleMenu
          bestDays={hud?.stats.bestDays ?? 1}
          isFullscreen={isFullscreen}
          onPlay={() => engineRef.current?.startGame()}
          onOpenSettings={() => setShowSettings(true)}
          onOpenInstructions={() => setShowInstructions(true)}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {/* Playing HUD */}
      {!webglError && hud && mode === 'playing' && (
        <GameHud
          hud={hud}
          isFullscreen={isFullscreen}
          muted={settings.muted}
          touchMode={settings.touchControls}
          onToggleMute={() => updateSettings({ muted: !settings.muted })}
          onToggleFullscreen={toggleFullscreen}
          onPause={() => engineRef.current?.setMode('paused')}
          onOpenInventory={() => engineRef.current?.setMode('inventory')}
          onSelectHotbar={(idx) => engineRef.current?.selectHotbar(idx)}
          onStartBuild={(item) => engineRef.current?.startBuildMode(item)}
          onPlaceBuild={() => engineRef.current?.placeCurrentBuild()}
          onRotateBuild={() => engineRef.current?.rotateBuildMode()}
          onCancelBuild={() => engineRef.current?.cancelBuildMode()}
          onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onTouchLook={(dx, dy) => engineRef.current?.applyTouchLook(dx, dy)}
          onTouchSprint={(active) => engineRef.current?.setTouchSprint(active)}
          onTouchJump={() => engineRef.current?.triggerTouchJump()}
          onTouchInteract={() => engineRef.current?.triggerInteract()}
          onTouchAttack={() => engineRef.current?.triggerAttack()}
        />
      )}

      {/* Pause Modal */}
      {mode === 'paused' && !showSettings && !showInstructions && (
        <PauseModal
          onResume={() => engineRef.current?.setMode('playing')}
          onOpenSettings={() => setShowSettings(true)}
          onOpenInstructions={() => setShowInstructions(true)}
          onRestart={() => engineRef.current?.restartGame()}
          onMainMenu={() => engineRef.current?.setMode('menu')}
        />
      )}

      {/* Inventory & Crafting Modal */}
      {hud && mode === 'inventory' && !showSettings && !showInstructions && (
        <InventoryModal
          hud={hud}
          onClose={() => engineRef.current?.setMode('playing')}
          onCraft={(id) => engineRef.current?.craftRecipe(id)}
          onEat={() => engineRef.current?.consumeFood()}
          onDrink={() => engineRef.current?.drinkFromFlask()}
          onHeal={() => engineRef.current?.useBandage()}
          onBuild={(item) => engineRef.current?.startBuildMode(item)}
        />
      )}

      {/* Victory Modal */}
      {hud && mode === 'victory' && (
        <VictoryModal
          hud={hud}
          onContinue={() => engineRef.current?.continueEndless()}
          onRestart={() => engineRef.current?.restartGame()}
          onMainMenu={() => engineRef.current?.setMode('menu')}
        />
      )}

      {/* Game Over Modal */}
      {hud && mode === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRestart={() => engineRef.current?.restartGame()}
          onMainMenu={() => engineRef.current?.setMode('menu')}
        />
      )}

      {/* Settings Modal (accessible from Menu & Pause) */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Instructions Modal (accessible from Menu & Pause) */}
      {showInstructions && <InstructionsModal onClose={() => setShowInstructions(false)} />}
    </div>
  );
}
