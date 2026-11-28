import { useMemo, useReducer, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Gate, Prop, runtime } from '../game/runtime';
import { terrainH } from '../game/noise';

/* Props are single merged meshes (1 draw call each) transformed per-frame
   from pool data — x/s live in the runtime, ground height via terrainH(). */

function mat4(
  x = 0, y = 0, z = 0,
  rx = 0, ry = 0, rz = 0,
  sx = 1, sy = 1, sz = 1,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
}

function part(geo: THREE.BufferGeometry, hex: string, m?: THREE.Matrix4): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (m) g.applyMatrix4(m);
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function buildTree(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.14, 0.22, 1.4, 6), '#4a3728', mat4(0, 0.7, 0)),
    part(new THREE.ConeGeometry(1.55, 2.4, 7), '#265238', mat4(0, 2.2, 0)),
    part(new THREE.ConeGeometry(1.15, 2.0, 7), '#2d6043', mat4(0, 3.35, 0)),
    part(new THREE.ConeGeometry(0.72, 1.7, 7), '#356d4c', mat4(0, 4.35, 0)),
    part(new THREE.ConeGeometry(0.36, 0.62, 7), '#f4f8fc', mat4(0, 5.05, 0)),
  ])!;
}

function buildRock(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.DodecahedronGeometry(1, 0), '#7b828c', mat4(0, 0.55, 0, 0, 0, 0, 1, 0.72, 0.9)),
    part(new THREE.SphereGeometry(0.75, 8, 5), '#f2f7fc', mat4(0, 1.02, 0, 0, 0, 0, 1, 0.35, 0.9)),
  ])!;
}

function buildLog(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.34, 0.36, 7, 9), '#5d432c', mat4(0, 0.34, 0, 0, 0, Math.PI / 2)),
    part(new THREE.BoxGeometry(7.0, 0.09, 0.55), '#eef4fb', mat4(0, 0.64, 0)),
  ])!;
}

function buildRamp(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.SphereGeometry(1, 18, 12), '#f7fbfe', mat4(0, -0.25, 0, 0, 0, 0, 3.0, 1.2, 4.8)),
  ])!;
}

function buildGatePosts(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), '#dc2626', mat4(-2.2, 1.2, 0)),
    part(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), '#2563eb', mat4(2.2, 1.2, 0)),
  ])!;
}

/* ------------------------------ renderers -------------------------------- */

const propMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.85,
  metalness: 0,
  flatShading: true,
});

function PropMesh({ p, geo }: { p: Prop; geo: THREE.BufferGeometry }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(() => {
    const g = ref.current;
    g.position.set(p.x, terrainH(p.x, p.s) - 0.04, runtime.distance - p.s);
    g.rotation.y = p.rot;
    g.scale.setScalar(p.scale);
  });
  return (
    <group ref={ref}>
      <mesh geometry={geo} material={propMaterial} castShadow receiveShadow />
    </group>
  );
}

function GateMesh({ g }: { g: Gate }) {
  const ref = useRef<THREE.Group>(null!);
  const fl = useRef<THREE.Mesh>(null!);
  const fr = useRef<THREE.Mesh>(null!);
  useFrame(() => {
    const grp = ref.current;
    grp.position.set(g.x, terrainH(g.x, g.s) - 0.02, runtime.distance - g.s);
    const flap = Math.sin(runtime.time * 4 + g.id) * 0.28;
    fl.current.rotation.y = flap;
    fr.current.rotation.y = -flap;
  });
  return (
    <group ref={ref}>
      <mesh geometry={gateGeo} material={propMaterial} castShadow />
      <mesh ref={fl} position={[-1.7, 2.0, 0]}>
        <planeGeometry args={[1.0, 0.55]} />
        <meshStandardMaterial color="#dc2626" side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
      <mesh ref={fr} position={[1.7, 2.0, 0]}>
        <planeGeometry args={[1.0, 0.55]} />
        <meshStandardMaterial color="#2563eb" side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
    </group>
  );
}

let treeGeo: THREE.BufferGeometry;
let rockGeo: THREE.BufferGeometry;
let logGeo: THREE.BufferGeometry;
let rampGeo: THREE.BufferGeometry;
let gateGeo: THREE.BufferGeometry;

export function Props() {
  const [, force] = useReducer((x: number) => x + 1, 0);
  const lastV = useRef(-1);

  const built = useMemo(() => {
    treeGeo = buildTree();
    rockGeo = buildRock();
    logGeo = buildLog();
    rampGeo = buildRamp();
    gateGeo = buildGatePosts();
    return true;
  }, []);
  void built;

  useFrame(() => {
    if (lastV.current !== runtime.bump) {
      lastV.current = runtime.bump;
      force();
    }
  });

  return (
    <group>
      {runtime.props.map((p) => (
        <PropMesh
          key={p.id}
          p={p}
          geo={p.kind === 'tree' ? treeGeo : p.kind === 'rock' ? rockGeo : p.kind === 'log' ? logGeo : rampGeo}
        />
      ))}
      {runtime.gatesArr.map((g) => (
        <GateMesh key={g.id} g={g} />
      ))}
    </group>
  );
}
