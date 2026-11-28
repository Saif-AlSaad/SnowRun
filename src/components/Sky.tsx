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
  vec3 zenith  = vec3(0.14, 0.30, 0.56);
  vec3 mid     = vec3(0.52, 0.65, 0.84);
  vec3 horizon = vec3(0.86, 0.89, 0.94);
  vec3 warm    = vec3(0.99, 0.78, 0.56);
  vec3 col = mix(mid, zenith, pow(clamp(h * 1.35, 0.0, 1.0), 0.62));
  col = mix(horizon, col, pow(clamp(h * 3.2, 0.0, 1.0), 0.75));
  float sd = max(dot(d, uSunDir), 0.0);
  // golden glow concentrated toward the sun horizon while keeping sides blended with fog
  col = mix(col, warm, pow(sd, 3.0) * (1.0 - smoothstep(0.0, 0.45, max(h, 0.0))) * 0.65);
  col += vec3(1.0, 0.74, 0.44) * pow(sd, 18.0) * 0.38;
  col += vec3(1.0, 0.88, 0.65) * pow(sd, 180.0) * 1.4;
  col += vec3(1.0, 0.96, 0.88) * smoothstep(0.99945, 0.99975, sd) * 5.0;
  if (h < 0.02) col = mix(col, horizon, clamp((0.02 - h) * 12.0, 0.0, 1.0));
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
            fog={false}
            color="#fff1df"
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
  { x: -310, z: -315, r: 105, h: 112, rot: 0.2 },
  { x: -190, z: -295, r: 90, h: 98, rot: 1.1 },
  { x: -80, z: -335, r: 115, h: 132, rot: 2.0 },
  { x: 50, z: -345, r: 120, h: 138, rot: 0.6 },
  { x: 175, z: -310, r: 100, h: 108, rot: 1.7 },
  { x: 300, z: -305, r: 110, h: 118, rot: 2.6 },
];

function buildPeakGeo(radius: number, height: number): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(radius, height, 7, 4).toNonIndexed();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const rock = new THREE.Color('#7a90b0');
  const snow = new THREE.Color('#c8d8ec');
  const mist = new THREE.Color('#dce3ef');
  const shade = new THREE.Color('#6b80a0');
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const yn = (y + height * 0.5) / height; // 0 at base, 1 at peak
    if (yn > 0.05 && yn < 0.95) {
      const jitter = Math.sin(x * 0.09 + z * 0.07) * 6.5 * (1 - yn);
      pos.setX(i, x + jitter);
    }
    const snowLine = 0.5 + Math.sin(x * 0.06 + z * 0.05) * 0.08;
    c.copy(yn > snowLine ? snow : rock);
    // subtle left-sun / right-shadow atmospheric ridge shading
    const sunSide = THREE.MathUtils.clamp(-x / Math.max(radius, 1) * 0.5 + 0.5, 0, 1);
    c.lerp(shade, (1 - sunSide) * 0.25);
    const haze = Math.pow(1 - Math.min(Math.max(yn, 0), 1), 1.35) * 0.92;
    c.lerp(mist, haze);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function MountainRange() {
  const ref = useRef<THREE.Group>(null!);
  const geos = useMemo(() => PEAKS.map((pk) => buildPeakGeo(pk.r, pk.h)), []);

  useFrame(() => {
    ref.current.position.y = runtime.groundY - 26;
    ref.current.position.x = runtime.playerX * 0.12;
  });

  return (
    <group ref={ref}>
      {PEAKS.map((pk, i) => (
        <mesh
          key={i}
          geometry={geos[i]}
          position={[pk.x, pk.h * 0.5, pk.z]}
          rotation-y={pk.rot}
        >
          <meshBasicMaterial vertexColors fog={false} />
        </mesh>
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
