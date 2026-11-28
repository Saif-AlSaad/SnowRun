import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { recycleGate, recycleProp, runtime } from '../game/runtime';
import { terrainH } from '../game/noise';
import { useGameStore } from '../game/store';
import { audio } from '../game/audio';
import { pool } from '../game/particles';
import { controller } from '../game/controller';

/* The alpine simulation: carving physics, airtime over crests and kickers,
   slalom gates, prop collisions & wipeouts, and the avalanche that feeds
   on every mistake. */

type Store = ReturnType<typeof useGameStore.getState>;

function wipeout(st: Store) {
  if (runtime.invincible > 0 || runtime.tumble > 0 || !runtime.alive || runtime.buriedT >= 0) return;
  runtime.tumble = 1.3;
  runtime.invincible = 2.6;
  runtime.trickSpin = 0;
  runtime.trickDone = false;
  runtime.combo = 0;
  st.setCombo(0);
  runtime.crashFlash = 1;
  runtime.shake = 1.35;
  runtime.gap = Math.max(runtime.gap - 7, 0);
  pool.burst({
    x: runtime.playerX,
    y: runtime.playerY + 0.5,
    z: 0,
    count: 90,
    colors: ['#ffffff', '#e3eefb', '#f8fbff'],
    speed: 9,
    up: 0.9,
    gravity: 15,
    life: 1.3,
  });
  audio.crashSnow();
  st.pushMsg(runtime.gap < 18 ? 'WIPEOUT — IT GETS CLOSER' : 'WIPEOUT', 'danger');
}

function nearMiss(st: Store) {
  runtime.scoreFloat += 25;
  audio.nearTick();
  if (runtime.time - runtime.lastNearMsg > 3) {
    runtime.lastNearMsg = runtime.time;
    st.pushMsg('NEAR MISS +25', 'info');
  }
}

