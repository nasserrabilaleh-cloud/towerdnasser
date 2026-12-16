import * as THREE from 'three';
import { MAP_DEFINITIONS, MapDefinition } from './maps';
import { ProceduralTextureSet } from './textures';

export interface AnimatedEnvHandles {
  rootGroup: THREE.Group;
  terrainMesh: THREE.Mesh;
  roadColliderMeshes: THREE.Mesh[];
  waterUniforms: { uTime: { value: number } };
  banners: THREE.Mesh[];
  flameMeshes: THREE.Mesh[];
  portalCore: THREE.Mesh;
  castleFireGroup: THREE.Group;
  applyHeraldryTexture: (texture: THREE.CanvasTexture) => void;
  update: (elapsed: number, castleHpRatio: number) => void;
  dispose: () => void;
}

/** Distance from point (px, pz) to closest segment of the maze road */
export function distanceToMazeRoad(
  px: number,
  pz: number,
  waypoints: Array<[number, number]> = MAP_DEFINITIONS.highland_keep.waypoints
): number {
  let minD = Infinity;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const [ax, az] = waypoints[i];
    const [bx, bz] = waypoints[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    let t = 0;
    if (lenSq > 0.0001) {
      t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
    }
    const cx = ax + dx * t;
    const cz = az + dz * t;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < minD) minD = d;
  }
  return minD;
}

