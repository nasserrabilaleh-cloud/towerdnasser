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
  barkColor: THREE.CanvasTexture;
  roofSlateColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  bloodSplatter: THREE.CanvasTexture;
  scorchMark: THREE.CanvasTexture;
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
  const size = 512;

  // 1. High-Detail Medieval Ashlar Stone (512x512 with bevel highlights & moss)
  const [stoneC, sCtx] = createCanvas(size);
  const [stoneB, sbCtx] = createCanvas(size);
  sCtx.fillStyle = '#302e2a';
  sCtx.fillRect(0, 0, size, size);
  sbCtx.fillStyle = '#181818';
  sbCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 5;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const shade = 104 + Math.floor(rand() * 38);
      const warm = Math.floor(rand() * 14) - 4;
      sCtx.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.65)}, ${shade - 4})`;
      sCtx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      // Top/Left sunlit chisel bevel highlight
      sCtx.fillStyle = `rgba(255, 248, 232, 0.14)`;
      sCtx.fillRect(x + 3, y + 3, colW - 6, 4);
      sCtx.fillRect(x + 3, y + 3, 4, rowH - 6);

      // Bottom/Right shadow edge
      sCtx.fillStyle = `rgba(18, 16, 14, 0.25)`;
      sCtx.fillRect(x + 3, y + rowH - 7, colW - 6, 4);

      // Fine rock grain & pockmarks
      for (let k = 0; k < 42; k++) {
        const px = x + 5 + rand() * (colW - 10);
        const py = y + 5 + rand() * (rowH - 10);
        const delta = rand() > 0.5 ? 18 : -20;
        sCtx.fillStyle = `rgba(${shade + delta}, ${shade + delta}, ${shade + delta}, 0.26)`;
        sCtx.fillRect(px, py, 2 + rand() * 4, 2 + rand() * 3);
      }

      // Moss crevices near mortar
      if (rand() < 0.28) {
        sCtx.fillStyle = 'rgba(54, 82, 42, 0.45)';
        sCtx.fillRect(x + 2, y + rowH - 6, colW * (0.25 + rand() * 0.45), 5);
      }

      const bVal = 175 + Math.floor(rand() * 55);
      sbCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      sbCtx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);
    }
  }

  // 2. High-Detail Weathered Cobblestone Road (512x512)
  const [cobbleC, cCtx] = createCanvas(size);
  const [cobbleB, cbCtx] = createCanvas(size);
  cCtx.fillStyle = '#24201b';
  cCtx.fillRect(0, 0, size, size);
  cbCtx.fillStyle = '#141414';
  cbCtx.fillRect(0, 0, size, size);

  const cobbleRows = 12;
  const cRowH = size / cobbleRows;
  for (let r = 0; r < cobbleRows; r++) {
    const cols = 8;
    const cW = size / cols;
    const off = (r % 2) * (cW * 0.48);
    for (let c = -1; c <= cols; c++) {
      const cx = c * cW + off + cW * 0.5;
      const cy = r * cRowH + cRowH * 0.5;
      const rw = cW * (0.4 + rand() * 0.08);
      const rh = cRowH * (0.38 + rand() * 0.08);
      const v = 90 + Math.floor(rand() * 48);
      const warm = Math.floor(rand() * 20);
      cCtx.fillStyle = `rgb(${v + warm}, ${v + Math.floor(warm * 0.7)}, ${v - 2})`;
      cCtx.beginPath();
      cCtx.roundRect(cx - rw, cy - rh, rw * 2, rh * 2, 7);
      cCtx.fill();

      // Subtle rounded top highlight
      cCtx.fillStyle = 'rgba(255, 245, 225, 0.14)';
      cCtx.beginPath();
      cCtx.roundRect(cx - rw + 3, cy - rh + 2, rw * 1.4, rh * 0.55, 4);
      cCtx.fill();

      if (rand() < 0.28) {
        cCtx.fillStyle = 'rgba(58, 86, 46, 0.55)';
        cCtx.fillRect(cx - rw - 2, cy + rh - 2, 10, 5);
      }

      const bv = 165 + Math.floor(rand() * 70);
      cbCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      cbCtx.beginPath();
      cbCtx.roundRect(cx - rw + 2, cy - rh + 2, rw * 2 - 4, rh * 2 - 4, 6);
      cbCtx.fill();
    }
  }

  // 3. Rich Highland Meadow Turf (512x512 with grass blades, clover & wildflowers)
  const [grassC, gCtx] = createCanvas(size);
  const [grassB, gbCtx] = createCanvas(size);
  gCtx.fillStyle = '#3c552e';
  gCtx.fillRect(0, 0, size, size);
  gbCtx.fillStyle = '#707070';
  gbCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 16 + rand() * 34;
    const grad = gCtx.createRadialGradient(px, py, 2, px, py, rad);
    if (rand() > 0.45) {
      grad.addColorStop(0, 'rgba(78, 108, 48, 0.28)');
      grad.addColorStop(1, 'rgba(78, 108, 48, 0)');
    } else {
      grad.addColorStop(0, 'rgba(74, 64, 42, 0.25)');
      grad.addColorStop(1, 'rgba(74, 64, 42, 0)');
    }
    gCtx.fillStyle = grad;
    gCtx.beginPath();
    gCtx.arc(px, py, rad, 0, Math.PI * 2);
    gCtx.fill();
  }

  for (let i = 0; i < 4800; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const len = 4 + rand() * 10;
    const rCol = 44 + Math.floor(rand() * 44);
    const gCol = 74 + Math.floor(rand() * 54);
    const bCol = 28 + Math.floor(rand() * 24);
    gCtx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, 0.58)`;
    gCtx.fillRect(gx, gy, 2, len);

    const bv = 95 + Math.floor(rand() * 110);
    gbCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.42)`;
    gbCtx.fillRect(gx, gy, 2, len);
  }

  // Tiny meadow clover/wildflower flecks
  for (let i = 0; i < 90; i++) {
    const fx = rand() * size;
    const fy = rand() * size;
    gCtx.fillStyle = rand() > 0.4 ? 'rgba(218, 202, 130, 0.45)' : 'rgba(224, 224, 210, 0.4)';
    gCtx.fillRect(fx, fy, 2.5, 2.5);
  }

  // 4. Dark Oak Timber Planks (512x512)
  const [woodC, wCtx] = createCanvas(size);
  const [woodB, wbCtx] = createCanvas(size);
  wCtx.fillStyle = '#4e3420';
  wCtx.fillRect(0, 0, size, size);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const pH = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * pH;
    const baseR = 76 + Math.floor(rand() * 24);
    const baseG = 48 + Math.floor(rand() * 18);
    const baseB = 26 + Math.floor(rand() * 12);
    wCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    wCtx.fillRect(0, y + 2, size, pH - 4);
    wCtx.fillStyle = '#20130a';
    wCtx.fillRect(0, y, size, 3);
    wbCtx.fillStyle = '#141414';
    wbCtx.fillRect(0, y, size, 3);

    for (let g = 0; g < 32; g++) {
      const gy = y + 4 + rand() * (pH - 8);
      wCtx.fillStyle = `rgba(34, 18, 8, ${0.16 + rand() * 0.22})`;
      wCtx.fillRect(0, gy, size, 1.8);
      wbCtx.fillStyle = `rgba(210, 210, 210, 0.16)`;
      wbCtx.fillRect(0, gy, size, 1.5);
    }
  }

  // 5. Rough Tree Bark Texture (256x256)
  const [barkC, bkCtx] = createCanvas(256);
  bkCtx.fillStyle = '#3c2a1d';
  bkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const bx = rand() * 256;
    const by = rand() * 256;
    const bw = 2 + rand() * 5;
    const bh = 16 + rand() * 44;
    const shade = 38 + Math.floor(rand() * 42);
    bkCtx.fillStyle = `rgba(${shade + 18}, ${shade + 4}, ${shade - 8}, 0.65)`;
    bkCtx.fillRect(bx, by, bw, bh);
  }

  // 6. Castle Slate Roof Shingles (512x512)
  const [slateC, slCtx] = createCanvas(size);
  slCtx.fillStyle = '#212a38';
  slCtx.fillRect(0, 0, size, size);
  const sRows = 12;
  const sCols = 10;
  const sH = size / sRows;
  const sW = size / sCols;
  for (let r = 0; r < sRows; r++) {
    const off = (r % 2) * (sW * 0.5);
    for (let c = -1; c <= sCols; c++) {
      const x = c * sW + off;
      const y = r * sH;
      const v = 32 + Math.floor(rand() * 24);
      slCtx.fillStyle = `rgb(${v}, ${v + 10}, ${v + 24})`;
      slCtx.fillRect(x + 2, y + 2, sW - 4, sH - 4);
      slCtx.fillStyle = 'rgba(200, 220, 245, 0.08)';
      slCtx.fillRect(x + 2, y + 2, sW - 4, 3);
      slCtx.fillStyle = 'rgba(10, 14, 22, 0.62)';
      slCtx.fillRect(x, y + sH - 3, sW, 3);
    }
  }

  // 7. Soft Radial Contact Shadow
  const [shadowC, shCtx] = createCanvas(128);
  const shGrad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(5, 6, 8, 0.78)');
  shGrad.addColorStop(0.55, 'rgba(5, 6, 8, 0.35)');
  shGrad.addColorStop(1, 'rgba(5, 6, 8, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 8. Soft Radial Glow Sprite
  const [glowC, glCtx] = createCanvas(128);
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 60);
  glGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glGrad.addColorStop(0.35, 'rgba(255, 225, 155, 0.6)');
  glGrad.addColorStop(1, 'rgba(255, 170, 60, 0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const softGlow = new THREE.CanvasTexture(glowC);
  softGlow.colorSpace = THREE.SRGBColorSpace;

  // 9. Organic Crimson Blood Splatter Decal Texture
  const [bloodC, blCtx] = createCanvas(128);
  blCtx.clearRect(0, 0, 128, 128);
  const bGrad = blCtx.createRadialGradient(64, 64, 6, 64, 64, 42);
  bGrad.addColorStop(0, 'rgba(130, 8, 12, 0.92)');
  bGrad.addColorStop(0.55, 'rgba(105, 6, 10, 0.76)');
  bGrad.addColorStop(1, 'rgba(80, 4, 8, 0)');
  blCtx.fillStyle = bGrad;
  blCtx.beginPath();
  blCtx.arc(64, 64, 42, 0, Math.PI * 2);
  blCtx.fill();

  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 16 + rand() * 38;
    const r = 3 + rand() * 9;
    blCtx.fillStyle = `rgba(${105 + Math.floor(rand() * 45)}, 6, 10, ${0.55 + rand() * 0.35})`;
    blCtx.beginPath();
    blCtx.ellipse(
      64 + Math.cos(a) * dist,
      64 + Math.sin(a) * dist,
      r * 1.35,
      r * 0.85,
      a,
      0,
      Math.PI * 2
    );
    blCtx.fill();
  }
  const bloodSplatter = new THREE.CanvasTexture(bloodC);
  bloodSplatter.colorSpace = THREE.SRGBColorSpace;

  // 10. Explosion Ground Scorch Crater Mark
  const [scorchC, scCtx] = createCanvas(128);
  const scGrad = scCtx.createRadialGradient(64, 64, 6, 64, 64, 58);
  scGrad.addColorStop(0, 'rgba(14, 12, 10, 0.85)');
  scGrad.addColorStop(0.45, 'rgba(32, 22, 16, 0.52)');
  scGrad.addColorStop(0.75, 'rgba(60, 34, 18, 0.2)');
  scGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
  scCtx.fillStyle = scGrad;
  scCtx.fillRect(0, 0, 128, 128);
  const scorchMark = new THREE.CanvasTexture(scorchC);
  scorchMark.colorSpace = THREE.SRGBColorSpace;

  const stoneColor = configureTexture(stoneC, true, 2, 2, maxAniso);
  const stoneBump = configureTexture(stoneB, false, 2, 2, maxAniso);
  const cobbleColor = configureTexture(cobbleC, true, 1, 1, maxAniso);
  const cobbleBump = configureTexture(cobbleB, false, 1, 1, maxAniso);
  const grassColor = configureTexture(grassC, true, 20, 20, maxAniso);
  const grassBump = configureTexture(grassB, false, 20, 20, maxAniso);
  const woodColor = configureTexture(woodC, true, 1, 1, maxAniso);
  const woodBump = configureTexture(woodB, false, 1, 1, maxAniso);
  const barkColor = configureTexture(barkC, true, 1, 2, maxAniso);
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
    barkColor,
    roofSlateColor,
    contactShadow,
    softGlow,
    bloodSplatter,
    scorchMark,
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
    barkColor,
    roofSlateColor,
    contactShadow,
    softGlow,
    bloodSplatter,
    scorchMark,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
