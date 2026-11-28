import { create } from 'zustand';

export type Status = 'menu' | 'playing' | 'paused' | 'gameover';
export type Tone = 'info' | 'danger' | 'air';

export interface RunStats {
  dist: number;
  gates: number;
  air: number;
  top: number;
}

export interface Msg {
  id: number;
  text: string;
  tone: Tone;
}

function lsGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lsSet(key: string, val: string) {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    /* ignore */
  }
}

let msgId = 0;

interface GameStore {
  status: Status;
  score: number;
  best: number;
  newBest: boolean;
  gates: number;
  muted: boolean;
  msg: Msg | null;
  stats: RunStats;

  setScore: (n: number) => void;
  setGates: (n: number) => void;
  setMuted: (m: boolean) => void;
  pushMsg: (text: string, tone: Tone) => void;
  startGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  endGame: (stats: RunStats) => void;
}

export const useGameStore = create<GameStore>()((set, get) => ({
  status: 'menu',
  score: 0,
  best: Number(lsGet('powderrun-best') ?? 0) || 0,
  newBest: false,
  gates: 0,
  muted: lsGet('powderrun-muted') === '1',
  msg: null,
  stats: { dist: 0, gates: 0, air: 0, top: 0 },

  setScore: (n) => set({ score: n }),
  setGates: (n) => set({ gates: n }),
  setMuted: (m) => {
    lsSet('powderrun-muted', m ? '1' : '0');
    set({ muted: m });
  },
  pushMsg: (text, tone) => set({ msg: { id: ++msgId, text, tone } }),

  startGame: () =>
    set({
      status: 'playing',
      score: 0,
      gates: 0,
      newBest: false,
      msg: { id: ++msgId, text: 'GO!', tone: 'air' },
      stats: { dist: 0, gates: 0, air: 0, top: 0 },
    }),

  pauseGame: () => set({ status: 'paused' }),
  resumeGame: () => set({ status: 'playing' }),

  endGame: (stats) => {
    const { score, best } = get();
    const isBest = score > best;
    if (isBest) lsSet('powderrun-best', String(score));
    set({ status: 'gameover', best: isBest ? score : best, newBest: isBest && score > 0, stats });
  },
}));
