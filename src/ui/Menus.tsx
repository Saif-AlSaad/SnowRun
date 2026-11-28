import type { ReactNode } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Flag,
  Gauge,
  Home,
  MountainSnow,
  MousePointer2,
  Play,
  RotateCcw,
  Route,
  Sliders,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useGameStore } from '../game/store';
import { controller } from '../game/controller';

function Chip({ children, delay }: { children: ReactNode; delay: string }) {
  return (
    <div
      style={{ animationDelay: delay }}
      className="rise-in flex items-center gap-2 border border-white/25 bg-slate-950/40 px-3 py-1.5 text-[11px] font-bold tracking-[0.14em] text-slate-100/90 backdrop-blur-sm"
    >
      {children}
    </div>
  );
}

function MuteButton() {
  const muted = useGameStore((s) => s.muted);
  const quality = useGameStore((s) => s.quality);
  return (
    <div className="absolute bottom-5 right-5 flex gap-2">
      <button
        data-ui
        onClick={controller.toggleQuality}
        aria-label="Toggle graphics quality"
        className="icon-btn flex h-11 items-center gap-1.5 border border-white/25 bg-white/10 px-3 text-[11px] font-bold tracking-[0.2em] text-white backdrop-blur-sm"
      >
        <Sliders size={14} /> {quality.toUpperCase()}
      </button>
      <button
        data-ui
        onClick={controller.toggleMute}
        aria-label="Toggle sound"
        className="icon-btn flex h-11 w-11 items-center justify-center border border-white/25 bg-white/10 text-white backdrop-blur-sm"
      >
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
    </div>
  );
}

function MenuScreen() {
  const best = useGameStore((s) => s.best);
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(13,27,46,0.05)_0%,rgba(13,27,46,0.72)_82%)] px-4">
      <div className="rise-in text-center" style={{ animationDelay: '0.05s' }}>
        <p className="mb-3 flex items-center justify-center gap-2 text-[11px] font-bold tracking-[0.5em] text-sky-100/80">
          <MountainSnow size={14} /> PEAK DISTRICT 9 — GOLDEN HOUR
        </p>
        <h1 className="font-display text-8xl leading-none tracking-[0.04em] text-white md:text-9xl">
          POWDER
          <span className="text-amber-300">RUN</span>
        </h1>
        <div className="beam-x mx-auto mt-4 h-px w-72 bg-gradient-to-r from-transparent via-amber-200 to-transparent" />
        <p className="mt-4 text-sm font-bold tracking-[0.32em] text-slate-200/90">
          CARVE. JUMP. OUTRUN THE AVALANCHE.
        </p>
      </div>

      <div className="mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-2">
        <Chip delay="0.2s">
          <ArrowLeft size={13} />
          <ArrowRight size={13} /> STEER — A / D
        </Chip>
        <Chip delay="0.26s">
          <ArrowUp size={13} /> JUMP · AIR 360° — SPACE
        </Chip>
        <Chip delay="0.32s">
          <ArrowDown size={13} /> TUCK BOOST — S
        </Chip>
        <Chip delay="0.38s">
          <MousePointer2 size={13} /> DRAG · TAP — TOUCH
        </Chip>
        <Chip delay="0.44s">
          <Flag size={13} /> GATE STREAK +100×
        </Chip>
        <Chip delay="0.5s">
          <Wind size={13} /> WIPEOUTS FEED THE AVALANCHE
        </Chip>
      </div>

      <button
        data-ui
        onClick={controller.start}
        style={{ animationDelay: '0.62s' }}
        className="snow-btn rise-in mt-9 flex items-center gap-3 rounded-full bg-white/95 px-10 py-4 font-display text-xl tracking-[0.25em] text-slate-900 shadow-[0_10px_36px_rgba(2,12,27,0.4)]"
      >
        <Play size={20} strokeWidth={2.8} /> DROP IN
      </button>
      <p className="rise-in mt-3 text-[10px] font-bold tracking-[0.35em] text-slate-300/70" style={{ animationDelay: '0.72s' }}>
        OR PRESS ENTER
      </p>

      {best > 0 && (
        <div
          className="rise-in mt-6 flex items-center gap-2 border border-amber-200/40 bg-amber-950/40 px-4 py-1.5 text-[12px] font-bold tracking-[0.25em] text-amber-100 backdrop-blur-sm"
          style={{ animationDelay: '0.82s' }}
        >
          <Trophy size={13} /> BEST RUN — {best.toLocaleString('en-US')}
        </div>
      )}
      <MuteButton />
    </div>
  );
}

