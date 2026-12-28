import * as THREE from 'three';

export interface TextureBundle {
  grassColor: THREE.CanvasTexture;
  terrainDetail: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  woodPlankColor: THREE.CanvasTexture;
  stoneWallColor: THREE.CanvasTexture;
  shingleColor: THREE.CanvasTexture;
  softParticle: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  cloudPuff: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  srgb: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createTerrainDetailTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  // Subtle neutral grain blended with terrain vertex colors for crisp close-up soil/grass feel
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const sz = 1 + Math.random() * 3.5;
    const shade = Math.floor(178 + Math.random() * 68);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, y, sz, sz);
  }
  // Tiny organic grass blades/pebble streaks
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.strokeStyle = Math.random() > 0.5 ? '#ffffff' : '#6c6c6c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 4, y - 3 - Math.random() * 5);
    ctx.stroke();
  }
  return configureTexture(c, 42, 42, true, aniso);
}

function createGrassTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#536f3c';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const g = 90 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.68)},${g},${Math.floor(g * 0.45)})`;
    ctx.fillRect(x, y, 2, 4);
  }
  return configureTexture(c, 2, 2, true, aniso);
}

function createBarkTextures(aniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [cc, cctx] = makeCanvas(128, 256);
  const [bc, bctx] = makeCanvas(128, 256);

  cctx.fillStyle = '#4e3929';
  cctx.fillRect(0, 0, 128, 256);
  bctx.fillStyle = '#7f7f7f';
  bctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 128;
    const w = 2 + Math.random() * 5;
    const dark = Math.random() > 0.4;
    cctx.fillStyle = dark ? '#322317' : '#654b37';
    cctx.fillRect(x, 0, w, 256);
    bctx.fillStyle = dark ? '#404040' : '#c0c0c0';
    bctx.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 320; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 256;
    const h = 10 + Math.random() * 28;
    cctx.fillStyle = 'rgba(28, 19, 12, 0.45)';
    cctx.fillRect(x, y, 2 + Math.random() * 3, h);
    bctx.fillStyle = 'rgba(25,25,25,0.6)';
    bctx.fillRect(x, y, 2 + Math.random() * 3, h);
  }

  return {
    color: configureTexture(cc, 2, 3, true, aniso),
    bump: configureTexture(bc, 2, 3, false, aniso),
  };
}

function createWoodPlankTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#6c4d34';
  ctx.fillRect(0, 0, 256, 256);

  const plankCount = 8;
  const ph = 256 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y = p * ph;
    const tone = 82 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${tone + 26},${tone},${Math.floor(tone * 0.68)})`;
    ctx.fillRect(0, y + 1, 256, ph - 2);

    // Subtle wood grain lines
    for (let g = 0; g < 18; g++) {
      ctx.fillStyle = g % 2 === 0 ? 'rgba(30,18,10,0.14)' : 'rgba(220,185,140,0.08)';
      ctx.fillRect(0, y + 2 + Math.random() * (ph - 4), 256, 1.5);
    }

    // Dark plank seam
    ctx.fillStyle = '#2c1d12';
    ctx.fillRect(0, y, 256, 2);

    // Occasional vertical joint & nail heads
    const joint = ((p * 73) % 190) + 32;
    ctx.fillRect(joint, y, 2, ph);
    ctx.fillStyle = '#1e1b18';
    ctx.fillRect(joint - 7, y + 6, 3, 3);
    ctx.fillRect(joint + 6, y + ph - 9, 3, 3);
  }
  return configureTexture(c, 2, 2, true, aniso);
}

function createStoneWallTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#474a49';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const cw = 256 / cols;
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + offset + 3;
      const y = r * rh + 3;
      const w = cw - 6;
      const h = rh - 6;
      const base = 92 + Math.floor(Math.random() * 44);
      const warm = Math.floor((Math.random() - 0.45) * 14);
      ctx.fillStyle = `rgb(${base + warm},${base + Math.floor(warm * 0.4)},${base - 4})`;
      ctx.fillRect(x, y, w, h);
      // Top bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y, w, 3);
      // Moss speck near bottom
      if (Math.random() > 0.55) {
        ctx.fillStyle = 'rgba(72, 98, 56, 0.35)';
        ctx.fillRect(x + Math.random() * w * 0.4, y + h - 6, w * 0.4, 5);
      }
    }
  }
  return configureTexture(c, 2, 2, true, aniso);
}

function createShingleTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#332924';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 10;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 8;
    const cw = 256 / cols;
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const v = 58 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v + 12},${v},${v - 6})`;
      ctx.fillRect(col * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      ctx.fillStyle = 'rgba(20,15,12,0.45)';
      ctx.fillRect(col * cw + off + 1, (r + 1) * rh - 3, cw - 2, 3);
    }
  }
  return configureTexture(c, 2, 2, true, aniso);
}

function createRadialSprite(inner: string, mid: string, outer: string, size = 128): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): TextureBundle {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const grassColor = createGrassTexture(aniso);
  const terrainDetail = createTerrainDetailTexture(aniso);
  const bark = createBarkTextures(aniso);
  const woodPlankColor = createWoodPlankTexture(aniso);
  const stoneWallColor = createStoneWallTexture(aniso);
  const shingleColor = createShingleTexture(aniso);
  const softParticle = createRadialSprite('rgba(255,255,255,1)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)', 64);
  const contactShadow = createRadialSprite('rgba(10,14,10,0.65)', 'rgba(10,14,10,0.28)', 'rgba(10,14,10,0)', 64);
  const cloudPuff = createRadialSprite('rgba(255,255,255,0.88)', 'rgba(244,248,255,0.45)', 'rgba(244,248,255,0)', 128);

  return {
    grassColor,
    terrainDetail,
    barkColor: bark.color,
    barkBump: bark.bump,
    woodPlankColor,
    stoneWallColor,
    shingleColor,
    softParticle,
    contactShadow,
    cloudPuff,
    dispose: () => {
      grassColor.dispose();
      terrainDetail.dispose();
      bark.color.dispose();
      bark.bump.dispose();
      woodPlankColor.dispose();
      stoneWallColor.dispose();
      shingleColor.dispose();
      softParticle.dispose();
      contactShadow.dispose();
      cloudPuff.dispose();
    },
  };
}
