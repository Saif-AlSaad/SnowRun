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

  gates: 0,
  bestAir: 0,

  crashFlash: 0,
  shake: 0,
  buriedT: -1, // >= 0 while the avalanche is swallowing you

  input: { left: false, right: false, targetX: null as number | null },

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

function scatterInitial() {
  runtime.props.length = 0;
  runtime.gatesArr.length = 0;
  const add = (kind: PropKind, n: number, s0: number, s1: number, xFn: () => number, sMin = 0.8, sMax = 1.3) => {
    for (let i = 0; i < n; i++) {
      runtime.props.push({
        id: runtime.idc++,
        kind,
        x: xFn(),
        s: rnd(s0, s1),
        scale: rnd(sMin, sMax),
        rot: rnd(0, Math.PI * 2),
        scored: false,
      });
    }
  };
  add('tree', 110, 55, 460, treeX, 0.75, 1.5);
  add('rock', 26, 60, 460, () => sign() * rnd(3, 15), 0.6, 1.5);
  for (let i = 0; i < 9; i++) {
    runtime.props.push({
      id: runtime.idc++,
      kind: 'log',
      x: rnd(-9, 9),
      s: 150 + i * 130 + rnd(-25, 25),
      scale: 1,
      rot: rnd(0, Math.PI * 2),
      scored: false,
    });
  }
  for (let i = 0; i < 7; i++) {
    runtime.props.push({
      id: runtime.idc++,
      kind: 'ramp',
      x: rnd(-11, 11),
      s: 100 + i * 150 + rnd(-30, 30),
      scale: rnd(0.9, 1.25),
      rot: 0,
      scored: false,
    });
  }
  for (let i = 0; i < 8; i++) {
    const s = 130 + i * 95 + rnd(-15, 15);
    runtime.gatesArr.push({ id: runtime.idc++, x: rnd(-11, 11), s, scored: false });
    runtime.lastGateS = Math.max(runtime.lastGateS, s);
  }
  runtime.bump++;
}

/* Recycle a prop that fell behind the player back to the far horizon. */
export function recycleProp(p: Prop, distance: number) {
  p.scored = false;
  p.rot = rnd(0, Math.PI * 2);
  switch (p.kind) {
    case 'tree':
      p.x = treeX();
      p.s = distance + 400 + rnd(0, 80);
      p.scale = rnd(0.75, 1.5);
      break;
    case 'rock':
      p.x = sign() * rnd(3, 15);
      p.s = distance + 400 + rnd(0, 60);
      p.scale = rnd(0.6, 1.5);
      break;
    case 'log':
      p.x = rnd(-9, 9);
      p.s = distance + 300 + rnd(0, 180);
      break;
    case 'ramp':
      p.x = rnd(-11, 11);
      p.s = distance + 320 + rnd(0, 180);
      p.scale = rnd(0.9, 1.25);
      break;
  }
}

export function recycleGate(g: Gate, distance: number) {
  g.scored = false;
  g.x = rnd(-11, 11);
  g.s = Math.max(runtime.lastGateS, distance + 60) + 75 + rnd(0, 45);
  runtime.lastGateS = g.s;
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
  runtime.gates = 0;
  runtime.bestAir = 0;

  runtime.crashFlash = 0;
  runtime.shake = 0;
  runtime.buriedT = -1;

  runtime.input.left = false;
  runtime.input.right = false;
  runtime.input.targetX = null;

  runtime.lastGateS = 0;
  runtime.idc = 1;
  scatterInitial();
}

// populate pools for the very first menu backdrop
scatterInitial();
