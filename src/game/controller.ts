import { useGameStore } from './store';
import { clearInput, resetRuntime, runtime } from './runtime';
import { audio } from './audio';

/* Glue between the simulation, the UI store and the audio engine. */

export const controller = {
  start() {
    resetRuntime();
    audio.ensure();
    audio.resume();
    audio.stopMusic();
    audio.stopLoops();
    audio.click();
    audio.startMusic();
    audio.startLoops();
    useGameStore.getState().startGame();
  },

  pause() {
    const s = useGameStore.getState();
    if (s.status !== 'playing') return;
    clearInput();
    s.pauseGame();
    audio.suspend();
  },

  resume() {
    const s = useGameStore.getState();
    if (s.status !== 'paused') return;
    audio.resume();
    s.resumeGame();
  },

  buried() {
    const st = useGameStore.getState();
    st.setScore(Math.floor(runtime.scoreFloat));
    audio.buriedSwell();
  },

  gameover() {
    const st = useGameStore.getState();
    st.setScore(Math.floor(runtime.scoreFloat));
    audio.gameoverTone();
    audio.stopLoops();
    audio.stopMusic();
    st.endGame({
      dist: runtime.distance,
      gates: runtime.gates,
      air: runtime.bestAir,
      top: runtime.topSpeed,
      combo: runtime.bestCombo,
    });
  },

  menu() {
    clearInput();
    resetRuntime();
    audio.stopLoops();
    audio.stopMusic();
    audio.click();
    useGameStore.getState().toMenu();
  },

  toggleQuality() {
    const st = useGameStore.getState();
    audio.click();
    st.setQuality(st.quality === 'high' ? 'low' : 'high');
  },

  toggleMute() {
    const st = useGameStore.getState();
    const next = !st.muted;
    st.setMuted(next);
    audio.setMuted(next);
  },
};
