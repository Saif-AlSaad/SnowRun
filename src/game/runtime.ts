// Mutable simulation state — outside React so 60fps updates never re-render.

export type PropKind = 'tree' | 'rock' | 'log' | 'ramp';

export interface Prop {
  id: number;
  kind: PropKind;
  x: number;
  s: number;
  scale: number;
  rot: number;
  scored: boolean;
}

export interface Gate {
  id: number;
  x: number;
  s: number;
  scored: boolean;
  passed: boolean;
}

export const runtime = {
  time: 0,
  elapsed: 0,
  distance: 0,
  speed: 0,
  topSpeed: 0,
  avSpeed: 21,
  gap: 46,
  scoreFloat: 0,

  playerX: 0,
  playerY: 0, // absolute world height of the rider base
  velX: 0,
  velY: 0,
  grounded: true,
  groundY: 0,
  alive: true,
  jumpQueued: false,

  tumble: 0, // remaining wipeout time (control locked)
  invincible: 0,
  airT: 0,
  trickSpin: 0, // 0..1 progress of active 360 trick
  trickDone: false,

  gates: 0,
  combo: 0,
  bestCombo: 0,
  bestAir: 0,

  crashFlash: 0,
  shake: 0,
  buriedT: -1, // >= 0 while the avalanche is swallowing you
  lastNearMsg: -10,

  input: { left: false, right: false, tuck: false, targetX: null as number | null },

  props: [] as Prop[],
  gatesArr: [] as Gate[],
  lastGateS: 0,
  idc: 1,
  bump: 0, // entity structure version
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const sign = () => (Math.random() < 0.5 ? -1 : 1);

function treeX(): number {
  if (Math.random() < 0.55) return sign() * rnd(4.5, 16); // hazard corridor
  return sign() * rnd(17, 58); // scenery band
}

function isClearPosition(x: number, s: number, kind: PropKind | 'gate', ignoreId = -1): boolean {
  for (const g of runtime.gatesArr) {
    if (g.id === ignoreId) continue;
    if (Math.abs(s - g.s) < 13 && Math.abs(x - g.x) < 4.0) return false;
  }
  for (const p of runtime.props) {
    if (p.id === ignoreId) continue;
    if (p.kind === 'ramp') {
      // keep ramp approach & landing zone open
      if (Math.abs(x - p.x) < 3.6 && s - p.s > -6 && s - p.s < 20) return false;
    } else if (kind === 'ramp') {
      if (Math.abs(x - p.x) < 3.6 && p.s - s > -6 && p.s - s < 20) return false;
    } else if (Math.abs(s - p.s) < 5.5 && Math.abs(x - p.x) < 2.6) {
      return false;
    }
  }
  return true;
}

function pickClearX(s: number, kind: PropKind | 'gate', xFn: () => number, ignoreId = -1): number {
  let candidate = xFn();
  for (let attempt = 0; attempt < 8; attempt++) {
    if (isClearPosition(candidate, s, kind, ignoreId)) return candidate;
    candidate = xFn();
  }
  return candidate;
}

function scatterInitial() {
  runtime.props.length = 0;
  runtime.gatesArr.length = 0;
  for (let i = 0; i < 8; i++) {
    const s = 130 + i * 95 + rnd(-15, 15);
    runtime.gatesArr.push({ id: runtime.idc++, x: rnd(-11, 11), s, scored: false, passed: false });
    runtime.lastGateS = Math.max(runtime.lastGateS, s);
  }
  for (let i = 0; i < 7; i++) {
    const s = 100 + i * 150 + rnd(-30, 30);
    runtime.props.push({
      id: runtime.idc++,
      kind: 'ramp',
      x: pickClearX(s, 'ramp', () => rnd(-11, 11)),
      s,
      scale: rnd(0.9, 1.25),
      rot: 0,
      scored: false,
    });
  }
  for (let i = 0; i < 9; i++) {
    const s = 150 + i * 130 + rnd(-25, 25);
    runtime.props.push({
      id: runtime.idc++,
      kind: 'log',
      x: pickClearX(s, 'log', () => rnd(-9, 9)),
      s,
      scale: 1,
      rot: rnd(-0.3, 0.3),
      scored: false,
    });
  }
  const add = (kind: PropKind, n: number, s0: number, s1: number, xFn: () => number, sMin = 0.8, sMax = 1.3) => {
    for (let i = 0; i < n; i++) {
      const s = rnd(s0, s1);
      runtime.props.push({
        id: runtime.idc++,
        kind,
        x: pickClearX(s, kind, xFn),
        s,
        scale: rnd(sMin, sMax),
        rot: rnd(0, Math.PI * 2),
        scored: false,
      });
    }
  };
  add('tree', 110, 55, 460, treeX, 0.75, 1.5);
  add('rock', 26, 60, 460, () => sign() * rnd(3, 15), 0.6, 1.5);
  runtime.bump++;
}

/* Recycle a prop that fell behind the player back to the far horizon. */
export function recycleProp(p: Prop, distance: number) {
  p.scored = false;
  switch (p.kind) {
    case 'tree':
      p.rot = rnd(0, Math.PI * 2);
      p.s = distance + 400 + rnd(0, 80);
      p.x = pickClearX(p.s, 'tree', treeX, p.id);
      p.scale = rnd(0.75, 1.5);
      break;
    case 'rock':
      p.rot = rnd(0, Math.PI * 2);
      p.s = distance + 400 + rnd(0, 60);
      p.x = pickClearX(p.s, 'rock', () => sign() * rnd(3, 15), p.id);
      p.scale = rnd(0.6, 1.5);
      break;
    case 'log':
      p.rot = rnd(-0.3, 0.3);
      p.s = distance + 300 + rnd(0, 180);
      p.x = pickClearX(p.s, 'log', () => rnd(-9, 9), p.id);
      break;
    case 'ramp':
      p.rot = 0;
      p.s = distance + 320 + rnd(0, 180);
      p.x = pickClearX(p.s, 'ramp', () => rnd(-11, 11), p.id);
      p.scale = rnd(0.9, 1.25);
      break;
  }
}

export function recycleGate(g: Gate, distance: number) {
  g.scored = false;
  g.passed = false;
  g.s = Math.max(runtime.lastGateS, distance + 60) + 75 + rnd(0, 45);
  g.x = pickClearX(g.s, 'gate', () => rnd(-11, 11), g.id);
  runtime.lastGateS = g.s;
}

export function clearInput() {
  runtime.input.left = false;
  runtime.input.right = false;
  runtime.input.tuck = false;
  runtime.input.targetX = null;
}

export function resetRuntime() {
  runtime.time = 0;
  runtime.elapsed = 0;
  runtime.distance = 0;
  runtime.speed = 16;
  runtime.topSpeed = 0;
  runtime.avSpeed = 21;
  runtime.gap = 46;
  runtime.scoreFloat = 0;

  runtime.playerX = 0;
  runtime.velX = 0;
  runtime.velY = 0;
  runtime.grounded = true;
  runtime.groundY = 0;
  runtime.playerY = 0;
  runtime.alive = true;
  runtime.jumpQueued = false;

  runtime.tumble = 0;
  runtime.invincible = 0;
  runtime.airT = 0;
  runtime.trickSpin = 0;
  runtime.trickDone = false;
  runtime.gates = 0;
  runtime.combo = 0;
  runtime.bestCombo = 0;
  runtime.bestAir = 0;

  runtime.crashFlash = 0;
  runtime.shake = 0;
  runtime.buriedT = -1;
  runtime.lastNearMsg = -10;

  clearInput();

  runtime.lastGateS = 0;
  runtime.idc = 1;
  scatterInitial();
}

// populate pools for the very first menu backdrop
scatterInitial();
