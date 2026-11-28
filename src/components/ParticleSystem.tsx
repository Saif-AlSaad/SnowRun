import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { pool } from '../game/particles';
import { runtime } from '../game/runtime';
import { getGlowTexture } from '../game/textures';

const PARTICLE_VERT = /* glsl */ `
uniform float uPixelRatio;
attribute vec3 color;
attribute float aAlpha;
attribute float aSize;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vColor = color;
  vAlpha = aAlpha;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uPixelRatio * (320.0 / max(-mvPosition.z, 1.0)), 1.0, 64.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const PARTICLE_FRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec3 vColor;
varying float vAlpha;
void main() {
  if (vAlpha <= 0.005) discard;
  vec4 tex = texture2D(uMap, gl_PointCoord);
  float a = tex.a * vAlpha;
  if (a <= 0.01) discard;
  gl_FragColor = vec4(vColor * tex.rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function ParticleSystem() {
  const geo = useRef<THREE.BufferGeometry>(null!);
  const { gl } = useThree();
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: getGlowTexture() },
          uPixelRatio: { value: gl.getPixelRatio() },
        },
        vertexShader: PARTICLE_VERT,
        fragmentShader: PARTICLE_FRAG,
        transparent: true,
        depthWrite: false,
      }),
    [gl],
  );

  useFrame((_, dt) => {
    mat.uniforms.uPixelRatio.value = gl.getPixelRatio();
    pool.update(Math.min(dt, 0.05), runtime.speed);
    const g = geo.current;
    (g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
  });

  return (
    <points frustumCulled={false} material={mat}>
      <bufferGeometry ref={geo}>
        <bufferAttribute attach="attributes-position" args={[pool.positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[pool.colors, 3]} />
        <bufferAttribute attach="attributes-aAlpha" args={[pool.alphas, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[pool.sizes, 1]} />
      </bufferGeometry>
    </points>
  );
}
