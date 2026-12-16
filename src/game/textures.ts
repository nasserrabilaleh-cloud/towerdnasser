import * as THREE from 'three';

export interface ProceduralTextureSet {
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  cobbleColor: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  grassColor: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  roofSlateColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextureSet {
  const rand = seededRandom(4219);
  const size = 256;

  // 1. Medieval Ashlar Stone (Color + Bump)
  const [stoneC, sCtx] = createCanvas(size);
  const [stoneB, sbCtx] = createCanvas(size);
  sCtx.fillStyle = '#3e3d3a';
  sCtx.fillRect(0, 0, size, size);
  sbCtx.fillStyle = '#202020';
  sbCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const shade = 104 + Math.floor(rand() * 36);
      const warm = Math.floor(rand() * 12) - 4;
      sCtx.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.6)}, ${shade - 4})`;
      sCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Subtle weathering speckles
      for (let k = 0; k < 22; k++) {
        const px = x + 3 + rand() * (colW - 6);
        const py = y + 3 + rand() * (rowH - 6);
        const delta = rand() > 0.5 ? 16 : -18;
        sCtx.fillStyle = `rgba(${shade + delta}, ${shade + delta}, ${shade + delta}, 0.25)`;
        sCtx.fillRect(px, py, 3, 3);
      }

      // Bump height
      const bVal = 175 + Math.floor(rand() * 50);
      sbCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      sbCtx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);
    }
  }

  // 2. Cobblestone Maze Road (Color + Bump)
  const [cobbleC, cCtx] = createCanvas(size);
  const [cobbleB, cbCtx] = createCanvas(size);
  cCtx.fillStyle = '#2b2823';
  cCtx.fillRect(0, 0, size, size);
  cbCtx.fillStyle = '#181818';
  cbCtx.fillRect(0, 0, size, size);

  const cobbleRows = 10;
  const cRowH = size / cobbleRows;
  for (let r = 0; r < cobbleRows; r++) {
    const cols = 7;
    const cW = size / cols;
    const off = (r % 2) * (cW * 0.45);
    for (let c = -1; c <= cols; c++) {
      const cx = c * cW + off + cW * 0.5;
      const cy = r * cRowH + cRowH * 0.5;
      const rw = cW * (0.4 + rand() * 0.08);
      const rh = cRowH * (0.38 + rand() * 0.08);
      const v = 92 + Math.floor(rand() * 44);
      const warm = Math.floor(rand() * 18);
      cCtx.fillStyle = `rgb(${v + warm}, ${v + Math.floor(warm * 0.7)}, ${v - 2})`;
      cCtx.beginPath();
      cCtx.roundRect(cx - rw, cy - rh, rw * 2, rh * 2, 5);
      cCtx.fill();

      // Occasional moss specks in grout
      if (rand() < 0.22) {
        cCtx.fillStyle = 'rgba(65, 92, 54, 0.55)';
        cCtx.fillRect(cx - rw - 2, cy + rh - 1, 6, 3);
      }

      const bv = 165 + Math.floor(rand() * 65);
      cbCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      cbCtx.beginPath();
      cbCtx.roundRect(cx - rw + 1, cy - rh + 1, rw * 2 - 2, rh * 2 - 2, 4);
      cbCtx.fill();
    }
  }

  // 3. Highland Meadow Turf (Color + Bump)
  const [grassC, gCtx] = createCanvas(size);
  const [grassB, gbCtx] = createCanvas(size);
  gCtx.fillStyle = '#3f5732';
  gCtx.fillRect(0, 0, size, size);
  gbCtx.fillStyle = '#707070';
  gbCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const len = 3 + rand() * 7;
    const rCol = 46 + Math.floor(rand() * 38);
    const gCol = 72 + Math.floor(rand() * 48);
    const bCol = 32 + Math.floor(rand() * 24);
    gCtx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, 0.55)`;
    gCtx.fillRect(gx, gy, 2, len);

    const bv = 100 + Math.floor(rand() * 90);
    gbCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.4)`;
    gbCtx.fillRect(gx, gy, 2, len);
  }
  // Subtle earthen patches
  for (let i = 0; i < 40; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 8 + rand() * 18;
    const grad = gCtx.createRadialGradient(px, py, 1, px, py, rad);
    grad.addColorStop(0, 'rgba(84, 72, 48, 0.22)');
    grad.addColorStop(1, 'rgba(84, 72, 48, 0)');
    gCtx.fillStyle = grad;
    gCtx.beginPath();
    gCtx.arc(px, py, rad, 0, Math.PI * 2);
    gCtx.fill();
  }

  // 4. Dark Oak Timber (Color + Bump)
  const [woodC, wCtx] = createCanvas(size);
  const [woodB, wbCtx] = createCanvas(size);
  wCtx.fillStyle = '#563a24';
  wCtx.fillRect(0, 0, size, size);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, size, size);

  const planks = 6;
  const pH = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * pH;
    const baseR = 78 + Math.floor(rand() * 22);
    const baseG = 50 + Math.floor(rand() * 16);
    const baseB = 29 + Math.floor(rand() * 12);
    wCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    wCtx.fillRect(0, y + 1, size, pH - 2);
    // Plank seam
    wCtx.fillStyle = '#25170d';
    wCtx.fillRect(0, y, size, 2);
    wbCtx.fillStyle = '#151515';
    wbCtx.fillRect(0, y, size, 2);

    // Grain lines
    for (let g = 0; g < 18; g++) {
      const gy = y + 3 + rand() * (pH - 5);
      wCtx.fillStyle = `rgba(36, 20, 10, ${0.15 + rand() * 0.2})`;
      wCtx.fillRect(0, gy, size, 1.5);
      wbCtx.fillStyle = `rgba(200, 200, 200, 0.15)`;
      wbCtx.fillRect(0, gy, size, 1.2);
    }
  }

  // 5. Castle Slate Roof Shingles
  const [slateC, slCtx] = createCanvas(size);
  slCtx.fillStyle = '#242c38';
  slCtx.fillRect(0, 0, size, size);
  const sRows = 10;
  const sCols = 8;
  const sH = size / sRows;
  const sW = size / sCols;
  for (let r = 0; r < sRows; r++) {
    const off = (r % 2) * (sW * 0.5);
    for (let c = -1; c <= sCols; c++) {
      const x = c * sW + off;
      const y = r * sH;
      const v = 34 + Math.floor(rand() * 22);
      slCtx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 20})`;
      slCtx.fillRect(x + 1, y + 1, sW - 2, sH - 2);
      slCtx.fillStyle = 'rgba(12, 16, 24, 0.55)';
      slCtx.fillRect(x, y + sH - 2, sW, 2);
    }
  }

  // 6. Soft Radial Contact Shadow
  const [shadowC, shCtx] = createCanvas(128);
  const shGrad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(5, 6, 8, 0.72)');
  shGrad.addColorStop(0.55, 'rgba(5, 6, 8, 0.32)');
  shGrad.addColorStop(1, 'rgba(5, 6, 8, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 7. Soft Radial Glow Sprite
  const [glowC, glCtx] = createCanvas(128);
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 60);
  glGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glGrad.addColorStop(0.35, 'rgba(255, 230, 170, 0.55)');
  glGrad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const softGlow = new THREE.CanvasTexture(glowC);
  softGlow.colorSpace = THREE.SRGBColorSpace;

  const stoneColor = configureTexture(stoneC, true, 2, 2, maxAniso);
  const stoneBump = configureTexture(stoneB, false, 2, 2, maxAniso);
  const cobbleColor = configureTexture(cobbleC, true, 1, 1, maxAniso);
  const cobbleBump = configureTexture(cobbleB, false, 1, 1, maxAniso);
  const grassColor = configureTexture(grassC, true, 18, 18, maxAniso);
  const grassBump = configureTexture(grassB, false, 18, 18, maxAniso);
  const woodColor = configureTexture(woodC, true, 1, 1, maxAniso);
  const woodBump = configureTexture(woodB, false, 1, 1, maxAniso);
  const roofSlateColor = configureTexture(slateC, true, 2, 2, maxAniso);

  const all = [
    stoneColor,
    stoneBump,
    cobbleColor,
    cobbleBump,
    grassColor,
    grassBump,
    woodColor,
    woodBump,
    roofSlateColor,
    contactShadow,
    softGlow,
  ];

  return {
    stoneColor,
    stoneBump,
    cobbleColor,
    cobbleBump,
    grassColor,
    grassBump,
    woodColor,
    woodBump,
    roofSlateColor,
    contactShadow,
    softGlow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
