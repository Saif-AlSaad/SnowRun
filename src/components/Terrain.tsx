import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { runtime } from '../game/runtime';
import { terrainH } from '../game/noise';
import { getSnowNoiseTexture } from '../game/textures';

/* Endless alpine valley: recycled heightfield chunks displaced by the same
   analytic terrainH() the physics samples, vertex-colored by slope & depth. */

const W = 220;
const L = 64;
const SX = 112;
const SZ = 32;
const CHUNKS = 6;
const SPAN = L * CHUNKS;

function rebuild(geo: THREE.BufferGeometry, sMid: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  let col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) {
    col = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
    geo.setAttribute('color', col);
  }
  const eps = 0.9;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const zl = pos.getZ(i);
    const s = sMid - zl;
    const h = terrainH(x, s);
    pos.setY(i, h);

    // Analytical continuous normals across chunk boundaries (eliminates chunk seams)
    const hxL = terrainH(x - eps, s);
    const hxR = terrainH(x + eps, s);
    const hsB = terrainH(x, s - eps);
    const hsF = terrainH(x, s + eps);
    const dx = (hxR - hxL) / (2 * eps);
    const dz = (hsB - hsF) / (2 * eps);
    const invLen = 1 / Math.hypot(-dx, 1, -dz);
    norm.setXYZ(i, -dx * invLen, invLen, -dz * invLen);

    // slope -> exposed alpine granite on steep outer walls, depth -> cool glacial blue shadowing
    const sl = Math.hypot(dx, dz);
    const rock = THREE.MathUtils.clamp((sl - 0.88) / 1.1, 0, 1);
    const dip = THREE.MathUtils.clamp((-h - 0.6) / 5.0, 0, 1);
    let r = 0.94 + (0.42 - 0.94) * rock;
    let g = 0.965 + (0.47 - 0.965) * rock;
    let b = 0.995 + (0.55 - 0.995) * rock;
    r *= 1 - dip * 0.14;
    g *= 1 - dip * 0.06;
    col.setXYZ(i, r, g, b);
  }
  pos.needsUpdate = true;
  norm.needsUpdate = true;
  col.needsUpdate = true;
  geo.computeBoundingSphere();
}

function Chunk({ index, mat }: { index: number; mat: THREE.Material }) {
  const sMid = useRef(index * L);
  const lastDist = useRef(0);
  const meshRef = useRef<THREE.Mesh>(null!);

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, L, SX, SZ);
    g.rotateX(-Math.PI / 2);
    rebuild(g, sMid.current);
    return g;
  }, []);

  useFrame(() => {
    // Handle run restarts cleanly when runtime.distance jumps back to 0
    if (runtime.distance < lastDist.current - 10) {
      sMid.current = index * L;
      rebuild(geo, sMid.current);
    } else if (sMid.current < runtime.distance - (L * 0.5 + 20)) {
      // Only recycle once the chunk's leading edge is >20m behind the origin (well behind camera)
      while (sMid.current < runtime.distance - (L * 0.5 + 20)) {
        sMid.current += SPAN;
      }
      rebuild(geo, sMid.current);
    }
    lastDist.current = runtime.distance;
    meshRef.current.position.z = runtime.distance - sMid.current;
  });

  return <mesh ref={meshRef} geometry={geo} material={mat} receiveShadow />;
}

export function Terrain() {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.78,
        metalness: 0.0,
        bumpMap: getSnowNoiseTexture(),
        bumpScale: 0.16,
      }),
    [],
  );
  return (
    <group>
      {Array.from({ length: CHUNKS }, (_, i) => (
        <Chunk key={i} index={i} mat={mat} />
      ))}
    </group>
  );
}
