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
  private vel = new Float32Array(MAX * 3);
  private base = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private ttl = new Float32Array(MAX);
  private grav = new Float32Array(MAX);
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
    this.base[i3] = tmpColor.r;
    this.base[i3 + 1] = tmpColor.g;
    this.base[i3 + 2] = tmpColor.b;
    this.life[i] = ttl;
    this.ttl[i] = ttl;
    this.grav[i] = gravity;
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
      );
    }
  }

  trail(x: number, y: number, z: number, color: number | string, spd: number, spread: number) {
    this.emit(
      x + (Math.random() - 0.5) * 0.18,
      y + (Math.random() - 0.5) * 0.14,
      z,
      (Math.random() - 0.5) * spread * 2.4,
      (Math.random() - 0.5) * spread * 1.6,
      spd,
      color,
      0.32 + Math.random() * 0.18,
      0,
    );
  }

  streak(speed: number) {
    this.emit(
      (Math.random() - 0.5) * 22,
      0.4 + Math.random() * 6,
      -46,
      0,
      0,
      speed,
      Math.random() < 0.5 ? '#7dd3fc' : '#f0abfc',
      0.5,
      0,
    );
  }

  update(dt: number) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      const i3 = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.positions[i3 + 1] = -9999;
        this.colors[i3] = 0;
        this.colors[i3 + 1] = 0;
        this.colors[i3 + 2] = 0;
        continue;
      }
      this.vel[i3 + 1] -= this.grav[i] * dt;
      this.positions[i3] += this.vel[i3] * dt;
      this.positions[i3 + 1] += this.vel[i3 + 1] * dt;
      this.positions[i3 + 2] += this.vel[i3 + 2] * dt;
      const k = this.life[i] / this.ttl[i];
      const f = k * k;
      this.colors[i3] = this.base[i3] * f;
      this.colors[i3 + 1] = this.base[i3 + 1] * f;
      this.colors[i3 + 2] = this.base[i3 + 2] * f;
    }
  }
}

export const pool = new ParticlePool();
