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

let snowNoise: THREE.CanvasTexture | null = null;

/** Smooth mipmapped snow grain & wind-ripple texture (no moiré shimmer). */
export function getSnowNoiseTexture(): THREE.CanvasTexture {
  if (snowNoise) return snowNoise;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // soft overlapping snow drifts and micro-grain
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rx = 4 + Math.random() * 16;
    const ry = 2 + Math.random() * 6;
    const v = 108 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (Math.random() - 0.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  // subtle crisp ice glints
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = 'rgba(235,245,255,0.28)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  snowNoise = new THREE.CanvasTexture(canvas);
  snowNoise.wrapS = THREE.RepeatWrapping;
  snowNoise.wrapT = THREE.RepeatWrapping;
  // Match 220 x 64 chunk dimensions (~14m per repeat) so grain isn't stretched
  snowNoise.repeat.set(16, 4.5);
  snowNoise.generateMipmaps = true;
  snowNoise.minFilter = THREE.LinearMipmapLinearFilter;
  snowNoise.magFilter = THREE.LinearFilter;
  snowNoise.needsUpdate = true;
  return snowNoise;
}