export function moatCenterXAt(z: number): number {
  return 23.2 + Math.sin(z * 0.09) * 1.1;
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Signed distance to a rounded rectangle centered at (cx, cz) with half-extents (hx, hz) and corner radius r */
function roundedRectSdf(
  x: number,
  z: number,
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  r: number
): number {
  const qx = Math.abs(x - cx) - (hx - r);
  const qz = Math.abs(z - cz) - (hz - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}

export function terrainHeightAt(
  x: number,
  z: number,
  waypoints: Array<[number, number]> = MAP_DEFINITIONS.highland_keep.waypoints
): number {
  // Shimmering moat river valley (smooth cosine channel cross-section)
  const moatDist = Math.abs(x - moatCenterXAt(z));
  if (moatDist < 2.45) {
    return -1.45 * Math.cos((moatDist / 2.45) * (Math.PI * 0.5));
  }

  // Smooth rounded plateau for the Grand Citadel Castle on the east bank (zero abrupt blocky cliffs!)
  const castleSdf = roundedRectSdf(x, z, 32.8, 4.0, 8.2, 14.5, 4.2);
  const castleBlend = 1 - smoothstep01(-0.8, 3.4, castleSdf);

  // Smooth terraced playable valley where towers can be placed freely anywhere off-road
  const roadDist = distanceToMazeRoad(x, z, waypoints);
  const playSdf = roundedRectSdf(x, z, -3.75, 0, 27.5, 21.0, 6.5);
  const playBlend = 1 - smoothstep01(-1.5, 4.5, playSdf);

  const bank = smoothstep01(2.0, 4.2, roadDist);
  const gentle =
    Math.sin(x * 0.13) * Math.cos(z * 0.13) * 0.15 +
    Math.sin(x * 0.29 + z * 0.25) * 0.045;
  const valleyH = 0.02 + bank * (0.38 + gentle);

  // Natural rolling highland ridges & mountain perimeter fading smoothly into horizon fog
  const outerDist = Math.max(0, playSdf + 0.5);
  const ridge =
    Math.pow(Math.min(outerDist / 25, 1.45), 1.46) * 14.8 +
    Math.sin(x * 0.082) * Math.cos(z * 0.088) * 2.45 +
    Math.sin(x * 0.18 - z * 0.16) * 1.05;
  const outerH = 0.32 + Math.max(0, ridge);

  // Smooth blend between playable valley, outer rolling hills, and elevated castle terrace
  let h = outerH * (1 - playBlend) + valleyH * playBlend;
  if (castleBlend > 0.001) {
    h = h * (1 - castleBlend) + 0.55 * castleBlend;
  }
  // Gently taper terrain down into the moat bank edges so there's never a sudden lip
  const moatLip = smoothstep01(2.45, 4.1, moatDist);
  return h * moatLip;
}

/**
 * Checks whether a world coordinate (x, z) is valid for free tower placement:
 * Anywhere on open terrain inside the battlefield outside the road, moat, portal, and castle!
 */
export function isValidFreeBuildTerrain(
  x: number,
  z: number,
  mapDef: MapDefinition = MAP_DEFINITIONS.highland_keep
): boolean {
  // Inside playable battlefield perimeter
  if (x < -28.0 || x > 21.0 || z < -19.2 || z > 19.2) return false;
  // Clear of cobblestone maze road + curbs
  if (distanceToMazeRoad(x, z, mapDef.waypoints) < 2.2) return false;
  // Clear of river moat banks
  if (Math.abs(x - moatCenterXAt(z)) < 2.85) return false;
  // Clear of Dark Breach Portal area
  if (Math.hypot(x - mapDef.portalPos[0], z - mapDef.portalPos[1]) < 4.5) return false;
  return true;
}

function createBannerGeometry(w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 8, 4);
  geo.translate(w * 0.5, 0, 0);
  return geo;
}

/** Creates a jagged star-sculpted pine bough crown for realistic multi-tiered conifers */
function createSculptedPineTierGeometry(
  bottomRadius: number,
  height: number,
  yOffset: number
): THREE.BufferGeometry {
  const radialSegs = 14;
  const geo = new THREE.ConeGeometry(bottomRadius, height, radialSegs, 3, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const angle = Math.atan2(z, x);
      // Alternating bough tips & natural downward droop
      const starWave = 1.0 + Math.sin(angle * 7) * 0.17 + Math.cos(angle * 5) * 0.09;
      const heightRatio = (y + height * 0.5) / height; // 0 bottom -> 1 tip
      const droop = (1 - heightRatio) * -0.14 * bottomRadius;
      pos.setX(i, x * starWave);
      pos.setZ(i, z * starWave);
      pos.setY(i, y + droop + yOffset);
    } else {
      pos.setY(i, y + yOffset);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildBattlefieldEnvironment(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  mapDef: MapDefinition = MAP_DEFINITIONS.highland_keep
): AnimatedEnvHandles {
  const { theme, waypoints } = mapDef;
  const envGroup = new THREE.Group();
  scene.add(envGroup);

  const banners: THREE.Mesh[] = [];
  const flameMeshes: THREE.Mesh[] = [];
  const dynamicLights: Array<{ light: THREE.PointLight; base: number; phase: number }> = [];
  const roadColliderMeshes: THREE.Mesh[] = [];

  // Shared high-detail PBR materials tinted to the active biome
  const stoneMat = new THREE.MeshStandardMaterial({
    color: theme.stoneTint,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.15,
    roughness: 0.84,
    metalness: 0.05,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: theme.darkStoneTint,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.16,
    roughness: 0.88,
    metalness: 0.07,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: mapDef.id === 'ashen_caldera' ? 0x5c3e2b : 0x7c573a,
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.1,
    roughness: 0.8,
    metalness: 0.05,
  });

  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x2c3038,
    roughness: 0.34,
    metalness: 0.88,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xdfa94a,
    roughness: 0.22,
    metalness: 0.92,
  });

  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: theme.slateRoofTint,
    map: textures.roofSlateColor,
    roughness: 0.58,
    metalness: 0.22,
  });

  const royalCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0xa41f28,
    roughness: 0.68,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  const enemyBannerMat = new THREE.MeshStandardMaterial({
    color: 0x2a1420,
    roughness: 0.76,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const emberBedMat = new THREE.MeshStandardMaterial({
    color: 0x3b1206,
    emissive: 0xff4808,
    emissiveIntensity: 1.65,
    roughness: 0.9,
    metalness: 0.05,
  });

  // Realistic Volumetric Animated Fire Shader (3-vane crossed turbulent blackbody flames)
  const fireUniforms = { uTime: { value: 0 } };
  const emberSpawns: Array<{ x: number; y: number; z: number; scale: number }> = [];

  const createCrossedFlameGeometry = (): THREE.BufferGeometry => {
    const segX = 4;
    const segY = 12;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const vaneCount = 3;
    let vertexOffset = 0;

    for (let v = 0; v < vaneCount; v++) {
      const ang = (v / vaneCount) * Math.PI;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      for (let iy = 0; iy <= segY; iy++) {
        const ty = iy / segY;
        // Organic teardrop flame silhouette width (widest near lower third, tapers smoothly to point)
        const profile = Math.sin(Math.pow(ty, 0.72) * Math.PI) * (1.0 - ty * 0.25);
        const halfW = 0.42 * Math.max(0.08, profile);
        for (let ix = 0; ix <= segX; ix++) {
          const tx = ix / segX;
          const localX = (tx - 0.5) * 2.0 * halfW;
          // Slight natural cup curve per vane for rich 3D fullness
          const curveZ = (1.0 - Math.pow((tx - 0.5) * 2.0, 2.0)) * 0.06 * (v % 2 === 0 ? 1 : -1);
          const px = localX * cosA - curveZ * sinA;
          const pz = localX * sinA + curveZ * cosA;
          positions.push(px, ty, pz);
          uvs.push(tx, ty);
        }
      }
      for (let iy = 0; iy < segY; iy++) {
        for (let ix = 0; ix < segX; ix++) {
          const a = vertexOffset + iy * (segX + 1) + ix;
          const b = a + 1;
          const c = a + (segX + 1);
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
      vertexOffset += (segY + 1) * (segX + 1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };
  const sharedFlameGeo = createCrossedFlameGeometry();

  const createFlameMaterial = (seedVal: number, intensity = 1.0): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: fireUniforms.uTime,
        uSeed: { value: seedVal },
        uIntensity: { value: intensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uSeed;
        varying vec2 vUv;
        varying float vTip;

        void main() {
          vUv = uv;
          vTip = uv.y;
          vec3 pos = position;

          // Organic wind gusts & turbulent upward flutter anchored cleanly at base (y = 0)
          float flex = uv.y * uv.y;
          float t = uTime * 3.8 + uSeed * 6.283;
          float gustX = sin(t * 1.15 - uv.y * 4.4) * 0.14 + sin(t * 2.55 - uv.y * 7.8) * 0.055;
          float gustZ = cos(t * 0.95 - uv.y * 3.9 + 1.3) * 0.11 + cos(t * 2.2 - uv.y * 6.5) * 0.045;
          float breath = 1.0 + sin(t * 1.9 + uv.y * 2.2) * 0.08;

          pos.x += gustX * flex;
          pos.z += gustZ * flex;
          pos.y *= breath;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSeed;
        uniform float uIntensity;
        varying vec2 vUv;
        varying float vTip;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.08 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float t = uTime * 2.85 + uSeed * 13.7;
          float dx = abs(vUv.x - 0.5) * 2.0; // 0 = flame axis, 1 = outer edge

          // Upwardly advected turbulent fire plume with curling wisps
          vec2 uvNoise = vec2(vUv.x * 2.6 + sin(vUv.y * 5.2 - t * 2.2) * 0.24, vUv.y * 2.8 - t * 1.45);
          float turb = fbm(uvNoise);
          float fineLick = fbm(vec2(vUv.x * 5.2 - t * 0.4, vUv.y * 5.0 - t * 2.4));

          // Soft teardrop envelope eroded by rising turbulent tongues
          float radial = 1.0 - smoothstep(0.06, 0.96, dx + vUv.y * 0.34);
          float vertical = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.32, 1.0, vUv.y));
          float density = radial * vertical + (turb * 0.55 + fineLick * 0.26 - 0.36) * (0.45 + vUv.y * 0.72);
          float mask = smoothstep(0.14, 0.62, density) * (1.0 - smoothstep(0.84, 1.0, vUv.y)) * (1.0 - smoothstep(0.76, 1.0, dx));

          if (mask < 0.015) discard;

          // Physical blackbody flame temperature gradient (white-hot heart -> gold -> fiery orange -> crimson tip)
          float heat = clamp((1.0 - vUv.y * 0.88) * 0.72 + radial * 0.38 + (turb - 0.45) * 0.45, 0.0, 1.0);
          vec3 deepRed = vec3(0.72, 0.09, 0.01);
          vec3 richOrange = vec3(1.18, 0.36, 0.03);
          vec3 brightGold = vec3(1.45, 0.82, 0.18);
          vec3 whiteHot = vec3(1.75, 1.52, 1.05);

          vec3 col = mix(deepRed, richOrange, smoothstep(0.12, 0.46, heat));
          col = mix(col, brightGold, smoothstep(0.42, 0.74, heat));
          col = mix(col, whiteHot, smoothstep(0.72, 0.96, heat));

          gl_FragColor = vec4(col * uIntensity, clamp(mask * 0.88, 0.0, 0.95));
        }
      `,
    });

  const spawnRealisticFlame = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    seedVal: number,
    recordEmber = true,
    intensity = 1.0
  ): THREE.Mesh => {
    const mat = createFlameMaterial(seedVal, intensity);
    const mesh = new THREE.Mesh(sharedFlameGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, width);
    mesh.userData.phase = seedVal;
    mesh.userData.baseScaleX = width;
    mesh.userData.baseScaleY = height;
    mesh.renderOrder = 4;
    parent.add(mesh);
    flameMeshes.push(mesh);
    if (recordEmber) {
      emberSpawns.push({ x, y: y + height * 0.35, z, scale: Math.max(width, height * 0.6) });
    }
    return mesh;
  };

  // ---------------------------------------------------------------------------
  // 1. EXTENDED HIGH-RESOLUTION SCULPTED TERRAIN
  // ---------------------------------------------------------------------------
  const terrainW = 180;
  const terrainD = 150;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, 150, 125);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(theme.grassColor);
  const cLush = new THREE.Color(theme.lushColor);
  const cDirt = new THREE.Color(theme.dirtColor);
  const cRock = new THREE.Color(theme.rockColor);
  const cPeak = new THREE.Color(theme.peakColor);
  const tmpColor = new THREE.Color();

  const cEmberSoil = new THREE.Color(0x6e240e);
  const cSunMeadow = new THREE.Color(
    mapDef.id === 'frostpeak_pass'
      ? 0xb8c8d4
      : mapDef.id === 'ashen_caldera'
      ? 0x453b36
      : 0x678042
  );
  const cDeepMoss = new THREE.Color(
    mapDef.id === 'frostpeak_pass'
      ? 0x7c8e9e
      : mapDef.id === 'ashen_caldera'
      ? 0x262120
      : 0x2f4726
  );

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = terrainHeightAt(x, z, waypoints);
    posAttr.setY(i, h);

    const moatD = Math.abs(x - moatCenterXAt(z));
    const roadD = distanceToMazeRoad(x, z, waypoints);
    if (h < -0.22) {
      tmpColor.copy(cDirt).multiplyScalar(0.58);
      if (mapDef.id === 'ashen_caldera') {
        tmpColor.lerp(cEmberSoil, 0.55);
      }
    } else if (h > 3.6) {
      const t = smoothstep01(3.6, 8.8, h);
      tmpColor.copy(cGrass).lerp(cRock, t);
      if (h > 9.4) {
        tmpColor.lerp(cPeak, smoothstep01(9.4, 14.4, h));
      }
    } else {
      // Multi-octave organic world-space meadow variation (eliminates flat repeating tile look!)
      const macro1 = (Math.sin(x * 0.085 + z * 0.065) * Math.cos(z * 0.095 - x * 0.05) + 1) * 0.5;
      const macro2 = (Math.sin(x * 0.21 - z * 0.17) * Math.cos(x * 0.14 + z * 0.23) + 1) * 0.5;
      const micro = (Math.sin(x * 0.48 + z * 0.42) + 1) * 0.5;
      tmpColor.copy(cGrass).lerp(cLush, macro1 * 0.62);
      tmpColor.lerp(cSunMeadow, macro2 * 0.28 + micro * 0.08);
      tmpColor.lerp(cDeepMoss, (1 - macro1) * (1 - macro2) * 0.32);

      // Soft natural muddy/trampled verge feathering smoothly next to cobblestone road
      if (roadD < 3.1) {
        const vergeT = 1 - smoothstep01(1.65, 3.1, roadD);
        tmpColor.lerp(cDirt, vergeT * 0.72);
      }
      // Damp earthy riverbank transition along the moat
      if (moatD < 4.5) {
        const bankT = 1 - smoothstep01(2.2, 4.5, moatD);
        tmpColor.lerp(mapDef.id === 'ashen_caldera' ? cEmberSoil : cDirt, bankT * 0.52);
      }
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Fully matte organic turf (metalness 0 & gentle bumpScale = zero plastic shine or floor sparkles!)
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.grassColor,
    bumpMap: textures.grassBump,
    bumpScale: mapDef.id === 'frostpeak_pass' ? 0.04 : 0.048,
    roughness: mapDef.id === 'frostpeak_pass' ? 0.88 : 0.97,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  envGroup.add(terrainMesh);

  // ---------------------------------------------------------------------------
  // 2. REALISTIC CASTLE MOAT (CUSTOM GLSL RIVER / GLACIAL CHANNEL / MAGMA FLOW)
  // ---------------------------------------------------------------------------
  const isMagma = theme.waterEmissiveIntensity > 0.8;
  const isGlacial = mapDef.id === 'frostpeak_pass';
  const waterMode = isMagma ? 2 : isGlacial ? 1 : 0;

  // A. Textured Submerged Riverbed with wet cobbles (visible through clear water shallows!)
  const riverbedGeo = new THREE.PlaneGeometry(5.6, 134, 18, 96);
  riverbedGeo.rotateX(-Math.PI / 2);
  const rbPos = riverbedGeo.attributes.position;
  for (let i = 0; i < rbPos.count; i++) {
    const vx = rbPos.getX(i);
    const vz = rbPos.getZ(i);
    const cx = moatCenterXAt(vz);
    const edgeNorm = Math.min(1, Math.abs(vx) / 2.65);
    const bedY = -1.32 + Math.pow(edgeNorm, 1.85) * 1.12;
    rbPos.setXYZ(i, vx + cx, bedY, vz);
  }
  riverbedGeo.computeVertexNormals();
  const riverbedMat = new THREE.MeshStandardMaterial({
    color: isMagma ? 0x2a140c : isGlacial ? 0x456372 : 0x5c6858,
    map: textures.riverbedColor,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.09,
    roughness: isMagma ? 0.9 : 0.62,
    metalness: 0.05,
  });
  const riverbedMesh = new THREE.Mesh(riverbedGeo, riverbedMat);
  riverbedMesh.receiveShadow = true;
  envGroup.add(riverbedMesh);

  // B. Wet Riverbank Stones & Submerged Shallows Boulders (adds authentic shoreline grounding!)
  const wetStoneMat = new THREE.MeshStandardMaterial({
    color: isMagma ? 0x261d1c : isGlacial ? 0x6f8290 : 0x474f4c,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.12,
    roughness: isMagma ? 0.82 : 0.28,
    metalness: isMagma ? 0.08 : 0.14,
  });
  const seeded = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const pebbleGeo = new THREE.DodecahedronGeometry(1, 1);
  const riverStoneCount = 68;
  const riverStones = new THREE.InstancedMesh(pebbleGeo, wetStoneMat, riverStoneCount);
  const stoneDummy = new THREE.Object3D();
  let stoneIdx = 0;
  for (let i = 0; i < 110 && stoneIdx < riverStoneCount; i++) {
    const t = i / 110;
    const sz = -46 + t * 92 + (seeded(i * 19.3) - 0.5) * 1.6;
    if (Math.abs(sz - 4.0) < 2.8) continue; // Keep drawbridge channel clear
    const side = i % 2 === 0 ? -1 : 1;
    const bankDist = 1.78 + seeded(i * 31.7) * 0.92;
    const sx = moatCenterXAt(sz) + side * bankDist;
    const isSubmerged = bankDist < 2.15;
    const scaleX = 0.24 + seeded(i * 7.1) * 0.48;
    const scaleY = 0.14 + seeded(i * 11.9) * 0.26;
    const scaleZ = 0.24 + seeded(i * 13.7) * 0.52;
    stoneDummy.position.set(
      sx,
      isSubmerged ? -0.62 + seeded(i * 5.3) * 0.22 : -0.34 + seeded(i * 3.9) * 0.2,
      sz
    );
    stoneDummy.rotation.set(
      seeded(i * 2.1) * 0.5,
      seeded(i * 8.3) * Math.PI * 2,
      seeded(i * 4.7) * 0.5
    );
    stoneDummy.scale.set(scaleX, scaleY, scaleZ);
    stoneDummy.updateMatrix();
    riverStones.setMatrixAt(stoneIdx++, stoneDummy.matrix);
  }
  riverStones.count = stoneIdx;
  riverStones.instanceMatrix.needsUpdate = true;
  riverStones.castShadow = true;
  riverStones.receiveShadow = true;
  envGroup.add(riverStones);

  // C. Custom GLSL Realistic Water Surface (Fresnel Sky Reflections, Sun Glints, Caustics, Shoreline & Pier Foam)
  const sunDirNorm = new THREE.Vector3(
    theme.sunPos[0],
    theme.sunPos[1],
    theme.sunPos[2]
  ).normalize();

  const waterUniforms = {
    uTime: { value: 0 },
    uWaterMode: { value: waterMode },
    uWaveAmp: { value: theme.waterWaveAmp },
    uSunDir: { value: sunDirNorm },
    uSunColor: { value: new THREE.Color(theme.sunColor) },
    uSkyZenith: { value: new THREE.Color(theme.skyStops[0]) },
    uSkyHorizon: { value: new THREE.Color(theme.horizonHex) },
    uFogColor: { value: new THREE.Color(theme.horizonHex) },
    uFogNear: { value: theme.fogNear },
    uFogFar: { value: theme.fogFar },
    uShallowColor: {
      value: new THREE.Color(isMagma ? 0x2d1109 : isGlacial ? 0x4ca6b8 : 0x2c6f73),
    },
    uDeepColor: {
      value: new THREE.Color(isMagma ? 0x160704 : isGlacial ? 0x13384d : 0x0b2a3c),
    },
    uFoamColor: {
      value: new THREE.Color(isMagma ? 0xffa63d : isGlacial ? 0xebf8ff : 0xe4f3f7),
    },
    uBridgeZ: { value: 4.0 },
    uBridgeX: { value: moatCenterXAt(4.0) },
  };

  const waterGeo = new THREE.PlaneGeometry(6.0, 136, 36, 144);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const vz = wPos.getZ(i);
    const vx = wPos.getX(i);
    wPos.setX(i, vx + moatCenterXAt(vz));
  }
  waterGeo.computeVertexNormals();

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: !isMagma,
    depthWrite: isMagma,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform int uWaterMode;

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vEdgeDist;

      void main() {
        vUv = uv;
        vEdgeDist = abs(uv.x - 0.5) * 2.0; // 0 = center channel, 1 = riverbank edge

        vec3 pos = position;
        float shoreDamp = smoothstep(1.0, 0.25, vEdgeDist);
        float speed = uWaterMode == 2 ? 0.45 : (uWaterMode == 1 ? 1.35 : 1.55);
        float t = uTime * speed;

        // Multi-directional rolling river swell flowing downstream (-z)
        float w1 = sin(pos.z * 0.72 + t * 2.1 + pos.x * 0.35) * 0.055;
        float w2 = cos(pos.x * 1.45 - pos.z * 0.48 - t * 1.65) * 0.032;
        float w3 = sin((pos.x * 0.9 + pos.z * 1.25) + t * 2.75) * 0.018;
        pos.y += (w1 + w2 + w3) * uWaveAmp * shoreDamp;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform int uWaterMode;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyHorizon;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform float uBridgeZ;
      uniform float uBridgeX;

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vEdgeDist;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float val = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          val += amp * vnoise(p);
          p = rot * p * 2.05;
          amp *= 0.5;
        }
        return val;
      }

      // Multi-layered flowing capillary wave heightfield
      float waveHeight(vec2 p, float t) {
        vec2 flow1 = vec2(p.x * 0.95 + sin(t * 0.25 + p.y * 0.15) * 0.22, p.y * 0.72 + t * 0.95);
        vec2 flow2 = vec2(p.x * 1.9 - t * 0.28, p.y * 1.65 + t * 1.55);
        vec2 flow3 = vec2(p.x * 3.6 + t * 0.42, p.y * 3.1 + t * 2.15);
        float h = fbm(flow1) * 0.58 + fbm(flow2) * 0.30 + vnoise(flow3) * 0.12;
        return h;
      }

      // Shimmering underwater caustic lattice
      float caustics(vec2 p, float t) {
        vec2 uv1 = p * 0.95 + vec2(t * 0.18, t * 0.52);
        vec2 uv2 = p * 1.25 - vec2(t * 0.22, -t * 0.44);
        float n1 = abs(vnoise(uv1 * 2.3) - 0.5);
        float n2 = abs(vnoise(uv2 * 2.7) - 0.5);
        float ridge = 1.0 - smoothstep(0.0, 0.26, min(n1, n2));
        return pow(ridge, 2.4);
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float camDist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, camDist);

        // Bridge stone piers sit at (uBridgeX +/- 1.15, uBridgeZ +/- 1.28)
        float dPier1 = length(vWorldPos.xz - vec2(uBridgeX - 1.12, uBridgeZ - 1.28));
        float dPier2 = length(vWorldPos.xz - vec2(uBridgeX + 1.12, uBridgeZ - 1.28));
        float dPier3 = length(vWorldPos.xz - vec2(uBridgeX - 1.12, uBridgeZ + 1.28));
        float dPier4 = length(vWorldPos.xz - vec2(uBridgeX + 1.12, uBridgeZ + 1.28));
        float pierDist = min(min(dPier1, dPier2), min(dPier3, dPier4));

        // Shadow cast under the timber drawbridge deck
        float underBridge = (1.0 - smoothstep(1.15, 2.05, abs(vWorldPos.z - uBridgeZ)))
                          * (1.0 - smoothstep(1.8, 2.9, abs(vWorldPos.x - uBridgeX)));

        // ============================================================
        // MODE 2: ASHEN CALDERA VOLCANIC MOLTEN MAGMA RIVER
        // ============================================================
        if (uWaterMode == 2) {
          float t = uTime * 0.36;
          vec2 p = vWorldPos.xz * 0.42;
          float warp = fbm(p * 1.4 + vec2(0.0, t * 1.2));
          float flowField = fbm(p * 1.65 + vec2(warp * 0.85, t * 1.65));
          float fineCrack = fbm(p * 4.2 + vec2(-warp * 0.5, t * 2.4));

          // Molten veins between cooled dark basalt crust plates
          float edgeCool = smoothstep(0.55, 0.96, vEdgeDist);
          float heat = smoothstep(0.32, 0.72, flowField + fineCrack * 0.25 - edgeCool * 0.22);
          float hotCore = smoothstep(0.68, 0.94, flowField + fineCrack * 0.32);

          vec3 basaltCrust = vec3(0.09, 0.06, 0.06) * (0.75 + 0.5 * fineCrack);
          vec3 deepLava = vec3(0.76, 0.14, 0.03);
          vec3 brightMagma = vec3(1.15, 0.48, 0.06);
          vec3 whiteHot = vec3(1.55, 1.18, 0.52);

          vec3 col = mix(basaltCrust, deepLava, smoothstep(0.18, 0.55, heat));
          col = mix(col, brightMagma, smoothstep(0.48, 0.82, heat));
          col = mix(col, whiteHot, hotCore * (0.85 + 0.15 * sin(uTime * 2.4 + flowField * 8.0)));

          // Incandescent rim glow around stone bridge piers & shore
          float pierHeat = (1.0 - smoothstep(0.32, 0.95, pierDist)) * 0.55;
          col += vec3(1.1, 0.38, 0.06) * pierHeat;
          col *= mix(1.0, 0.72, underBridge);
          col = mix(col, uFogColor, fogFactor);
          gl_FragColor = vec4(col, 1.0);
          return;
        }

        // ============================================================
        // MODE 0 (HIGHLAND RIVER) & MODE 1 (GLACIAL MELTWATER)
        // ============================================================
        float flowSpeed = uWaterMode == 1 ? 0.78 : 1.05;
        float t = uTime * flowSpeed;
        vec2 wp = vWorldPos.xz;

        // Analytic multi-octave water normal via central finite differences
        float eps = 0.085;
        float hC = waveHeight(wp, t);
        float hX = waveHeight(wp + vec2(eps, 0.0), t);
        float hZ = waveHeight(wp + vec2(0.0, eps), t);
        float normalStrength = uWaterMode == 1 ? 0.42 : 0.52;
        vec3 N = normalize(vec3((hC - hX) * normalStrength / eps, 1.0, (hC - hZ) * normalStrength / eps));

        // Riverbed depth profile (0 at wet bank -> 1 in deep center channel)
        float depth = clamp(1.0 - smoothstep(0.28, 0.94, vEdgeDist), 0.0, 1.0);
        float beerAbsorb = 1.0 - exp(-depth * 3.1);

        // Water body color: clear shallow turquoise-olive -> deep alpine teal/sapphire
        vec3 waterBody = mix(uShallowColor, uDeepColor, beerAbsorb);

        // Shimmering underwater caustics strongest in sunlit shallows
        float causticVal = caustics(wp + N.xz * 0.55, t) * (1.0 - depth * 0.58) * (1.0 - underBridge * 0.85);
        vec3 causticTint = uWaterMode == 1 ? vec3(0.55, 0.88, 1.0) : vec3(0.76, 0.92, 0.78);
        waterBody += causticTint * causticVal * 0.34;

        // Subtle glacial drifting ice-slush sheen in Frostpeak Pass
        if (uWaterMode == 1) {
          float slush = smoothstep(0.66, 0.82, fbm(wp * 0.7 + vec2(0.0, t * 0.52)));
          waterBody = mix(waterBody, vec3(0.68, 0.86, 0.94), slush * 0.34);
        }

        // Realistic Schlick Fresnel reflection of sky dome + warm mountain bounce
        vec3 R = reflect(-V, N);
        float skyGrad = smoothstep(-0.08, 0.62, max(R.y, 0.0));
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, skyGrad);
        // Subtle reflected warm sun glow on the horizon band
        float sunHalo = pow(max(dot(R, L), 0.0), 10.0);
        skyRefl += uSunColor * sunHalo * 0.36;

        float NdotV = max(dot(N, V), 0.0);
        float fresnel = 0.045 + 0.955 * pow(1.0 - NdotV, 4.1);
        fresnel = clamp(fresnel * 0.88, 0.06, 0.88);

        // Combine refracted depth tint + sky Fresnel reflection
        vec3 col = mix(waterBody, skyRefl, fresnel);

        // Dual-lobe crisp sun specular highlights (broad shimmer + diamond glints)
        vec3 H = normalize(L + V);
        float NdotH = max(dot(N, H), 0.0);
        float specBroad = pow(NdotH, 46.0) * 0.42;
        float specSparkle = pow(NdotH, 320.0) * 2.1;
        col += uSunColor * (specBroad + specSparkle) * (1.0 - underBridge * 0.92);

        // Animated lacy shoreline froth + gentle lapping ripples along both banks
        float foamNoise = fbm(wp * 2.4 + vec2(sin(t * 0.6) * 0.3, t * 1.15));
        float lapWave = sin(vEdgeDist * 26.0 - t * 2.8 + foamNoise * 5.2) * 0.5 + 0.5;
        float shoreBand = smoothstep(0.73, 0.95, vEdgeDist);
        float shoreFoam = shoreBand * smoothstep(0.36, 0.72, foamNoise + lapWave * 0.28);

        // Swirling whitewater foam collar & downstream wake behind stone bridge piers
        float pierRing = (1.0 - smoothstep(0.28, 0.92, pierDist)) * smoothstep(0.25, 0.72, foamNoise + 0.22);
        float wakeZ = vWorldPos.z - uBridgeZ;
        float pierWake = 0.0;
        if (wakeZ < 0.2 && wakeZ > -4.5) {
          float distWakeX = min(abs(vWorldPos.x - (uBridgeX - 1.12)), abs(vWorldPos.x - (uBridgeX + 1.12)));
          float wakeFade = (1.0 - smoothstep(0.0, 4.2, -wakeZ)) * (1.0 - smoothstep(0.18, 0.78, distWakeX));
          pierWake = wakeFade * smoothstep(0.42, 0.78, foamNoise);
        }

        float totalFoam = clamp(shoreFoam * 0.88 + pierRing * 0.95 + pierWake * 0.62, 0.0, 0.92);
        vec3 litFoam = uFoamColor * (0.78 + 0.28 * max(dot(N, L), 0.0));
        col = mix(col, litFoam, totalFoam);

        // Natural soft bridge shadow darkening under the timber drawbridge
        col *= mix(1.0, 0.56, underBridge);

        // Smooth edge feathering into wet riverbanks + translucent depth alpha so submerged pebbles show through!
        float edgeFeather = 1.0 - smoothstep(0.92, 1.0, vEdgeDist);
        float alpha = clamp(mix(0.64, 0.95, beerAbsorb) + totalFoam * 0.35 + fresnel * 0.22, 0.0, 0.97) * edgeFeather;

        // Horizon atmospheric fog blend
        col = mix(col, uFogColor, fogFactor);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.35;
  waterMesh.renderOrder = 2;
  envGroup.add(waterMesh);

  // ---------------------------------------------------------------------------
  // 3. DETAILED 3D STONE LABYRINTHINE MAZE ROAD & CARVED WALLS (ZERO OVERLAP!)
  // ---------------------------------------------------------------------------
  const roadWidth = 2.65;
  const halfW = roadWidth * 0.5;
  const curbW = 0.34;
  const curbOffset = halfW + curbW * 0.5;
  const roadThickness = 0.16;
  const roadCenterY = 0.1; // Top surface at y = 0.18, cleanly above y = 0.0 roadbed terrain

  const roadMat = new THREE.MeshStandardMaterial({
    color: theme.roadTint,
    map: textures.cobbleColor,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.14,
    roughness: 0.82,
    metalness: 0.06,
  });

  const curbMat = new THREE.MeshStandardMaterial({
    color: theme.curbTint,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.1,
    roughness: 0.88,
    metalness: 0.04,
  });

  // Helper: rounded-corner beveled masonry block centered at origin (replaces sharp blocky boxes!)
  const createRoundedBoxGeometry = (
    w: number,
    h: number,
    d: number,
    cornerRadius = 0.25,
    bevel = 0.08,
    uvScale = 0.32
  ): THREE.ExtrudeGeometry => {
    const r = Math.min(cornerRadius, w * 0.45, d * 0.45);
    const hw = Math.max(0.05, w * 0.5 - bevel);
    const hd = Math.max(0.05, d * 0.5 - bevel);
    const cr = Math.min(r, hw * 0.9, hd * 0.9);
    const shape = new THREE.Shape();
    shape.moveTo(-hw + cr, -hd);
    shape.lineTo(hw - cr, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
    shape.lineTo(hw, hd - cr);
    shape.quadraticCurveTo(hw, hd, hw - cr, hd);
    shape.lineTo(-hw + cr, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
    shape.lineTo(-hw, -hd + cr);
    shape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
    shape.closePath();

    const coreH = Math.max(0.04, h - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: coreH,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 8,
    });
    // Orient so extrusion height runs cleanly along +Y, centered around origin
    geo.rotateX(-Math.PI * 0.5);
    geo.translate(0, -coreH * 0.5, 0);

    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  // Helper: smooth rounded bullnose stone curb profile extruded along Z (zero sharp rectangular edges!)
  const createRoundedCurbGeometry = (w: number, h: number, len: number): THREE.ExtrudeGeometry => {
    const hw = w * 0.5;
    const capR = hw;
    const straightH = Math.max(0.08, h - capR);
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, straightH);
    shape.absarc(0, straightH, capR, 0, Math.PI, false);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.05, len - 0.08),
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geo.translate(0, -h * 0.5, -Math.max(0.05, len - 0.08) * 0.5);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * 0.6);
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  // Helper: scale top/bottom UVs of a BoxGeometry proportionally to world dimensions (no stretched cobbles!)
  const makeRoadSlabGeo = (w: number, h: number, d: number): THREE.BoxGeometry => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    const tile = roadWidth;
    // BoxGeometry face vertex ranges: +X(0-3), -X(4-7), +Y(8-11), -Y(12-15), +Z(16-19), -Z(20-23)
    for (let v = 8; v < 16; v++) {
      uv.setXY(v, uv.getX(v) * (w / tile), uv.getY(v) * (d / tile));
    }
    uv.needsUpdate = true;
    return geo;
  };

  // Helper: rounded cylindrical stone corner bollard with torus collar & domed cap (finishes every maze bend!)
  const addCornerPillar = (x: number, z: number, outer: boolean) => {
    const rad = outer ? 0.3 : 0.24;
    const ph = outer ? 0.62 : 0.48;

    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 1.12, rad * 1.24, 0.16, 14),
      darkStoneMat
    );
    foot.position.set(x, 0.1, z);
    foot.castShadow = true;
    foot.receiveShadow = true;
    envGroup.add(foot);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.94, rad * 1.05, ph, 14),
      stoneMat
    );
    shaft.position.set(x, ph * 0.5 + 0.12, z);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    envGroup.add(shaft);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(rad * 0.98, 0.042, 8, 16),
      darkStoneMat
    );
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(x, ph + 0.08, z);
    envGroup.add(collar);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(rad * 1.0, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      stoneMat
    );
    dome.position.set(x, ph + 0.1, z);
    dome.castShadow = true;
    dome.receiveShadow = true;
    envGroup.add(dome);
  };

  // A. Straight Road Segments & Rounded Bullnose Stone Curbs (trimmed edge-to-edge so corners NEVER overlap!)
  for (let i = 0; i < waypoints.length - 1; i++) {
    const [ax, az] = waypoints[i];
    const [bx, bz] = waypoints[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const dirX = dx / len;
    const dirZ = dz / len;
    const angle = Math.atan2(dx, dz);

    const isBridgeSeg = i === waypoints.length - 2;

    if (!isBridgeSeg) {
      const trimStart = i === 0 ? 0 : halfW;
      const trimEnd = halfW;
      const segLen = Math.max(0.1, len - trimStart - trimEnd);
      const centerDist = trimStart + segLen * 0.5;
      const cx = ax + dirX * centerDist;
      const cz = az + dirZ * centerDist;

      const segRoadGeo = makeRoadSlabGeo(roadWidth, roadThickness, segLen);
      const segRoad = new THREE.Mesh(segRoadGeo, roadMat);
      segRoad.position.set(cx, roadCenterY, cz);
      segRoad.rotation.y = angle;
      segRoad.receiveShadow = true;
      segRoad.userData = { isRoad: true, segIndex: i };
      envGroup.add(segRoad);
      roadColliderMeshes.push(segRoad);

      const curbGeo = createRoundedCurbGeometry(curbW, 0.44, segLen);
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        const nx = Math.cos(angle) * curbOffset * side;
        const nz = -Math.sin(angle) * curbOffset * side;
        curb.position.set(cx + nx, 0.24, cz + nz);
        curb.rotation.y = angle;
        curb.castShadow = true;
        curb.receiveShadow = true;
        envGroup.add(curb);
      }
    } else {
      // Arched Timber & Stone Medieval Moat Bridge (rounded arch ribs, turned stone bollards & iron chains)
      const bridgeLen = Math.max(0.5, len - halfW + 0.6);
      const bridgeMidX = ax + dirX * (halfW + bridgeLen * 0.5);
      const bridgeMidZ = az + dirZ * (halfW + bridgeLen * 0.5);

      const bridgeRoad = new THREE.Mesh(
        createRoundedBoxGeometry(roadWidth, 0.24, bridgeLen, 0.22, 0.05, 0.4),
        woodMat
      );
      bridgeRoad.position.set(bridgeMidX, 0.2, bridgeMidZ);
      bridgeRoad.rotation.y = angle;
      bridgeRoad.castShadow = true;
      bridgeRoad.receiveShadow = true;
      bridgeRoad.userData = { isRoad: true, segIndex: i };
      envGroup.add(bridgeRoad);
      roadColliderMeshes.push(bridgeRoad);

      // Transverse sculpted timber cross-planks with rounded bullnose edges along the bridge deck
      const plankCount = Math.max(6, Math.round(bridgeLen * 2.1));
      const plankGeo = new THREE.CylinderGeometry(0.08, 0.09, roadWidth + 0.14, 8);
      plankGeo.rotateZ(Math.PI * 0.5);
      plankGeo.scale(1, 0.45, 1.35);
      for (let pi = 0; pi < plankCount; pi++) {
        const pt = (pi + 0.5) / plankCount - 0.5;
        const archLift = Math.cos(pt * Math.PI) * 0.06;
        const plank = new THREE.Mesh(plankGeo, woodMat);
        plank.position.set(
          bridgeMidX + dirX * pt * (bridgeLen - 0.25),
          0.32 + archLift,
          bridgeMidZ + dirZ * pt * (bridgeLen - 0.25)
        );
        plank.rotation.y = angle;
        plank.receiveShadow = true;
        envGroup.add(plank);
      }

      // Rounded bullnose stone threshold sill where cobblestones meet the bridge
      const sill = new THREE.Mesh(
        createRoundedCurbGeometry(0.42, 0.3, roadWidth + 0.78),
        stoneMat
      );
      sill.position.set(ax + halfW, 0.2, az);
      sill.castShadow = true;
      sill.receiveShadow = true;
      envGroup.add(sill);

      // Semicircular curved stone arch ribs underneath both edges of the bridge spanning the water!
      const moatArchRadius = 1.68;
      const underArchGeo = new THREE.TorusGeometry(moatArchRadius, 0.22, 10, 20, Math.PI);
      const pierCenterX = moatCenterXAt(bridgeMidZ);
      for (const side of [-1, 1]) {
        const zEdge = bridgeMidZ + side * (roadWidth * 0.52);

        // Curved stone under-arch rib plunging cleanly into the bridge piers
        const archRib = new THREE.Mesh(underArchGeo, darkStoneMat);
        archRib.position.set(pierCenterX, -1.48, zEdge);
        archRib.castShadow = true;
        archRib.receiveShadow = true;
        envGroup.add(archRib);

        // Smooth curved arched iron & timber top handrail (built from rounded cylindrical segments)
        const railSegments = 10;
        for (let r = 0; r < railSegments; r++) {
          const t0 = r / railSegments - 0.5;
          const t1 = (r + 1) / railSegments - 0.5;
          const tm = (t0 + t1) * 0.5;
          const y0 = 0.88 + Math.cos(t0 * Math.PI) * 0.16;
          const y1 = 0.88 + Math.cos(t1 * Math.PI) * 0.16;
          const segDx = (t1 - t0) * (bridgeLen - 0.35);
          const segDy = y1 - y0;
          const segL = Math.hypot(segDx, segDy);

          const topRail = new THREE.Mesh(
            new THREE.CylinderGeometry(0.075, 0.075, segL + 0.04, 10),
            woodMat
          );
          topRail.position.set(bridgeMidX + tm * (bridgeLen - 0.35), (y0 + y1) * 0.5, zEdge);
          topRail.rotation.z = Math.PI * 0.5 + Math.atan2(segDy, segDx);
          topRail.castShadow = true;
          envGroup.add(topRail);

          // Lower iron tie-bar
          const midRail = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.04, segL + 0.02, 8),
            darkIronMat
          );
          midRail.position.set(bridgeMidX + tm * (bridgeLen - 0.35), (y0 + y1) * 0.5 - 0.32, zEdge);
          midRail.rotation.z = Math.PI * 0.5 + Math.atan2(segDy, segDx);
          envGroup.add(midRail);

          // Turned cylindrical iron baluster post
          if (r > 0) {
            const bal = new THREE.Mesh(
              new THREE.CylinderGeometry(0.042, 0.052, y0 - 0.25, 8),
              darkIronMat
            );
            bal.position.set(bridgeMidX + t0 * (bridgeLen - 0.35), 0.25 + (y0 - 0.25) * 0.5, zEdge);
            bal.castShadow = true;
            envGroup.add(bal);
          }
        }

        // Rounded cylindrical stone bridge bollards with molded collars & domed sphere caps
        for (const p of [-bridgeLen * 0.44, 0, bridgeLen * 0.44]) {
          const bx = bridgeMidX + p;
          const isCenter = p === 0;
          const h = isCenter ? 1.18 : 1.08;

          const baseRing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.33, 0.22, 14),
            darkStoneMat
          );
          baseRing.position.set(bx, 0.28, zEdge);
          baseRing.castShadow = true;
          envGroup.add(baseRing);

          const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.21, 0.24, h, 14),
            stoneMat
          );
          shaft.position.set(bx, 0.28 + h * 0.5, zEdge);
          shaft.castShadow = true;
          shaft.receiveShadow = true;
          envGroup.add(shaft);

          const collar = new THREE.Mesh(
            new THREE.TorusGeometry(0.22, 0.045, 8, 16),
            darkStoneMat
          );
          collar.rotation.x = Math.PI * 0.5;
          collar.position.set(bx, 0.28 + h - 0.04, zEdge);
          envGroup.add(collar);

          const dome = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
            stoneMat
          );
          dome.position.set(bx, 0.28 + h + 0.02, zEdge);
          dome.castShadow = true;
          envGroup.add(dome);

          if (isCenter) {
            // Forged iron brazier cup on center bridge bollards
            const cup = new THREE.Mesh(
              new THREE.CylinderGeometry(0.19, 0.11, 0.18, 10),
              darkIronMat
            );
            cup.position.set(bx, 0.28 + h + 0.26, zEdge);
            envGroup.add(cup);
            const coal = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), emberBedMat);
            coal.scale.set(1, 0.45, 1);
            coal.position.set(bx, 0.28 + h + 0.33, zEdge);
            envGroup.add(coal);
            spawnRealisticFlame(envGroup, bx, 0.28 + h + 0.32, zEdge, 0.34, 0.62, bx + zEdge);
          }
        }
      }

      // Rounded stone bridge foundation piers plunging cleanly down into the moat riverbed
      for (const pxOff of [-1.12, 1.12]) {
        for (const pzOff of [-1.28, 1.28]) {
          const pier = new THREE.Mesh(
            new THREE.CylinderGeometry(0.36, 0.48, 1.95, 14),
            darkStoneMat
          );
          pier.position.set(pierCenterX + pxOff, -0.78, bridgeMidZ + pzOff);
          pier.castShadow = true;
          pier.receiveShadow = true;
          envGroup.add(pier);

          const pierCap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.44, 0.4, 0.18, 14),
            stoneMat
          );
          pierCap.position.set(pierCenterX + pxOff, 0.08, bridgeMidZ + pzOff);
          envGroup.add(pierCap);
        }
      }
    }
  }

  // B. Seamless Non-Overlapping Corner Junction Pads + Outer Curbs + Stone Corner Pillars
  const cornerPadGeo = makeRoadSlabGeo(roadWidth, roadThickness, roadWidth);
  for (let k = 1; k < waypoints.length - 1; k++) {
    const [px, pz] = waypoints[k - 1];
    const [bx, bz] = waypoints[k];
    const [nx, nz] = waypoints[k + 1];

    const inLen = Math.hypot(bx - px, bz - pz);
    const inX = (bx - px) / inLen;
    const inZ = (bz - pz) / inLen;

    const outLen = Math.hypot(nx - bx, nz - bz);
    const outX = (nx - bx) / outLen;
    const outZ = (nz - bz) / outLen;

    // Single crisp corner cobblestone junction slab (exact match, 0 overlap with adjacent segments!)
    const pad = new THREE.Mesh(cornerPadGeo, roadMat);
    pad.position.set(bx, roadCenterY, bz);
    pad.receiveShadow = true;
    pad.userData = { isRoad: true, cornerIndex: k };
    envGroup.add(pad);
    roadColliderMeshes.push(pad);

    // Outer edge rounded bullnose curb 1 (blocking the +inDir continuation)
    const cornerCurbGeo = createRoundedCurbGeometry(curbW, 0.44, roadWidth);
    const inAngle = Math.atan2(inX, inZ);
    const c1 = new THREE.Mesh(cornerCurbGeo, curbMat);
    c1.position.set(bx + inX * curbOffset, 0.24, bz + inZ * curbOffset);
    c1.rotation.y = inAngle + Math.PI * 0.5;
    c1.castShadow = true;
    c1.receiveShadow = true;
    envGroup.add(c1);

    // Outer edge rounded bullnose curb 2 (blocking the -outDir side)
    const outAngle = Math.atan2(outX, outZ);
    const c2 = new THREE.Mesh(cornerCurbGeo, curbMat);
    c2.position.set(bx - outX * curbOffset, 0.24, bz - outZ * curbOffset);
    c2.rotation.y = outAngle + Math.PI * 0.5;
    c2.castShadow = true;
    c2.receiveShadow = true;
    envGroup.add(c2);

    // Rounded Cylindrical Stone Bollards at both the outer bend vertex and inner bend vertex
    addCornerPillar(bx + (inX - outX) * curbOffset, bz + (inZ - outZ) * curbOffset, true);
    addCornerPillar(bx + (-inX + outX) * curbOffset, bz + (-inZ + outZ) * curbOffset, false);
  }

  // Helper: Medieval Wrought-Iron Torch Brazier Post with Glowing Coal Bed & Realistic Shader Flame
  const addTorchPost = (x: number, y: number, z: number, scale = 1) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * scale, 0.2 * scale, 0.24 * scale, 10),
      darkStoneMat
    );
    foot.position.y = 0.12 * scale;
    g.add(foot);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075 * scale, 0.11 * scale, 1.72 * scale, 10),
      darkIronMat
    );
    pole.position.y = 0.98 * scale;
    pole.castShadow = true;
    g.add(pole);

    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31 * scale, 0.15 * scale, 0.26 * scale, 12),
      darkIronMat
    );
    bowl.position.y = 1.84 * scale;
    bowl.castShadow = true;
    g.add(bowl);

    // Iron basket rim ring
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.3 * scale, 0.032 * scale, 6, 14),
      darkIronMat
    );
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 1.96 * scale;
    g.add(rim);

    // Glowing charred ember coal bed inside the brazier
    const coals = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 10, 8), emberBedMat);
    coals.scale.set(1, 0.42, 1);
    coals.position.y = 1.93 * scale;
    g.add(coals);

    spawnRealisticFlame(
      g,
      0,
      1.92 * scale,
      0,
      0.56 * scale,
      0.95 * scale,
      x * 0.37 + z * 0.71,
      false
    );
    emberSpawns.push({ x, y: y + 2.1 * scale, z, scale });

    envGroup.add(g);
  };

  // Shared Rounded Vaulted Stone Arch Span Geometry for Maze Overpass Bridges
  const buildVaultedBridgeGeometry = (): THREE.ExtrudeGeometry => {
    const outerHalfW = 2.42;
    const archR = 1.56;
    const springY = 2.08;
    const crownY = 4.24;
    const shape = new THREE.Shape();
    // Start bottom-left abutment outer foot
    shape.moveTo(-outerHalfW, 0);
    shape.lineTo(-archR, 0);
    // Rise straight along inner abutment pier to springline
    shape.lineTo(-archR, springY);
    // Smooth semicircular rounded arch tunnel vault!
    shape.absarc(0, springY, archR, Math.PI, 0, true);
    // Descend inner right abutment pier
    shape.lineTo(archR, 0);
    shape.lineTo(outerHalfW, 0);
    // Rise up outer right abutment with subtle gentle camber across bridge crown
    shape.lineTo(outerHalfW, crownY - 0.14);
    shape.quadraticCurveTo(0, crownY + 0.34, -outerHalfW, crownY - 0.14);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 1.48,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 3,
      curveSegments: 24,
    });
    extrude.translate(0, 0, -0.74);
    // Normalize UVs cleanly so stone masonry courses don't stretch
    const uv = extrude.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35);
    }
    uv.needsUpdate = true;
    extrude.computeVertexNormals();
    return extrude;
  };
  const sharedVaultBridgeGeo = buildVaultedBridgeGeometry();

  // Shared semicircular curved underside stone soffit barrel-vault
  const sharedSoffitGeo = new THREE.CylinderGeometry(
    1.54,
    1.54,
    1.56,
    24,
    1,
    true,
    0,
    Math.PI
  );
  sharedSoffitGeo.rotateZ(Math.PI * 0.5);
  sharedSoffitGeo.rotateY(Math.PI * 0.5);

  // Helper: Rounded Vaulted Medieval Stone Overpass Bridge spanning over key maze corridors
  const addStoneArchway = (x: number, z: number, rotY: number) => {
    const arch = new THREE.Group();
    arch.position.set(x, 0.04, z);
    arch.rotation.y = rotY;

    // 1. Main sculpted rounded semicircular stone arch bridge body
    const bridgeBody = new THREE.Mesh(sharedVaultBridgeGeo, stoneMat);
    bridgeBody.castShadow = true;
    bridgeBody.receiveShadow = true;
    arch.add(bridgeBody);

    // 2. Curved inner barrel-vault soffit lining
    const soffitMat = darkStoneMat.clone();
    soffitMat.side = THREE.DoubleSide;
    const soffit = new THREE.Mesh(sharedSoffitGeo, soffitMat);
    soffit.position.set(0, 2.08, 0);
    soffit.receiveShadow = true;
    arch.add(soffit);

    // 3. Rounded cylindrical engaged stone buttress columns flanking both bridge abutments
    for (const side of [-1, 1]) {
      const colX = side * 2.28;
      for (const face of [-1, 1]) {
        const colZ = face * 0.68;

        // Octagonal stepped plinth base
        const plinth = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.44, 0.52, 12),
          darkStoneMat
        );
        plinth.position.set(colX, 0.26, colZ);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        arch.add(plinth);

        // Smooth cylindrical stone shaft
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.31, 3.62, 14),
          stoneMat
        );
        col.position.set(colX, 2.28, colZ);
        col.castShadow = true;
        col.receiveShadow = true;
        arch.add(col);

        // Molded stone capital collar & torus ring
        const capital = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.29, 0.26, 14),
          darkStoneMat
        );
        capital.position.set(colX, 4.18, colZ);
        capital.castShadow = true;
        arch.add(capital);

        // Turned stone finial sphere atop each bridge corner turret
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), stoneMat);
        finial.position.set(colX, 4.78, colZ);
        finial.castShadow = true;
        arch.add(finial);
      }

      // Rounded abutment wing-buttress cap connecting front & back columns
      const wingCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 1.56, 12),
        darkStoneMat
      );
      wingCap.rotation.x = Math.PI * 0.5;
      wingCap.position.set(colX, 4.22, 0);
      wingCap.castShadow = true;
      arch.add(wingCap);
    }

    // 4. Radial carved stone voussoir blocks & proud central keystone around both arch faces!
    const voussoirCount = 13;
    const archR = 1.66;
    const springY = 2.08;
    for (let v = 0; v < voussoirCount; v++) {
      const a = Math.PI - ((v + 0.5) / voussoirCount) * Math.PI;
      const isKeystone = v === Math.floor(voussoirCount / 2);
      const vx = Math.cos(a) * archR;
      const vy = springY + Math.sin(a) * archR;
      const vw = isKeystone ? 0.38 : 0.28;
      const vh = isKeystone ? 0.48 : 0.32;
      const vd = isKeystone ? 1.78 : 1.68;

      const voussoir = new THREE.Mesh(
        new THREE.BoxGeometry(vw, vh, vd),
        isKeystone ? goldTrimMat : darkStoneMat
      );
      voussoir.position.set(vx, vy, 0);
      voussoir.rotation.z = a - Math.PI * 0.5;
      voussoir.castShadow = true;
      voussoir.receiveShadow = true;
      arch.add(voussoir);
    }

    // 5. Gently cambered rounded stone cornice, curved parapet handrail & turned cylindrical balusters
    const balusterPositions = [-1.72, -1.16, -0.58, 0, 0.58, 1.16, 1.72];
    for (const face of [-1, 1]) {
      const zParapet = face * 0.72;
      // Curved rounded parapet coping beam following the gentle bridge camber
      const copingSegs = 8;
      for (let s = 0; s < copingSegs; s++) {
        const x0 = -2.25 + (s / copingSegs) * 4.5;
        const x1 = -2.25 + ((s + 1) / copingSegs) * 4.5;
        const xm = (x0 + x1) * 0.5;
        const y0 = 4.66 + (1 - Math.pow(x0 / 2.4, 2)) * 0.24;
        const y1 = 4.66 + (1 - Math.pow(x1 / 2.4, 2)) * 0.24;
        const segLen = Math.hypot(x1 - x0, y1 - y0);

        const coping = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.12, segLen + 0.04, 10),
          darkStoneMat
        );
        coping.position.set(xm, (y0 + y1) * 0.5, zParapet);
        coping.rotation.z = Math.PI * 0.5 + Math.atan2(y1 - y0, x1 - x0);
        coping.castShadow = true;
        arch.add(coping);

        // Curved stone stringcourse molding below parapet
        const trim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.095, segLen + 0.03, 10),
          darkStoneMat
        );
        trim.position.set(xm, (y0 + y1) * 0.5 - 0.52, zParapet + face * 0.05);
        trim.rotation.z = Math.PI * 0.5 + Math.atan2(y1 - y0, x1 - x0);
        arch.add(trim);
      }

      // Turned cylindrical stone balusters along the bridge parapet
      for (const bx of balusterPositions) {
        const camberY = 4.18 + (1 - Math.pow(bx / 2.4, 2)) * 0.24;
        const baluster = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.095, 0.48, 10),
          stoneMat
        );
        baluster.position.set(bx, camberY + 0.24, zParapet);
        baluster.castShadow = true;
        arch.add(baluster);
      }
    }

    // 6. Forged-iron sconce braziers mounted on the rounded columns with realistic shader flames!
    for (const s of [-1, 1]) {
      const bracket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.055, 0.45, 8),
        darkIronMat
      );
      bracket.position.set(s * 1.98, 4.46, 0.72);
      bracket.rotation.z = -s * 0.35;
      arch.add(bracket);

      const sconceBowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.11, 0.18, 10),
        darkIronMat
      );
      sconceBowl.position.set(s * 2.06, 4.66, 0.72);
      arch.add(sconceBowl);

      const coals = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), emberBedMat);
      coals.scale.set(1, 0.42, 1);
      coals.position.set(s * 2.06, 4.74, 0.72);
      arch.add(coals);

      spawnRealisticFlame(
        arch,
        s * 2.06,
        4.73,
        0.72,
        0.42,
        0.74,
        x + z + s * 3.1,
        false
      );

      // Compute world position for rising ember sparks
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const lx = s * 2.06;
      const lz = 0.72;
      emberSpawns.push({
        x: x + lx * cosR + lz * sinR,
        y: 4.95,
        z: z - lx * sinR + lz * cosR,
        scale: 0.85,
      });
    }

    envGroup.add(arch);
  };

  for (const [ax, az, aRot] of mapDef.archways) {
    addStoneArchway(ax, az, aRot);
  }

  // Corner torches along maze bends (tucked next to curbs so open meadows stay clear for free placement!)
  for (const [tx, tz] of mapDef.torches) {
    addTorchPost(tx, terrainHeightAt(tx, tz, waypoints), tz, 0.92);
  }

  // Warm flickering battle PointLights (3 focal points: Portal, Maze Center, Citadel Gatehouse)
  const addAccentLight = (x: number, y: number, z: number, color: number, intensity: number, dist: number) => {
    const pl = new THREE.PointLight(color, intensity, dist, 1.6);
    pl.position.set(x, y, z);
    envGroup.add(pl);
    dynamicLights.push({ light: pl, base: intensity, phase: x * 0.4 + z * 0.3 });
  };
  addAccentLight(mapDef.portalPos[0] + 1.2, 4.2, mapDef.portalPos[1], theme.portalGlowColor, 22, 20);
  addAccentLight(
    -3.0,
    5.5,
    2.0,
    mapDef.id === 'ashen_caldera' ? 0xff7028 : 0xff9e44,
    16,
    22
  );
  addAccentLight(
    24.5,
    6.2,
    4.0,
    mapDef.id === 'ashen_caldera' ? 0xff6e28 : 0xffb652,
    mapDef.id === 'ashen_caldera' ? 34 : 28,
    28
  );
  // Warm Citadel Keep Hero Accent Light — illuminates the central royal keep & rose window
  addAccentLight(
    28.8,
    13.5,
    4.0,
    mapDef.id === 'ashen_caldera' ? 0xff8038 : mapDef.id === 'frostpeak_pass' ? 0xffe0a8 : 0xffc46b,
    mapDef.id === 'ashen_caldera' ? 30 : 26,
    26
  );

  // ---------------------------------------------------------------------------
  // 4. DARK SIEGE ENCAMPMENT & SCULPTED ARCHED BREACH PORTAL
  // ---------------------------------------------------------------------------
  const spawnGroup = new THREE.Group();
  spawnGroup.position.set(mapDef.portalPos[0], 0.1, mapDef.portalPos[1]);
  spawnGroup.rotation.y = Math.PI * 0.5;
  envGroup.add(spawnGroup);

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x222029,
    roughness: 0.42,
    metalness: 0.42,
  });

  // Sculpted rounded semicircular obsidian portal arch (zero blocky rectangular lintel!)
  const portalArchShape = new THREE.Shape();
  portalArchShape.moveTo(-2.85, 0);
  portalArchShape.lineTo(-1.88, 0);
  portalArchShape.lineTo(-1.88, 2.7);
  portalArchShape.absarc(0, 2.7, 1.88, Math.PI, 0, true);
  portalArchShape.lineTo(1.88, 0);
  portalArchShape.lineTo(2.85, 0);
  portalArchShape.lineTo(2.85, 2.9);
  portalArchShape.absarc(0, 2.9, 2.85, 0, Math.PI, false);
  portalArchShape.closePath();

  const portalArchGeo = new THREE.ExtrudeGeometry(portalArchShape, {
    depth: 1.15,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 3,
    curveSegments: 22,
  });
  portalArchGeo.translate(0, 0, -0.575);
  portalArchGeo.computeVertexNormals();
  const portalArchMesh = new THREE.Mesh(portalArchGeo, obsidianMat);
  portalArchMesh.castShadow = true;
  portalArchMesh.receiveShadow = true;
  spawnGroup.add(portalArchMesh);

  // Carved torus inner arch ring framing the swirling breach
  const portalRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.94, 0.16, 10, 28, Math.PI),
    darkIronMat
  );
  portalRim.position.set(0, 2.7, 0.52);
  spawnGroup.add(portalRim);

  // Molded keystone crown crest at arch apex
  const portalCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 14, 12),
    darkIronMat
  );
  portalCrown.scale.set(1.05, 1.35, 1.0);
  portalCrown.position.set(0, 5.8, 0);
  portalCrown.castShadow = true;
  spawnGroup.add(portalCrown);

  for (const side of [-1, 1]) {
    const colBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.96, 0.72, 14),
      darkStoneMat
    );
    colBase.position.set(side * 2.42, 0.36, 0);
    colBase.castShadow = true;
    spawnGroup.add(colBase);

    const monolith = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.68, 3.6, 14),
      obsidianMat
    );
    monolith.position.set(side * 2.42, 2.35, 0);
    monolith.castShadow = true;
    spawnGroup.add(monolith);

    const spireCap = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.55, 12), darkIronMat);
    spireCap.position.set(side * 2.42, 4.9, 0);
    spireCap.castShadow = true;
    spawnGroup.add(spireCap);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.5, 10), darkIronMat);
    pole.position.set(side * 3.45, 2.25, 1.0);
    spawnGroup.add(pole);

    const bMesh = new THREE.Mesh(createBannerGeometry(1.15, 1.75), enemyBannerMat);
    bMesh.position.set(side * 3.45, 3.6, 1.0);
    bMesh.userData.phase = side * 1.3;
    spawnGroup.add(bMesh);
    banners.push(bMesh);
  }

  const portalCoreMat = new THREE.MeshStandardMaterial({
    color: theme.portalGlowColor,
    emissive: theme.portalGlowColor,
    emissiveIntensity: 2.1,
    roughness: 0.22,
    metalness: 0.2,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
  const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.9, 28), portalCoreMat);
  portalCore.position.set(0, 2.55, 0);
  spawnGroup.add(portalCore);

  for (let s = -5.5; s <= 5.5; s += 0.9) {
    if (Math.abs(s) < 2.8) continue;
    const stake = new THREE.Mesh(new THREE.ConeGeometry(0.17, 2.4, 8), woodMat);
    stake.position.set(s, 1.1, 0.8);
    stake.rotation.x = 0.22;
    stake.castShadow = true;
    spawnGroup.add(stake);
  }

  // ---------------------------------------------------------------------------
  // 5. THE GRAND CITADEL CASTLE (ROUNDED BEVELED MASONRY & ARCHED GATEHOUSE)
  // ---------------------------------------------------------------------------
  const castle = new THREE.Group();
  castle.position.set(30.5, 0.55, 4.0);
  envGroup.add(castle);

  // Rounded-corner beveled stone foundation terrace plinth
  const plinth = new THREE.Mesh(
    createRoundedBoxGeometry(11.8, 1.68, 15.8, 1.4, 0.14, 0.26),
    darkStoneMat
  );
  plinth.position.set(0.6, 0.62, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  castle.add(plinth);

  const curtainSideGeo = createRoundedBoxGeometry(1.65, 5.2, 5.2, 0.34, 0.09, 0.28);
  const leftCurtain = new THREE.Mesh(curtainSideGeo, stoneMat);
  leftCurtain.position.set(-4.6, 3.6, -4.6);
  leftCurtain.castShadow = true;
  leftCurtain.receiveShadow = true;
  castle.add(leftCurtain);

  const rightCurtain = new THREE.Mesh(curtainSideGeo, stoneMat);
  rightCurtain.position.set(-4.6, 3.6, 4.6);
  rightCurtain.castShadow = true;
  rightCurtain.receiveShadow = true;
  castle.add(rightCurtain);

  // True Vaulted Semicircular Arched Gatehouse Facade (replaces blocky box lintel!)
  const gateShape = new THREE.Shape();
  gateShape.moveTo(-2.35, 0);
  gateShape.lineTo(-1.55, 0);
  gateShape.lineTo(-1.55, 2.35);
  gateShape.absarc(0, 2.35, 1.55, Math.PI, 0, true);
  gateShape.lineTo(1.55, 0);
  gateShape.lineTo(2.35, 0);
  gateShape.lineTo(2.35, 5.45);
  gateShape.quadraticCurveTo(0, 5.82, -2.35, 5.45);
  gateShape.closePath();

  const gateArchGeo = new THREE.ExtrudeGeometry(gateShape, {
    depth: 2.15,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.09,
    bevelSegments: 3,
    curveSegments: 22,
  });
  gateArchGeo.translate(0, 0, -1.075);
  gateArchGeo.rotateY(Math.PI * 0.5);
  const gUv = gateArchGeo.attributes.uv;
  for (let i = 0; i < gUv.count; i++) {
    gUv.setXY(i, gUv.getX(i) * 0.3, gUv.getY(i) * 0.3);
  }
  gUv.needsUpdate = true;
  gateArchGeo.computeVertexNormals();

  const gateBridge = new THREE.Mesh(gateArchGeo, stoneMat);
  gateBridge.position.set(-4.6, 1.0, 0);
  gateBridge.castShadow = true;
  gateBridge.receiveShadow = true;
  castle.add(gateBridge);

  // Decorative molded semicircular arch ring framing the castle gateway
  const gateRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.16, 10, 24, Math.PI),
    darkStoneMat
  );
  gateRing.rotation.y = Math.PI * 0.5;
  gateRing.position.set(-5.68, 3.35, 0);
  castle.add(gateRing);

  // Rounded wrought-iron cylindrical portcullis grille
  const portcullisGroup = new THREE.Group();
  portcullisGroup.position.set(-5.35, 2.6, 0);
  for (let gz = -1.3; gz <= 1.31; gz += 0.44) {
    const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 3.1, 8), darkIronMat);
    vBar.position.set(0, 0, gz);
    portcullisGroup.add(vBar);
  }
  for (let gy = -1.0; gy <= 1.0; gy += 0.65) {
    const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.9, 8), darkIronMat);
    hBar.rotation.x = Math.PI * 0.5;
    hBar.position.set(0, gy, 0);
    portcullisGroup.add(hBar);
  }
  castle.add(portcullisGroup);

  const gateVoid = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 3.4, 3.0),
    new THREE.MeshStandardMaterial({ color: 0x0e0f14, roughness: 0.95 })
  );
  gateVoid.position.set(-4.2, 2.4, 0);
  castle.add(gateVoid);

  const flankWallGeo = createRoundedBoxGeometry(10.5, 5.0, 1.55, 0.34, 0.09, 0.28);
  const northWall = new THREE.Mesh(flankWallGeo, stoneMat);
  northWall.position.set(0.4, 3.5, -6.9);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  castle.add(northWall);

  const southWall = new THREE.Mesh(flankWallGeo, stoneMat);
  southWall.position.set(0.4, 3.5, 6.9);
  southWall.castShadow = true;
  southWall.receiveShadow = true;
  castle.add(southWall);

  const rearWall = new THREE.Mesh(
    createRoundedBoxGeometry(1.65, 5.4, 15.0, 0.36, 0.09, 0.28),
    stoneMat
  );
  rearWall.position.set(5.4, 3.7, 0);
  rearWall.castShadow = true;
  castle.add(rearWall);

  // Smooth rounded cylindrical parapet coping rails capping the curtain walls
  for (const wz of [-6.9, 6.9]) {
    const wallCoping = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 9.8, 12),
      darkStoneMat
    );
    wallCoping.rotation.z = Math.PI * 0.5;
    wallCoping.position.set(0.4, 6.02, wz);
    castle.add(wallCoping);
  }

  // Rounded-bevel curtain wall merlons (replaces sharp cube blocks!)
  const wallMerlonGeo = createRoundedBoxGeometry(0.62, 0.64, 0.72, 0.16, 0.07, 0.5);
  for (let mz = -6.2; mz <= 6.2; mz += 1.4) {
    if (Math.abs(mz) < 2.2) continue;
    const m = new THREE.Mesh(wallMerlonGeo, stoneMat);
    m.position.set(-5.0, 6.45, mz);
    m.castShadow = true;
    castle.add(m);
  }

  const turretMerlonGeo = createRoundedBoxGeometry(0.44, 0.54, 0.34, 0.1, 0.05, 0.5);

  const addCastleTurret = (
    tx: number,
    tz: number,
    radius: number,
    height: number,
    hasBanner: boolean
  ) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 1.0, tz);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.95, radius * 1.08, height, 20),
      stoneMat
    );
    shaft.position.y = height * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    tGroup.add(shaft);

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.15, radius * 0.98, 0.72, 20),
      darkStoneMat
    );
    crown.position.y = height + 0.1;
    crown.castShadow = true;
    tGroup.add(crown);

    // Molded rounded torus cornice collar around turret crown
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.12, 0.11, 8, 22),
      darkStoneMat
    );
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = height + 0.44;
    tGroup.add(collar);

    const merlonCount = 8;
    for (let m = 0; m < merlonCount; m++) {
      const a = (m / merlonCount) * Math.PI * 2;
      const merlon = new THREE.Mesh(turretMerlonGeo, stoneMat);
      merlon.position.set(
        Math.cos(a) * radius * 1.04,
        height + 0.65,
        Math.sin(a) * radius * 1.04
      );
      merlon.rotation.y = -a;
      merlon.castShadow = true;
      tGroup.add(merlon);
    }

    const roofH = radius * 2.2;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 1.24, roofH, 20),
      slateRoofMat
    );
    roof.position.y = height + 0.55 + roofH * 0.5;
    roof.castShadow = true;
    tGroup.add(roof);

    const finial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.08, 1.55, 8),
      goldTrimMat
    );
    finial.position.y = height + 0.55 + roofH + 0.68;
    tGroup.add(finial);

    if (hasBanner) {
      const bMesh = new THREE.Mesh(createBannerGeometry(1.6, 0.76), royalCrimsonMat);
      bMesh.position.set(0, height + 0.55 + roofH + 1.05, 0);
      bMesh.userData.phase = tx * 0.3 + tz * 0.2;
      tGroup.add(bMesh);
      banners.push(bMesh);
    }

    castle.add(tGroup);
  };

  addCastleTurret(-4.8, -2.55, 1.48, 7.8, true);
  addCastleTurret(-4.8, 2.55, 1.48, 7.8, true);
  addCastleTurret(-4.6, -7.2, 1.65, 6.9, false);
  addCastleTurret(-4.6, 7.2, 1.65, 6.9, false);
  addCastleTurret(5.4, -7.2, 1.78, 8.0, true);
  addCastleTurret(5.4, 7.2, 1.78, 8.0, true);

  // SOARING CENTRAL ROYAL KEEP (Rounded-corner beveled masonry + corner bartizans + conical slate spire!)
  const keepBase = new THREE.Mesh(
    createRoundedBoxGeometry(5.9, 10.8, 6.7, 0.92, 0.14, 0.26),
    stoneMat
  );
  keepBase.position.set(0.9, 6.4, 0);
  keepBase.castShadow = true;
  keepBase.receiveShadow = true;
  castle.add(keepBase);

  // 4 engaged rounded cylindrical corner bartizan columns softening the keep silhouette
  for (const bx of [-1.75, 3.55]) {
    for (const bz of [-2.95, 2.95]) {
      const bart = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.78, 11.4, 16),
        darkStoneMat
      );
      bart.position.set(bx, 6.7, bz);
      bart.castShadow = true;
      bart.receiveShadow = true;
      castle.add(bart);

      const bartCap = new THREE.Mesh(new THREE.ConeGeometry(0.84, 1.75, 16), slateRoofMat);
      bartCap.position.set(bx, 13.25, bz);
      bartCap.castShadow = true;
      castle.add(bartCap);
    }
  }

  const keepUpper = new THREE.Mesh(
    createRoundedBoxGeometry(4.2, 4.6, 4.6, 0.78, 0.12, 0.28),
    darkStoneMat
  );
  keepUpper.position.set(0.9, 13.6, 0);
  keepUpper.castShadow = true;
  castle.add(keepUpper);

  // Rounded molded stone collar ring separating keep belfry & grand conical roof
  const keepCollar = new THREE.Mesh(
    new THREE.TorusGeometry(2.65, 0.22, 10, 28),
    stoneMat
  );
  keepCollar.rotation.x = Math.PI * 0.5;
  keepCollar.position.set(0.9, 15.85, 0);
  castle.add(keepCollar);

  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(3.35, 5.2, 18), slateRoofMat);
  keepRoof.position.set(0.9, 18.35, 0);
  keepRoof.castShadow = true;
  castle.add(keepRoof);

  const grandPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.3, 8), goldTrimMat);
  grandPole.position.set(0.9, 21.8, 0);
  castle.add(grandPole);

  const royalStandard = new THREE.Mesh(createBannerGeometry(2.8, 1.35), royalCrimsonMat);
  royalStandard.position.set(0.9, 22.5, 0);
  royalStandard.userData.phase = 0.5;
  castle.add(royalStandard);
  banners.push(royalStandard);

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd584,
    emissive: 0xffa838,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.16, 8, 22), goldTrimMat);
  roseRing.position.set(-2.02, 8.7, 0);
  roseRing.rotation.y = Math.PI * 0.5;
  castle.add(roseRing);

  const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(1.06, 18), windowGlowMat);
  roseGlass.position.set(-2.05, 8.7, 0);
  roseGlass.rotation.y = -Math.PI * 0.5;
  castle.add(roseGlass);

  for (const wz of [-1.75, 1.75]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.85), windowGlowMat);
    win.position.set(-2.03, 5.8, wz);
    win.rotation.y = -Math.PI * 0.5;
    castle.add(win);
  }

  for (const bz of [-2.55, 2.55]) {
    const coals = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), emberBedMat);
    coals.scale.set(1, 0.4, 1);
    coals.position.set(-5.7, 6.45, bz * 0.55);
    castle.add(coals);
    spawnRealisticFlame(castle, -5.7, 6.45, bz * 0.55, 0.78, 1.38, bz * 2.1, false, 1.15);
    emberSpawns.push({ x: 30.8 - 5.7, y: 6.95, z: 4.0 + bz * 0.55, scale: 1.25 });
  }

  const castleFireGroup = new THREE.Group();
  castleFireGroup.visible = false;
  const dmgSpots: Array<[number, number, number]> = [
    [-4.6, 6.2, -1.6],
    [-4.6, 6.2, 1.6],
    [-1.4, 10.9, 1.5],
    [0.9, 11.4, -2.0],
  ];
  for (const [fx, fy, fz] of dmgSpots) {
    const dmgFlame = new THREE.Mesh(sharedFlameGeo, createFlameMaterial(fx + fz, 1.35));
    dmgFlame.position.set(fx, fy, fz);
    dmgFlame.scale.set(1.45, 2.65, 1.45);
    dmgFlame.userData.phase = fx + fz;
    dmgFlame.userData.baseScaleX = 1.45;
    dmgFlame.userData.baseScaleY = 2.65;
    dmgFlame.renderOrder = 4;
    castleFireGroup.add(dmgFlame);
  }
  castle.add(castleFireGroup);

  // ---------------------------------------------------------------------------
  // 6. HIGH-DETAIL SCULPTED FORESTS (5-Tier Pines + Multi-Cluster Medieval Oaks + Shrubs!)
  // ---------------------------------------------------------------------------
  const pinePositions: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const oakPositions: Array<{ x: number; y: number; z: number; s: number; r: number; autumn: boolean }> = [];
  const shrubPositions: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const rockPositions: Array<{
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    r: number;
  }> = [];

  let seed = 9871;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 620; i++) {
    const x = -76 + rand() * 152;
    const z = -64 + rand() * 128;

    // Exclude moat channel, castle courtyard, road corridor, portal, and inner free-build battlefield
    if (Math.abs(x - moatCenterXAt(z)) < 3.6) continue;
    if (x > 24.0 && x < 43.0 && z > -11.0 && z < 19.0) continue;
    if (Math.hypot(x - mapDef.portalPos[0], z - mapDef.portalPos[1]) < 5.2) continue;
    if (distanceToMazeRoad(x, z, waypoints) < 3.4) continue;
    // Keep playable free-build meadow wide open for placing towers anywhere!
    if (x > -28.5 && x < 21.5 && z > -19.5 && z < 19.5) continue;

    const y = terrainHeightAt(x, z, waypoints);
    const s = 0.85 + rand() * 0.72;
    const r = rand() * Math.PI * 2;

    // Mix rugged alpine pines on high ridges with broadleaf medieval oaks in lower meadows
    if (y > 3.2 || rand() < 0.68) {
      pinePositions.push({ x, y: y - 0.12, z, s, r });
    } else {
      oakPositions.push({ x, y: y - 0.12, z, s: s * 0.95, r, autumn: rand() < 0.28 });
    }
  }

  // A. HIGH-DETAIL 5-PART SCULPTED ALPINE PINES (Bark trunk + flared roots + 4 jagged layered bough tiers!)
  const barkMat = new THREE.MeshStandardMaterial({
    color: mapDef.id === 'ashen_caldera' ? 0x2c2420 : 0x563d2b,
    map: textures.barkColor,
    roughness: 0.94,
    metalness: 0.02,
  });
  const pineLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });

  const pineTrunkGeo = new THREE.CylinderGeometry(0.11, 0.34, 2.2, 8);
  pineTrunkGeo.translate(0, 1.1, 0);
  const pineTier1Geo = createSculptedPineTierGeometry(1.72, 1.85, 2.15);
  const pineTier2Geo = createSculptedPineTierGeometry(1.38, 1.75, 3.18);
  const pineTier3Geo = createSculptedPineTierGeometry(1.02, 1.55, 4.18);
  const pineTier4Geo = createSculptedPineTierGeometry(0.64, 1.32, 5.05);

  const pCount = pinePositions.length;
  const pTrunk = new THREE.InstancedMesh(pineTrunkGeo, barkMat, pCount);
  const pT1 = new THREE.InstancedMesh(pineTier1Geo, pineLeafMat, pCount);
  const pT2 = new THREE.InstancedMesh(pineTier2Geo, pineLeafMat, pCount);
  const pT3 = new THREE.InstancedMesh(pineTier3Geo, pineLeafMat, pCount);
  const pT4 = new THREE.InstancedMesh(pineTier4Geo, pineLeafMat, pCount);

  for (const m of [pTrunk, pT1, pT2, pT3, pT4]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  pinePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y, tp.z);
    dummy.rotation.set((rand() - 0.5) * 0.06, tp.r, (rand() - 0.5) * 0.06);
    dummy.scale.set(tp.s, tp.s * (0.94 + rand() * 0.2), tp.s);
    dummy.updateMatrix();
    pTrunk.setMatrixAt(idx, dummy.matrix);
    pT1.setMatrixAt(idx, dummy.matrix);

    // Twist upper tiers slightly for organic branching silhouettes
    dummy.rotation.y = tp.r + 0.45;
    dummy.updateMatrix();
    pT2.setMatrixAt(idx, dummy.matrix);

    dummy.rotation.y = tp.r + 0.95;
    dummy.updateMatrix();
    pT3.setMatrixAt(idx, dummy.matrix);

    dummy.rotation.y = tp.r + 1.5;
    dummy.updateMatrix();
    pT4.setMatrixAt(idx, dummy.matrix);

    const shade = 0.78 + rand() * 0.34;
    if (theme.pinePalette === 'frost') {
      // Deep boreal spruce base -> frost-laden snow-white upper crowns
      tint.setRGB(0.14 * shade, 0.24 * shade, 0.26 * shade);
      pT1.setColorAt(idx, tint);
      tint.setRGB(0.24 * shade, 0.36 * shade, 0.4 * shade);
      pT2.setColorAt(idx, tint);
      tint.setRGB(0.58 * shade, 0.68 * shade, 0.74 * shade);
      pT3.setColorAt(idx, tint);
      tint.setRGB(0.78 * shade, 0.85 * shade, 0.9 * shade);
      pT4.setColorAt(idx, tint);
    } else if (theme.pinePalette === 'charred') {
      // Volcanic scorched dark ash & singed ember-brown conifers
      tint.setRGB(0.15 * shade, 0.13 * shade, 0.12 * shade);
      pT1.setColorAt(idx, tint);
      tint.setRGB(0.2 * shade, 0.16 * shade, 0.14 * shade);
      pT2.setColorAt(idx, tint);
      tint.setRGB(0.26 * shade, 0.19 * shade, 0.15 * shade);
      pT3.setColorAt(idx, tint);
      tint.setRGB(0.32 * shade, 0.21 * shade, 0.16 * shade);
      pT4.setColorAt(idx, tint);
    } else {
      // Deep forest shadow at lower boughs -> sunlit highland pine green at crown
      tint.setRGB(0.14 * shade, 0.27 * shade, 0.14 * shade);
      pT1.setColorAt(idx, tint);
      tint.setRGB(0.18 * shade, 0.33 * shade, 0.16 * shade);
      pT2.setColorAt(idx, tint);
      tint.setRGB(0.22 * shade, 0.39 * shade, 0.18 * shade);
      pT3.setColorAt(idx, tint);
      tint.setRGB(0.28 * shade, 0.46 * shade, 0.21 * shade);
      pT4.setColorAt(idx, tint);
    }
  });

  for (const m of [pTrunk, pT1, pT2, pT3, pT4]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }
  envGroup.add(pTrunk, pT1, pT2, pT3, pT4);

  // B. HIGH-DETAIL MEDIEVAL OAK BROADLEAF TREES (Trunk + forked limbs + 4 lush canopy lobes!)
  const oakCount = oakPositions.length;
  if (oakCount > 0) {
    const oakTrunkGeo = new THREE.CylinderGeometry(0.18, 0.38, 2.35, 8);
    oakTrunkGeo.translate(0, 1.15, 0);
    const oakBranchGeo = new THREE.CylinderGeometry(0.1, 0.16, 1.45, 6);
    oakBranchGeo.rotateZ(0.55);
    oakBranchGeo.translate(0.45, 2.2, 0);

    const canopyMainGeo = new THREE.IcosahedronGeometry(1.38, 1);
    canopyMainGeo.scale(1.15, 0.85, 1.1);
    canopyMainGeo.translate(0, 3.25, 0);

    const canopyLeftGeo = new THREE.IcosahedronGeometry(1.02, 1);
    canopyLeftGeo.translate(-0.88, 2.8, 0.45);

    const canopyRightGeo = new THREE.IcosahedronGeometry(1.06, 1);
    canopyRightGeo.translate(0.92, 2.95, -0.35);

    const canopyTopGeo = new THREE.IcosahedronGeometry(0.92, 1);
    canopyTopGeo.translate(0.1, 4.05, 0.15);

    const oakLeafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.02,
      flatShading: true,
    });

    const oTrunk = new THREE.InstancedMesh(oakTrunkGeo, barkMat, oakCount);
    const oBranch = new THREE.InstancedMesh(oakBranchGeo, barkMat, oakCount);
    const oMain = new THREE.InstancedMesh(canopyMainGeo, oakLeafMat, oakCount);
    const oLeft = new THREE.InstancedMesh(canopyLeftGeo, oakLeafMat, oakCount);
    const oRight = new THREE.InstancedMesh(canopyRightGeo, oakLeafMat, oakCount);
    const oTop = new THREE.InstancedMesh(canopyTopGeo, oakLeafMat, oakCount);

    for (const m of [oTrunk, oBranch, oMain, oLeft, oRight, oTop]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }

    oakPositions.forEach((op, idx) => {
      dummy.position.set(op.x, op.y, op.z);
      dummy.rotation.set(0, op.r, 0);
      dummy.scale.setScalar(op.s);
      dummy.updateMatrix();

      oTrunk.setMatrixAt(idx, dummy.matrix);
      oBranch.setMatrixAt(idx, dummy.matrix);
      oMain.setMatrixAt(idx, dummy.matrix);
      oLeft.setMatrixAt(idx, dummy.matrix);
      oRight.setMatrixAt(idx, dummy.matrix);
      oTop.setMatrixAt(idx, dummy.matrix);

      const v = 0.8 + rand() * 0.3;
      if (theme.oakPalette === 'winter') {
        // Snow-dusted silver-blue winter oak crowns
        tint.setRGB(0.54 * v, 0.64 * v, 0.72 * v);
        oMain.setColorAt(idx, tint);
        tint.setRGB(0.42 * v, 0.52 * v, 0.62 * v);
        oLeft.setColorAt(idx, tint);
        tint.setRGB(0.62 * v, 0.72 * v, 0.79 * v);
        oRight.setColorAt(idx, tint);
        tint.setRGB(0.78 * v, 0.84 * v, 0.9 * v);
        oTop.setColorAt(idx, tint);
      } else if (theme.oakPalette === 'ember') {
        // Charred cinder deadwood & smoldering rust-ember leaves
        if (op.autumn) {
          tint.setRGB(0.46 * v, 0.18 * v, 0.09 * v);
          oMain.setColorAt(idx, tint);
          tint.setRGB(0.36 * v, 0.14 * v, 0.08 * v);
          oLeft.setColorAt(idx, tint);
          tint.setRGB(0.54 * v, 0.22 * v, 0.1 * v);
          oRight.setColorAt(idx, tint);
          tint.setRGB(0.64 * v, 0.28 * v, 0.12 * v);
          oTop.setColorAt(idx, tint);
        } else {
          tint.setRGB(0.22 * v, 0.17 * v, 0.14 * v);
          oMain.setColorAt(idx, tint);
          tint.setRGB(0.18 * v, 0.14 * v, 0.12 * v);
          oLeft.setColorAt(idx, tint);
          tint.setRGB(0.25 * v, 0.19 * v, 0.15 * v);
          oRight.setColorAt(idx, tint);
          tint.setRGB(0.29 * v, 0.21 * v, 0.16 * v);
          oTop.setColorAt(idx, tint);
        }
      } else if (op.autumn) {
        // Warm medieval golden-amber autumn oak foliage!
        tint.setRGB(0.62 * v, 0.39 * v, 0.14 * v);
        oMain.setColorAt(idx, tint);
        tint.setRGB(0.55 * v, 0.31 * v, 0.12 * v);
        oLeft.setColorAt(idx, tint);
        tint.setRGB(0.68 * v, 0.44 * v, 0.15 * v);
        oRight.setColorAt(idx, tint);
        tint.setRGB(0.75 * v, 0.52 * v, 0.18 * v);
        oTop.setColorAt(idx, tint);
      } else {
        // Rich highland sunlit oak green
        tint.setRGB(0.24 * v, 0.44 * v, 0.17 * v);
        oMain.setColorAt(idx, tint);
        tint.setRGB(0.19 * v, 0.36 * v, 0.14 * v);
        oLeft.setColorAt(idx, tint);
        tint.setRGB(0.27 * v, 0.48 * v, 0.19 * v);
        oRight.setColorAt(idx, tint);
        tint.setRGB(0.34 * v, 0.54 * v, 0.21 * v);
        oTop.setColorAt(idx, tint);
      }
    });

    for (const m of [oTrunk, oBranch, oMain, oLeft, oRight, oTop]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
    envGroup.add(oTrunk, oBranch, oMain, oLeft, oRight, oTop);
  }

  // C. SCATTERED SHRUBS & RIVERBANK BRUSH
  for (let i = 0; i < 190; i++) {
    const x = -54 + rand() * 108;
    const z = -44 + rand() * 88;
    if (distanceToMazeRoad(x, z, waypoints) < 2.3) continue;
    if (Math.abs(x - moatCenterXAt(z)) < 2.2) continue;
    if (x > 25 && x < 41 && z > -10 && z < 18) continue;
    // Keep shrubs low & non-intrusive around outer fringes & riverbanks
    if (x > -26 && x < 19 && z > -17 && z < 17 && rand() < 0.7) continue;
    const y = terrainHeightAt(x, z, waypoints);
    shrubPositions.push({ x, y: y - 0.05, z, s: 0.45 + rand() * 0.55, r: rand() * Math.PI * 2 });
  }
  const shrubGeo = new THREE.DodecahedronGeometry(0.62, 1);
  shrubGeo.scale(1.25, 0.62, 1.15);
  const shrubMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    flatShading: true,
  });
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubPositions.length);
  shrubInst.receiveShadow = true;
  const [sr, sg, sb] = theme.shrubRgb;
  shrubPositions.forEach((sp, idx) => {
    dummy.position.set(sp.x, sp.y + 0.2, sp.z);
    dummy.rotation.set(0, sp.r, 0);
    dummy.scale.setScalar(sp.s);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(idx, dummy.matrix);
    const v = 0.78 + rand() * 0.35;
    tint.setRGB(sr * v, sg * v, sb * v);
    shrubInst.setColorAt(idx, tint);
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  shrubInst.computeBoundingSphere();
  envGroup.add(shrubInst);

  // D. WEATHERED BOULDERS ON HILLS & RIVERBANKS
  for (let i = 0; i < 110; i++) {
    const x = -66 + rand() * 132;
    const z = -54 + rand() * 108;
    if (distanceToMazeRoad(x, z, waypoints) < 2.8) continue;
    if (x > 25 && x < 41 && z > -9 && z < 17) continue;
    if (x > -27 && x < 20 && z > -18 && z < 18 && rand() < 0.85) continue;
    const y = terrainHeightAt(x, z, waypoints);
    rockPositions.push({
      x,
      y: y - 0.12,
      z,
      sx: 0.55 + rand() * 1.25,
      sy: 0.4 + rand() * 0.8,
      sz: 0.55 + rand() * 1.15,
      r: rand() * Math.PI * 2,
    });
  }

  const rockGeo = new THREE.DodecahedronGeometry(0.88, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: theme.rockTint,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockPositions.forEach((rp, idx) => {
    dummy.position.set(rp.x, rp.y, rp.z);
    dummy.rotation.set(rp.r * 0.3, rp.r, rp.r * 0.2);
    dummy.scale.set(rp.sx, rp.sy, rp.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
    const v = 0.74 + rand() * 0.36;
    tint.setRGB(0.55 * v, 0.54 * v, 0.52 * v);
    rockInst.setColorAt(idx, tint);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  envGroup.add(rockInst);

  // ---------------------------------------------------------------------------
  // 7. AMBIENT BIOME ATMOSPHERE (SNOWFALL ON FROSTPEAK / HIGH ASH ON CALDERA)
  //    Zero distracting floor-level sparkles on Highland Keep!
  // ---------------------------------------------------------------------------
  const isSnowfall = theme.moteDriftY < 0;
  const hasAmbientMotes = mapDef.id !== 'highland_keep';
  const moteCount = hasAmbientMotes ? (isSnowfall ? 95 : 55) : 0;
  const motePositions = new Float32Array(Math.max(1, moteCount) * 3);
  const moteSeeds = new Float32Array(Math.max(1, moteCount));
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = -32 + rand() * 68;
    motePositions[i * 3 + 1] = (isSnowfall ? 2.5 : 4.2) + rand() * 14;
    motePositions[i * 3 + 2] = -24 + rand() * 48;
    moteSeeds[i] = rand() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: theme.moteColor,
    size: isSnowfall ? 0.28 : 0.24,
    map: textures.softGlow,
    transparent: true,
    opacity: isSnowfall ? 0.44 : 0.34,
    depthWrite: false,
    blending: isSnowfall ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  if (hasAmbientMotes) {
    envGroup.add(motes);
  }

  // ---------------------------------------------------------------------------
  // 8. REALISTIC WIND-SWAYING MULTI-BLADE CURVED GRASS CLUMPS
  //    (Replaces sharp 3-sided pyramids with lush organic arched grass blades!)
  // ---------------------------------------------------------------------------
  const grassWindUniform = { uGrassTime: { value: 0 } };

  const buildCurvedGrassClumpGeometry = (): THREE.BufferGeometry => {
    const positions: number[] = [];
    const normals: number[] = [];
    const colorsArr: number[] = [];
    const indices: number[] = [];

    const blades = [
      { ang: 0.0, lean: 0.22, h: 0.44, w: 0.068, offX: 0.0, offZ: 0.0 },
      { ang: 1.25, lean: 0.27, h: 0.38, w: 0.062, offX: 0.05, offZ: 0.03 },
      { ang: 2.55, lean: 0.25, h: 0.41, w: 0.064, offX: -0.05, offZ: 0.04 },
      { ang: 3.85, lean: 0.28, h: 0.34, w: 0.058, offX: -0.04, offZ: -0.05 },
      { ang: 5.15, lean: 0.24, h: 0.39, w: 0.062, offX: 0.04, offZ: -0.04 },
    ];
    const segs = 4;
    let vOff = 0;

    for (const b of blades) {
      const cosA = Math.cos(b.ang);
      const sinA = Math.sin(b.ang);
      // Perpendicular width axis
      const pxAxis = -sinA;
      const pzAxis = cosA;

      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const arch = t * t * b.lean;
        const y = t * b.h * (1.0 - t * 0.14);
        const halfW = b.w * 0.5 * Math.pow(1.0 - t, 0.72);
        // Natural root-to-tip botanical shading (darker soil root -> sunlit tip)
        const shade = 0.42 + t * 0.68;

        const cx = b.offX + cosA * arch;
        const cz = b.offZ + sinA * arch;

        // Smooth upward-tilted grass normal (eliminates faceted specular glints!)
        const nx = cosA * 0.18;
        const ny = 0.96;
        const nz = sinA * 0.18;

        if (s < segs) {
          positions.push(cx - pxAxis * halfW, y, cz - pzAxis * halfW);
          normals.push(nx, ny, nz);
          colorsArr.push(shade, shade, shade);

          positions.push(cx + pxAxis * halfW, y, cz + pzAxis * halfW);
          normals.push(nx, ny, nz);
          colorsArr.push(shade, shade, shade);
        } else {
          // Pointed tapered tip vertex
          positions.push(cx, y, cz);
          normals.push(nx, ny, nz);
          colorsArr.push(shade * 1.04, shade * 1.04, shade * 1.02);
        }
      }

      for (let s = 0; s < segs - 1; s++) {
        const i0 = vOff + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
      const lastBase = vOff + (segs - 1) * 2;
      const tipIdx = vOff + segs * 2;
      indices.push(lastBase, lastBase + 1, tipIdx);
      vOff += segs * 2 + 1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colorsArr, 3));
    geo.setIndex(indices);
    return geo;
  };

  const tuftPositions: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
  const grassTargetCount = mapDef.id === 'highland_keep' ? 920 : 520;
  for (let i = 0; i < grassTargetCount * 2 && tuftPositions.length < grassTargetCount; i++) {
    const tx = -36 + rand() * 68;
    const tz = -26 + rand() * 52;
    const rDist = distanceToMazeRoad(tx, tz, waypoints);
    if (rDist < 2.15) continue;
    const mDist = Math.abs(tx - moatCenterXAt(tz));
    if (mDist < 2.85) continue;
    if (tx > 24.5 && tx < 42 && tz > -14 && tz < 21) continue;
    const ty = terrainHeightAt(tx, tz, waypoints);
    if (ty < -0.05 || ty > 5.2) continue;
    // Slightly fuller clumps along road edges & riverbanks for natural ground framing
    const edgeBonus = rDist < 3.6 || mDist < 4.5 ? 1.18 : 1.0;
    tuftPositions.push({
      x: tx,
      y: ty,
      z: tz,
      s: (0.72 + rand() * 0.72) * edgeBonus,
      rot: rand() * Math.PI * 2,
    });
  }

  const grassClumpGeo = buildCurvedGrassClumpGeometry();
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.14,
    side: THREE.DoubleSide,
  });
  // Gentle organic wind-wave vertex sway (retains full PBR shadows & lighting!)
  tuftMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassTime = grassWindUniform.uGrassTime;
    shader.vertexShader =
      `uniform float uGrassTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
         float swayFactor = clamp(position.y / 0.44, 0.0, 1.0);
         swayFactor *= swayFactor;
         float breeze = sin(uGrassTime * 1.85 + instOrigin.x * 0.28 + instOrigin.z * 0.22) * 0.085
                      + sin(uGrassTime * 3.1 - instOrigin.x * 0.45 + instOrigin.z * 0.35) * 0.025;
         transformed.x += breeze * swayFactor;
         transformed.z += breeze * 0.45 * swayFactor;`
      );
  };

  const tuftInst = new THREE.InstancedMesh(grassClumpGeo, tuftMat, tuftPositions.length);
  tuftInst.receiveShadow = true;
  const [trR, trG, trB] = theme.shrubRgb;
  tuftPositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y - 0.03, tp.z);
    dummy.rotation.set(0, tp.rot, 0);
    dummy.scale.set(tp.s, tp.s * (0.8 + rand() * 0.45), tp.s);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(idx, dummy.matrix);
    const v = 0.76 + rand() * 0.34;
    if (mapDef.id === 'highland_keep') {
      const warmDry = rand() < 0.18 ? 1.15 : 1.0;
      tint.setRGB(
        Math.min(1, trR * 1.12 * v * warmDry),
        Math.min(1, trG * 1.16 * v),
        Math.min(1, trB * 0.85 * v)
      );
    } else if (mapDef.id === 'frostpeak_pass') {
      tint.setRGB(Math.min(1, 0.44 * v), Math.min(1, 0.54 * v), Math.min(1, 0.58 * v));
    } else {
      tint.setRGB(Math.min(1, 0.32 * v), Math.min(1, 0.21 * v), Math.min(1, 0.16 * v));
    }
    tuftInst.setColorAt(idx, tint);
  });
  tuftInst.instanceMatrix.needsUpdate = true;
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
  tuftInst.computeBoundingSphere();
  envGroup.add(tuftInst);

  // Subtle warm radial glow halos + animated rising glowing ember sparks from all braziers
  const torchHaloColor = mapDef.id === 'frostpeak_pass' ? 0xffb24c : 0xff8c28;
  const torchHaloMat = new THREE.SpriteMaterial({
    map: textures.softGlow,
    color: torchHaloColor,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const flame of flameMeshes) {
    const halo = new THREE.Sprite(torchHaloMat);
    halo.scale.set(1.65, 1.65, 1);
    halo.position.set(0, 0.32, 0);
    flame.add(halo);
  }

  // Rising glowing ember sparks drifting upward from every torch & brazier
  const sparksPerFire = 4;
  const emberCount = Math.max(1, emberSpawns.length * sparksPerFire);
  const emberPositions = new Float32Array(emberCount * 3);
  const emberPhases = new Float32Array(emberCount);
  const emberSourceIdx = new Int32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    const srcIdx = emberSpawns.length > 0 ? i % emberSpawns.length : 0;
    emberSourceIdx[i] = srcIdx;
    emberPhases[i] = (i * 0.371) % 1;
    const src = emberSpawns[srcIdx] || { x: 0, y: 2, z: 0, scale: 1 };
    emberPositions[i * 3] = src.x;
    emberPositions[i * 3 + 1] = src.y;
    emberPositions[i * 3 + 2] = src.z;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = new THREE.PointsMaterial({
    map: textures.softGlow,
    color: 0xffaa38,
    size: 0.24,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.renderOrder = 5;
  envGroup.add(emberPoints);

  // Subtle high-altitude distant clouds kept clear of the playable battlefield so sightlines stay razor-sharp
  const cloudSprites: Array<{ sprite: THREE.Sprite; speed: number; baseZ: number }> = [];
  const cloudColorHex =
    mapDef.id === 'ashen_caldera'
      ? 0x704133
      : mapDef.id === 'frostpeak_pass'
      ? 0xdcebf7
      : 0xfff3de;
  const cloudMat = new THREE.SpriteMaterial({
    map: textures.smokeCloud,
    color: cloudColorHex,
    transparent: true,
    opacity: mapDef.id === 'ashen_caldera' ? 0.1 : 0.08,
    depthWrite: false,
  });
  for (let i = 0; i < 10; i++) {
    const cs = new THREE.Sprite(cloudMat);
    const side = i % 2 === 0 ? -1 : 1;
    const cx = -78 + rand() * 156;
    const cy = 36 + rand() * 14;
    const cz = side * (36 + rand() * 28);
    const cw = 20 + rand() * 20;
    cs.position.set(cx, cy, cz);
    cs.scale.set(cw, cw * 0.38, 1);
    envGroup.add(cs);
    cloudSprites.push({ sprite: cs, speed: 0.45 + rand() * 0.55, baseZ: cz });
  }

  // ---------------------------------------------------------------------------
  // 9. SUBTLE VOLUMETRIC SUNBEAM ACCENTS, SHORELINE SHIMMER & CIRCLING RAVENS
  // ---------------------------------------------------------------------------
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 128;
  beamCanvas.height = 256;
  const bCtx = beamCanvas.getContext('2d');
  if (bCtx) {
    const grad = bCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.34)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    bCtx.fillStyle = grad;
    bCtx.fillRect(0, 0, 128, 256);

    // Soft horizontal falloff so shaft edges fade seamlessly with zero hard seams
    bCtx.globalCompositeOperation = 'destination-in';
    const hGrad = bCtx.createLinearGradient(0, 0, 128, 0);
    hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    hGrad.addColorStop(0.28, 'rgba(255,255,255,0.9)');
    hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
    hGrad.addColorStop(0.72, 'rgba(255,255,255,0.9)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    bCtx.fillStyle = hGrad;
    bCtx.fillRect(0, 0, 128, 256);
  }
  const sunbeamTex = new THREE.CanvasTexture(beamCanvas);
  const sunbeamColor =
    mapDef.id === 'ashen_caldera'
      ? 0xff8a3c
      : mapDef.id === 'frostpeak_pass'
      ? 0xd6eeff
      : 0xffe4a6;
  const sunbeamBaseOpacity =
    mapDef.id === 'ashen_caldera' ? 0.042 : mapDef.id === 'frostpeak_pass' ? 0.048 : 0.055;
  const sunbeamShafts: Array<{ mat: THREE.MeshBasicMaterial; phase: number; baseOp: number }> = [];
  const beamConfigs: Array<[number, number, number, number, number, number]> = [
    // [x, y, z, width, height, rotY] — framed behind citadel & far ridge so maze stays crisp
    [29.5, 18.5, 2.5, 8.5, 34, -0.35],
    [35.0, 20.0, 9.0, 9.5, 38, -0.45],
    [8.0, 17.5, -22.0, 8.0, 32, -0.25],
    [-19.0, 17.5, -22.5, 8.5, 32, -0.2],
  ];
  const beamGeo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < beamConfigs.length; i++) {
    const [bx, by, bz, bw, bh, rotY] = beamConfigs[i];
    const bMat = new THREE.MeshBasicMaterial({
      map: sunbeamTex,
      color: sunbeamColor,
      transparent: true,
      opacity: sunbeamBaseOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shaft = new THREE.Mesh(beamGeo, bMat);
    shaft.position.set(bx, by, bz);
    shaft.scale.set(bw, bh, 1);
    shaft.rotation.set(0.08, rotY, -0.32);
    envGroup.add(shaft);
    sunbeamShafts.push({ mat: bMat, phase: i * 1.45, baseOp: sunbeamBaseOpacity });
  }

  // Shoreline foam and river lapping are rendered organically inside the custom GLSL water shader.

  // High-altitude circling valley ravens / eagles wheeling peacefully over the peaks
  interface CirclingBird {
    root: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    centerX: number;
    centerZ: number;
    radius: number;
    altitude: number;
    speed: number;
    phase: number;
    flapRate: number;
  }
  const birds: CirclingBird[] = [];
  const birdMat = new THREE.MeshStandardMaterial({
    color: mapDef.id === 'frostpeak_pass' ? 0x263242 : 0x1a181c,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const birdBodyGeo = new THREE.ConeGeometry(0.11, 0.62, 5);
  birdBodyGeo.rotateX(Math.PI * 0.5);
  const birdWingGeo = new THREE.PlaneGeometry(0.75, 0.26);
  birdWingGeo.translate(0.36, 0, 0);

  for (let i = 0; i < 6; i++) {
    const root = new THREE.Group();
    const body = new THREE.Mesh(birdBodyGeo, birdMat);
    root.add(body);

    const leftWing = new THREE.Mesh(birdWingGeo, birdMat);
    leftWing.rotation.x = -Math.PI * 0.5;
    leftWing.scale.x = -1;
    root.add(leftWing);

    const rightWing = new THREE.Mesh(birdWingGeo, birdMat);
    rightWing.rotation.x = -Math.PI * 0.5;
    root.add(rightWing);

    const scale = 0.85 + (i % 3) * 0.22;
    root.scale.setScalar(scale);
    envGroup.add(root);

    birds.push({
      root,
      leftWing,
      rightWing,
      centerX: i < 3 ? 20 + (i - 1) * 8 : -10 + (i - 4) * 12,
      centerZ: i < 3 ? 2 + (i - 1) * 7 : -6 + (i - 4) * 9,
      radius: 11 + (i % 4) * 4.5,
      altitude: 21 + (i % 3) * 3.8,
      speed: (0.16 + (i % 3) * 0.045) * (i % 2 === 0 ? 1 : -1),
      phase: i * 1.15,
      flapRate: 5.5 + (i % 3) * 1.1,
    });
  }

  // ---------------------------------------------------------------------------
  // ANIMATION UPDATE & CLEAN GPU DISPOSAL
  // ---------------------------------------------------------------------------
  const update = (elapsed: number, castleHpRatio: number) => {
    waterUniforms.uTime.value = elapsed;

    // Soft breathing shimmer on volumetric sunbeams
    for (const sb of sunbeamShafts) {
      sb.mat.opacity = sb.baseOp * (0.78 + Math.sin(elapsed * 0.55 + sb.phase) * 0.22);
    }

    // High-altitude circling valley ravens
    for (const bird of birds) {
      const a = elapsed * bird.speed + bird.phase;
      const bx = bird.centerX + Math.cos(a) * bird.radius;
      const bz = bird.centerZ + Math.sin(a) * bird.radius * 0.72;
      const by = bird.altitude + Math.sin(elapsed * 0.9 + bird.phase) * 0.85;
      bird.root.position.set(bx, by, bz);

      // Orient along tangent direction of orbit
      const dx = -Math.sin(a) * bird.radius * bird.speed;
      const dz = Math.cos(a) * bird.radius * 0.72 * bird.speed;
      bird.root.rotation.y = Math.atan2(dx, dz);
      bird.root.rotation.z = bird.speed > 0 ? -0.18 : 0.18;

      // Glide with periodic wingbeats
      const glideCycle = Math.sin(elapsed * 0.8 + bird.phase);
      const flapAmp = glideCycle > -0.25 ? 0.42 : 0.06;
      const flap = Math.sin(elapsed * bird.flapRate + bird.phase) * flapAmp;
      bird.leftWing.rotation.z = flap;
      bird.rightWing.rotation.z = -flap;
    }

    // Gentle valley cloud drift across horizon
    for (const c of cloudSprites) {
      c.sprite.position.x += c.speed * 0.016;
      if (c.sprite.position.x > 82) {
        c.sprite.position.x = -82;
        c.sprite.position.z = c.baseZ;
      }
    }

    for (const b of banners) {
      const phase = (b.userData.phase as number) || 0;
      b.rotation.y = Math.sin(elapsed * 2.6 + phase) * 0.24;
      b.rotation.z = Math.cos(elapsed * 1.9 + phase) * 0.05;
    }

    fireUniforms.uTime.value = elapsed;

    // Subtle organic breathing & asymmetric flame height modulation (shader handles main turbulence!)
    for (const f of flameMeshes) {
      const phase = (f.userData.phase as number) || 0;
      const bx = (f.userData.baseScaleX as number) || 0.5;
      const by = (f.userData.baseScaleY as number) || 0.85;
      const flick =
        0.94 + Math.sin(elapsed * 7.8 + phase) * 0.08 + Math.cos(elapsed * 13.4 + phase * 1.7) * 0.05;
      f.scale.set(bx * (0.96 + (flick - 0.94) * 0.35), by * flick, bx * (0.96 + (flick - 0.94) * 0.35));
    }

    // Animate rising glowing ember sparks curling upward from every brazier
    if (emberSpawns.length > 0) {
      const eAttr = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        const src = emberSpawns[emberSourceIdx[i]];
        const life = (elapsed * (0.48 + (i % 3) * 0.14) + emberPhases[i]) % 1.0;
        const spiralAngle = elapsed * 2.2 + i * 1.9 + life * 4.5;
        const spread = (0.08 + life * 0.34) * src.scale;
        eAttr.setXYZ(
          i,
          src.x + Math.cos(spiralAngle) * spread,
          src.y + life * (1.85 * src.scale),
          src.z + Math.sin(spiralAngle) * spread
        );
      }
      eAttr.needsUpdate = true;
    }

    for (const dl of dynamicLights) {
      dl.light.intensity =
        dl.base * (0.9 + Math.sin(elapsed * 9.5 + dl.phase) * 0.09 + Math.cos(elapsed * 17 + dl.phase) * 0.05);
    }

    grassWindUniform.uGrassTime.value = elapsed;

    // Drift ambient motes (downward snowfall on Frostpeak / high volcanic ash on Caldera)
    if (hasAmbientMotes && moteCount > 0) {
      const mAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      const driftY = theme.moteDriftY;
      for (let i = 0; i < moteCount; i++) {
        let y = mAttr.getY(i) + driftY;
        if (driftY >= 0 && y > 17) y = 4.2;
        else if (driftY < 0 && y < 2.2) y = 16.5;
        const x = mAttr.getX(i) + Math.sin(elapsed * 0.7 + moteSeeds[i]) * (isSnowfall ? 0.015 : 0.008);
        mAttr.setXYZ(i, x, y, mAttr.getZ(i));
      }
      mAttr.needsUpdate = true;
    }

    portalCore.rotation.z = elapsed * 1.3;
    const pPulse = 0.94 + Math.sin(elapsed * 3.5) * 0.08;
    portalCore.scale.setScalar(pPulse);

    castleFireGroup.visible = castleHpRatio < 0.65;
    if (castleFireGroup.visible) {
      const intensity = Math.min(1.35, (0.65 - castleHpRatio) * 2.2 + 0.55);
      for (const child of castleFireGroup.children) {
        const ph = (child.userData.phase as number) || 0;
        const bx = (child.userData.baseScaleX as number) || 1.45;
        const by = (child.userData.baseScaleY as number) || 2.65;
        const flick = 0.92 + Math.sin(elapsed * 8.5 + ph) * 0.12;
        child.scale.set(bx * intensity * 0.95, by * intensity * flick, bx * intensity * 0.95);
      }
    }
  };

  const applyHeraldryTexture = (texture: THREE.CanvasTexture) => {
    royalCrimsonMat.map = texture;
    royalCrimsonMat.color.setHex(0xffffff);
    royalCrimsonMat.needsUpdate = true;
  };

  const dispose = () => {
    scene.remove(envGroup);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    envGroup.traverse((obj) => {
      const renderable = obj as THREE.Mesh | THREE.Points;
      if (renderable.geometry) geometries.add(renderable.geometry);
      if (renderable.material) {
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach((mt) => materials.add(mt));
        } else {
          materials.add(renderable.material);
        }
      }
    });
    geometries.add(moteGeo);
    materials.add(moteMat);
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    sunbeamTex.dispose();
  };

  return {
    rootGroup: envGroup,
    terrainMesh,
    roadColliderMeshes,
    waterUniforms,
    banners,
    flameMeshes,
    portalCore,
    castleFireGroup,
    applyHeraldryTexture,
    update,
    dispose,
  };
}
