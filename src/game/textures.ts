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
  steelColor: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  brassColor: THREE.CanvasTexture;
  gunmetalColor: THREE.CanvasTexture;
  goldOreColor: THREE.CanvasTexture;
  dragonScaleColor: THREE.CanvasTexture;
  dragonScaleBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  fireCloud: THREE.CanvasTexture;
  smokeCloud: THREE.CanvasTexture;
  bloodSplatter: THREE.CanvasTexture;
  scorchMark: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  magmaColor: THREE.CanvasTexture;
  riverbedColor: THREE.CanvasTexture;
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

  // 1. Weathered Medieval Ashlar Stone (512x512 — grounded realistic masonry)
  const [stoneC, sCtx] = createCanvas(size);
  const [stoneB, sbCtx] = createCanvas(size);
  sCtx.fillStyle = '#292724';
  sCtx.fillRect(0, 0, size, size);
  sbCtx.fillStyle = '#161616';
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
      const shade = 92 + Math.floor(rand() * 38);
      const warm = Math.floor(rand() * 12) - 4;
      sCtx.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.6)}, ${shade - 5})`;
      sCtx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      sCtx.fillStyle = 'rgba(240, 232, 214, 0.12)';
      sCtx.fillRect(x + 3, y + 3, colW - 6, 4);
      sCtx.fillRect(x + 3, y + 3, 4, rowH - 6);

      sCtx.fillStyle = 'rgba(14, 12, 10, 0.3)';
      sCtx.fillRect(x + 3, y + rowH - 7, colW - 6, 4);

      for (let k = 0; k < 48; k++) {
        const px = x + 5 + rand() * (colW - 10);
        const py = y + 5 + rand() * (rowH - 10);
        const delta = rand() > 0.5 ? 16 : -22;
        sCtx.fillStyle = `rgba(${shade + delta}, ${shade + delta}, ${shade + delta}, 0.28)`;
        sCtx.fillRect(px, py, 2 + rand() * 4, 2 + rand() * 3);
      }

      if (rand() < 0.3) {
        sCtx.fillStyle = 'rgba(46, 68, 36, 0.45)';
        sCtx.fillRect(x + 2, y + rowH - 6, colW * (0.25 + rand() * 0.45), 5);
      }

      const bVal = 172 + Math.floor(rand() * 58);
      sbCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      sbCtx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);
    }
  }

  // 2. Weathered Cobblestone Road (512x512)
  const [cobbleC, cCtx] = createCanvas(size);
  const [cobbleB, cbCtx] = createCanvas(size);
  cCtx.fillStyle = '#201d18';
  cCtx.fillRect(0, 0, size, size);
  cbCtx.fillStyle = '#121212';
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
      const v = 82 + Math.floor(rand() * 44);
      const warm = Math.floor(rand() * 18);
      cCtx.fillStyle = `rgb(${v + warm}, ${v + Math.floor(warm * 0.65)}, ${v - 4})`;
      cCtx.beginPath();
      cCtx.roundRect(cx - rw, cy - rh, rw * 2, rh * 2, 7);
      cCtx.fill();

      cCtx.fillStyle = 'rgba(245, 236, 215, 0.12)';
      cCtx.beginPath();
      cCtx.roundRect(cx - rw + 3, cy - rh + 2, rw * 1.4, rh * 0.55, 4);
      cCtx.fill();

      if (rand() < 0.25) {
        cCtx.fillStyle = 'rgba(48, 70, 38, 0.55)';
        cCtx.fillRect(cx - rw - 2, cy + rh - 2, 10, 5);
      }

      const bv = 162 + Math.floor(rand() * 72);
      cbCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      cbCtx.beginPath();
      cbCtx.roundRect(cx - rw + 2, cy - rh + 2, rw * 2 - 4, rh * 2 - 4, 6);
      cbCtx.fill();
    }
  }

  // 3. Seamless Realistic Highland Meadow Turf (organic soil, clover patches & curved grass blades)
  const [grassC, gCtx] = createCanvas(size);
  const [grassB, gbCtx] = createCanvas(size);
  gCtx.fillStyle = '#364a28';
  gCtx.fillRect(0, 0, size, size);
  gbCtx.fillStyle = '#7e7e7e';
  gbCtx.fillRect(0, 0, size, size);

  // Seamless broad organic soil, moss & sunlit meadow variation patches
  for (let i = 0; i < 95; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 28 + rand() * 58;
    const pick = rand();
    let innerCol = 'rgba(72, 94, 46, 0.24)';
    let outerCol = 'rgba(72, 94, 46, 0)';
    if (pick < 0.32) {
      // Shaded deep moss hollow
      innerCol = 'rgba(34, 52, 26, 0.28)';
      outerCol = 'rgba(34, 52, 26, 0)';
    } else if (pick < 0.56) {
      // Warm earthy loam & dry thatch peek-through
      innerCol = 'rgba(76, 66, 42, 0.22)';
      outerCol = 'rgba(76, 66, 42, 0)';
    } else if (pick < 0.8) {
      // Sun-warmed meadow olive
      innerCol = 'rgba(84, 104, 52, 0.22)';
      outerCol = 'rgba(84, 104, 52, 0)';
    }
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = px + ox;
        const cy = py + oy;
        if (cx + rad < 0 || cx - rad > size || cy + rad < 0 || cy - rad > size) continue;
        const grad = gCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
        grad.addColorStop(0, innerCol);
        grad.addColorStop(1, outerCol);
        gCtx.fillStyle = grad;
        gCtx.beginPath();
        gCtx.arc(cx, cy, rad, 0, Math.PI * 2);
        gCtx.fill();

        // Soft undulating turf height in bump map (low frequency = zero specular fireflies!)
        const bShade = pick < 0.45 ? 108 : 148;
        const bGrad = gbCtx.createRadialGradient(cx, cy, 3, cx, cy, rad * 0.85);
        bGrad.addColorStop(0, `rgba(${bShade}, ${bShade}, ${bShade}, 0.22)`);
        bGrad.addColorStop(1, 'rgba(126, 126, 126, 0)');
        gbCtx.fillStyle = bGrad;
        gbCtx.beginPath();
        gbCtx.arc(cx, cy, rad * 0.85, 0, Math.PI * 2);
        gbCtx.fill();
      }
    }
  }

  // Soft clover / organic turf clusters
  for (let i = 0; i < 420; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 5 + rand() * 11;
    const rCol = 42 + Math.floor(rand() * 30);
    const gCol = 64 + Math.floor(rand() * 34);
    const bCol = 26 + Math.floor(rand() * 18);
    gCtx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, 0.28)`;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = cx + ox;
        const y = cy + oy;
        if (x + r < 0 || x - r > size || y + r < 0 || y - r > size) continue;
        gCtx.beginPath();
        gCtx.ellipse(x, y, r, r * 0.65, rand() * Math.PI, 0, Math.PI * 2);
        gCtx.fill();
      }
    }
  }

  // Thousands of seamlessly wrapped curved tapered meadow grass strokes (soft organic grain)
  gCtx.lineCap = 'round';
  gbCtx.lineCap = 'round';
  for (let i = 0; i < 3600; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const len = 7 + rand() * 12;
    const windAng = -Math.PI * 0.5 + (rand() - 0.5) * 1.35;
    const bend = (rand() - 0.5) * 6;
    const ex = Math.cos(windAng) * len;
    const ey = Math.sin(windAng) * len;
    const mx = ex * 0.5 + bend;
    const my = ey * 0.5;

    const isDryTip = rand() < 0.14;
    const rCol = isDryTip ? 86 + Math.floor(rand() * 26) : 44 + Math.floor(rand() * 34);
    const gCol = isDryTip ? 88 + Math.floor(rand() * 24) : 66 + Math.floor(rand() * 38);
    const bCol = isDryTip ? 38 + Math.floor(rand() * 14) : 26 + Math.floor(rand() * 18);
    const strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${0.34 + rand() * 0.24})`;
    const lw = 1.1 + rand() * 1.1;

    const bv = 114 + Math.floor(rand() * 32);
    const bumpStroke = `rgba(${bv}, ${bv}, ${bv}, 0.18)`;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x0 = gx + ox;
        const y0 = gy + oy;
        if (x0 < -18 || x0 > size + 18 || y0 < -18 || y0 > size + 18) continue;
        gCtx.strokeStyle = strokeStyle;
        gCtx.lineWidth = lw;
        gCtx.beginPath();
        gCtx.moveTo(x0, y0);
        gCtx.quadraticCurveTo(x0 + mx, y0 + my, x0 + ex, y0 + ey);
        gCtx.stroke();

        gbCtx.strokeStyle = bumpStroke;
        gbCtx.lineWidth = lw + 0.6;
        gbCtx.beginPath();
        gbCtx.moveTo(x0, y0);
        gbCtx.quadraticCurveTo(x0 + mx, y0 + my, x0 + ex, y0 + ey);
        gbCtx.stroke();
      }
    }
  }

  // 4. Dark Aged Oak Timber (512x512)
  const [woodC, wCtx] = createCanvas(size);
  const [woodB, wbCtx] = createCanvas(size);
  wCtx.fillStyle = '#422c1b';
  wCtx.fillRect(0, 0, size, size);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const pH = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * pH;
    const baseR = 68 + Math.floor(rand() * 22);
    const baseG = 42 + Math.floor(rand() * 16);
    const baseB = 22 + Math.floor(rand() * 10);
    wCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    wCtx.fillRect(0, y + 2, size, pH - 4);
    wCtx.fillStyle = '#1a0f08';
    wCtx.fillRect(0, y, size, 3);
    wbCtx.fillStyle = '#141414';
    wbCtx.fillRect(0, y, size, 3);

    for (let g = 0; g < 34; g++) {
      const gy = y + 4 + rand() * (pH - 8);
      wCtx.fillStyle = `rgba(28, 15, 7, ${0.18 + rand() * 0.24})`;
      wCtx.fillRect(0, gy, size, 1.8);
      wbCtx.fillStyle = 'rgba(210, 210, 210, 0.16)';
      wbCtx.fillRect(0, gy, size, 1.5);
    }
  }

  // 5. Rough Tree Bark (256x256)
  const [barkC, bkCtx] = createCanvas(256);
  bkCtx.fillStyle = '#332318';
  bkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 480; i++) {
    const bx = rand() * 256;
    const by = rand() * 256;
    const bw = 2 + rand() * 5;
    const bh = 16 + rand() * 44;
    const shade = 32 + Math.floor(rand() * 38);
    bkCtx.fillStyle = `rgba(${shade + 16}, ${shade + 4}, ${shade - 8}, 0.68)`;
    bkCtx.fillRect(bx, by, bw, bh);
  }

  // 6. Castle Slate Roof Shingles (512x512)
  const [slateC, slCtx] = createCanvas(size);
  slCtx.fillStyle = '#1e2531';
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
      const v = 30 + Math.floor(rand() * 22);
      slCtx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 20})`;
      slCtx.fillRect(x + 2, y + 2, sW - 4, sH - 4);
      slCtx.fillStyle = 'rgba(200, 218, 240, 0.08)';
      slCtx.fillRect(x + 2, y + 2, sW - 4, 3);
      slCtx.fillStyle = 'rgba(10, 14, 20, 0.64)';
      slCtx.fillRect(x, y + sH - 3, sW, 3);
    }
  }

  // 7. Battle-Scarred Hammered Forged Steel Armor (256x256 Color + Bump)
  const [steelC, stCtx] = createCanvas(256);
  const [steelB, stbCtx] = createCanvas(256);
  stCtx.fillStyle = '#6f7782';
  stCtx.fillRect(0, 0, 256, 256);
  stbCtx.fillStyle = '#808080';
  stbCtx.fillRect(0, 0, 256, 256);

  // Hammered dimples
  for (let i = 0; i < 320; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const rad = 4 + rand() * 11;
    const v = 96 + Math.floor(rand() * 44);
    const g = stCtx.createRadialGradient(x, y, 1, x, y, rad);
    g.addColorStop(0, `rgba(${v + 18}, ${v + 20}, ${v + 24}, 0.28)`);
    g.addColorStop(1, `rgba(${v - 18}, ${v - 16}, ${v - 14}, 0)`);
    stCtx.fillStyle = g;
    stCtx.beginPath();
    stCtx.arc(x, y, rad, 0, Math.PI * 2);
    stCtx.fill();

    const bv = 100 + Math.floor(rand() * 90);
    stbCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.35)`;
    stbCtx.beginPath();
    stbCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    stbCtx.fill();
  }
  // Fine sword scratches
  for (let i = 0; i < 55; i++) {
    const x1 = rand() * 256;
    const y1 = rand() * 256;
    const len = 10 + rand() * 34;
    const ang = rand() * Math.PI * 2;
    stCtx.strokeStyle = rand() > 0.5 ? 'rgba(220, 230, 240, 0.25)' : 'rgba(24, 26, 30, 0.35)';
    stCtx.lineWidth = 1;
    stCtx.beginPath();
    stCtx.moveTo(x1, y1);
    stCtx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    stCtx.stroke();
  }

  // 8. Realistic Overlapping Reptilian Dragon Scales (256x256 Color + Bump)
  const [scaleC, scCtx] = createCanvas(256);
  const [scaleB, scbCtx] = createCanvas(256);
  scCtx.fillStyle = '#181113';
  scCtx.fillRect(0, 0, 256, 256);
  scbCtx.fillStyle = '#101010';
  scbCtx.fillRect(0, 0, 256, 256);

  const scRows = 14;
  const scCols = 10;
  const scH = 256 / scRows;
  const scW = 256 / scCols;
  for (let r = -1; r <= scRows + 1; r++) {
    const off = (r % 2) * (scW * 0.5);
    for (let c = -1; c <= scCols + 1; c++) {
      const cx = c * scW + off;
      const cy = r * scH;
      const v = 56 + Math.floor(rand() * 44);
      const grad = scCtx.createRadialGradient(cx, cy - 3, 2, cx, cy, scW * 0.72);
      grad.addColorStop(0, `rgb(${v + 40}, ${v + 28}, ${v + 28})`);
      grad.addColorStop(0.65, `rgb(${v + 8}, ${v + 2}, ${v + 4})`);
      grad.addColorStop(1, '#140c0e');
      scCtx.fillStyle = grad;
      scCtx.beginPath();
      scCtx.moveTo(cx, cy - scH * 0.72);
      scCtx.quadraticCurveTo(cx + scW * 0.58, cy, cx, cy + scH * 0.72);
      scCtx.quadraticCurveTo(cx - scW * 0.58, cy, cx, cy - scH * 0.72);
      scCtx.fill();

      // Scale ridge highlight in bump map
      const bGrad = scbCtx.createRadialGradient(cx, cy - 2, 1, cx, cy, scW * 0.6);
      bGrad.addColorStop(0, '#f0f0f0');
      bGrad.addColorStop(0.7, '#888888');
      bGrad.addColorStop(1, '#101010');
      scbCtx.fillStyle = bGrad;
      scbCtx.beginPath();
      scbCtx.arc(cx, cy, scW * 0.52, 0, Math.PI * 2);
      scbCtx.fill();
    }
  }

  // 9. Soft Radial Contact Shadow
  const [shadowC, shCtx] = createCanvas(128);
  const shGrad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(4, 5, 7, 0.82)');
  shGrad.addColorStop(0.55, 'rgba(4, 5, 7, 0.36)');
  shGrad.addColorStop(1, 'rgba(4, 5, 7, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 10. Soft Radial Glow Sprite
  const [glowC, glCtx] = createCanvas(128);
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 60);
  glGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glGrad.addColorStop(0.32, 'rgba(255, 224, 150, 0.65)');
  glGrad.addColorStop(1, 'rgba(255, 160, 48, 0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const softGlow = new THREE.CanvasTexture(glowC);
  softGlow.colorSpace = THREE.SRGBColorSpace;

  // 11. Volumetric Realistic Fireball Cloud Sprite (256x256 organic multi-puff fiery cloud!)
  const [fireC, fCtx] = createCanvas(256);
  fCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 1.4) * 58;
    const px = 128 + Math.cos(a) * dist;
    const py = 128 + Math.sin(a) * dist;
    const rad = 28 + rand() * 52;
    const g = fCtx.createRadialGradient(px, py, 2, px, py, rad);
    if (dist < 24) {
      g.addColorStop(0, 'rgba(255, 252, 232, 0.85)');
      g.addColorStop(0.45, 'rgba(255, 190, 74, 0.6)');
      g.addColorStop(1, 'rgba(220, 72, 16, 0)');
    } else {
      g.addColorStop(0, 'rgba(255, 148, 42, 0.55)');
      g.addColorStop(0.55, 'rgba(180, 44, 10, 0.35)');
      g.addColorStop(1, 'rgba(80, 14, 4, 0)');
    }
    fCtx.fillStyle = g;
    fCtx.beginPath();
    fCtx.arc(px, py, rad, 0, Math.PI * 2);
    fCtx.fill();
  }
  const fireCloud = new THREE.CanvasTexture(fireC);
  fireCloud.colorSpace = THREE.SRGBColorSpace;

  // 12. Volumetric Billowing Battlefield Smoke Cloud Sprite (256x256)
  const [smokeC, smCtx] = createCanvas(256);
  smCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const a = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 1.2) * 56;
    const px = 128 + Math.cos(a) * dist;
    const py = 128 + Math.sin(a) * dist;
    const rad = 32 + rand() * 54;
    const shade = 180 + Math.floor(rand() * 55);
    const g = smCtx.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, `rgba(${shade}, ${shade - 4}, ${shade - 8}, 0.42)`);
    g.addColorStop(0.55, `rgba(${shade - 45}, ${shade - 48}, ${shade - 52}, 0.24)`);
    g.addColorStop(1, 'rgba(40, 38, 36, 0)');
    smCtx.fillStyle = g;
    smCtx.beginPath();
    smCtx.arc(px, py, rad, 0, Math.PI * 2);
    smCtx.fill();
  }
  const smokeCloud = new THREE.CanvasTexture(smokeC);
  smokeCloud.colorSpace = THREE.SRGBColorSpace;

  // 13. Realistic Deep Arterial Blood Splatter Decal
  const [bloodC, blCtx] = createCanvas(128);
  blCtx.clearRect(0, 0, 128, 128);
  const bGrad = blCtx.createRadialGradient(64, 64, 5, 64, 64, 40);
  bGrad.addColorStop(0, 'rgba(92, 6, 9, 0.94)');
  bGrad.addColorStop(0.55, 'rgba(68, 4, 7, 0.78)');
  bGrad.addColorStop(1, 'rgba(42, 3, 5, 0)');
  blCtx.fillStyle = bGrad;
  blCtx.beginPath();
  blCtx.arc(64, 64, 40, 0, Math.PI * 2);
  blCtx.fill();

  for (let i = 0; i < 18; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 14 + rand() * 40;
    const r = 2.5 + rand() * 8;
    blCtx.fillStyle = `rgba(${72 + Math.floor(rand() * 34)}, 4, 7, ${0.58 + rand() * 0.34})`;
    blCtx.beginPath();
    blCtx.ellipse(
      64 + Math.cos(a) * dist,
      64 + Math.sin(a) * dist,
      r * 1.45,
      r * 0.75,
      a,
      0,
      Math.PI * 2
    );
    blCtx.fill();
  }
  const bloodSplatter = new THREE.CanvasTexture(bloodC);
  bloodSplatter.colorSpace = THREE.SRGBColorSpace;

  // 14. Scorched Blast Crater Decal
  const [scorchC, scrCtx] = createCanvas(128);
  const scrGrad = scrCtx.createRadialGradient(64, 64, 5, 64, 64, 58);
  scrGrad.addColorStop(0, 'rgba(10, 9, 8, 0.88)');
  scrGrad.addColorStop(0.45, 'rgba(24, 18, 14, 0.56)');
  scrGrad.addColorStop(0.75, 'rgba(48, 28, 16, 0.22)');
  scrGrad.addColorStop(1, 'rgba(10, 9, 8, 0)');
  scrCtx.fillStyle = scrGrad;
  scrCtx.fillRect(0, 0, 128, 128);
  const scorchMark = new THREE.CanvasTexture(scorchC);
  scorchMark.colorSpace = THREE.SRGBColorSpace;

  const stoneColor = configureTexture(stoneC, true, 2, 2, maxAniso);
  const stoneBump = configureTexture(stoneB, false, 2, 2, maxAniso);
  const cobbleColor = configureTexture(cobbleC, true, 1, 1, maxAniso);
  const cobbleBump = configureTexture(cobbleB, false, 1, 1, maxAniso);
  const grassColor = configureTexture(grassC, true, 14, 14, maxAniso);
  const grassBump = configureTexture(grassB, false, 14, 14, maxAniso);
  const woodColor = configureTexture(woodC, true, 1, 1, maxAniso);
  const woodBump = configureTexture(woodB, false, 1, 1, maxAniso);
  const barkColor = configureTexture(barkC, true, 1, 2, maxAniso);
  const roofSlateColor = configureTexture(slateC, true, 2, 2, maxAniso);
  const steelColor = configureTexture(steelC, true, 1, 1, maxAniso);
  const steelBump = configureTexture(steelB, false, 1, 1, maxAniso);
  const dragonScaleColor = configureTexture(scaleC, true, 2, 2, maxAniso);
  const dragonScaleBump = configureTexture(scaleB, false, 2, 2, maxAniso);

  // 10. Brushed Imperial Brass with Rivets (Era III Gunpowder & Mints)
  const [brassC, bctx] = createCanvas(256);
  const brng = seededRandom(5101);
  bctx.fillStyle = '#b98934';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const y = brng() * 256;
    bctx.fillStyle = brng() > 0.5 ? 'rgba(255,232,165,0.14)' : 'rgba(65,42,12,0.15)';
    bctx.fillRect(0, y, 256, 1 + brng() * 2);
  }
  bctx.strokeStyle = 'rgba(52,34,10,0.45)';
  bctx.lineWidth = 2;
  bctx.strokeRect(4, 4, 248, 248);
  bctx.beginPath();
  bctx.moveTo(0, 128);
  bctx.lineTo(256, 128);
  bctx.moveTo(128, 0);
  bctx.lineTo(128, 256);
  bctx.stroke();
  for (const rx of [16, 112, 144, 240]) {
    for (const ry of [16, 112, 144, 240]) {
      bctx.fillStyle = '#5c3f14';
      bctx.beginPath();
      bctx.arc(rx + 1, ry + 1, 4.2, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = '#f5d484';
      bctx.beginPath();
      bctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
      bctx.fill();
    }
  }
  const brassColor = configureTexture(brassC, true, 1, 1, maxAniso);

  // 11. Riveted Ironclad Gunmetal Armor Plates (Era IV Dreadnought Modernization)
  const [gunC, gmctx] = createCanvas(256);
  const gmrng = seededRandom(6209);
  gmctx.fillStyle = '#3a424d';
  gmctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 550; i++) {
    const x = gmrng() * 256;
    const y = gmrng() * 256;
    gmctx.fillStyle = gmrng() > 0.5 ? 'rgba(180,198,218,0.08)' : 'rgba(12,16,20,0.16)';
    gmctx.fillRect(x, y, 6 + gmrng() * 18, 1.5);
  }
  gmctx.strokeStyle = 'rgba(15,19,24,0.72)';
  gmctx.lineWidth = 3;
  for (let y = 0; y <= 256; y += 64) {
    gmctx.beginPath();
    gmctx.moveTo(0, y);
    gmctx.lineTo(256, y);
    gmctx.stroke();
  }
  for (let x = 0; x <= 256; x += 128) {
    gmctx.beginPath();
    gmctx.moveTo(x, 0);
    gmctx.lineTo(x, 256);
    gmctx.stroke();
  }
  for (let y = 12; y < 256; y += 64) {
    for (let x = 14; x < 256; x += 32) {
      gmctx.fillStyle = '#181c22';
      gmctx.beginPath();
      gmctx.arc(x + 1, y + 1, 3.2, 0, Math.PI * 2);
      gmctx.fill();
      gmctx.fillStyle = '#7c8b9c';
      gmctx.beginPath();
      gmctx.arc(x, y, 2.5, 0, Math.PI * 2);
      gmctx.fill();
    }
  }
  const gunmetalColor = configureTexture(gunC, true, 1, 1, maxAniso);

  // 12. Raw Gold-Veined Quarry Rock (Gold Mine Ore Mound)
  const [oreC, octx] = createCanvas(256);
  const orng = seededRandom(7331);
  octx.fillStyle = '#47433f';
  octx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = orng() * 256;
    const y = orng() * 256;
    const shade = 48 + Math.floor(orng() * 44);
    octx.fillStyle = `rgb(${shade},${shade - 3},${shade - 6})`;
    octx.fillRect(x, y, 4 + orng() * 14, 4 + orng() * 14);
  }
  for (let v = 0; v < 26; v++) {
    let vx = orng() * 256;
    let vy = orng() * 256;
    octx.strokeStyle = v % 2 === 0 ? '#ffd24c' : '#e0a224';
    octx.lineWidth = 2 + orng() * 4.5;
    octx.beginPath();
    octx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (orng() - 0.5) * 34;
      vy += (orng() - 0.5) * 34;
      octx.lineTo(vx, vy);
    }
    octx.stroke();
  }
  const goldOreColor = configureTexture(oreC, true, 1, 1, maxAniso);

  // 14. Seamless Water / Glacier Ripple Bump Map (512x512)
  const [waterB, watCtx] = createCanvas(size);
  watCtx.fillStyle = '#7e7e7e';
  watCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rw = 16 + rand() * 54;
    const rh = 4 + rand() * 11;
    const bright = rand() > 0.45 ? 195 + Math.floor(rand() * 55) : 40 + Math.floor(rand() * 48);
    const g = watCtx.createRadialGradient(x, y, 1, x, y, rw);
    g.addColorStop(0, `rgba(${bright}, ${bright}, ${bright}, 0.42)`);
    g.addColorStop(1, 'rgba(126, 126, 126, 0)');
    watCtx.fillStyle = g;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        watCtx.beginPath();
        watCtx.ellipse(x + ox, y + oy, rw, rh, (rand() - 0.5) * 0.35, 0, Math.PI * 2);
        watCtx.fill();
      }
    }
  }
  const waterBump = configureTexture(waterB, false, 2, 22, maxAniso);

  // 15. Incandescent Volcanic Magma Veins & Cooled Basalt Crust (512x512)
  const [magmaC, mgCtx] = createCanvas(size);
  mgCtx.fillStyle = '#ff6a14';
  mgCtx.fillRect(0, 0, size, size);
  // Bright white-gold core currents
  for (let i = 0; i < 28; i++) {
    const mx = rand() * size;
    const my = rand() * size;
    const mr = 35 + rand() * 75;
    const mg = mgCtx.createRadialGradient(mx, my, 4, mx, my, mr);
    mg.addColorStop(0, 'rgba(255, 240, 145, 0.92)');
    mg.addColorStop(0.45, 'rgba(255, 118, 22, 0.65)');
    mg.addColorStop(1, 'rgba(180, 32, 6, 0)');
    mgCtx.fillStyle = mg;
    mgCtx.beginPath();
    mgCtx.arc(mx, my, mr, 0, Math.PI * 2);
    mgCtx.fill();
  }
  // Dark cooled basalt crust plates floating on molten lava
  for (let i = 0; i < 115; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 14 + rand() * 34;
    const ry = 10 + rand() * 24;
    const rot = rand() * Math.PI;
    const crustShade = 20 + Math.floor(rand() * 24);
    mgCtx.fillStyle = `rgba(${crustShade + 10}, ${crustShade + 2}, ${crustShade}, 0.88)`;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        mgCtx.save();
        mgCtx.translate(px + ox, py + oy);
        mgCtx.rotate(rot);
        mgCtx.beginPath();
        mgCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        mgCtx.fill();
        mgCtx.restore();
      }
    }
  }
  const magmaColor = configureTexture(magmaC, true, 1.5, 18, maxAniso);

  // 16. SUBMERGED RIVERBED PEBBLES & WET SLATE TEXTURE (visible beneath clear shallow water)
  const [rbC, rbCtx] = createCanvas(size);
  rbCtx.fillStyle = '#333b35';
  rbCtx.fillRect(0, 0, size, size);
  // Subtle sandy silt ripples along flow axis
  for (let i = 0; i < 65; i++) {
    const sy = rand() * size;
    const sh = 8 + rand() * 20;
    rbCtx.fillStyle = `rgba(${56 + Math.floor(rand() * 22)}, ${64 + Math.floor(rand() * 20)}, ${52 + Math.floor(rand() * 16)}, 0.16)`;
    rbCtx.fillRect(0, sy, size, sh);
  }
  // Smooth water-worn river cobbles & wet pebbles (tiled seamlessly)
  for (let i = 0; i < 520; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 5 + rand() * 14;
    const ry = 4 + rand() * 11;
    const rot = rand() * Math.PI;
    const tone = rand();
    const r = Math.floor(46 + tone * 52);
    const g = Math.floor(50 + tone * 48);
    const b = Math.floor(44 + tone * 42);
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = px + ox;
        const cy = py + oy;
        if (cx + rx < 0 || cx - rx > size || cy + ry < 0 || cy - ry > size) continue;
        rbCtx.save();
        rbCtx.translate(cx, cy);
        rbCtx.rotate(rot);
        rbCtx.fillStyle = `rgb(${r},${g},${b})`;
        rbCtx.beginPath();
        rbCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        rbCtx.fill();
        // Wet sheen highlight on top edge of pebble
        rbCtx.fillStyle = `rgba(${Math.min(255, r + 32)},${Math.min(255, g + 34)},${Math.min(255, b + 30)},0.28)`;
        rbCtx.beginPath();
        rbCtx.ellipse(-rx * 0.2, -ry * 0.22, rx * 0.55, ry * 0.42, 0, 0, Math.PI * 2);
        rbCtx.fill();
        rbCtx.restore();
      }
    }
  }
  const riverbedColor = configureTexture(rbC, true, 2.2, 34, maxAniso);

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
    steelColor,
    steelBump,
    brassColor,
    gunmetalColor,
    goldOreColor,
    dragonScaleColor,
    dragonScaleBump,
    contactShadow,
    softGlow,
    fireCloud,
    smokeCloud,
    bloodSplatter,
    scorchMark,
    waterBump,
    magmaColor,
    riverbedColor,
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
    steelColor,
    steelBump,
    brassColor,
    gunmetalColor,
    goldOreColor,
    dragonScaleColor,
    dragonScaleBump,
    contactShadow,
    softGlow,
    fireCloud,
    smokeCloud,
    bloodSplatter,
    scorchMark,
    waterBump,
    magmaColor,
    riverbedColor,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
