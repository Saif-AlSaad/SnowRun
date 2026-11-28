import * as THREE from 'three';

/* ---------------------------------------------------------------------------
 * Pooled additive particle system. Pre-allocated typed arrays, ring-buffer
 * writes, zero per-frame allocation. Fade is done by scaling vertex colors
 * toward black (works perfectly with additive blending).
 * ------------------------------------------------------------------------- */

const MAX = 1200;
const tmpColor = new THREE.Color();

export interface BurstOpts {
  x: number;
  y: number;
  z: number;
  count: number;
  colors: (number | string)[];
  speed: number;
  spread?: number;
  up?: number;
  gravity?: number;
  life?: number;
  sizeDirZ?: number;
}

class ParticlePool {
  positions = new Float32Array(MAX * 3);
  colors = new Float32Array(MAX * 3);
  alphas = new Float32Array(MAX);
  sizes = new Float32Array(MAX);
  private vel = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private ttl = new Float32Array(MAX);
  private grav = new Float32Array(MAX);
  private advect = new Uint8Array(MAX);
  private cursor = 0;

  constructor() {
    for (let i = 0; i < MAX; i++) this.positions[i * 3 + 1] = -9999;
  }

  private emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number | string,
    ttl: number,
    gravity: number,
    size: number,
    worldAdvect: boolean,
  ) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX;
    const i3 = i * 3;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;
    this.vel[i3] = vx;
    this.vel[i3 + 1] = vy;
    this.vel[i3 + 2] = vz;
    tmpColor.set(color as THREE.ColorRepresentation);
    this.colors[i3] = tmpColor.r;
    this.colors[i3 + 1] = tmpColor.g;
    this.colors[i3 + 2] = tmpColor.b;
    this.alphas[i] = 1;
    this.sizes[i] = size;
    this.life[i] = ttl;
    this.ttl[i] = ttl;
    this.grav[i] = gravity;
    this.advect[i] = worldAdvect ? 1 : 0;
  }

  burst(o: BurstOpts) {
    const spread = o.spread ?? 1;
    const up = o.up ?? 0.35;
    const life = o.life ?? 0.9;
    for (let n = 0; n < o.count; n++) {
      const a = Math.random() * Math.PI * 2;
      const r = (0.25 + Math.random() * 0.75) * o.speed;
      const vy = (Math.random() - 0.5) * o.speed * spread * 0.6 + o.speed * up * Math.random();
      this.emit(
        o.x,
        o.y,
        o.z,
        Math.cos(a) * r * spread,
        vy,
        Math.sin(a) * r * spread + (o.sizeDirZ ?? 0),
        o.colors[n % o.colors.length],
        life * (0.55 + Math.random() * 0.7),
        o.gravity ?? 18,
        0.42 + Math.random() * 0.45,
        true,
      );
    }
  }

  trail(x: number, y: number, z: number, color: number | string, spd: number, spread: number) {
    this.emit(
      x + (Math.random() - 0.5) * 0.18,
      y + (Math.random() - 0.5) * 0.14,
      z,
      (Math.random() - 0.5) * spread * 2.4,
      0.5 + Math.random() * spread * 1.4,
      spd * 0.1,
      color,
      0.34 + Math.random() * 0.2,
      2.5,
      0.38 + Math.random() * 0.32,
      true,
    );
  }

  streak(speed: number) {
    this.emit(
      (Math.random() - 0.5) * 24,
      0.8 + Math.random() * 6,
      -42,
      0,
      0,
      speed * 1.35,
      Math.random() < 0.5 ? '#e0f2fe' : '#fef3c7',
      0.45,
      0,
      0.24,
      false,
    );
  }

  update(dt: number, worldSpeed = 0) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      const i3 = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.positions[i3 + 1] = -9999;
        this.alphas[i] = 0;
        continue;
      }
      this.vel[i3 + 1] -= this.grav[i] * dt;
      this.positions[i3] += this.vel[i3] * dt;
      this.positions[i3 + 1] += this.vel[i3 + 1] * dt;
      this.positions[i3 + 2] += (this.vel[i3 + 2] + (this.advect[i] ? worldSpeed : 0)) * dt;
      const k = this.life[i] / this.ttl[i];
      this.alphas[i] = k * k * 0.85;
    }
  }
}

export const pool = new ParticlePool();