export function Systems() {
  const flushAcc = useRef(0);

  useFrame((_, rawDt) => {
    const st = useGameStore.getState();
    if (st.status === 'paused') return;
    const dt = Math.min(rawDt, 1 / 20);
    const playing = st.status === 'playing';

    runtime.time += dt;
    if (playing) runtime.elapsed += dt;

    /* ---------- speed ---------- */
    const tucking = playing && runtime.alive && runtime.buriedT < 0 && runtime.tumble <= 0 && runtime.grounded && runtime.input.tuck;
    if (playing && runtime.alive) {
      const cruise = Math.min(24 + runtime.elapsed * 0.05, 34) + (tucking ? 6.5 : 0);
      const target = runtime.tumble > 0 ? 8 : cruise;
      runtime.speed = THREE.MathUtils.damp(runtime.speed, target, runtime.tumble > 0 ? 2.2 : tucking ? 1.35 : 0.75, dt);
      if (runtime.grounded && runtime.tumble <= 0) {
        // carving scrubs speed — wide turns keep you ahead of the wall
        runtime.speed = Math.max(runtime.speed - Math.abs(runtime.velX) * dt * 0.55, 6);
      }
    } else {
      runtime.speed = THREE.MathUtils.damp(runtime.speed, 13, 0.6, dt);
    }
    if (runtime.speed > runtime.topSpeed) runtime.topSpeed = runtime.speed;
    runtime.distance += runtime.speed * dt;

    /* ---------- avalanche ---------- */
    if (playing && runtime.alive) {
      runtime.avSpeed = Math.min(21 + runtime.elapsed * 0.035, 31);
      if (runtime.buriedT < 0) {
        runtime.gap = Math.min(runtime.gap + (runtime.speed - runtime.avSpeed) * dt, 62);
        if (runtime.gap <= 0) {
          runtime.gap = 0;
          runtime.buriedT = 0;
          controller.buried();
          st.pushMsg('THE SNOW TAKES YOU', 'danger');
        }
      } else {
        runtime.buriedT += dt;
        runtime.shake = Math.max(runtime.shake, 0.55 + runtime.buriedT * 0.5);
        if (runtime.buriedT > 1.15) {
          runtime.alive = false;
          controller.gameover();
        }
      }
    }

    /* ---------- player ---------- */
    const gy = terrainH(runtime.playerX, runtime.distance);
    runtime.groundY = gy;
    const active = playing && runtime.alive && runtime.buriedT < 0;
    const control = active && runtime.tumble <= 0;

    if (control) {
      const iv = (runtime.input.right ? 1 : 0) - (runtime.input.left ? 1 : 0);
      const maxSteer = (12 + runtime.speed * 0.16) * (tucking ? 0.72 : 1);
      if (runtime.input.targetX !== null) {
        const dx = runtime.input.targetX - runtime.playerX;
        runtime.velX = THREE.MathUtils.damp(
          runtime.velX,
          THREE.MathUtils.clamp(dx * 7, -maxSteer * 1.35, maxSteer * 1.35),
          10,
          dt,
        );
      } else {
        runtime.velX = THREE.MathUtils.damp(runtime.velX, iv * maxSteer, 7, dt);
      }
    } else {
      runtime.velX = THREE.MathUtils.damp(runtime.velX, 0, 1.8, dt);
    }
    runtime.playerX = THREE.MathUtils.clamp(runtime.playerX + runtime.velX * dt, -17, 17);

    if (active) {
      // jumping & mid-air 360 trick
      if (runtime.jumpQueued) {
        runtime.jumpQueued = false;
        if (runtime.grounded && control) {
          runtime.velY = 8.6 + runtime.speed * 0.07;
          runtime.grounded = false;
          runtime.trickSpin = 0;
          runtime.trickDone = false;
          audio.jumpWhoosh();
          pool.burst({
            x: runtime.playerX,
            y: runtime.playerY + 0.15,
            z: 0.4,
            count: 10,
            colors: ['#ffffff', '#e3eefb'],
            speed: 4,
            up: 0.7,
            gravity: 12,
            life: 0.6,
          });
        } else if (!runtime.grounded && control && runtime.trickSpin === 0 && !runtime.trickDone && runtime.velY > -4) {
          runtime.trickSpin = 0.001;
          audio.jumpWhoosh();
        }
      }

      if (!runtime.grounded) {
        runtime.velY -= 30 * dt;
        runtime.playerY += runtime.velY * dt;
        runtime.airT += dt;
        if (runtime.trickSpin > 0 && !runtime.trickDone) {
          runtime.trickSpin += dt * 1.95;
          if (runtime.trickSpin >= 1) {
            runtime.trickSpin = 0;
            runtime.trickDone = true;
          }
        }
        if (runtime.playerY <= gy && runtime.velY <= 0) {
          // landing
          runtime.playerY = gy;
          runtime.grounded = true;
          const hard = runtime.airT > 0.55 || runtime.velY < -9;
          audio.landPoof(hard);
          const count = Math.min(60, Math.round(12 + runtime.airT * 42));
          pool.burst({
            x: runtime.playerX,
            y: gy + 0.15,
            z: 0.3,
            count,
            colors: ['#ffffff', '#e3eefb'],
            speed: 6,
            up: 0.65,
            gravity: 14,
            life: 0.9,
          });
          if (runtime.trickDone) {
            const trickPts = 150;
            runtime.scoreFloat += trickPts;
            runtime.bestAir = Math.max(runtime.bestAir, runtime.airT);
            audio.gateChime();
            st.pushMsg(`360° TRICK +${trickPts}`, 'air');
          } else if (runtime.airT > 0.5) {
            const pts = Math.round(runtime.airT * 130);
            runtime.scoreFloat += pts;
            runtime.bestAir = Math.max(runtime.bestAir, runtime.airT);
            st.pushMsg(runtime.airT > 1.05 ? `HUGE AIR +${pts}` : `AIR +${pts}`, 'air');
          }
          runtime.trickSpin = 0;
          runtime.trickDone = false;
          runtime.velY = 0;
          runtime.airT = 0;
        }
      } else {
        // follow the snow — unless it falls away beneath you (natural air!)
        if (gy < runtime.playerY - 0.4) {
          runtime.grounded = false;
          runtime.velY = Math.max(runtime.velY, 0.5);
          runtime.trickSpin = 0;
          runtime.trickDone = false;
        } else {
          runtime.playerY = THREE.MathUtils.damp(runtime.playerY, gy, 20, dt);
        }
      }

      runtime.tumble = Math.max(0, runtime.tumble - dt);
      runtime.invincible = Math.max(0, runtime.invincible - dt);
      runtime.scoreFloat += runtime.speed * dt * 2;
    } else if (runtime.alive) {
      // scenic drift on menus (and settling while buried)
      runtime.jumpQueued = false;
      runtime.playerY = THREE.MathUtils.damp(runtime.playerY, gy, 8, dt);
    }

    /* ---------- props & gates (always recycle so menu/gameover stay populated) ---------- */
    const zPad = 1.3 + runtime.speed * dt * 0.5;
    const height = runtime.playerY - gy;

    for (const p of runtime.props) {
      const ds = p.s - runtime.distance;
      if (ds < -16) {
        recycleProp(p, runtime.distance);
        continue;
      }
      if (!active) continue;

      if (p.kind === 'ramp') {
        if (
          !p.scored &&
          height < 0.65 &&
          runtime.velY <= 3 &&
          control &&
          ds > -1.3 &&
          ds < 2.0 &&
          Math.abs(runtime.playerX - p.x) < 2.5 * p.scale
        ) {
          p.scored = true;
          runtime.velY = 10.5 + runtime.speed * 0.22;
          runtime.grounded = false;
          audio.jumpWhoosh();
          pool.burst({
            x: runtime.playerX,
            y: runtime.playerY + 0.2,
            z: 0,
            count: 16,
            colors: ['#ffffff', '#e3eefb'],
            speed: 6,
            up: 1,
            gravity: 12,
            life: 0.7,
          });
        }
        continue;
      }

      // collision + crossing checks
      if (runtime.tumble <= 0) {
        if (p.kind === 'log') {
          const dxW = runtime.playerX - p.x;
          const c = Math.cos(-p.rot);
          const s = Math.sin(-p.rot);
          const lx = dxW * c - ds * s;
          const lz = dxW * s + ds * c;
          if (Math.abs(lx) < 3.45 && Math.abs(lz) < zPad * 0.75 && height < 0.75) wipeout(st);
        } else if (Math.abs(ds) < zPad) {
          const dx = Math.abs(runtime.playerX - p.x);
          if (p.kind === 'tree') {
            if (dx < 0.62 * p.scale) wipeout(st);
          } else if (p.kind === 'rock') {
            if (dx < 0.95 * p.scale && height < 1.05 * p.scale) wipeout(st);
          }
        }
      }

      if (!p.scored && ds < -1.5) {
        p.scored = true;
        const dx = Math.abs(runtime.playerX - p.x);
        if (p.kind === 'tree') {
          const r = 0.62 * p.scale;
          if (dx > r && dx < r + 1.05 && runtime.tumble <= 0) nearMiss(st);
        } else if (p.kind === 'rock') {
          const r = 0.95 * p.scale;
          if (dx > r && dx < r + 1.0 && height < 2 && runtime.tumble <= 0) nearMiss(st);
        } else if (p.kind === 'log') {
          const dxW = runtime.playerX - p.x;
          const c = Math.cos(-p.rot);
          const s = Math.sin(-p.rot);
          const lx = dxW * c - ds * s;
          if (Math.abs(lx) < 3.45 && height >= 0.75) {
            runtime.scoreFloat += 40;
            st.pushMsg('CLEAN HOP +40', 'info');
            audio.nearTick();
          }
        }
      }
    }

    for (const g of runtime.gatesArr) {
      const ds = g.s - runtime.distance;
      if (ds < -25) {
        recycleGate(g, runtime.distance);
        continue;
      }
      if (!active) continue;
      if (!g.scored && ds < 0) {
        g.scored = true;
        if (Math.abs(runtime.playerX - g.x) < 2.3) {
          g.passed = true;
          runtime.combo = Math.min(runtime.combo + 1, 5);
          runtime.bestCombo = Math.max(runtime.bestCombo, runtime.combo);
          const pts = 100 * runtime.combo;
          runtime.scoreFloat += pts;
          runtime.gates++;
          st.setGates(runtime.gates);
          st.setCombo(runtime.combo);
          audio.gateChime();
          st.pushMsg(runtime.combo > 1 ? `GATE x${runtime.combo} +${pts}` : 'GATE +100', 'info');
          pool.burst({
            x: runtime.playerX,
            y: runtime.playerY + 1.4,
            z: 0,
            count: 14,
            colors: ['#ffffff', '#dbeafe', '#fde68a'],
            speed: 5,
            up: 0.8,
            gravity: 8,
            life: 0.8,
          });
        } else if (runtime.combo > 0) {
          runtime.combo = 0;
          st.setCombo(0);
        }
      }
    }

    /* ---------- juice: carving spray + audio ---------- */
    if (playing && runtime.alive && runtime.grounded && runtime.tumble <= 0) {
      const carve = Math.abs(runtime.velX);
      if (carve > 3) {
        const side = Math.sign(runtime.velX) || 1;
        pool.trail(runtime.playerX - side * 0.5, runtime.playerY + 0.28, 0.6, '#ffffff', runtime.speed * 0.9, 2.2);
        pool.trail(runtime.playerX - side * 0.3, runtime.playerY + 0.16, 0.7, '#e8f1fb', runtime.speed * 0.85, 1.8);
        if (runtime.time % 0.24 < dt) {
          pool.burst({
            x: runtime.playerX - side * 0.6,
            y: runtime.playerY + 0.3,
            z: 0.5,
            count: 6,
            colors: ['#ffffff', '#e3eefb'],
            speed: 4,
            up: 0.9,
            gravity: 13,
            life: 0.7,
          });
        }
      }
      if (runtime.speed > 25 && Math.random() < dt * (runtime.speed - 22) * 1.4) {
        pool.streak(runtime.speed);
      }
    }

    audio.setWind(runtime.speed / 34);
    audio.setCarve(
      control && runtime.grounded ? (Math.abs(runtime.velX) > 3 ? Math.abs(runtime.velX) * 0.0075 : 0) : 0,
      runtime.speed / 34,
    );
    audio.setRumble(
      runtime.buriedT >= 0 ? 1 : THREE.MathUtils.clamp(1 - runtime.gap / 42, 0, 1),
    );

    runtime.crashFlash = Math.max(0, runtime.crashFlash - dt * 2.4);

    /* ---------- flush UI at ~8 Hz ---------- */
    flushAcc.current += dt;
    if (flushAcc.current > 0.12) {
      flushAcc.current = 0;
      st.setScore(Math.floor(runtime.scoreFloat));
    }
  });

  return null;
}
