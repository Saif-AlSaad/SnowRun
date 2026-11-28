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

function buildTree0(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.14, 0.24, 1.5, 7), '#4a3728', mat4(0, 0.75, 0)),
    part(new THREE.ConeGeometry(1.6, 2.3, 8), '#234c34', mat4(0, 2.2, 0)),
    part(new THREE.ConeGeometry(1.22, 2.0, 8), '#2a5a3e', mat4(0, 3.35, 0)),
    part(new THREE.ConeGeometry(0.8, 1.75, 8), '#326848', mat4(0, 4.4, 0)),
    part(new THREE.ConeGeometry(0.45, 0.78, 8), '#f1f6fc', mat4(0, 5.12, 0)),
  ])!;
}

function buildTree1(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.12, 0.2, 1.7, 7), '#463325', mat4(0, 0.85, 0)),
    part(new THREE.ConeGeometry(1.25, 2.5, 7), '#1e422e', mat4(0, 2.4, 0)),
    part(new THREE.ConeGeometry(0.95, 2.2, 7), '#254f37', mat4(0, 3.7, 0)),
    part(new THREE.ConeGeometry(0.62, 1.9, 7), '#2c5c40', mat4(0, 4.9, 0)),
    part(new THREE.ConeGeometry(0.36, 0.9, 7), '#eef5fc', mat4(0, 5.7, 0)),
  ])!;
}

function buildTree2(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.15, 0.26, 1.3, 7), '#4e3929', mat4(0, 0.65, 0)),
    part(new THREE.ConeGeometry(1.85, 2.0, 8), '#265339', mat4(0, 2.0, 0)),
    part(new THREE.ConeGeometry(1.4, 1.8, 8), '#eef5fc', mat4(0, 2.35, 0, 0, 0.3, 0)),
    part(new THREE.ConeGeometry(1.15, 1.7, 8), '#2e6043', mat4(0, 3.25, 0)),
    part(new THREE.ConeGeometry(0.62, 1.2, 8), '#f4f8fc', mat4(0, 4.1, 0)),
  ])!;
}

function buildRock0(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.DodecahedronGeometry(1.05, 0), '#6e7682', mat4(0, 0.5, 0, 0.15, 0.2, 0, 1.1, 0.72, 0.95)),
    part(new THREE.DodecahedronGeometry(0.7, 0), '#828b97', mat4(0.45, 0.38, 0.25, 0.3, 0.8, 0.1, 0.9, 0.65, 0.85)),
    part(new THREE.DodecahedronGeometry(0.68, 0), '#f1f6fc', mat4(-0.05, 0.96, 0.05, 0, 0.4, 0, 1.1, 0.26, 0.9)),
  ])!;
}

function buildRock1(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.OctahedronGeometry(1.08, 1), '#676f7c', mat4(0, 0.56, 0, 0.1, 0.5, 0.12, 1.05, 0.82, 0.9)),
    part(new THREE.DodecahedronGeometry(0.62, 0), '#eef4fb', mat4(0, 1.1, -0.05, 0.1, 0.2, 0, 1.0, 0.22, 0.8)),
  ])!;
}

function buildLog(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.32, 0.37, 7, 10), '#5b4029', mat4(0, 0.32, 0, 0, 0, Math.PI / 2)),
    part(new THREE.CylinderGeometry(0.1, 0.16, 0.75, 6), '#4b3421', mat4(-1.8, 0.55, 0.15, 0.3, 0, 0.5)),
    part(new THREE.CylinderGeometry(0.24, 0.28, 6.4, 8), '#eef4fb', mat4(0, 0.54, 0, 0, 0, Math.PI / 2, 0.55, 1, 0.9)),
  ])!;
}

