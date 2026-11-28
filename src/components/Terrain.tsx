import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { runtime } from '../game/runtime';
import { terrainH } from '../game/noise';
import { getSnowNoiseTexture } from '../game/textures';

/* Endless alpine valley: recycled heightfield chunks displaced by the same
   analytic terrainH() the physics samples, vertex-colored by slope & depth. */

const W = 170;
const L = 64;
const SX = 84;
const SZ = 26;
const CHUNKS = 6;
const SPAN = L * CHUNKS;

function rebuild(geo: THREE.BufferGeometry, sMid: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) {
    col = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
    geo.setAttribute('color', col);
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const zl = pos.getZ(i);
    const s = sMid - zl;
    const h = terrainH(x, s);
    pos.setY(i, h);

    // slope → exposed rock, depth → cool blue shadowing in the bowls
    const sl = Math.abs(terrainH(x + 1.2, s) - terrainH(x - 1.2, s)) / 2.4;
    const rock = THREE.MathUtils.clamp((sl - 0.75) / 1.4, 0, 1);
    const dip = THREE.MathUtils.clamp((-h - 1.0) / 5, 0, 1);
    let r = 0.958 + (0.47 - 0.958) * rock;
    let g = 0.976 + (0.5 - 0.976) * rock;
    let b = 1.0 + (0.55 - 1.0) * rock;
    r *= 1 - dip * 0.09;
    g *= 1 - dip * 0.05;
    col.setXYZ(i, r, g, b);
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

function Chunk({ index, mat }: { index: number; mat: THREE.Material }) {
  const sMid = useRef(index * L);
  const meshRef = useRef<THREE.Mesh>(null!);

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, L, SX, SZ);
    g.rotateX(-Math.PI / 2);
    rebuild(g, sMid.current);
    return g;
  }, []);

  useFrame(() => {
    // chunk fully behind the camera → teleport far ahead with fresh relief
    if (sMid.current < runtime.distance + 16) {
      sMid.current += SPAN;
      rebuild(geo, sMid.current);
    }
    meshRef.current.position.z = runtime.distance - sMid.current;
  });

  return <mesh ref={meshRef} geometry={geo} material={mat} receiveShadow />;
}

export function Terrain() {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.6,
        metalness: 0,
        bumpMap: getSnowNoiseTexture(),
        bumpScale: 0.4,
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
