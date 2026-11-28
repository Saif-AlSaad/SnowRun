import { useEffect, useRef } from 'react';
import { Scene } from './components/Scene';
import { FxOverlays, Hud } from './ui/Hud';
import { Menus } from './ui/Menus';
import { runtime, clearInput } from './game/runtime';
import { useGameStore } from './game/store';
import { controller } from './game/controller';
import { audio } from './game/audio';

interface DragState {
  id: number;
  x0: number;
  t0: number;
  moved: boolean;
}

export default function App() {
  const drag = useRef<DragState | null>(null);

  useEffect(() => {
    // sync persisted mute preference before the AudioContext even exists
    audio.setMuted(useGameStore.getState().muted);

    const down = (e: KeyboardEvent) => {
      const st = useGameStore.getState();
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          runtime.input.left = true;
          e.preventDefault();
          break;
        case 'ArrowRight':
        case 'KeyD':
          runtime.input.right = true;
          e.preventDefault();
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          if (st.status === 'playing') runtime.jumpQueued = true;
          e.preventDefault();
          break;
        case 'ArrowDown':
        case 'KeyS':
          runtime.input.tuck = true;
          e.preventDefault();
          break;
        case 'KeyP':
        case 'Escape':
          if (st.status === 'playing') controller.pause();
          else if (st.status === 'paused') controller.resume();
          break;
        case 'KeyR':
          if (st.status === 'playing' || st.status === 'paused' || st.status === 'gameover') {
            controller.start();
          }
          break;
        case 'KeyM':
          controller.toggleMute();
          break;
        case 'Enter':
          if (st.status === 'menu' || st.status === 'gameover') controller.start();
          break;
      }
    };
    const up = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          runtime.input.left = false;
          break;
        case 'ArrowRight':
        case 'KeyD':
          runtime.input.right = false;
          break;
        case 'ArrowDown':
        case 'KeyS':
          runtime.input.tuck = false;
          break;
      }
    };
    const vis = () => {
      if (document.hidden) {
        drag.current = null;
        clearInput();
        if (useGameStore.getState().status === 'playing') controller.pause();
      }
    };
    const blur = () => {
      drag.current = null;
      clearInput();
      if (useGameStore.getState().status === 'playing') controller.pause();
    };
    const unlock = () => audio.ensure();

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pointerdown', unlock);
    };
  }, []);

  const isPlaying = () => useGameStore.getState().status === 'playing';

  return (
    <div
      className="relative h-dvh w-full touch-none select-none overflow-hidden bg-[#0d1b2e]"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('[data-ui]')) return;
        if (!isPlaying()) return;
        drag.current = { id: e.pointerId, x0: e.clientX, t0: performance.now(), moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        if (!isPlaying()) {
          drag.current = null;
          clearInput();
          return;
        }
        if (Math.abs(e.clientX - d.x0) > 8) d.moved = true;
        runtime.input.targetX = Math.max(
          -17,
          Math.min(17, ((e.clientX / window.innerWidth) * 2 - 1) * 20),
        );
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        if (!d.moved && performance.now() - d.t0 < 260 && isPlaying()) runtime.jumpQueued = true;
        drag.current = null;
        runtime.input.targetX = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
        runtime.input.targetX = null;
      }}
    >
      <Scene />
      <FxOverlays />
      <Hud />
      <Menus />
    </div>
  );
}
