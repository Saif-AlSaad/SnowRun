/* Deterministic value-noise + the shared alpine height field.
   Terrain chunks and the physics sampler both read terrainH(), so the
   rendered snow and the ground under the skis always agree. */

export function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

export function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  const u = fade(xf);
  const v = fade(yf);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function fbm(x: number, y: number, oct: number): number {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    v += amp * vnoise(x * f, y * f);
    amp *= 0.5;
    f *= 2.03;
  }
  return v;
}

function smoothstep01(t: number): number {
  t = Math.min(Math.max(t, 0), 1);
  return t * t * (3 - 2 * t);
}

/** Height of the snowfield at lateral position x and downhill coordinate s. */
export function terrainH(x: number, s: number): number {
  const wall = smoothstep01((Math.abs(x) - 15) / 34);
  const rolling = (fbm(x * 0.02 + 10, s * 0.018 + 7, 3) - 0.5) * 7;
  const moguls = (fbm(x * 0.09 + 3, s * 0.08 + 1, 2) - 0.5) * 1.5;
  const ridge = fbm(x * 0.05 + 21, s * 0.012 + 4, 3) * 30 * wall;
  return rolling * (1 - wall * 0.45) + moguls * (1 - wall * 0.65) + ridge;
}
