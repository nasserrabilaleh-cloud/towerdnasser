import * as THREE from 'three';
import { MAZE_WAYPOINTS } from './data';
import { ProceduralTextureSet } from './textures';

export interface AnimatedEnvHandles {
  terrainMesh: THREE.Mesh;
  roadColliderMeshes: THREE.Mesh[];
  waterUniforms: { uTime: { value: number } };
  banners: THREE.Mesh[];
  flameMeshes: THREE.Mesh[];
  portalCore: THREE.Mesh;
  castleFireGroup: THREE.Group;
  update: (elapsed: number, castleHpRatio: number) => void;
}

/** Distance from point (px, pz) to closest segment of the maze road */
export function distanceToMazeRoad(px: number, pz: number): number {
  let minD = Infinity;
  for (let i = 0; i < MAZE_WAYPOINTS.length - 1; i++) {
    const [ax, az] = MAZE_WAYPOINTS[i];
    const [bx, bz] = MAZE_WAYPOINTS[i + 1];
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

export function terrainHeightAt(x: number, z: number): number {
  // Shimmering moat river valley
  const moatDist = Math.abs(x - moatCenterXAt(z));
  if (moatDist < 2.35) {
    return -1.45 * Math.cos((moatDist / 2.35) * (Math.PI * 0.5));
  }

  // Elevated courtyard for the Grand Citadel Castle on the east bank
  if (x > 25.0 && x < 42.5 && z > -14 && z < 22) {
    return 0.55;
  }

  // Smooth terraced playable valley where towers can be placed freely anywhere off-road
  const roadDist = distanceToMazeRoad(x, z);
  const inPlayBounds = x > -31 && x < 23.5 && z > -21 && z < 21;

  if (inPlayBounds) {
    if (roadDist < 1.8) return 0.02;
    const bank = Math.min(1, (roadDist - 1.8) / 2.0);
    const gentle =
      Math.sin(x * 0.13) * Math.cos(z * 0.13) * 0.16 +
      Math.sin(x * 0.29 + z * 0.25) * 0.05;
    return 0.05 + bank * (0.38 + gentle);
  }

  // Natural rolling highland ridges & mountain perimeter fading into horizon fog
  const edgeX = Math.max(0, Math.abs(x - 3) - 31);
  const edgeZ = Math.max(0, Math.abs(z) - 21);
  const edgeDist = Math.hypot(edgeX, edgeZ);
  const ridge =
    Math.pow(Math.min(edgeDist / 25, 1.45), 1.48) * 15.0 +
    Math.sin(x * 0.082) * Math.cos(z * 0.088) * 2.6 +
    Math.sin(x * 0.18 - z * 0.16) * 1.15;

  return 0.35 + Math.max(0, ridge);
}

/**
 * Checks whether a world coordinate (x, z) is valid for free tower placement:
 * Anywhere on grassy ground inside the battlefield outside the road, moat, portal, and castle!
 */
export function isValidFreeBuildTerrain(x: number, z: number): boolean {
  // Inside playable battlefield perimeter
  if (x < -28.0 || x > 21.0 || z < -19.2 || z > 19.2) return false;
  // Clear of cobblestone maze road + curbs
  if (distanceToMazeRoad(x, z) < 2.2) return false;
  // Clear of river moat banks
  if (Math.abs(x - moatCenterXAt(z)) < 2.85) return false;
  // Clear of Dark Breach Portal area
  if (Math.hypot(x - -29.2, z - -16.0) < 4.5) return false;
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
  textures: ProceduralTextureSet
): AnimatedEnvHandles {
  const envGroup = new THREE.Group();
  scene.add(envGroup);

  const banners: THREE.Mesh[] = [];
  const flameMeshes: THREE.Mesh[] = [];
  const dynamicLights: Array<{ light: THREE.PointLight; base: number; phase: number }> = [];
  const roadColliderMeshes: THREE.Mesh[] = [];

  // Shared high-detail PBR materials
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xa29d93,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.15,
    roughness: 0.84,
    metalness: 0.05,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c5b5a,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.16,
    roughness: 0.88,
    metalness: 0.07,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c573a,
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
    color: 0x2e3b4f,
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

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa38 });

  // ---------------------------------------------------------------------------
  // 1. EXTENDED HIGH-RESOLUTION SCULPTED HIGHLAND TERRAIN
  // ---------------------------------------------------------------------------
  const terrainW = 180;
  const terrainD = 150;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, 150, 125);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(0x526e3c);
  const cLush = new THREE.Color(0x3f5b31);
  const cDirt = new THREE.Color(0x5c503e);
  const cRock = new THREE.Color(0x636569);
  const cPeak = new THREE.Color(0x7c8085);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = terrainHeightAt(x, z);
    posAttr.setY(i, h);

    if (h < -0.22) {
      tmpColor.copy(cDirt).multiplyScalar(0.65);
    } else if (h > 4.0) {
      const t = Math.min(1, (h - 4.0) / 5.5);
      tmpColor.copy(cGrass).lerp(cRock, t);
      if (h > 10.5) {
        tmpColor.lerp(cPeak, Math.min(1, (h - 10.5) / 5.0));
      }
    } else if (distanceToMazeRoad(x, z) < 2.25) {
      tmpColor.copy(cDirt);
    } else {
      const n = (Math.sin(x * 0.16) * Math.cos(z * 0.16) + 1) * 0.5;
      tmpColor.copy(cGrass).lerp(cLush, n * 0.55);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.grassColor,
    bumpMap: textures.grassBump,
    bumpScale: 0.11,
    roughness: 0.9,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  envGroup.add(terrainMesh);

  // ---------------------------------------------------------------------------
  // 2. SHIMMERING CASTLE MOAT / VALLEY RIVER (PBR wave displacement & sheen)
  // ---------------------------------------------------------------------------
  const waterUniforms = { uTime: { value: 0 } };
  const waterGeo = new THREE.PlaneGeometry(5.8, 134, 16, 96);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const vz = wPos.getZ(i);
    const vx = wPos.getX(i);
    wPos.setX(i, vx + moatCenterXAt(vz));
  }
  waterGeo.computeVertexNormals();

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1a4b63,
    roughness: 0.12,
    metalness: 0.72,
    transparent: true,
    opacity: 0.92,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y += sin(position.z * 0.68 + uTime * 2.4) * 0.05 + cos(position.x * 1.5 - uTime * 1.8) * 0.035;`
      );
  };
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.35;
  waterMesh.receiveShadow = true;
  envGroup.add(waterMesh);

  // ---------------------------------------------------------------------------
  // 3. DETAILED 3D STONE LABYRINTHINE MAZE ROAD & CARVED WALLS
  // ---------------------------------------------------------------------------
  const roadWidth = 2.65;
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xb6aea0,
    map: textures.cobbleColor,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.14,
    roughness: 0.82,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x76726a,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.1,
    roughness: 0.88,
    metalness: 0.04,
  });

  for (let i = 0; i < MAZE_WAYPOINTS.length - 1; i++) {
    const [ax, az] = MAZE_WAYPOINTS[i];
    const [bx, bz] = MAZE_WAYPOINTS[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const midX = (ax + bx) * 0.5;
    const midZ = (az + bz) * 0.5;

    const isBridgeSeg = i === MAZE_WAYPOINTS.length - 2;

    if (!isBridgeSeg) {
      const segRoadGeo = new THREE.BoxGeometry(roadWidth, 0.14, len + roadWidth * 0.85);
      const segRoad = new THREE.Mesh(segRoadGeo, roadMat);
      segRoad.position.set(midX, 0.08, midZ);
      segRoad.rotation.y = angle;
      segRoad.receiveShadow = true;
      segRoad.userData = { isRoad: true, segIndex: i };
      envGroup.add(segRoad);
      roadColliderMeshes.push(segRoad);

      const curbGeo = new THREE.BoxGeometry(0.32, 0.4, Math.max(0.5, len - 1.2));
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        const nx = Math.cos(angle) * (roadWidth * 0.54) * side;
        const nz = -Math.sin(angle) * (roadWidth * 0.54) * side;
        curb.position.set(midX + nx, 0.23, midZ + nz);
        curb.rotation.y = angle;
        curb.castShadow = true;
        curb.receiveShadow = true;
        envGroup.add(curb);
      }
    } else {
      const bridgeRoad = new THREE.Mesh(
        new THREE.BoxGeometry(roadWidth, 0.22, len + 1.0),
        woodMat
      );
      bridgeRoad.position.set(midX, 0.24, midZ);
      bridgeRoad.rotation.y = angle;
      bridgeRoad.castShadow = true;
      bridgeRoad.receiveShadow = true;
      bridgeRoad.userData = { isRoad: true, segIndex: i };
      envGroup.add(bridgeRoad);
      roadColliderMeshes.push(bridgeRoad);

      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, len + 0.4), woodMat);
        rail.position.set(midX, 0.62, midZ + side * (roadWidth * 0.54));
        rail.rotation.y = angle;
        rail.castShadow = true;
        envGroup.add(rail);

        for (let p = -3.2; p <= 3.2; p += 3.2) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.15, 0.38), stoneMat);
          post.position.set(midX + p, 0.72, midZ + side * (roadWidth * 0.56));
          post.castShadow = true;
          envGroup.add(post);
        }
      }
    }
  }

  // Helper: Medieval Torch Brazier Post
  const addTorchPost = (x: number, y: number, z: number, scale = 1) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08 * scale, 0.11 * scale, 1.8 * scale, 6),
      darkIronMat
    );
    pole.position.y = 0.9 * scale;
    pole.castShadow = true;
    g.add(pole);

    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * scale, 0.14 * scale, 0.26 * scale, 7),
      darkIronMat
    );
    bowl.position.y = 1.82 * scale;
    g.add(bowl);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.22 * scale, 0.58 * scale, 6),
      flameMat
    );
    flame.position.y = 2.16 * scale;
    flame.userData.phase = Math.random() * Math.PI * 2;
    g.add(flame);
    flameMeshes.push(flame);

    envGroup.add(g);
  };

  // Helper: Carved Medieval Stone Archway spanning over key maze corridors
  const addStoneArchway = (x: number, z: number, rotY: number) => {
    const arch = new THREE.Group();
    arch.position.set(x, 0.05, z);
    arch.rotation.y = rotY;

    const pillarGeo = new THREE.BoxGeometry(0.85, 3.6, 0.95);
    const leftP = new THREE.Mesh(pillarGeo, stoneMat);
    leftP.position.set(-1.75, 1.8, 0);
    leftP.castShadow = true;
    leftP.receiveShadow = true;
    arch.add(leftP);

    const rightP = new THREE.Mesh(pillarGeo, stoneMat);
    rightP.position.set(1.75, 1.8, 0);
    rightP.castShadow = true;
    rightP.receiveShadow = true;
    arch.add(rightP);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.85, 1.15), stoneMat);
    lintel.position.set(0, 3.85, 0);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    arch.add(lintel);

    for (let m = -1.8; m <= 1.81; m += 0.9) {
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 1.2), darkStoneMat);
      merlon.position.set(m, 4.48, 0);
      merlon.castShadow = true;
      arch.add(merlon);
    }

    for (const s of [-1, 1]) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.46, 6), flameMat);
      flame.position.set(s * 1.75, 4.45, 0.45);
      flame.userData.phase = Math.random() * Math.PI * 2;
      arch.add(flame);
      flameMeshes.push(flame);
    }

    envGroup.add(arch);
  };

  addStoneArchway(-19, -10.0, 0);
  addStoneArchway(-13, 0.0, 0);
  addStoneArchway(-3, 2.0, 0);
  addStoneArchway(7, -1.5, 0);
  addStoneArchway(16, -3.5, 0);

  // Corner torches along maze bends (kept tucked next to curbs so grassy centers stay wide open for free placement!)
  const torchSpots: Array<[number, number]> = [
    [-21.2, -14.2],
    [-23.2, -2.2],
    [-15.2, 9.2],
    [-5.0, -10.2],
    [5.0, 11.0],
    [9.0, -9.2],
    [18.0, 2.0],
    [18.0, 6.0],
  ];
  for (const [tx, tz] of torchSpots) {
    addTorchPost(tx, terrainHeightAt(tx, tz), tz, 0.92);
  }

  // Warm flickering battle PointLights (3 focal points: Portal, Maze Center, Citadel Gatehouse)
  const addAccentLight = (x: number, y: number, z: number, color: number, intensity: number, dist: number) => {
    const pl = new THREE.PointLight(color, intensity, dist, 1.6);
    pl.position.set(x, y, z);
    envGroup.add(pl);
    dynamicLights.push({ light: pl, base: intensity, phase: x * 0.4 + z * 0.3 });
  };
  addAccentLight(-28.0, 4.2, -16.0, 0xff3b52, 22, 20);
  addAccentLight(-3.0, 5.5, 2.0, 0xff9e44, 16, 22);
  addAccentLight(24.5, 6.2, 4.0, 0xffb652, 28, 28);

  // ---------------------------------------------------------------------------
  // 4. DARK SIEGE ENCAMPMENT & BREACH PORTAL
  // ---------------------------------------------------------------------------
  const spawnGroup = new THREE.Group();
  spawnGroup.position.set(-29.2, 0.1, -16.0);
  spawnGroup.rotation.y = Math.PI * 0.5;
  envGroup.add(spawnGroup);

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x222029,
    roughness: 0.38,
    metalness: 0.48,
  });

  for (const side of [-1, 1]) {
    const monolith = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 1.05, 5.6, 6),
      obsidianMat
    );
    monolith.position.set(side * 2.1, 2.8, 0);
    monolith.castShadow = true;
    spawnGroup.add(monolith);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.75, 5), darkIronMat);
    spike.position.set(side * 2.1, 6.3, 0);
    spike.castShadow = true;
    spawnGroup.add(spike);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.5, 6), darkIronMat);
    pole.position.set(side * 3.3, 2.25, 1.0);
    spawnGroup.add(pole);

    const bMesh = new THREE.Mesh(createBannerGeometry(1.15, 1.75), enemyBannerMat);
    bMesh.position.set(side * 3.3, 3.6, 1.0);
    bMesh.userData.phase = side * 1.3;
    spawnGroup.add(bMesh);
    banners.push(bMesh);
  }

  const spawnBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.0, 1.3), obsidianMat);
  spawnBeam.position.set(0, 5.2, 0);
  spawnBeam.castShadow = true;
  spawnGroup.add(spawnBeam);

  const portalCoreMat = new THREE.MeshStandardMaterial({
    color: 0x5c1028,
    emissive: 0xd92646,
    emissiveIntensity: 2.1,
    roughness: 0.22,
    metalness: 0.2,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
  const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24), portalCoreMat);
  portalCore.position.set(0, 2.55, 0);
  spawnGroup.add(portalCore);

  for (let s = -5.5; s <= 5.5; s += 0.9) {
    if (Math.abs(s) < 2.6) continue;
    const stake = new THREE.Mesh(new THREE.ConeGeometry(0.18, 2.5, 5), woodMat);
    stake.position.set(s, 1.1, 0.8);
    stake.rotation.x = 0.22;
    stake.castShadow = true;
    spawnGroup.add(stake);
  }

  // ---------------------------------------------------------------------------
  // 5. THE GRAND CITADEL CASTLE
  // ---------------------------------------------------------------------------
  const castle = new THREE.Group();
  castle.position.set(30.5, 0.55, 4.0);
  envGroup.add(castle);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.6, 15.5), darkStoneMat);
  plinth.position.set(0.6, 0.6, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  castle.add(plinth);

  const leftCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 5.2), stoneMat);
  leftCurtain.position.set(-4.6, 3.6, -4.6);
  leftCurtain.castShadow = true;
  leftCurtain.receiveShadow = true;
  castle.add(leftCurtain);

  const rightCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 5.2), stoneMat);
  rightCurtain.position.set(-4.6, 3.6, 4.6);
  rightCurtain.castShadow = true;
  rightCurtain.receiveShadow = true;
  castle.add(rightCurtain);

  const gateBridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 4.6), stoneMat);
  gateBridge.position.set(-4.6, 5.4, 0);
  gateBridge.castShadow = true;
  castle.add(gateBridge);

  const portcullisGroup = new THREE.Group();
  portcullisGroup.position.set(-5.35, 2.5, 0);
  for (let gz = -1.3; gz <= 1.31; gz += 0.44) {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.1, 0.08), darkIronMat);
    vBar.position.set(0, 0, gz);
    portcullisGroup.add(vBar);
  }
  for (let gy = -1.0; gy <= 1.0; gy += 0.65) {
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 2.9), darkIronMat);
    hBar.position.set(0, gy, 0);
    portcullisGroup.add(hBar);
  }
  castle.add(portcullisGroup);

  const gateVoid = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 3.4, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x0e0f14, roughness: 0.95 })
  );
  gateVoid.position.set(-4.3, 2.4, 0);
  castle.add(gateVoid);

  const northWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.0, 1.5), stoneMat);
  northWall.position.set(0.4, 3.5, -6.9);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  castle.add(northWall);

  const southWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.0, 1.5), stoneMat);
  southWall.position.set(0.4, 3.5, 6.9);
  southWall.castShadow = true;
  southWall.receiveShadow = true;
  castle.add(southWall);

  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.4, 15.0), stoneMat);
  rearWall.position.set(5.4, 3.7, 0);
  rearWall.castShadow = true;
  castle.add(rearWall);

  // Curtain wall crenellations (merlons)
  for (let mz = -6.2; mz <= 6.2; mz += 1.4) {
    if (Math.abs(mz) < 2.2) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.7), stoneMat);
    m.position.set(-5.0, 6.45, mz);
    m.castShadow = true;
    castle.add(m);
  }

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
      new THREE.CylinderGeometry(radius * 0.95, radius * 1.08, height, 14),
      stoneMat
    );
    shaft.position.y = height * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    tGroup.add(shaft);

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.15, radius * 0.98, 0.72, 14),
      darkStoneMat
    );
    crown.position.y = height + 0.1;
    crown.castShadow = true;
    tGroup.add(crown);

    const merlonCount = 8;
    for (let m = 0; m < merlonCount; m++) {
      const a = (m / merlonCount) * Math.PI * 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.35), stoneMat);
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
      new THREE.ConeGeometry(radius * 1.24, roofH, 14),
      slateRoofMat
    );
    roof.position.y = height + 0.55 + roofH * 0.5;
    roof.castShadow = true;
    tGroup.add(roof);

    const finial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.08, 1.55, 6),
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

  // SOARING CENTRAL ROYAL KEEP
  const keepBase = new THREE.Mesh(new THREE.BoxGeometry(5.8, 10.8, 6.6), stoneMat);
  keepBase.position.set(0.9, 6.4, 0);
  keepBase.castShadow = true;
  keepBase.receiveShadow = true;
  castle.add(keepBase);

  const keepUpper = new THREE.Mesh(new THREE.BoxGeometry(4.1, 4.6, 4.5), darkStoneMat);
  keepUpper.position.set(0.9, 13.6, 0);
  keepUpper.castShadow = true;
  castle.add(keepUpper);

  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 5.0, 4), slateRoofMat);
  keepRoof.position.set(0.9, 18.2, 0);
  keepRoof.rotation.y = Math.PI * 0.25;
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
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 6), flameMat);
    f.position.set(-5.7, 6.9, bz * 0.55);
    f.userData.phase = bz;
    castle.add(f);
    flameMeshes.push(f);
  }

  const castleFireGroup = new THREE.Group();
  castleFireGroup.visible = false;
  const dmgFlameMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
  const dmgSpots: Array<[number, number, number]> = [
    [-4.6, 6.8, -1.6],
    [-4.6, 6.8, 1.6],
    [-1.4, 11.6, 1.5],
    [0.9, 12.2, -2.0],
  ];
  for (const [fx, fy, fz] of dmgSpots) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.0, 6), dmgFlameMat);
    cone.position.set(fx, fy, fz);
    cone.userData.phase = fx + fz;
    castleFireGroup.add(cone);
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

    // Exclude moat channel, castle courtyard, road corridor, and inner free-build battlefield
    if (Math.abs(x - moatCenterXAt(z)) < 3.6) continue;
    if (x > 24.0 && x < 43.0 && z > -11.0 && z < 19.0) continue;
    if (distanceToMazeRoad(x, z) < 3.4) continue;
    // Keep playable free-build meadow wide open for placing towers anywhere!
    if (x > -28.5 && x < 21.5 && z > -19.5 && z < 19.5) continue;

    const y = terrainHeightAt(x, z);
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
    color: 0x563d2b,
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
    // Deep forest shadow at lower boughs -> sunlit highland pine green at crown!
    tint.setRGB(0.14 * shade, 0.27 * shade, 0.14 * shade);
    pT1.setColorAt(idx, tint);
    tint.setRGB(0.18 * shade, 0.33 * shade, 0.16 * shade);
    pT2.setColorAt(idx, tint);
    tint.setRGB(0.22 * shade, 0.39 * shade, 0.18 * shade);
    pT3.setColorAt(idx, tint);
    tint.setRGB(0.28 * shade, 0.46 * shade, 0.21 * shade);
    pT4.setColorAt(idx, tint);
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
      if (op.autumn) {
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

  // C. LUSH SCATTERED SHRUBS & RIVERBANK FERNS
  for (let i = 0; i < 190; i++) {
    const x = -54 + rand() * 108;
    const z = -44 + rand() * 88;
    if (distanceToMazeRoad(x, z) < 2.3) continue;
    if (Math.abs(x - moatCenterXAt(z)) < 2.2) continue;
    if (x > 25 && x < 41 && z > -10 && z < 18) continue;
    // Keep shrubs low & non-intrusive around outer fringes & riverbanks
    if (x > -26 && x < 19 && z > -17 && z < 17 && rand() < 0.7) continue;
    const y = terrainHeightAt(x, z);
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
  shrubPositions.forEach((sp, idx) => {
    dummy.position.set(sp.x, sp.y + 0.2, sp.z);
    dummy.rotation.set(0, sp.r, 0);
    dummy.scale.setScalar(sp.s);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(idx, dummy.matrix);
    const v = 0.78 + rand() * 0.35;
    tint.setRGB(0.24 * v, 0.41 * v, 0.18 * v);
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
    if (distanceToMazeRoad(x, z) < 2.8) continue;
    if (x > 25 && x < 41 && z > -9 && z < 17) continue;
    if (x > -27 && x < 20 && z > -18 && z < 18 && rand() < 0.85) continue;
    const y = terrainHeightAt(x, z);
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
    color: 0x76777a,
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
  // 7. AMBIENT DRIFTING SUN MOTES & BATTLE EMBERS
  // ---------------------------------------------------------------------------
  const moteCount = 90;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = -32 + rand() * 68;
    motePositions[i * 3 + 1] = 1.2 + rand() * 14;
    motePositions[i * 3 + 2] = -24 + rand() * 48;
    moteSeeds[i] = rand() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffd796,
    size: 0.38,
    map: textures.softGlow,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  envGroup.add(motes);

  // ---------------------------------------------------------------------------
  // ANIMATION UPDATE
  // ---------------------------------------------------------------------------
  const update = (elapsed: number, castleHpRatio: number) => {
    waterUniforms.uTime.value = elapsed;

    for (const b of banners) {
      const phase = (b.userData.phase as number) || 0;
      b.rotation.y = Math.sin(elapsed * 2.6 + phase) * 0.24;
      b.rotation.z = Math.cos(elapsed * 1.9 + phase) * 0.05;
    }

    for (const f of flameMeshes) {
      const phase = (f.userData.phase as number) || 0;
      const flick =
        0.86 + Math.sin(elapsed * 14 + phase) * 0.16 + Math.cos(elapsed * 23 + phase) * 0.08;
      f.scale.set(0.92 + (flick - 0.9) * 0.4, flick, 0.92 + (flick - 0.9) * 0.4);
    }

    for (const dl of dynamicLights) {
      dl.light.intensity =
        dl.base * (0.9 + Math.sin(elapsed * 11 + dl.phase) * 0.1 + Math.cos(elapsed * 19 + dl.phase) * 0.05);
    }

    // Gentle upward drift on ambient golden battle embers
    const mAttr = moteGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < moteCount; i++) {
      let y = mAttr.getY(i) + 0.014;
      if (y > 16) y = 1.0;
      const x = mAttr.getX(i) + Math.sin(elapsed * 0.7 + moteSeeds[i]) * 0.008;
      mAttr.setXYZ(i, x, y, mAttr.getZ(i));
    }
    mAttr.needsUpdate = true;

    portalCore.rotation.z = elapsed * 1.3;
    const pPulse = 0.94 + Math.sin(elapsed * 3.5) * 0.08;
    portalCore.scale.setScalar(pPulse);

    castleFireGroup.visible = castleHpRatio < 0.65;
    if (castleFireGroup.visible) {
      const intensity = Math.min(1.3, (0.65 - castleHpRatio) * 2.4 + 0.5);
      for (const child of castleFireGroup.children) {
        const ph = (child.userData.phase as number) || 0;
        const sc = (0.85 + Math.sin(elapsed * 12 + ph) * 0.2) * intensity;
        child.scale.set(sc * 0.85, sc, sc * 0.85);
      }
    }
  };

  return {
    terrainMesh,
    roadColliderMeshes,
    waterUniforms,
    banners,
    flameMeshes,
    portalCore,
    castleFireGroup,
    update,
  };
}
