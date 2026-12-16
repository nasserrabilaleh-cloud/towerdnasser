import * as THREE from 'three';
import { BUILD_PLOTS, MAZE_WAYPOINTS } from './data';
import { ProceduralTextureSet } from './textures';

export interface AnimatedEnvHandles {
  plotMeshes: Map<number, { group: THREE.Group; ring: THREE.Mesh; pad: THREE.Mesh }>;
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

function terrainHeightAt(x: number, z: number): number {
  // Keep playable battlefield valley relatively terraced and clear
  const moatDist = Math.abs(x - 23.2 - Math.sin(z * 0.09) * 1.1);
  if (moatDist < 2.2) {
    return -1.35 * Math.cos((moatDist / 2.2) * (Math.PI * 0.5));
  }

  // Flat courtyard for Grand Citadel on the east side
  if (x > 25.0 && x < 42.0 && z > -14 && z < 22) {
    return 0.55;
  }

  // Smooth playable inner valley
  const roadDist = distanceToMazeRoad(x, z);
  const inPlayBounds = x > -31 && x < 24 && z > -21 && z < 21;

  if (inPlayBounds) {
    if (roadDist < 1.85) return 0.02;
    const bank = Math.min(1, (roadDist - 1.85) / 2.2);
    const gentle =
      Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.18 +
      Math.sin(x * 0.31 + z * 0.27) * 0.06;
    return 0.04 + bank * (0.36 + gentle);
  }

  // Natural rolling hills and distant highland ridges around the valley perimeter
  const edgeX = Math.max(0, Math.abs(x - 3) - 31);
  const edgeZ = Math.max(0, Math.abs(z) - 21);
  const edgeDist = Math.hypot(edgeX, edgeZ);
  const ridge =
    Math.pow(Math.min(edgeDist / 26, 1.35), 1.45) * 14.0 +
    Math.sin(x * 0.085) * Math.cos(z * 0.09) * 2.4 +
    Math.sin(x * 0.19 - z * 0.15) * 1.1;

  return 0.35 + Math.max(0, ridge);
}

function createBannerGeometry(w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 8, 4);
  geo.translate(w * 0.5, 0, 0);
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
  const roadColliderMeshes: THREE.Mesh[] = [];
  const plotMeshes = new Map<
    number,
    { group: THREE.Group; ring: THREE.Mesh; pad: THREE.Mesh }
  >();