function PauseScreen() {
  const score = useGameStore((s) => s.score);
  const quality = useGameStore((s) => s.quality);
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/55 backdrop-blur-[6px] px-4">
      <h2 className="rise-in font-display text-7xl tracking-[0.08em] text-white">PAUSED</h2>
      <p className="rise-in mt-2 font-display text-2xl text-slate-200/90" style={{ animationDelay: '0.1s' }}>
        {score.toLocaleString('en-US')} PTS
      </p>
      <div className="rise-in mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: '0.2s' }}>
        <button
          data-ui
          onClick={controller.resume}
          className="snow-btn flex items-center gap-2.5 rounded-full bg-white/95 px-8 py-3.5 font-display text-base tracking-[0.22em] text-slate-900"
        >
          <Play size={16} strokeWidth={2.8} /> RESUME
        </button>
        <button
          data-ui
          onClick={controller.start}
          className="snow-btn flex items-center gap-2.5 rounded-full border border-white/40 bg-white/10 px-8 py-3.5 font-display text-base tracking-[0.22em] text-white backdrop-blur-sm"
        >
          <RotateCcw size={16} strokeWidth={2.6} /> RESTART
        </button>
        <button
          data-ui
          onClick={controller.menu}
          className="snow-btn flex items-center gap-2.5 rounded-full border border-white/30 bg-white/5 px-6 py-3.5 font-display text-base tracking-[0.22em] text-slate-200 backdrop-blur-sm"
        >
          <Home size={16} strokeWidth={2.4} /> MENU
        </button>
      </div>
      <button
        data-ui
        onClick={controller.toggleQuality}
        className="icon-btn rise-in mt-5 flex items-center gap-2 border border-white/25 bg-white/10 px-4 py-1.5 text-[11px] font-bold tracking-[0.24em] text-slate-200"
        style={{ animationDelay: '0.26s' }}
      >
        <Sliders size={13} /> GRAPHICS: {quality.toUpperCase()}
      </button>
      <p className="rise-in mt-5 text-[10px] font-bold tracking-[0.35em] text-slate-400" style={{ animationDelay: '0.3s' }}>
        P / ESC — RESUME · R — RESTART · M — MUTE
      </p>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  delay,
  accent,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  delay: string;
  accent: string;
}) {
  return (
    <div
      style={{ animationDelay: delay }}
      className="rise-in flex min-w-[132px] flex-col items-center gap-1 border border-white/15 bg-slate-950/45 px-5 py-3 backdrop-blur-sm"
    >
      <span className={accent}>{icon}</span>
      <span className="font-display text-2xl text-white">{value}</span>
      <span className="text-[9px] font-bold tracking-[0.3em] text-slate-400">{label}</span>
    </div>
  );
}

function GameOverScreen() {
  const score = useGameStore((s) => s.score);
  const best = useGameStore((s) => s.best);
  const stats = useGameStore((s) => s.stats);
  const newBest = useGameStore((s) => s.newBest);

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(13,27,46,0.3)_0%,rgba(13,27,46,0.85)_82%)] px-4">
      <p className="rise-in text-[11px] font-bold tracking-[0.5em] text-sky-200/70">THE MOUNTAIN ALWAYS WINS</p>
      <h2 className="rise-in mt-2 font-display text-7xl leading-none tracking-[0.06em] text-white md:text-8xl" style={{ animationDelay: '0.08s' }}>
        BURIED
      </h2>
      {newBest && (
        <div className="rise-in pulse-danger mt-4 flex items-center gap-2 border border-amber-200/60 bg-amber-900/50 px-4 py-1.5 font-display text-base tracking-[0.3em] text-amber-200">
          <Award size={15} /> NEW RECORD
        </div>
      )}

      <div className="mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-2">
        <Stat icon={<Trophy size={16} />} label="FINAL SCORE" value={score.toLocaleString('en-US')} delay="0.16s" accent="text-sky-300" />
        <Stat icon={<Award size={16} />} label="BEST" value={best.toLocaleString('en-US')} delay="0.22s" accent="text-amber-300" />
        <Stat icon={<Route size={16} />} label="DISTANCE" value={`${(stats.dist / 1000).toFixed(2)} KM`} delay="0.28s" accent="text-emerald-300" />
        <Stat icon={<Flag size={16} />} label="GATES" value={String(stats.gates)} delay="0.34s" accent="text-sky-300" />
        <Stat icon={<Sparkles size={16} />} label="BEST STREAK" value={`${stats.combo}X`} delay="0.38s" accent="text-amber-300" />
        <Stat icon={<Gauge size={16} />} label="TOP SPEED" value={`${Math.round(stats.top * 3.6)} KM/H`} delay="0.42s" accent="text-red-300" />
        <Stat icon={<Timer size={16} />} label="LONGEST AIR" value={`${stats.air.toFixed(2)} S`} delay="0.46s" accent="text-amber-300" />
      </div>

      <div className="rise-in mt-9 flex flex-wrap justify-center gap-3" style={{ animationDelay: '0.56s' }}>
        <button
          data-ui
          onClick={controller.start}
          className="snow-btn flex items-center gap-3 rounded-full bg-white/95 px-10 py-4 font-display text-xl tracking-[0.25em] text-slate-900 shadow-[0_10px_36px_rgba(2,12,27,0.4)]"
        >
          <RotateCcw size={20} strokeWidth={2.6} /> RIDE AGAIN
        </button>
        <button
          data-ui
          onClick={controller.menu}
          className="snow-btn flex items-center gap-2.5 rounded-full border border-white/35 bg-white/10 px-7 py-4 font-display text-xl tracking-[0.22em] text-white backdrop-blur-sm"
        >
          <Home size={18} strokeWidth={2.4} /> MENU
        </button>
      </div>
      <p className="rise-in mt-3 text-[10px] font-bold tracking-[0.35em] text-slate-300/70" style={{ animationDelay: '0.66s' }}>
        ENTER / R — RIDE AGAIN
      </p>
    </div>
  );
}

export function Menus() {
  const status = useGameStore((s) => s.status);
  if (status === 'menu') return <MenuScreen />;
  if (status === 'paused') return <PauseScreen />;
  if (status === 'gameover') return <GameOverScreen />;
  return null;
}
