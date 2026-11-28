import { useEffect, useRef, useState } from 'react';
import { Flag, Pause, Trophy, Volume2, VolumeX, Wind } from 'lucide-react';
import { useGameStore } from '../game/store';
import { runtime } from '../game/runtime';
import { controller } from '../game/controller';
import type { Tone } from '../game/store';

/* Full-screen FX layers driven directly from the runtime via rAF. */
export function FxOverlays() {
  const flash = useRef<HTMLDivElement>(null);
  const frost = useRef<HTMLDivElement>(null);
  const white = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let id = 0;
    let whiteAmt = 0;
    const loop = () => {
      const status = useGameStore.getState().status;
      const inRun = status === 'playing' || status === 'paused';
      const frostAmt = inRun ? Math.min(Math.max((26 - runtime.gap) / 26, 0), 1) : 0;
      const targetWhite = status === 'playing' && runtime.buriedT >= 0 ? Math.min(runtime.buriedT / 1.15, 1) * 0.92 : 0;
      whiteAmt += (targetWhite - whiteAmt) * (targetWhite > whiteAmt ? 0.25 : 0.08);
      if (flash.current) flash.current.style.opacity = (runtime.crashFlash * 0.75).toFixed(3);
      if (frost.current) frost.current.style.opacity = (frostAmt * (whiteAmt > 0.05 ? 0.4 : 1)).toFixed(3);
      if (white.current) white.current.style.opacity = whiteAmt.toFixed(3);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <>
      <div ref={frost} className="frost-edges" />
      <div ref={flash} className="slide-flash" />
      <div ref={white} className="whiteout" />
    </>
  );
}

const toneClass: Record<Tone, string> = {
  info: 'border-sky-200/60 bg-sky-900/55 text-sky-100',
  danger: 'border-red-300/60 bg-red-900/60 text-red-100',
  air: 'border-amber-200/60 bg-amber-800/55 text-amber-100',
};

function gapColor(gap: number): string {
  if (gap > 38) return 'bg-emerald-300';
  if (gap > 20) return 'bg-amber-300';
  return 'bg-red-400';
}

export function Hud() {
  const status = useGameStore((s) => s.status);
  const score = useGameStore((s) => s.score);
  const best = useGameStore((s) => s.best);
  const gates = useGameStore((s) => s.gates);
  const combo = useGameStore((s) => s.combo);
  const muted = useGameStore((s) => s.muted);
  const msg = useGameStore((s) => s.msg);

  const [kmh, setKmh] = useState(0);
  const [dist, setDist] = useState(0);
  const [gap, setGap] = useState(62);
  const [tucking, setTucking] = useState(false);

  useEffect(() => {
    if (status !== 'playing' && status !== 'paused') return;
    const sync = () => {
      setKmh(Math.round(runtime.speed * 3.6));
      setDist(Math.floor(runtime.distance));
      setGap(runtime.gap);
      setTucking(runtime.input.tuck && runtime.grounded && runtime.tumble <= 0);
    };
    sync();
    const id = window.setInterval(sync, 100);
    return () => window.clearInterval(id);
  }, [status]);

  if (status !== 'playing' && status !== 'paused') return null;

  const gapN = Math.min(Math.max(gap / 62, 0), 1);
  const danger = gap < 20;

  return (
    <div className="pointer-events-none absolute inset-0 z-40">
      {/* score */}
      <div className="hud-in absolute left-5 top-5 drop-glow">
        <p className="text-[10px] font-bold tracking-[0.4em] text-sky-100/80">SCORE</p>
        <p className="font-display text-5xl leading-none text-white">{score.toLocaleString('en-US')}</p>
        <p className="mt-1 flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-slate-200/80">
          <Trophy size={11} className="text-amber-300" /> BEST {best.toLocaleString('en-US')}
        </p>
      </div>

      {/* speed + distance */}
      <div className="hud-in absolute right-5 top-5 text-right drop-glow">
        <p className="text-[10px] font-bold tracking-[0.4em] text-sky-100/80">SPEED</p>
        <p className="font-display text-5xl leading-none text-white">{kmh}</p>
        <p className="text-[11px] font-bold tracking-[0.35em] text-slate-200/80">KM/H</p>
        <p className="mt-2 font-display text-lg leading-none text-slate-100/90">
          {dist.toLocaleString('en-US')} M
        </p>
        {tucking && (
          <p className="mt-1.5 inline-block border border-amber-300/60 bg-amber-900/50 px-2 py-0.5 text-[10px] font-bold tracking-[0.25em] text-amber-200">
            TUCK BOOST
          </p>
        )}
      </div>

      {/* avalanche proximity */}
      <div className="hud-in absolute left-1/2 top-5 -translate-x-1/2">
        <div
          className={`w-56 border bg-slate-950/45 px-3 py-2 backdrop-blur-sm md:w-64 ${
            danger ? 'pulse-danger border-red-300/70' : 'border-white/20'
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[9px] font-bold tracking-[0.3em] text-sky-100/85">
              <Wind size={11} /> AVALANCHE
            </span>
            <span className={`text-[9px] font-bold tracking-[0.2em] ${danger ? 'text-red-300' : 'text-slate-300/80'}`}>
              {Math.round(gap)} M
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div className={`h-full rounded-full transition-all duration-200 ${gapColor(gap)}`} style={{ width: `${gapN * 100}%` }} />
          </div>
        </div>
      </div>

      {/* event message */}
      {msg && (
        <div className="absolute left-1/2 top-[26%] -translate-x-1/2">
          <div
            key={msg.id}
            className={`msg-pop border px-6 py-2 font-display text-2xl tracking-[0.2em] backdrop-blur-sm ${toneClass[msg.tone]}`}
          >
            {msg.text}
          </div>
        </div>
      )}

      {/* gates */}
      <div className="hud-in absolute bottom-5 left-5 drop-glow">
        <p className="mb-1 text-[10px] font-bold tracking-[0.4em] text-sky-100/80">GATES</p>
        <div className="flex items-center gap-2 text-white">
          <Flag size={18} className="text-sky-200" />
          <span className="font-display text-3xl leading-none">{gates}</span>
          {combo > 1 && (
            <span className="ml-1 border border-amber-300/60 bg-amber-900/55 px-2 py-0.5 font-display text-sm tracking-[0.18em] text-amber-200">
              {combo}X STREAK
            </span>
          )}
        </div>
      </div>

      {/* controls */}
      <div className="hud-in absolute bottom-5 right-5 flex gap-2">
        <button
          data-ui
          onClick={controller.toggleMute}
          aria-label="Toggle sound"
          className="icon-btn pointer-events-auto flex h-11 w-11 items-center justify-center border border-white/25 bg-white/10 text-white backdrop-blur-sm"
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        {status === 'playing' && (
          <button
            data-ui
            onClick={controller.pause}
            aria-label="Pause"
            className="icon-btn pointer-events-auto flex h-11 w-11 items-center justify-center border border-white/25 bg-white/10 text-white backdrop-blur-sm"
          >
            <Pause size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
