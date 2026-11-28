import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { runtime } from '../game/runtime';
import { fbm } from '../game/noise';
import { getGlowTexture } from '../game/textures';

const BILLOWS = 22;
const FLANK_BILLOWS = 14;

/* The chasing wall of snow: a bulging displaced plane plus rising powder billows,
   and flanking snow plumes that creep forward into peripheral vision when close. */
export function Avalanche() {
  const wall = useRef<THREE.Mesh>(null!);
  const group = useRef<THREE.Group>(null!);
  const billowRefs = useRef<(THREE.Sprite | null)[]>([]);
  const flankRefs = useRef<(THREE.Sprite | null)[]>([]);

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(95, 18, 48, 10);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const bulge = Math.cos((x / 95) * Math.PI) * 2.6;
      const n = (fbm(x * 0.09 + 4, y * 0.24 + 9, 3) - 0.5) * 4.5;
      pos.setZ(i, bulge + n);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  useFrame((_, dt) => {
    const r = runtime;
    const gap = Math.max(r.gap, 0);
    const buried = r.buriedT >= 0 ? Math.min(r.buriedT * 1.25, 1) : 0;
    const baseZ = Math.min(gap, 46) + 10;
    const targetZ = THREE.MathUtils.lerp(baseZ, 9.5, buried);

    const g = group.current;
    const k = 1 - Math.exp(-4 * dt);
    g.position.z += (targetZ - g.position.z) * k;
    g.position.y += (r.groundY + 4.2 - g.position.y) * (1 - Math.exp(-6 * dt));

    wall.current.rotation.z = Math.sin(r.time * 2.1) * 0.018;
    const pulse = 1 + Math.sin(r.time * 3.1) * 0.012;
    wall.current.scale.set(pulse, 1 + Math.sin(r.time * 2.4) * 0.02, 1);

    // rolling powder crest
    const proximity = 1 - Math.min(gap / 46, 1);
    const danger = Math.max(0, 1 - gap / 28);
    const lift = g.position.y - 4.2; // group y minus wall center offset
    for (let i = 0; i < BILLOWS; i++) {
      const sp = billowRefs.current[i];
      if (!sp) continue;
      const phase = (r.time * (0.34 + (i % 5) * 0.02) + i * 0.618) % 1;
      const x = -28 + (i / (BILLOWS - 1)) * 56 + Math.sin(r.time * 0.8 + i * 2.1) * 1.6;
      sp.position.set(x, lift + 4.5 + phase * 8.5, -1.5 - phase * 4);
      const s = 7 + phase * 12;
      sp.scale.set(s, s * 0.8, 1);
      (sp.material as THREE.SpriteMaterial).opacity =
        (1 - phase) * (0.28 + proximity * 0.3 + buried * 0.4);
    }

    // encroaching flank plumes that enter forward peripheral vision when gap < 28m
    for (let i = 0; i < FLANK_BILLOWS; i++) {
      const sp = flankRefs.current[i];
      if (!sp) continue;
      const side = i % 2 === 0 ? -1 : 1;
      const slot = Math.floor(i / 2);
      const phase = (r.time * 0.48 + slot * 0.21) % 1;
      const creepZ = -g.position.z + 6 - danger * 18 - slot * 2.4;
      const x = side * (17.5 - danger * 4.5 + Math.sin(r.time * 1.4 + i) * 1.8);
      sp.position.set(x, r.groundY + 1.5 + phase * 6.5 - g.position.y, creepZ);
      const s = 9 + phase * 10;
      sp.scale.set(s, s * 0.85, 1);
      (sp.material as THREE.SpriteMaterial).opacity =
        (danger * 0.45 + buried * 0.35) * Math.sin(phase * Math.PI);
    }
  });

  return (
    <group ref={group} position={[0, 4, 56]}>
      <mesh ref={wall} geometry={geo} position={[0, 0, 0]}>
        <meshStandardMaterial color="#eef4fb" roughness={1} metalness={0} emissive="#ffffff" emissiveIntensity={0.06} />
      </mesh>
      {Array.from({ length: BILLOWS }, (_, i) => (
        <sprite
          key={i}
          ref={(el: THREE.Sprite | null) => {
            billowRefs.current[i] = el;
          }}
        >
          <spriteMaterial map={getGlowTexture()} color="#f4f8fd" transparent opacity={0.3} depthWrite={false} />
        </sprite>
      ))}
      {Array.from({ length: FLANK_BILLOWS }, (_, i) => (
        <sprite
          key={`flank${i}`}
          ref={(el: THREE.Sprite | null) => {
            flankRefs.current[i] = el;
          }}
        >
          <spriteMaterial map={getGlowTexture()} color="#eaf2fc" transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}
