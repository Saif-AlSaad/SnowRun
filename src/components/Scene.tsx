import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, BrightnessContrast, EffectComposer, Vignette } from '@react-three/postprocessing';
import { runtime } from '../game/runtime';
import { useGameStore } from '../game/store';
import { Sky } from './Sky';
import { Terrain } from './Terrain';
import { Props } from './Props';
import { Rider } from './Rider';
import { Avalanche } from './Avalanche';
import { ParticleSystem } from './ParticleSystem';
import { SkiTracks } from './SkiTracks';
import { Systems } from './Systems';

/* Cinematic camera: floats on a smoothed terrain height so bumps feel
   physical, FOV kicks with speed, trauma shake, surge when buried. */
function CameraRig() {
  const pos = useMemo(() => new THREE.Vector3(0, 6, 10), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const smoothY = useRef(0);

  useFrame((state, rawDt) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const status = useGameStore.getState().status;
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;

    runtime.shake = Math.max(0, runtime.shake - dt * 1.9);
    const dangerRumble = status === 'playing' && runtime.gap < 20 ? (1 - runtime.gap / 20) * 0.22 : 0;
    const shakeAmt = Math.max(runtime.shake, dangerRumble);
    const sx = (Math.random() - 0.5) * shakeAmt * 0.55;
    const sy = (Math.random() - 0.5) * shakeAmt * 0.4;

    smoothY.current = THREE.MathUtils.damp(smoothY.current, runtime.groundY, 3.5, dt);
    const gy = smoothY.current;
    const speedN = Math.min(runtime.speed / 34, 1);
    const buried = runtime.buriedT >= 0 ? Math.min(runtime.buriedT, 1) : 0;

    if (status === 'playing' || status === 'paused') {
      pos.set(
        runtime.playerX * 0.48 + sx,
        gy + 4.6 + speedN * 0.9 + sy,
        9.4 - buried * 1.5,
      );
      look.set(runtime.playerX * 0.55, gy + 1.15, -9);
    } else {
      pos.set(Math.sin(t * 0.16) * 9, gy + 5.6 + Math.sin(t * 0.4) * 0.5, 11.5);
      look.set(0, gy + 1.6, -22);
    }

    const k = 1 - Math.exp(-5 * dt);
    cam.position.lerp(pos, k);
    cam.lookAt(look);

    const targetFov = 58 + speedN * 10 + buried * 14 + (runtime.input.tuck && status === 'playing' ? 4 : 0);
    cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-4 * dt));
    cam.updateProjectionMatrix();
  });
  return null;
}

/* Low golden sun with soft PCF shadows that track the rider. */
function SunLight({ shadows }: { shadows: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null!);
  const target = useMemo(() => new THREE.Object3D(), []);
  const { scene } = useThree();

  useEffect(() => {
    scene.add(target);
    light.current.target = target;
    return () => {
      scene.remove(target);
    };
  }, [scene, target]);

  useFrame(() => {
    const gy = runtime.groundY;
    light.current.position.set(runtime.playerX - 24, gy + 26, -26);
    target.position.set(runtime.playerX, gy, -6);
  });

  return (
    <directionalLight
      ref={light}
      castShadow={shadows}
      color="#ffebd2"
      intensity={1.75}
      shadow-mapSize-width={1536}
      shadow-mapSize-height={1536}
      shadow-camera-left={-28}
      shadow-camera-right={28}
      shadow-camera-top={32}
      shadow-camera-bottom={-32}
      shadow-camera-near={1}
      shadow-camera-far={120}
      shadow-bias={-0.00035}
      shadow-normalBias={0.03}
    />
  );
}

export function Scene() {
  const quality = useGameStore((s) => s.quality);
  const high = quality === 'high';
  return (
    <div className="absolute inset-0">
      <Canvas
        shadows={high}
        dpr={high ? [1, 1.75] : [1, 1.25]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 58, near: 0.1, far: 1000, position: [0, 6, 9.4] }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <color attach="background" args={['#dce3ef']} />
        <fog attach="fog" args={['#dce3ef', 58, 250]} />

        <hemisphereLight args={['#b8d4ff', '#d5e2f2', 1.05]} />
        <SunLight shadows={high} />

        <CameraRig />
        <Sky />
        <Terrain />
        <SkiTracks />
        <Props />
        <Rider />
        <Avalanche />
        <ParticleSystem />
        <Systems />

        {high && (
          <EffectComposer multisampling={0}>
            <Bloom mipmapBlur intensity={0.34} luminanceThreshold={0.98} luminanceSmoothing={0.28} radius={0.6} />
            <BrightnessContrast brightness={0.01} contrast={0.07} />
            <Vignette offset={0.22} darkness={0.55} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
