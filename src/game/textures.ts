import * as THREE from 'three';

let glow: THREE.CanvasTexture | null = null;

/** Soft radial puff — reused for snow spray, billows and glows. */
export function getGlowTexture(): THREE.CanvasTexture {
  if (glow) return glow;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  glow = new THREE.CanvasTexture(canvas);
  glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}

let cloud: THREE.CanvasTexture | null = null;

/** Puffy cloud sprite assembled from blurred blobs. */
export function getCloudTexture(): THREE.CanvasTexture {
  if (cloud) return cloud;
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.filter = 'blur(10px)';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const blob = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  blob(70, 78, 42);
  blob(120, 62, 50);
  blob(176, 76, 44);
  blob(104, 88, 48);
  blob(152, 90, 42);
  blob(128, 78, 55);
  cloud = new THREE.CanvasTexture(canvas);
  cloud.colorSpace = THREE.SRGBColorSpace;
  return cloud;
}

let snowNoise: THREE.DataTexture | null = null;

/** High-frequency noise used as a bump map so snow glints in the low sun. */
export function getSnowNoiseTexture(): THREE.DataTexture {
  if (snowNoise) return snowNoise;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = 118 + Math.floor(Math.random() * 137);
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  snowNoise = new THREE.DataTexture(data, size, size);
  snowNoise.wrapS = THREE.RepeatWrapping;
  snowNoise.wrapT = THREE.RepeatWrapping;
  snowNoise.repeat.set(160, 160);
  snowNoise.needsUpdate = true;
  return snowNoise;
}
