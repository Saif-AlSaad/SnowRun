import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { runtime } from '../game/runtime';
import { getCloudTexture, getGlowTexture } from '../game/textures';

/* ------------------------------ sky gradient ------------------------------ */

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uSunDir;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 zenith  = vec3(0.15, 0.30, 0.54);
  vec3 mid     = vec3(0.55, 0.66, 0.83);
  vec3 horizon = vec3(0.99, 0.78, 0.55);
  vec3 col = mix(mid, zenith, pow(clamp(h * 1.4, 0.0, 1.0), 0.6));
  col = mix(horizon, col, pow(clamp(h * 3.0 + 0.22, 0.0, 1.0), 0.72));
  if (h < 0.02) col = mix(col, vec3(0.92, 0.89, 0.88), clamp((0.02 - h) * 8.0, 0.0, 1.0) * 0.7);
  float sd = max(dot(d, uSunDir), 0.0);
  col += vec3(1.0, 0.74, 0.44) * pow(sd, 22.0) * 0.4;                 // warm ambiance
  col += vec3(1.0, 0.85, 0.60) * pow(sd, 200.0) * 1.7;                // corona
  col += vec3(1.0, 0.95, 0.85) * smoothstep(0.99945, 0.99975, sd) * 6.0; // disc
  gl_FragColor = vec4(col, 1.0);
}
`;

function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: new THREE.Vector3(-0.42, 0.2, -0.88).normalize() } },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  );
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[520, 32, 16]} />
    </mesh>
  );
}

/* --------------------------------- clouds --------------------------------- */

const CLOUD_SPECS = [
  { x: -70, y: 60, z: -300, s: 130, o: 0.8, v: 0.35 },
  { x: 40, y: 85, z: -340, s: 170, o: 0.7, v: 0.3 },
  { x: 110, y: 55, z: -280, s: 110, o: 0.75, v: 0.4 },
  { x: -20, y: 105, z: -380, s: 200, o: 0.55, v: 0.25 },
  { x: 150, y: 90, z: -360, s: 150, o: 0.6, v: 0.32 },
];

function Clouds() {
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame((_, dt) => {
    CLOUD_SPECS.forEach((c, i) => {
      const sp = refs.current[i];
      if (!sp) return;
      sp.position.x += c.v * dt;
      if (sp.position.x > 190) sp.position.x = -190;
    });
  });
  return (
    <group>
      {CLOUD_SPECS.map((c, i) => (
        <sprite
          key={i}
          position={[c.x, c.y, c.z]}
          scale={[c.s, c.s * 0.45, 1]}
          ref={(el: THREE.Sprite | null) => {
            refs.current[i] = el;
          }}
        >
          <spriteMaterial
            map={getCloudTexture()}
            transparent
            opacity={c.o}
            depthWrite={false}
            color="#fff5e8"
          />
        </sprite>
      ))}
    </group>
  );
}

/* ------------------------------- the eagle -------------------------------- */

function buildWing(side: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.16);
  s.quadraticCurveTo(side * 0.85, 0.24, side * 1.65, -0.05);
  s.lineTo(side * 1.45, -0.22);
  s.quadraticCurveTo(side * 0.7, -0.18, 0, -0.14);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function Eagle() {
  const g = useRef<THREE.Group>(null!);
  const wl = useRef<THREE.Mesh>(null!);
  const wr = useRef<THREE.Mesh>(null!);
  const leftWing = useMemo(() => buildWing(-1), []);
  const rightWing = useMemo(() => buildWing(1), []);

  useFrame(() => {
    const t = (runtime.time * 0.055) % 1;
    const x = THREE.MathUtils.lerp(-95, 95, t);
    const y = 25 + Math.sin(runtime.time * 0.7) * 3;
    g.current.position.set(x, y, -74 - Math.sin(runtime.time * 0.3) * 10);
    g.current.rotation.y = Math.PI / 2;
    g.current.rotation.z = Math.sin(runtime.time * 0.7) * 0.14;
    const glide = Math.sin(runtime.time * 0.9) > 0.35 ? 0.15 : 1;
    const flap = Math.sin(runtime.time * 6.0) * 0.52 * glide;
    wl.current.rotation.z = flap;
    wr.current.rotation.z = -flap;
  });
  const mat = <meshBasicMaterial color="#172030" side={THREE.DoubleSide} />;
  return (
    <group ref={g}>
      <mesh rotation-x={-Math.PI / 2} scale={[0.45, 1, 1.8]}>
        <sphereGeometry args={[0.26, 8, 6]} />
        {mat}
      </mesh>
      <mesh position={[0, 0, 0.45]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.26, 5, Math.PI * 0.25, Math.PI * 0.5]} />
        {mat}
      </mesh>
      <mesh ref={wl} geometry={leftWing}>
        {mat}
      </mesh>
      <mesh ref={wr} geometry={rightWing}>
        {mat}
      </mesh>
    </group>
  );
}

/* ---------------------------- mountain horizon ---------------------------- */

const PEAKS = [
  { x: -290, z: -310, r: 95, h: 120 },
  { x: -175, z: -295, r: 85, h: 105 },
  { x: -75, z: -330, r: 105, h: 138 },
  { x: 45, z: -340, r: 115, h: 146 },
  { x: 165, z: -310, r: 95, h: 118 },
  { x: 280, z: -300, r: 100, h: 125 },
];

function MountainRange() {
  const ref = useRef<THREE.Group>(null!);
  useFrame(() => {
    ref.current.position.y = runtime.groundY - 24;
    ref.current.position.x = runtime.playerX * 0.12;
  });
  return (
    <group ref={ref}>
      {PEAKS.map((pk, i) => (
        <group key={i} position={[pk.x, pk.h * 0.5, pk.z]} rotation-y={i * 0.7}>
          <mesh>
            <coneGeometry args={[pk.r, pk.h, 6]} />
            <meshStandardMaterial color="#8fa5c2" roughness={0.95} flatShading fog={false} />
          </mesh>
          <mesh position={[0, pk.h * 0.25, 0]}>
            <coneGeometry args={[pk.r * 0.52, pk.h * 0.52, 6]} />
            <meshStandardMaterial color="#f5e9dc" roughness={0.88} flatShading fog={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* -------------------------------- snowfall -------------------------------- */

const FLAKES = 420;

function Snowfall() {
  const points = useRef<THREE.Points>(null!);
  const data = useMemo(() => {
    const pos = new Float32Array(FLAKES * 3);
    const vel = new Float32Array(FLAKES);
    for (let i = 0; i < FLAKES; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 56;
      pos[i * 3 + 1] = Math.random() * 20;
      pos[i * 3 + 2] = 10 - Math.random() * 58;
      vel[i] = 1.6 + Math.random() * 2.4;
    }
    return { pos, vel };
  }, []);

  useFrame((_, dt) => {
    const p = data.pos;
    const wind = Math.sin(runtime.time * 0.6) * 0.7 - 0.4;
    const zFlow = runtime.speed * 0.45;
    for (let i = 0; i < FLAKES; i++) {
      p[i * 3 + 1] -= data.vel[i] * dt;
      p[i * 3] += wind * dt + Math.sin(runtime.time * 2 + i) * 0.12 * dt;
      p[i * 3 + 2] += zFlow * dt;
      if (p[i * 3 + 1] < -2 || p[i * 3 + 2] > 12) {
        p[i * 3 + 1] = p[i * 3 + 2] > 12 ? Math.random() * 18 : 18;
        p[i * 3] = (Math.random() - 0.5) * 56;
        p[i * 3 + 2] = p[i * 3 + 2] > 12 ? -48 + Math.random() * 6 : 10 - Math.random() * 58;
      }
    }
    const g = points.current.geometry;
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    // the flurry volume rides along the smoothed terrain height
    points.current.position.y = runtime.groundY - 1;
  });

  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={getGlowTexture()}
        color="#ffffff"
        size={0.22}
        transparent
        opacity={0.78}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

export function Sky() {
  return (
    <group>
      <SkyDome />
      <MountainRange />
      <Clouds />
      <Eagle />
      <Snowfall />
    </group>
  );
}
