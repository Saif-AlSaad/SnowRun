import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { runtime } from '../game/runtime';

/* The skier: primitive-built (vermilion jacket, white helmet, twin skis),
   leans into carves, pumps over bumps, rag-doll spins through wipeouts. */
export function Rider() {
  const wrap = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const sm = useRef({ roll: 0, pitch: 0, yaw: 0, py: 0 });
  const spin = useRef({ a: 0, on: false });

  useFrame((_, rawDt) => {
    const r = runtime;
    const dt = Math.min(rawDt, 0.05);
    wrap.current.position.set(r.playerX, r.playerY + 0.04, 0);

    const b = body.current;
    if (r.tumble > 0) {
      spin.current.on = true;
      spin.current.a += dt * 9;
      b.rotation.set(spin.current.a, spin.current.a * 0.55, spin.current.a * 0.3);
      b.position.y = 0.35 + Math.abs(Math.sin(spin.current.a * 0.5)) * 0.2;
    } else if (spin.current.on) {
      const target = Math.ceil(spin.current.a / (Math.PI * 2)) * Math.PI * 2;
      spin.current.a = Math.min(spin.current.a + dt * 11, target);
      b.rotation.set(spin.current.a, 0, 0);
      b.position.y = 0;
      if (spin.current.a >= target) {
        spin.current.on = false;
        spin.current.a = 0;
        b.rotation.set(0, 0, 0);
      }
    } else {
      const s = sm.current;
      const k = 1 - Math.exp(-10 * dt);
      s.roll += (THREE.MathUtils.clamp(-r.velX * 0.032, -0.62, 0.62) - s.roll) * k;
      const targetPitch = r.grounded
        ? 0.34 + Math.min(Math.abs(r.velX) * 0.006, 0.12)
        : THREE.MathUtils.clamp(0.28 - r.velY * 0.014, -0.18, 0.62);
      s.pitch += (targetPitch - s.pitch) * k;
      s.yaw += (-r.velX * 0.014 - s.yaw) * k;
      b.rotation.set(s.pitch, s.yaw, s.roll);
      const pump = r.grounded ? Math.sin(r.time * 7.5) * Math.min(r.speed / 34, 1) * 0.05 : 0.08;
      s.py += (pump - s.py) * k;
      b.position.y = s.py;
    }

    const flicker = r.invincible > 0 && r.tumble <= 0;
    b.visible = r.alive && r.buriedT < 0.55 && (!flicker || Math.floor(r.time * 14) % 2 === 0);
  });

  const shadowed = { castShadow: true } as const;

  return (
    <group ref={wrap}>
      <group ref={body}>
        {/* skis */}
        {[-1, 1].map((sd) => (
          <group key={`ski${sd}`} position={[sd * 0.17, 0.03, 0]}>
            <mesh {...shadowed}>
              <boxGeometry args={[0.15, 0.045, 2.15]} />
              <meshStandardMaterial color="#d9481f" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.08, -1.22]} rotation-x={0.5} {...shadowed}>
              <boxGeometry args={[0.15, 0.045, 0.42]} />
              <meshStandardMaterial color="#d9481f" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.1, 0.05]}>
              <boxGeometry args={[0.13, 0.12, 0.34]} />
              <meshStandardMaterial color="#1f2937" roughness={0.6} />
            </mesh>
          </group>
        ))}
        {/* boots + legs */}
        {[-1, 1].map((sd) => (
          <group key={`leg${sd}`}>
            <mesh position={[sd * 0.17, 0.17, 0.07]} {...shadowed}>
              <boxGeometry args={[0.16, 0.16, 0.42]} />
              <meshStandardMaterial color="#111827" roughness={0.55} />
            </mesh>
            <mesh position={[sd * 0.17, 0.44, 0.05]} rotation-x={-0.16} {...shadowed}>
              <cylinderGeometry args={[0.055, 0.06, 0.5, 8]} />
              <meshStandardMaterial color="#2c3a4e" roughness={0.8} />
            </mesh>
          </group>
        ))}
        {/* torso leaning forward */}
        <group position={[0, 0.72, 0.02]} rotation-x={0.5}>
          <mesh position={[0, 0.22, 0]} {...shadowed}>
            <capsuleGeometry args={[0.17, 0.34, 6, 12]} />
            <meshStandardMaterial color="#d9481f" roughness={0.7} />
          </mesh>
          {/* arms trailing back */}
          {[-1, 1].map((sd) => (
            <mesh
              key={`arm${sd}`}
              position={[sd * 0.27, 0.24, 0.05]}
              rotation-z={sd * 1.05}
              rotation-x={-0.55}
              {...shadowed}
            >
              <capsuleGeometry args={[0.045, 0.4, 4, 8]} />
              <meshStandardMaterial color="#b93c1a" roughness={0.7} />
            </mesh>
          ))}
          {/* head + helmet + goggles */}
          <mesh position={[0, 0.58, -0.14]} {...shadowed}>
            <sphereGeometry args={[0.125, 14, 10]} />
            <meshStandardMaterial color="#f1c9a5" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.63, -0.13]} scale={[1, 0.85, 1]} {...shadowed}>
            <sphereGeometry args={[0.135, 14, 10]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.58, -0.25]}>
            <boxGeometry args={[0.2, 0.06, 0.08]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} roughness={0.3} />
          </mesh>
        </group>
        {/* poles */}
        {[-1, 1].map((sd) => (
          <mesh key={`pole${sd}`} position={[sd * 0.42, 0.42, 0.4]} rotation-x={1.15}>
            <cylinderGeometry args={[0.012, 0.012, 0.95, 6]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