function buildRamp(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.7, 0);
  shape.quadraticCurveTo(0.2, 0.18, 2.4, 1.38);
  shape.lineTo(2.4, 0);
  shape.closePath();

  const wedge = new THREE.ExtrudeGeometry(shape, {
    depth: 4.8,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.14,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Extrude runs along +Z; rotate -90° around Y so profile X maps to -Z (downhill takeoff)
  wedge.rotateY(Math.PI / 2);
  wedge.translate(-2.4, -0.08, 0);

  const lip = new THREE.BoxGeometry(4.75, 0.1, 0.28);
  return mergeGeometries([
    part(wedge, '#f4f9ff'),
    part(lip, '#38bdf8', mat4(0, 1.32, -2.35, -0.35, 0, 0)),
  ])!;
}

function buildGatePosts(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.055, 0.065, 2.5, 8), '#dc2626', mat4(-2.2, 1.25, 0)),
    part(new THREE.CylinderGeometry(0.055, 0.065, 2.5, 8), '#2563eb', mat4(2.2, 1.25, 0)),
    part(new THREE.SphereGeometry(0.08, 8, 6), '#ffffff', mat4(-2.2, 2.52, 0)),
    part(new THREE.SphereGeometry(0.08, 8, 6), '#ffffff', mat4(2.2, 2.52, 0)),
  ])!;
}

function buildPennant(dir: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.28);
  s.lineTo(dir * 0.95, 0.04);
  s.lineTo(0, -0.28);
  s.closePath();
  return new THREE.ShapeGeometry(s);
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
  const mL = useRef<THREE.MeshStandardMaterial>(null!);
  const mR = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(() => {
    const grp = ref.current;
    grp.position.set(g.x, terrainH(g.x, g.s) - 0.02, runtime.distance - g.s);
    const flap = Math.sin(runtime.time * 4 + g.id) * 0.28;
    fl.current.rotation.y = flap;
    fr.current.rotation.y = -flap;
    const hit = g.passed;
    mL.current.color.set(hit ? '#34d399' : '#dc2626');
    mR.current.color.set(hit ? '#34d399' : '#2563eb');
    mL.current.emissive.set(hit ? '#10b981' : '#000000');
    mR.current.emissive.set(hit ? '#10b981' : '#000000');
    mL.current.emissiveIntensity = hit ? 0.6 : 0;
    mR.current.emissiveIntensity = hit ? 0.6 : 0;
  });
  return (
    <group ref={ref}>
      <mesh geometry={gateGeo} material={propMaterial} castShadow />
      <mesh ref={fl} geometry={pennantL} position={[-2.2, 2.08, 0]}>
        <meshStandardMaterial ref={mL} color="#dc2626" side={THREE.DoubleSide} roughness={0.85} />
      </mesh>
      <mesh ref={fr} geometry={pennantR} position={[2.2, 2.08, 0]}>
        <meshStandardMaterial ref={mR} color="#2563eb" side={THREE.DoubleSide} roughness={0.85} />
      </mesh>
    </group>
  );
}

let treeGeos: THREE.BufferGeometry[];
let rockGeos: THREE.BufferGeometry[];
let logGeo: THREE.BufferGeometry;
let rampGeo: THREE.BufferGeometry;
let gateGeo: THREE.BufferGeometry;
let pennantL: THREE.BufferGeometry;
let pennantR: THREE.BufferGeometry;

export function Props() {
  const [, force] = useReducer((x: number) => x + 1, 0);
  const lastV = useRef(-1);

  const built = useMemo(() => {
    treeGeos = [buildTree0(), buildTree1(), buildTree2()];
    rockGeos = [buildRock0(), buildRock1()];
    logGeo = buildLog();
    rampGeo = buildRamp();
    gateGeo = buildGatePosts();
    pennantL = buildPennant(1);
    pennantR = buildPennant(-1);
    return true;
  }, []);
  void built;

  useFrame(() => {
    if (lastV.current !== runtime.bump) {
      lastV.current = runtime.bump;
      force();
    }
  });

  const pickGeo = (p: Prop) => {
    if (p.kind === 'tree') return treeGeos[p.id % treeGeos.length];
    if (p.kind === 'rock') return rockGeos[p.id % rockGeos.length];
    if (p.kind === 'log') return logGeo;
    return rampGeo;
  };

  return (
    <group>
      {runtime.props.map((p) => (
        <PropMesh key={p.id} p={p} geo={pickGeo(p)} />
      ))}
      {runtime.gatesArr.map((g) => (
        <GateMesh key={g.id} g={g} />
      ))}
    </group>
  );
}
