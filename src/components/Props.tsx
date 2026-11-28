import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { runtime } from '../game/runtime';
import { terrainH } from '../game/noise';

/* Props & gates rendered via InstancedMesh (~10 draw calls total instead of
   ~160 individual meshes and per-frame React callbacks). */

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

const flagMaterial = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  side: THREE.DoubleSide,
  roughness: 0.8,
});

const CAPS = {
  tree: 48,
  rock: 20,
  log: 16,
  ramp: 12,
  gate: 12,
};

const COLOR_RED = new THREE.Color('#dc2626');
const COLOR_BLUE = new THREE.Color('#2563eb');
const COLOR_PASS = new THREE.Color('#34d399');

export function Props() {
  const treeRefs = useRef<(THREE.InstancedMesh | null)[]>([null, null, null]);
  const rockRefs = useRef<(THREE.InstancedMesh | null)[]>([null, null]);
  const logRef = useRef<THREE.InstancedMesh>(null!);
  const rampRef = useRef<THREE.InstancedMesh>(null!);
  const gateRef = useRef<THREE.InstancedMesh>(null!);
  const flagLRef = useRef<THREE.InstancedMesh>(null!);
  const flagRRef = useRef<THREE.InstancedMesh>(null!);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const geos = useMemo(
    () => ({
      trees: [buildTree0(), buildTree1(), buildTree2()],
      rocks: [buildRock0(), buildRock1()],
      log: buildLog(),
      ramp: buildRamp(),
      gate: buildGatePosts(),
      pennantL: buildPennant(1),
      pennantR: buildPennant(-1),
    }),
    [],
  );

  useLayoutEffect(() => {
    // Initialize instanceColor buffer before first render so Three.js compiles USE_INSTANCING_COLOR
    for (let i = 0; i < CAPS.gate; i++) {
      flagLRef.current.setColorAt(i, COLOR_RED);
      flagRRef.current.setColorAt(i, COLOR_BLUE);
    }
    if (flagLRef.current.instanceColor) flagLRef.current.instanceColor.needsUpdate = true;
    if (flagRRef.current.instanceColor) flagRRef.current.instanceColor.needsUpdate = true;
    flagMaterial.needsUpdate = true;
  }, []);

  useFrame(() => {
    const tCounts = [0, 0, 0];
    const rCounts = [0, 0];
    let lCount = 0;
    let rmCount = 0;

    for (const p of runtime.props) {
      const y = terrainH(p.x, p.s) - 0.04;
      const z = runtime.distance - p.s;
      dummy.position.set(p.x, y, z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();

      if (p.kind === 'tree') {
        const v = p.id % 3;
        const m = treeRefs.current[v];
        if (m && tCounts[v] < CAPS.tree) m.setMatrixAt(tCounts[v]++, dummy.matrix);
      } else if (p.kind === 'rock') {
        const v = p.id % 2;
        const m = rockRefs.current[v];
        if (m && rCounts[v] < CAPS.rock) m.setMatrixAt(rCounts[v]++, dummy.matrix);
      } else if (p.kind === 'log') {
        if (lCount < CAPS.log) logRef.current.setMatrixAt(lCount++, dummy.matrix);
      } else if (rmCount < CAPS.ramp) {
        rampRef.current.setMatrixAt(rmCount++, dummy.matrix);
      }
    }

    for (let v = 0; v < 3; v++) {
      const m = treeRefs.current[v];
      if (m) {
        m.count = tCounts[v];
        m.instanceMatrix.needsUpdate = true;
      }
    }
    for (let v = 0; v < 2; v++) {
      const m = rockRefs.current[v];
      if (m) {
        m.count = rCounts[v];
        m.instanceMatrix.needsUpdate = true;
      }
    }
    logRef.current.count = lCount;
    logRef.current.instanceMatrix.needsUpdate = true;
    rampRef.current.count = rmCount;
    rampRef.current.instanceMatrix.needsUpdate = true;

    let gCount = 0;
    for (const g of runtime.gatesArr) {
      if (gCount >= CAPS.gate) break;
      const gy = terrainH(g.x, g.s) - 0.02;
      const gz = runtime.distance - g.s;
      const flap = Math.sin(runtime.time * 4 + g.id) * 0.28;

      dummy.position.set(g.x, gy, gz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      gateRef.current.setMatrixAt(gCount, dummy.matrix);

      dummy.position.set(g.x - 2.2, gy + 2.08, gz);
      dummy.rotation.set(0, flap, 0);
      dummy.updateMatrix();
      flagLRef.current.setMatrixAt(gCount, dummy.matrix);
      flagLRef.current.setColorAt(gCount, g.passed ? COLOR_PASS : COLOR_RED);

      dummy.position.set(g.x + 2.2, gy + 2.08, gz);
      dummy.rotation.set(0, -flap, 0);
      dummy.updateMatrix();
      flagRRef.current.setMatrixAt(gCount, dummy.matrix);
      flagRRef.current.setColorAt(gCount, g.passed ? COLOR_PASS : COLOR_BLUE);

      gCount++;
    }
    gateRef.current.count = gCount;
    gateRef.current.instanceMatrix.needsUpdate = true;
    flagLRef.current.count = gCount;
    flagLRef.current.instanceMatrix.needsUpdate = true;
    if (flagLRef.current.instanceColor) flagLRef.current.instanceColor.needsUpdate = true;
    flagRRef.current.count = gCount;
    flagRRef.current.instanceMatrix.needsUpdate = true;
    if (flagRRef.current.instanceColor) flagRRef.current.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      {geos.trees.map((geo, i) => (
        <instancedMesh
          key={`tree${i}`}
          ref={(el) => {
            treeRefs.current[i] = el;
          }}
          args={[geo, propMaterial, CAPS.tree]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
      {geos.rocks.map((geo, i) => (
        <instancedMesh
          key={`rock${i}`}
          ref={(el) => {
            rockRefs.current[i] = el;
          }}
          args={[geo, propMaterial, CAPS.rock]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
      <instancedMesh
        ref={logRef}
        args={[geos.log, propMaterial, CAPS.log]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={rampRef}
        args={[geos.ramp, propMaterial, CAPS.ramp]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={gateRef}
        args={[geos.gate, propMaterial, CAPS.gate]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={flagLRef}
        args={[geos.pennantL, flagMaterial, CAPS.gate]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={flagRRef}
        args={[geos.pennantR, flagMaterial, CAPS.gate]}
        frustumCulled={false}
      />
    </group>
  );
}
