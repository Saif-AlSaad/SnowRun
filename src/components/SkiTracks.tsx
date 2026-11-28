import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { runtime } from '../game/runtime';
import { terrainH } from '../game/noise';

/* Dual carved ski tracks laid onto the snow surface whenever grounded. */

const SEGMENTS = 70;
const HALF_WIDTH = 0.085;
const SKI_OFFSET = 0.17;

interface TrackPoint {
  x: number;
  s: number;
  yaw: number;
  active: boolean;
}

function buildTrackGeo(): THREE.BufferGeometry {
  const verts = new Float32Array(SEGMENTS * 2 * 3);
  const alphas = new Float32Array(SEGMENTS * 2);
  const indices: number[] = [];
  for (let i = 0; i < SEGMENTS - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setIndex(indices);
  return geo;
}

const TRACK_VERT = /* glsl */ `
attribute float aAlpha;
varying float vAlpha;
void main() {
  vAlpha = aAlpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const TRACK_FRAG = /* glsl */ `
varying float vAlpha;
void main() {
  if (vAlpha <= 0.005) discard;
  gl_FragColor = vec4(0.62, 0.75, 0.9, vAlpha * 0.48);
}
`;

export function SkiTracks() {
  const leftGeo = useMemo(buildTrackGeo, []);
  const rightGeo = useMemo(buildTrackGeo, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: TRACK_VERT,
        fragmentShader: TRACK_FRAG,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [],
  );

  const ring = useRef<TrackPoint[]>(
    Array.from({ length: SEGMENTS }, () => ({ x: 0, s: -9999, yaw: 0, active: false })),
  );
  const lastS = useRef(-9999);
  const head = useRef(0);

  useFrame(() => {
    const pts = ring.current;
    if (runtime.distance < lastS.current) {
      // reset detected
      for (const p of pts) p.active = false;
      lastS.current = runtime.distance;
    }

    if (runtime.distance - lastS.current >= 0.65) {
      lastS.current = runtime.distance;
      head.current = (head.current + 1) % SEGMENTS;
      const onSnow = runtime.alive && runtime.grounded && runtime.tumble <= 0 && runtime.buriedT < 0;
      pts[head.current] = {
        x: runtime.playerX,
        s: runtime.distance,
        yaw: THREE.MathUtils.clamp(-runtime.velX * 0.015, -0.35, 0.35),
        active: onSnow,
      };
    }

    const updateRibbon = (geo: THREE.BufferGeometry, side: number) => {
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const alpha = geo.attributes.aAlpha as THREE.BufferAttribute;
      for (let i = 0; i < SEGMENTS; i++) {
        const idx = (head.current - i + SEGMENTS) % SEGMENTS;
        const p = pts[idx];
        const nextIdx = (idx - 1 + SEGMENTS) % SEGMENTS;
        const prevActive = i < SEGMENTS - 1 ? pts[nextIdx].active : false;
        const fade = p.active && (i === 0 || prevActive) ? (1 - i / (SEGMENTS - 1)) : 0;

        const cx = p.x + Math.cos(p.yaw) * (side * SKI_OFFSET);
        const z = runtime.distance - p.s;
        const y = p.active ? terrainH(cx, p.s) + 0.035 : -50;
        const nx = Math.cos(p.yaw) * HALF_WIDTH;

        pos.setXYZ(i * 2, cx - nx, y, z);
        pos.setXYZ(i * 2 + 1, cx + nx, y, z);
        alpha.setX(i * 2, fade);
        alpha.setX(i * 2 + 1, fade);
      }
      pos.needsUpdate = true;
      alpha.needsUpdate = true;
    };

    updateRibbon(leftGeo, -1);
    updateRibbon(rightGeo, 1);
  });

  return (
    <group>
      <mesh geometry={leftGeo} material={mat} frustumCulled={false} />
      <mesh geometry={rightGeo} material={mat} frustumCulled={false} />
    </group>
  );
}