  // Shared PBR materials
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x9b968d,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.12,
    roughness: 0.88,
    metalness: 0.04,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c5b5a,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.14,
    roughness: 0.9,
    metalness: 0.06,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c573a,
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.08,
    roughness: 0.82,
    metalness: 0.05,
  });

  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x2c3038,
    roughness: 0.38,
    metalness: 0.85,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd8a84b,
    roughness: 0.24,
    metalness: 0.9,
  });

  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: 0x303b4d,
    map: textures.roofSlateColor,
    roughness: 0.65,
    metalness: 0.18,
  });

  const royalCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0x9b1f27,
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const enemyBannerMat = new THREE.MeshStandardMaterial({
    color: 0x2a1420,
    roughness: 0.78,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffa63b,
  });

  // ---------------------------------------------------------------------------
  // 1. EXTENDED ROLLING HIGHLAND TERRAIN
  // ---------------------------------------------------------------------------
  const terrainW = 175;
  const terrainD = 145;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, 130, 110);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(0x526b3e);
  const cDirt = new THREE.Color(0x5a5040);
  const cRock = new THREE.Color(0x616266);
  const cBank = new THREE.Color(0x3e4b34);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = terrainHeightAt(x, z);
    posAttr.setY(i, h);

    if (h < -0.25) {
      tmpColor.copy(cDirt).multiplyScalar(0.68);
    } else if (h > 4.2) {
      const t = Math.min(1, (h - 4.2) / 6.0);
      tmpColor.copy(cGrass).lerp(cRock, t);
    } else if (distanceToMazeRoad(x, z) < 2.2) {
      tmpColor.copy(cDirt);
    } else {
      const n = (Math.sin(x * 0.17) * Math.cos(z * 0.17) + 1) * 0.5;
      tmpColor.copy(cGrass).lerp(cBank, n * 0.45);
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
    bumpScale: 0.08,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  envGroup.add(terrainMesh);

  // ---------------------------------------------------------------------------
  // 2. SHIMMERING CASTLE MOAT / VALLEY RIVER (PBR onBeforeCompile wave shimmer)
  // ---------------------------------------------------------------------------
  const waterUniforms = { uTime: { value: 0 } };
  const waterGeo = new THREE.PlaneGeometry(5.6, 130, 14, 90);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const vz = wPos.getZ(i);
    const vx = wPos.getX(i);
    wPos.setX(i, vx + 23.2 + Math.sin(vz * 0.09) * 1.1);
  }
  waterGeo.computeVertexNormals();

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1e4a5e,
    roughness: 0.14,
    metalness: 0.65,
    transparent: true,
    opacity: 0.9,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y += sin(position.z * 0.65 + uTime * 2.2) * 0.045 + cos(position.x * 1.4 - uTime * 1.7) * 0.03;`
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
    color: 0xb2aa9d,
    map: textures.cobbleColor,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.11,
    roughness: 0.85,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x736f67,
    map: textures.stoneColor,
    roughness: 0.9,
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

    // Last segment crosses the moat as a timber drawbridge!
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

      // Low carved stone maze curbs / dwarf walls framing each road channel
      const curbGeo = new THREE.BoxGeometry(0.32, 0.42, Math.max(0.5, len - 1.2));
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        const nx = Math.cos(angle) * (roadWidth * 0.54) * side;
        const nz = -Math.sin(angle) * (roadWidth * 0.54) * side;
        curb.position.set(midX + nx, 0.24, midZ + nz);
        curb.rotation.y = angle;
        curb.castShadow = true;
        curb.receiveShadow = true;
        envGroup.add(curb);
      }
    } else {
      // Approach cobbles west of moat + grand Timber Drawbridge spanning the moat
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

      // Stone bridge piers & timber railings with iron chains
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.65, len + 0.4),
          woodMat
        );
        rail.position.set(midX, 0.62, midZ + side * (roadWidth * 0.54));
        rail.rotation.y = angle;
        rail.castShadow = true;
        envGroup.add(rail);

        for (let p = -3.2; p <= 3.2; p += 3.2) {
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.38, 1.15, 0.38),
            stoneMat
          );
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
      new THREE.ConeGeometry(0.22 * scale, 0.56 * scale, 6),
      flameMat
    );
    flame.position.y = 2.15 * scale;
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

    // Battlement merlons atop the archway
    for (let m = -1.8; m <= 1.81; m += 0.9) {
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 1.2), darkStoneMat);
      merlon.position.set(m, 4.48, 0);
      merlon.castShadow = true;
      arch.add(merlon);
    }

    // Iron hanging lantern / flame on each pillar
    for (const s of [-1, 1]) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 6), flameMat);
      flame.position.set(s * 1.75, 4.45, 0.45);
      flame.userData.phase = Math.random() * Math.PI * 2;
      arch.add(flame);
      flameMeshes.push(flame);
    }

    envGroup.add(arch);
  };

  // Place 4 dramatic stone archways across key maze choke points
  addStoneArchway(-19, -10.0, 0);
  addStoneArchway(-13, 0.0, 0);
  addStoneArchway(-3, 2.0, 0);
  addStoneArchway(7, -1.5, 0);
  addStoneArchway(16, -3.5, 0);

  // Decorative Maze Battlement Wall Segments separating lanes for true 3D labyrinth feel
  const wallRuns: Array<[number, number, number, number]> = [
    [-16.0, -11.5, 0.7, 3.6],
    [-8.0, -10.8, 0.7, 2.2],
    [-8.0, 1.5, 0.7, 2.0],
    [2.0, -10.4, 0.7, 2.0],
    [2.0, 2.0, 0.7, 2.0],
    [11.4, -10.2, 0.7, 2.0],
    [11.4, 4.0, 0.7, 2.0],
  ];
  for (const [wx, wz, ww, wd] of wallRuns) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.45, wd), darkStoneMat);
    wall.position.set(wx, 0.85, wz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    envGroup.add(wall);
    // Wall cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.16, 0.2, wd + 0.16), stoneMat);
    cap.position.set(wx, 1.65, wz);
    cap.castShadow = true;
    envGroup.add(cap);
  }

  // Strategic torches illuminating the maze corners
  const torchSpots: Array<[number, number]> = [
    [-21.5, -14.0],
    [-23.2, -2.0],
    [-15.2, 9.0],
    [-5.2, -10.0],
    [4.8, 10.8],
    [9.2, -9.0],
    [18.2, 2.0],
    [18.2, 6.2],
  ];
  for (const [tx, tz] of torchSpots) {
    addTorchPost(tx, terrainHeightAt(tx, tz), tz, 0.95);
  }

  // ---------------------------------------------------------------------------
  // 4. DARK SIEGE ENCAMPMENT & BREACH PORTAL (Spawn at [-28, -16])
  // ---------------------------------------------------------------------------
  const spawnGroup = new THREE.Group();
  spawnGroup.position.set(-29.2, 0.1, -16.0);
  spawnGroup.rotation.y = Math.PI * 0.5;
  envGroup.add(spawnGroup);

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x222029,
    roughness: 0.42,
    metalness: 0.45,
  });

  for (const side of [-1, 1]) {
    const monolith = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 1.05, 5.4, 6),
      obsidianMat
    );
    monolith.position.set(side * 2.1, 2.7, 0);
    monolith.castShadow = true;
    spawnGroup.add(monolith);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.7, 5), darkIronMat);
    spike.position.set(side * 2.1, 6.1, 0);
    spike.castShadow = true;
    spawnGroup.add(spike);

    // Dark war banner
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.5, 6), darkIronMat);
    pole.position.set(side * 3.3, 2.25, 1.0);
    spawnGroup.add(pole);

    const bMesh = new THREE.Mesh(createBannerGeometry(1.1, 1.7), enemyBannerMat);
    bMesh.position.set(side * 3.3, 3.6, 1.0);
    bMesh.userData.phase = side * 1.3;
    spawnGroup.add(bMesh);
    banners.push(bMesh);
  }

  const spawnBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.0, 1.3), obsidianMat);
  spawnBeam.position.set(0, 5.1, 0);
  spawnBeam.castShadow = true;
  spawnGroup.add(spawnBeam);

  // Glowing dark crimson-violet breach portal vortex
  const portalCoreMat = new THREE.MeshStandardMaterial({
    color: 0x5c1028,
    emissive: 0xc92a48,
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.2,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.85, 24), portalCoreMat);
  portalCore.position.set(0, 2.5, 0);
  spawnGroup.add(portalCore);

  // Spiked war palisades flanking the breach gate
  for (let s = -5.5; s <= 5.5; s += 0.9) {
    if (Math.abs(s) < 2.6) continue;
    const stake = new THREE.Mesh(new THREE.ConeGeometry(0.18, 2.5, 5), woodMat);
    stake.position.set(s, 1.1, 0.8);
    stake.rotation.x = 0.22;
    stake.castShadow = true;
    spawnGroup.add(stake);
  }

  // ---------------------------------------------------------------------------
  // 5. THE GRAND CITADEL CASTLE (East Fortress at x = 26..38, z = 4)
  // ---------------------------------------------------------------------------
  const castle = new THREE.Group();
  castle.position.set(30.5, 0.55, 4.0);
  envGroup.add(castle);

  // Massive terraced stone citadel plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.6, 15.5), darkStoneMat);
  plinth.position.set(0.6, 0.6, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  castle.add(plinth);

  // Front Curtain Wall (split for the grand arched gatehouse)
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

  // Gatehouse upper bridge & battlements
  const gateBridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 4.6), stoneMat);
  gateBridge.position.set(-4.6, 5.4, 0);
  gateBridge.castShadow = true;
  castle.add(gateBridge);

  // Iron Portcullis Grille inside the grand gate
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

  // Dark recessed gate tunnel
  const gateVoid = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 3.4, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x0e0f14, roughness: 0.95 })
  );
  gateVoid.position.set(-4.3, 2.4, 0);
  castle.add(gateVoid);

  // Side & Rear Curtain Walls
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

  // Helper to construct detailed cylindrical crenellated castle turrets with conical slate roofs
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
      new THREE.CylinderGeometry(radius * 0.95, radius * 1.08, height, 12),
      stoneMat
    );
    shaft.position.y = height * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    tGroup.add(shaft);

    // Corbelled crown ring
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.15, radius * 0.98, 0.7, 12),
      darkStoneMat
    );
    crown.position.y = height + 0.1;
    crown.castShadow = true;
    tGroup.add(crown);

    // Merlons around turret parapet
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

    // Steep conical medieval slate roof
    const roofH = radius * 2.15;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 1.24, roofH, 12),
      slateRoofMat
    );
    roof.position.y = height + 0.55 + roofH * 0.5;
    roof.castShadow = true;
    tGroup.add(roof);

    // Gilded finial spire
    const finial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.08, 1.5, 6),
      goldTrimMat
    );
    finial.position.y = height + 0.55 + roofH + 0.65;
    tGroup.add(finial);

    if (hasBanner) {
      const bMesh = new THREE.Mesh(createBannerGeometry(1.5, 0.72), royalCrimsonMat);
      bMesh.position.set(0, height + 0.55 + roofH + 1.0, 0);
      bMesh.userData.phase = tx * 0.3 + tz * 0.2;
      tGroup.add(bMesh);
      banners.push(bMesh);
    }

    castle.add(tGroup);
  };

  // Twin Gatehouse Towers (framing the drawbridge)
  addCastleTurret(-4.8, -2.55, 1.45, 7.6, true);
  addCastleTurret(-4.8, 2.55, 1.45, 7.6, true);

  // Four Outer Bastion Corner Towers
  addCastleTurret(-4.6, -7.2, 1.65, 6.8, false);
  addCastleTurret(-4.6, 7.2, 1.65, 6.8, false);
  addCastleTurret(5.4, -7.2, 1.75, 7.8, true);
  addCastleTurret(5.4, 7.2, 1.75, 7.8, true);

  // SOARING CENTRAL ROYAL KEEP
  const keepBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 10.6, 6.4), stoneMat);
  keepBase.position.set(0.9, 6.3, 0);
  keepBase.castShadow = true;
  keepBase.receiveShadow = true;
  castle.add(keepBase);

  // Upper Citadel Donjon Spire
  const keepUpper = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.4, 4.4), darkStoneMat);
  keepUpper.position.set(0.9, 13.4, 0);
  keepUpper.castShadow = true;
  castle.add(keepUpper);

  // Pitched Royal Pyramid Roof
  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.8, 4), slateRoofMat);
  keepRoof.position.set(0.9, 17.8, 0);
  keepRoof.rotation.y = Math.PI * 0.25;
  keepRoof.castShadow = true;
  castle.add(keepRoof);

  // Golden Crown Spire & Royal Standard atop the Keep
  const grandPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), goldTrimMat);
  grandPole.position.set(0.9, 21.4, 0);
  castle.add(grandPole);

  const royalStandard = new THREE.Mesh(createBannerGeometry(2.6, 1.25), royalCrimsonMat);
  royalStandard.position.set(0.9, 22.1, 0);
  royalStandard.userData.phase = 0.5;
  castle.add(royalStandard);
  banners.push(royalStandard);

  // Warm Glowing Stained-Glass Rose Window facing the battlefield!
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xffa838,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.16, 8, 20), goldTrimMat);
  roseRing.position.set(-1.92, 8.6, 0);
  roseRing.rotation.y = Math.PI * 0.5;
  castle.add(roseRing);

  const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(1.05, 16), windowGlowMat);
  roseGlass.position.set(-1.95, 8.6, 0);
  roseGlass.rotation.y = -Math.PI * 0.5;
  castle.add(roseGlass);

  // Tall gothic lit windows on keep
  for (const wz of [-1.7, 1.7]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 1.75), windowGlowMat);
    win.position.set(-1.93, 5.8, wz);
    win.rotation.y = -Math.PI * 0.5;
    castle.add(win);
  }

  // Parapet Braziers atop the Gatehouse
  for (const bz of [-2.55, 2.55]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 6), flameMat);
    f.position.set(-5.7, 6.9, bz * 0.55);
    f.userData.phase = bz;
    castle.add(f);
    flameMeshes.push(f);
  }

  // Reactive Castle Damage Fire Group (becomes visible if castle takes heavy damage)
  const castleFireGroup = new THREE.Group();
  castleFireGroup.visible = false;
  const dmgFlameMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
  const dmgSpots: Array<[number, number, number]> = [
    [-4.6, 6.8, -1.6],
    [-4.6, 6.8, 1.6],
    [-1.4, 11.4, 1.5],
    [0.9, 12.0, -2.0],
  ];
  for (const [fx, fy, fz] of dmgSpots) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.9, 6), dmgFlameMat);
    cone.position.set(fx, fy, fz);
    cone.userData.phase = fx + fz;
    castleFireGroup.add(cone);
  }
  castle.add(castleFireGroup);

  // ---------------------------------------------------------------------------
  // 6. 26 TACTICAL ELEVATED BASTION BUILD PLOTS
  // ---------------------------------------------------------------------------
  const plotBaseMat = new THREE.MeshStandardMaterial({
    color: 0x87837a,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    roughness: 0.84,
    metalness: 0.08,
  });

  const plotRingGeo = new THREE.RingGeometry(1.18, 1.38, 8);
  plotRingGeo.rotateX(-Math.PI / 2);

  for (const plot of BUILD_PLOTS) {
    const pGroup = new THREE.Group();
    const groundY = Math.max(0.18, terrainHeightAt(plot.x, plot.z));
    pGroup.position.set(plot.x, groundY, plot.z);

    // Octagonal stone bastion foundation
    const plinthMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.65, 0.42, 8),
      plotBaseMat
    );
    plinthMesh.position.y = 0.14;
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    plinthMesh.userData = { plotId: plot.id, isPlot: true };
    pGroup.add(plinthMesh);

    // Subtle brass inlaid build-slot ring
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xc99c4c,
      emissive: 0x3b2c10,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const ring = new THREE.Mesh(plotRingGeo, ringMat);
    ring.position.y = 0.37;
    ring.rotation.y = Math.PI / 8;
    pGroup.add(ring);

    // Four small corner stone studs
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const stud = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), darkStoneMat);
      stud.position.set(Math.cos(a) * 1.25, 0.38, Math.sin(a) * 1.25);
      pGroup.add(stud);
    }

    envGroup.add(pGroup);
    plotMeshes.set(plot.id, { group: pGroup, ring, pad: plinthMesh });
  }

  // ---------------------------------------------------------------------------
  // 7. INSTANCED HIGHLAND PINE FORESTS & WEATHERED BOULDERS (Zero Void Edge!)
  // ---------------------------------------------------------------------------
  const treePositions: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const rockPositions: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; r: number }> = [];

  let seed = 9871;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 420; i++) {
    const x = -72 + rand() * 144;
    const z = -60 + rand() * 120;

    // Exclude river channel, castle footprint, maze road, and build plots
    if (Math.abs(x - 23.2 - Math.sin(z * 0.09) * 1.1) < 3.6) continue;
    if (x > 24.0 && x < 42.5 && z > -10.5 && z < 18.5) continue;
    if (distanceToMazeRoad(x, z) < 3.3) continue;
    let nearPlot = false;
    for (const p of BUILD_PLOTS) {
      if (Math.hypot(x - p.x, z - p.z) < 2.8) {
        nearPlot = true;
        break;
      }
    }
    if (nearPlot) continue;

    // Keep immediate central playable corridor uncluttered so towers stay clearly visible
    if (x > -27 && x < 21 && z > -17 && z < 16 && rand() < 0.72) continue;

    const y = terrainHeightAt(x, z);
    treePositions.push({
      x,
      y: y - 0.1,
      z,
      s: 0.78 + rand() * 0.65,
      r: rand() * Math.PI * 2,
    });
  }

  // Multi-tier conifer trees via 3 InstancedMeshes (trunk + lower boughs + upper crown)
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1.6, 6);
  trunkGeo.translate(0, 0.8, 0);
  const foliageLowGeo = new THREE.ConeGeometry(1.35, 2.5, 7);
  foliageLowGeo.translate(0, 2.35, 0);
  const foliageHighGeo = new THREE.ConeGeometry(0.95, 2.2, 7);
  foliageHighGeo.translate(0, 3.85, 0);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3525, roughness: 0.94 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x355332, roughness: 0.88 });

  const count = treePositions.length;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const lowInst = new THREE.InstancedMesh(foliageLowGeo, pineMat, count);
  const highInst = new THREE.InstancedMesh(foliageHighGeo, pineMat, count);
  trunkInst.castShadow = true;
  lowInst.castShadow = true;
  highInst.castShadow = true;
  lowInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y, tp.z);
    dummy.rotation.set(0, tp.r, 0);
    dummy.scale.setScalar(tp.s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    lowInst.setMatrixAt(idx, dummy.matrix);
    highInst.setMatrixAt(idx, dummy.matrix);

    const shade = 0.78 + rand() * 0.36;
    tint.setRGB(0.22 * shade, 0.36 * shade, 0.2 * shade);
    lowInst.setColorAt(idx, tint);
    tint.setRGB(0.25 * shade, 0.42 * shade, 0.23 * shade);
    highInst.setColorAt(idx, tint);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  lowInst.instanceMatrix.needsUpdate = true;
  highInst.instanceMatrix.needsUpdate = true;
  if (lowInst.instanceColor) lowInst.instanceColor.needsUpdate = true;
  if (highInst.instanceColor) highInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  lowInst.computeBoundingSphere();
  highInst.computeBoundingSphere();
  envGroup.add(trunkInst, lowInst, highInst);

  // Weathered Boulders scattered on hills and riverbanks
  for (let i = 0; i < 95; i++) {
    const x = -65 + rand() * 130;
    const z = -52 + rand() * 104;
    if (distanceToMazeRoad(x, z) < 2.8) continue;
    if (x > 25 && x < 40 && z > -9 && z < 17) continue;
    let nearPlot = false;
    for (const p of BUILD_PLOTS) {
      if (Math.hypot(x - p.x, z - p.z) < 2.5) {
        nearPlot = true;
        break;
      }
    }
    if (nearPlot) continue;
    const y = terrainHeightAt(x, z);
    rockPositions.push({
      x,
      y: y - 0.12,
      z,
      sx: 0.55 + rand() * 1.15,
      sy: 0.4 + rand() * 0.75,
      sz: 0.55 + rand() * 1.1,
      r: rand() * Math.PI * 2,
    });
  }

  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x727375,
    roughness: 0.92,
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
    const v = 0.75 + rand() * 0.35;
    tint.setRGB(0.55 * v, 0.54 * v, 0.52 * v);
    rockInst.setColorAt(idx, tint);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  envGroup.add(rockInst);

  // ---------------------------------------------------------------------------
  // ANIMATION UPDATE (Water ripples, fluttering royal banners, flickering torches)
  // ---------------------------------------------------------------------------
  const update = (elapsed: number, castleHpRatio: number) => {
    waterUniforms.uTime.value = elapsed;

    for (const b of banners) {
      const phase = (b.userData.phase as number) || 0;
      b.rotation.y = Math.sin(elapsed * 2.6 + phase) * 0.22;
      b.rotation.z = Math.cos(elapsed * 1.9 + phase) * 0.05;
    }

    for (const f of flameMeshes) {
      const phase = (f.userData.phase as number) || 0;
      const flick = 0.86 + Math.sin(elapsed * 14 + phase) * 0.16 + Math.cos(elapsed * 23 + phase) * 0.08;
      f.scale.set(0.92 + (flick - 0.9) * 0.4, flick, 0.92 + (flick - 0.9) * 0.4);
    }

    portalCore.rotation.z = elapsed * 1.3;
    const pPulse = 0.94 + Math.sin(elapsed * 3.5) * 0.08;
    portalCore.scale.setScalar(pPulse);

    // Show battle flames on castle battlements if lives drop below 60%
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
    plotMeshes,
    roadColliderMeshes,
    waterUniforms,
    banners,
    flameMeshes,
    portalCore,
    castleFireGroup,
    update,
  };
}
