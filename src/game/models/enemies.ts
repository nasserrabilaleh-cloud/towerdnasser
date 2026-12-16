import * as THREE from 'three';
import { EnemyType, TrapType } from '../types';
import { ProceduralTextureSet } from '../textures';

export interface EnemyModelRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  statusRing: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  setHitFlash: (amount: number) => void;
  animateWalk: (elapsed: number, speedFactor: number, hitRecoil: number) => void;
}

/** Creates a realistic scalloped bat-like dragon wing membrane geometry (inner or outer section). */
function createInnerWingMembraneGeo(side: -1 | 1, length: number, chord: number): THREE.ShapeGeometry {
  const s = side;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.08);
  shape.lineTo(s * length, 0.24);
  shape.lineTo(s * length * 0.92, -chord * 0.92);
  // Scalloped concave trailing edge between wing elbow and flank
  shape.quadraticCurveTo(s * length * 0.48, -chord * 0.62, 0, -chord * 0.85);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 8);
  // Lay flat in XZ plane (X = span, Z = chord)
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createOuterWingMembraneGeo(side: -1 | 1, length: number, chord: number): THREE.ShapeGeometry {
  const s = side;
  const shape = new THREE.Shape();
  // Starts at wrist/carpal joint (0, 0.24)
  shape.moveTo(0, 0.24);
  // Leading finger tip (longest)
  shape.lineTo(s * length * 1.15, 0.34);
  // Scallop 1 -> second finger tip
  shape.quadraticCurveTo(s * length * 0.95, -chord * 0.14, s * length * 0.88, -chord * 0.56);
  // Scallop 2 -> third finger tip
  shape.quadraticCurveTo(s * length * 0.6, -chord * 0.48, s * length * 0.44, -chord * 0.96);
  // Scallop 3 -> meets inner trailing edge
  shape.quadraticCurveTo(s * length * 0.2, -chord * 0.72, -s * 0.08, -chord * 0.92);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 8);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Creates an authentic curved medieval kite shield extruded geometry. */
function createKiteShieldGeo(width: number, height: number): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, height * 0.35);
  shape.quadraticCurveTo(0, height * 0.52, hw, height * 0.35);
  shape.quadraticCurveTo(hw * 0.96, -height * 0.08, 0, -height * 0.52);
  shape.quadraticCurveTo(-hw * 0.96, -height * 0.08, -hw, height * 0.35);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
}

export function buildEnemyModel(
  type: EnemyType,
  textures: ProceduralTextureSet
): EnemyModelRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hitMeshes: THREE.Mesh[] = [];
  const register = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hitMeshes.push(mesh);
    return mesh;
  };

  // Contact shadow disc grounded at Y=0.04
  const shadowSize =
    type === 'dragon' ? 4.4 : type === 'wyvern' ? 3.2 : type === 'ram' ? 2.8 : type === 'cavalier' ? 1.9 : 1.3;
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: type === 'dragon' || type === 'wyvern' ? 0.36 : 0.68,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.04;
  root.add(shadowMesh);

  // Subtle grounded tactical status ring (frost / burn / poison)
  const statusRingMat = new THREE.MeshBasicMaterial({
    color: 0x62e2ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const statusRing = new THREE.Mesh(
    new THREE.RingGeometry(shadowSize * 0.42, shadowSize * 0.54, 20),
    statusRingMat
  );
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.06;
  root.add(statusRing);

  // Per-enemy realistic PBR materials (never shared globally so hit-flash stays isolated)
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xb4bcc5,
    map: textures.steelColor,
    bumpMap: textures.steelBump,
    bumpScale: 0.08,
    roughness: 0.32,
    metalness: 0.86,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x454a52,
    map: textures.steelColor,
    bumpMap: textures.steelBump,
    bumpScale: 0.09,
    roughness: 0.44,
    metalness: 0.82,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x917246,
    roughness: 0.36,
    metalness: 0.8,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x4b3322,
    roughness: 0.9,
    metalness: 0.04,
  });
  const darkLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x2b1f18,
    roughness: 0.88,
    metalness: 0.06,
  });
  const crimsonClothMat = new THREE.MeshStandardMaterial({
    color: 0x6e1a1f,
    roughness: 0.92,
    metalness: 0.0,
  });
  const charcoalClothMat = new THREE.MeshStandardMaterial({
    color: 0x23262c,
    roughness: 0.94,
    metalness: 0.0,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xba967b,
    roughness: 0.84,
    metalness: 0.0,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x704e32,
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.02,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xc2b69e,
    roughness: 0.62,
    metalness: 0.06,
  });

  // Animation rig handles
  let leftLeg: THREE.Object3D | null = null;
  let rightLeg: THREE.Object3D | null = null;
  let backLeftLeg: THREE.Object3D | null = null;
  let backRightLeg: THREE.Object3D | null = null;
  let weaponArm: THREE.Object3D | null = null;
  let shieldArm: THREE.Object3D | null = null;
  const wheels: THREE.Object3D[] = [];
  const propellers: THREE.Object3D[] = [];

  // Dragon / Wyvern / Harpy multi-stage articulation handles
  let leftInnerWing: THREE.Object3D | null = null;
  let rightInnerWing: THREE.Object3D | null = null;
  let leftOuterWing: THREE.Object3D | null = null;
  let rightOuterWing: THREE.Object3D | null = null;
  let dragonNeck: THREE.Object3D | null = null;
  let dragonHead: THREE.Object3D | null = null;
  let dragonJaw: THREE.Object3D | null = null;
  const tailSegments: THREE.Object3D[] = [];

  let hpBarY = 2.05;

  // =========================================================================
  // 1. IRON MARAUDER (Footman: Kettle Helm, Gambeson/Brigandine, Bossed Shield, Bearded Axe)
  // =========================================================================
  if (type === 'peasant') {
    const makeBootedLeg = (x: number) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0.56, 0);
      const thigh = register(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.3, 8), charcoalClothMat));
      thigh.position.y = -0.14;
      const boot = register(new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.068, 0.28, 8), darkLeatherMat));
      boot.position.y = -0.4;
      const foot = register(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.22), darkLeatherMat));
      foot.position.set(0, -0.52, 0.04);
      lg.add(thigh, boot, foot);
      bodyGroup.add(lg);
      return lg;
    };
    leftLeg = makeBootedLeg(-0.13);
    rightLeg = makeBootedLeg(0.13);

    // Tapered gambeson + brigandine cuirass
    const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.56, 10), leatherMat));
    torso.scale.set(1.1, 1, 0.72);
    torso.position.y = 0.85;
    bodyGroup.add(torso);

    const chestPlate = register(new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.215, 0.38, 10), darkIronMat));
    chestPlate.scale.set(1.08, 1, 0.74);
    chestPlate.position.y = 0.91;
    bodyGroup.add(chestPlate);

    const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.225, 0.09, 10), darkLeatherMat));
    belt.scale.set(1.08, 1, 0.76);
    belt.position.y = 0.62;
    bodyGroup.add(belt);

    // Rounded iron shoulder spaulders
    for (const sx of [-0.29, 0.29]) {
      const pauldron = register(
        new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.65), darkIronMat)
      );
      pauldron.position.set(sx, 1.07, 0);
      bodyGroup.add(pauldron);
    }

    // Neck + weathered head + authentic medieval kettle helm
    const head = register(new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), skinMat));
    head.position.y = 1.28;
    bodyGroup.add(head);

    const helmDome = register(
      new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), darkIronMat)
    );
    helmDome.position.y = 1.32;
    bodyGroup.add(helmDome);

    const helmBrim = register(new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.1, 12, 1, true), darkIronMat));
    helmBrim.position.y = 1.33;
    bodyGroup.add(helmBrim);

    // Left shield arm with round timber shield + iron rim & boss
    shieldArm = new THREE.Group();
    shieldArm.position.set(-0.31, 0.98, 0.04);
    const lArm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.42, 7), leatherMat));
    lArm.position.set(0, -0.16, 0.08);
    lArm.rotation.x = 0.45;
    const shieldWood = register(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.055, 12), woodMat));
    shieldWood.rotation.z = Math.PI * 0.5;
    shieldWood.rotation.y = 0.22;
    shieldWood.position.set(-0.08, -0.18, 0.2);
    const shieldRim = register(new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.028, 6, 14), darkIronMat));
    shieldRim.rotation.y = Math.PI * 0.5 + 0.22;
    shieldRim.position.copy(shieldWood.position);
    const shieldBoss = register(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), steelMat));
    shieldBoss.position.set(-0.12, -0.18, 0.2);
    shieldArm.add(lArm, shieldWood, shieldRim, shieldBoss);
    bodyGroup.add(shieldArm);

    // Right axe arm with bearded medieval axe
    weaponArm = new THREE.Group();
    weaponArm.position.set(0.31, 0.98, 0.04);
    const rArm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.42, 7), leatherMat));
    rArm.position.set(0, -0.16, 0.08);
    rArm.rotation.x = 0.52;
    const axeShaft = register(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.78, 6), woodMat));
    axeShaft.rotation.x = Math.PI * 0.38;
    axeShaft.position.set(0.02, -0.16, 0.34);
    const axeHead = register(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.2), steelMat));
    axeHead.position.set(0.02, -0.02, 0.64);
    axeHead.rotation.x = 0.3;
    weaponArm.add(rArm, axeShaft, axeHead);
    bodyGroup.add(weaponArm);
    hpBarY = 1.98;
  }

  // =========================================================================
  // 2. SHADOW RAIDER (Agile Dark-Leather Skirmisher, Hooded Cowl, Twin Curved Blades)
  // =========================================================================
  else if (type === 'raider') {
    const makeAgileLeg = (x: number) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0.56, 0);
      const leg = register(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.058, 0.52, 8), darkLeatherMat));
      leg.position.y = -0.26;
      lg.add(leg);
      bodyGroup.add(lg);
      return lg;
    };
    leftLeg = makeAgileLeg(-0.12);
    rightLeg = makeAgileLeg(0.12);

    // Forward-leaning agile torso + weathered hooded cape
    const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.56, 9), darkLeatherMat));
    torso.scale.set(1.06, 1, 0.72);
    torso.position.set(0, 0.84, 0.04);
    torso.rotation.x = 0.18;
    bodyGroup.add(torso);

    const cloak = register(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.86, 9, 1, true), charcoalClothMat));
    cloak.position.set(0, 0.74, -0.08);
    cloak.rotation.x = 0.2;
    bodyGroup.add(cloak);

    const scarf = register(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.045, 6, 10), crimsonClothMat));
    scarf.rotation.x = Math.PI * 0.5 + 0.12;
    scarf.position.set(0, 1.12, 0.06);
    bodyGroup.add(scarf);

    const hood = register(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 8), charcoalClothMat));
    hood.position.set(0, 1.34, 0.02);
    hood.rotation.x = -0.28;
    bodyGroup.add(hood);

    const mask = register(new THREE.Mesh(new THREE.SphereGeometry(0.135, 8, 8), darkLeatherMat));
    mask.position.set(0, 1.24, 0.08);
    bodyGroup.add(mask);

    // Twin curved steel daggers
    const buildBladeArm = (side: -1 | 1) => {
      const ag = new THREE.Group();
      ag.position.set(side * 0.27, 0.96, 0.08);
      const arm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.4, 7), darkLeatherMat));
      arm.rotation.x = 0.65;
      arm.position.set(0, -0.14, 0.12);
      const blade = register(new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.52, 4), steelMat));
      blade.scale.set(0.35, 1, 1.1);
      blade.rotation.x = Math.PI * 0.48;
      blade.position.set(0, -0.22, 0.42);
      ag.add(arm, blade);
      bodyGroup.add(ag);
      return ag;
    };
    shieldArm = buildBladeArm(-1);
    weaponArm = buildBladeArm(1);
    hpBarY = 1.98;
  }

  // =========================================================================
  // 3. IRONCLAD KNIGHT (Forged Steel Plate, Visored Great-Helm, Kite Shield, Longsword)
  // =========================================================================
  else if (type === 'knight') {
    const makePlatedLeg = (x: number) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0.62, 0);
      const cuisse = register(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.086, 0.3, 8), steelMat));
      cuisse.position.y = -0.14;
      const knee = register(new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), steelMat));
      knee.position.set(0, -0.29, 0.03);
      const greave = register(new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.072, 0.3, 8), steelMat));
      greave.position.y = -0.45;
      const sabaton = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), darkIronMat));
      sabaton.position.set(0, -0.58, 0.05);
      lg.add(cuisse, knee, greave, sabaton);
      bodyGroup.add(lg);
      return lg;
    };
    leftLeg = makePlatedLeg(-0.16);
    rightLeg = makePlatedLeg(0.16);

    // Sculpted forged steel breastplate + faulds skirt
    const cuirass = register(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.62, 10), steelMat));
    cuirass.scale.set(1.16, 1, 0.78);
    cuirass.position.y = 0.94;
    bodyGroup.add(cuirass);

    const faulds = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.26, 10), darkIronMat));
    faulds.scale.set(1.1, 1, 0.8);
    faulds.position.y = 0.62;
    bodyGroup.add(faulds);

    // Weathered heraldic crimson tabard front & back
    const tabard = register(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.44), crimsonClothMat));
    tabard.position.y = 0.82;
    bodyGroup.add(tabard);

    // Layered Steel Pauldrons with bronze trim
    for (const sx of [-0.36, 0.36]) {
      const pTop = register(
        new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), steelMat)
      );
      pTop.position.set(sx, 1.16, 0);
      const pTrim = register(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 5, 10), bronzeMat));
      pTrim.rotation.x = Math.PI * 0.5;
      pTrim.position.set(sx, 1.13, 0);
      bodyGroup.add(pTop, pTrim);
    }

    // Visored Great-Helm / Armet + dark visor slit + subtle horsehair crest
    const gorget = register(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 10), steelMat));
    gorget.position.y = 1.28;
    bodyGroup.add(gorget);

    const helm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.34, 10), steelMat));
    helm.position.y = 1.48;
    bodyGroup.add(helm);

    const helmCrown = register(
      new THREE.Mesh(new THREE.SphereGeometry(0.176, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), steelMat)
    );
    helmCrown.position.y = 1.64;
    bodyGroup.add(helmCrown);

    const visor = register(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.22, 4), steelMat));
    visor.rotation.x = Math.PI * 0.5;
    visor.position.set(0, 1.47, 0.15);
    bodyGroup.add(visor);

    const visorSlit = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.08), darkLeatherMat));
    visorSlit.position.set(0, 1.5, 0.17);
    bodyGroup.add(visorSlit);

    const crest = register(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.34), crimsonClothMat));
    crest.position.set(0, 1.76, -0.05);
    bodyGroup.add(crest);

    // Authentic extruded Kite Shield
    shieldArm = new THREE.Group();
    shieldArm.position.set(-0.4, 1.02, 0.06);
    const kiteShield = register(new THREE.Mesh(createKiteShieldGeo(0.48, 0.82), darkIronMat));
    kiteShield.rotation.y = -Math.PI * 0.42;
    kiteShield.position.set(-0.06, -0.1, 0.16);
    const shieldCross = register(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.07), bronzeMat));
    shieldCross.rotation.y = -Math.PI * 0.42;
    shieldCross.position.set(-0.11, -0.06, 0.18);
    shieldArm.add(kiteShield, shieldCross);
    bodyGroup.add(shieldArm);

    // Tapered Medieval Longsword with crossguard & pommel
    weaponArm = new THREE.Group();
    weaponArm.position.set(0.4, 1.06, 0.06);
    const vambrace = register(new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.42, 8), steelMat));
    vambrace.rotation.x = 0.55;
    vambrace.position.set(0, -0.14, 0.12);
    const hilt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), darkLeatherMat));
    hilt.rotation.x = 0.45;
    hilt.position.set(0, -0.22, 0.24);
    const guard = register(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.05), bronzeMat));
    guard.position.set(0, -0.12, 0.3);
    const blade = register(new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.96, 4), steelMat));
    blade.scale.set(0.32, 1, 1.15);
    blade.rotation.x = 0.45;
    blade.position.set(0, 0.28, 0.52);
    weaponArm.add(vambrace, hilt, guard, blade);
    bodyGroup.add(weaponArm);
    hpBarY = 2.3;
  }

  // =========================================================================
  // 4. BLIGHT WITCH (Dark-Fantasy Occult Sorceress, Tattered Mantle & Iron Censer Staff)
  // =========================================================================
  else if (type === 'witch') {
    const plumRobeMat = new THREE.MeshStandardMaterial({
      color: 0x2c1b30,
      roughness: 0.92,
      metalness: 0.02,
    });
    const occultEmberMat = new THREE.MeshStandardMaterial({
      color: 0x86e09a,
      emissive: 0x3ec46a,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });

    // Layered tattered skirts & long robe
    const lowerRobe = register(new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.16, 11), charcoalClothMat));
    lowerRobe.position.y = 0.68;
    bodyGroup.add(lowerRobe);

    const mantle = register(new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.64, 10), plumRobeMat));
    mantle.position.y = 1.02;
    bodyGroup.add(mantle);

    const cowl = register(new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.46, 9), charcoalClothMat));
    cowl.position.set(0, 1.44, -0.02);
    cowl.rotation.x = -0.22;
    bodyGroup.add(cowl);

    // Shadowed face under hood with subtle eerie eyes
    const face = register(new THREE.Mesh(new THREE.SphereGeometry(0.135, 8, 8), darkLeatherMat));
    face.position.set(0, 1.34, 0.04);
    bodyGroup.add(face);
    for (const sx of [-0.045, 0.045]) {
      const eye = register(new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), occultEmberMat));
      eye.position.set(sx, 1.36, 0.16);
      bodyGroup.add(eye);
    }

    // Crooked gnarled wooden staff + wrought-iron hanging censer lantern
    weaponArm = new THREE.Group();
    weaponArm.position.set(0.36, 1.05, 0.14);
    const staffLower = register(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 1.2, 7), woodMat));
    staffLower.position.y = -0.18;
    const staffUpper = register(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.56, 7), woodMat));
    staffUpper.position.set(0.04, 0.62, 0.06);
    staffUpper.rotation.z = -0.18;
    staffUpper.rotation.x = 0.22;
    const hook = register(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 5, 10, Math.PI * 1.2), darkIronMat));
    hook.position.set(0.06, 0.88, 0.14);
    const censerCage = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), darkIronMat));
    censerCage.position.set(0.06, 0.72, 0.24);
    const censerCore = register(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), occultEmberMat));
    censerCore.position.set(0.06, 0.72, 0.24);
    weaponArm.add(staffLower, staffUpper, hook, censerCage, censerCore);
    bodyGroup.add(weaponArm);
    hpBarY = 2.35;
  }

  // =========================================================================
  // 5. DREAD CAVALIER (Contoured Armored Warhorse + Galloping 4 Legs + Plated Lancer)
  // =========================================================================
  else if (type === 'cavalier') {
    const horseCoatMat = new THREE.MeshStandardMaterial({
      color: 0x261d19,
      roughness: 0.76,
      metalness: 0.04,
    });
    const bardingSteelMat = new THREE.MeshStandardMaterial({
      color: 0x626a75,
      map: textures.steelColor,
      bumpMap: textures.steelBump,
      bumpScale: 0.08,
      roughness: 0.36,
      metalness: 0.82,
    });

    // Sculpted Warhorse barrel, chest & haunches
    const hBarrel = register(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 1.05, 10), horseCoatMat));
    hBarrel.rotation.x = Math.PI * 0.5;
    hBarrel.position.set(0, 0.84, 0);
    bodyGroup.add(hBarrel);

    const hChest = register(new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8), horseCoatMat));
    hChest.position.set(0, 0.86, 0.48);
    bodyGroup.add(hChest);

    const hHaunch = register(new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8), horseCoatMat));
    hHaunch.position.set(0, 0.86, -0.48);
    bodyGroup.add(hHaunch);

    // Heraldic caparison & steel barding plates
    const caparison = register(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 1.24), crimsonClothMat));
    caparison.position.set(0, 0.8, 0.02);
    bodyGroup.add(caparison);

    const breastBarding = register(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.31, 0.44, 10), bardingSteelMat));
    breastBarding.rotation.x = Math.PI * 0.5;
    breastBarding.position.set(0, 0.86, 0.42);
    bodyGroup.add(breastBarding);

    // Arched equine neck, mane, tapered head & steel chanfron
    const hNeck = register(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.68, 9), horseCoatMat));
    hNeck.position.set(0, 1.2, 0.66);
    hNeck.rotation.x = 0.52;
    bodyGroup.add(hNeck);

    const hHead = register(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.15, 0.52, 8), horseCoatMat));
    hHead.position.set(0, 1.38, 0.96);
    hHead.rotation.x = 1.15;
    bodyGroup.add(hHead);

    const chanfron = register(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 6), bardingSteelMat));
    chanfron.position.set(0, 1.43, 0.98);
    chanfron.rotation.x = 1.12;
    bodyGroup.add(chanfron);

    const tail = register(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.65, 7), darkLeatherMat));
    tail.position.set(0, 0.72, -0.84);
    tail.rotation.x = -0.48;
    bodyGroup.add(tail);

    // 4 Articulated Warhorse Legs with hooves
    const makeHorseLeg = (x: number, z: number) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0.74, z);
      const upper = register(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.062, 0.38, 7), horseCoatMat));
      upper.position.y = -0.18;
      const lower = register(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.34, 7), horseCoatMat));
      lower.position.y = -0.5;
      const hoof = register(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.08, 7), darkIronMat));
      hoof.position.y = -0.69;
      lg.add(upper, lower, hoof);
      bodyGroup.add(lg);
      return lg;
    };
    leftLeg = makeHorseLeg(-0.2, 0.44);
    rightLeg = makeHorseLeg(0.2, 0.44);
    backLeftLeg = makeHorseLeg(-0.2, -0.46);
    backRightLeg = makeHorseLeg(0.2, -0.46);

    // Plated Knight Rider
    const riderTorso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.56, 9), darkIronMat));
    riderTorso.scale.set(1.12, 1, 0.78);
    riderTorso.position.set(0, 1.38, -0.02);
    bodyGroup.add(riderTorso);

    for (const sx of [-0.3, 0.3]) {
      const p = register(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), steelMat));
      p.position.set(sx, 1.56, -0.02);
      bodyGroup.add(p);
    }

    const helm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.165, 0.32, 9), steelMat));
    helm.position.set(0, 1.84, -0.02);
    bodyGroup.add(helm);

    const visor = register(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 4), steelMat));
    visor.rotation.x = Math.PI * 0.5;
    visor.position.set(0, 1.83, 0.12);
    bodyGroup.add(visor);

    const cloak = register(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.06), crimsonClothMat));
    cloak.position.set(0, 1.32, -0.34);
    cloak.rotation.x = 0.36;
    bodyGroup.add(cloak);

    // Tapered Steel Jousting Lance + Pennon Banner
    weaponArm = new THREE.Group();
    weaponArm.position.set(0.34, 1.42, 0.08);
    const lance = register(new THREE.Mesh(new THREE.ConeGeometry(0.068, 2.25, 7), steelMat));
    lance.rotation.x = Math.PI * 0.5;
    lance.position.set(0, 0, 0.92);
    const vamplate = register(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 8), bronzeMat));
    vamplate.rotation.x = Math.PI * 0.5;
    vamplate.position.set(0, 0, 0.12);
    const pennon = register(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.42), crimsonClothMat));
    pennon.position.set(0, -0.14, 1.45);
    weaponArm.add(lance, vamplate, pennon);
    bodyGroup.add(weaponArm);
    hpBarY = 2.52;
  }

  // =========================================================================
  // 6. SIEGE BATTERING RAM (Authentic Medieval A-Frame Timber Tortoise, Iron Ram, Spoked Wheels)
  // =========================================================================
  else if (type === 'ram') {
    // Timber chassis beams
    const chassis = register(new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.22, 2.1), woodMat));
    chassis.position.y = 0.46;
    bodyGroup.add(chassis);

    // Side structural oak posts
    for (const sx of [-0.58, 0.58]) {
      for (const sz of [-0.82, 0, 0.82]) {
        const post = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.14), woodMat));
        post.position.set(sx, 0.88, sz);
        bodyGroup.add(post);
      }
    }

    // Sloped A-Frame armored timber & iron roof panels
    for (const side of [-1, 1] as const) {
      const roofSlope = register(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 2.24), woodMat));
      roofSlope.position.set(side * 0.42, 1.34, 0);
      roofSlope.rotation.z = -side * 0.62;
      bodyGroup.add(roofSlope);

      // Overlapping iron armor bands along roof
      for (const sz of [-0.72, 0, 0.72]) {
        const strap = register(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.15, 0.14), darkIronMat));
        strap.position.set(side * 0.42, 1.35, sz);
        strap.rotation.z = -side * 0.62;
        bodyGroup.add(strap);
      }
    }

    const ridgeBeam = register(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.34, 8), darkIronMat));
    ridgeBeam.rotation.x = Math.PI * 0.5;
    ridgeBeam.position.y = 1.62;
    bodyGroup.add(ridgeBeam);

    // Suspended massive iron-banded oak battering log + forged iron ram prow
    const ramLog = register(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.55, 10), woodMat));
    ramLog.rotation.x = Math.PI * 0.5;
    ramLog.position.set(0, 0.74, 0.36);
    bodyGroup.add(ramLog);

    for (const sz of [-0.4, 0.4, 1.15]) {
      const band = register(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 10), darkIronMat));
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.74, sz);
      bodyGroup.add(band);
    }

    const ramProw = register(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.54, 8), steelMat));
    ramProw.rotation.x = Math.PI * 0.5;
    ramProw.position.set(0, 0.74, 1.72);
    bodyGroup.add(ramProw);

    // 4 Detailed Spoked Iron-Rimmed Wheels (spin during movement!)
    for (const sx of [-0.78, 0.78]) {
      for (const sz of [-0.68, 0.68]) {
        const wg = new THREE.Group();
        wg.position.set(sx, 0.4, sz);
        const rim = register(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.065, 7, 14), darkIronMat));
        rim.rotation.y = Math.PI * 0.5;
        const hub = register(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8), steelMat));
        hub.rotation.z = Math.PI * 0.5;
        wg.add(rim, hub);
        for (let sp = 0; sp < 4; sp++) {
          const spoke = register(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.07), woodMat));
          spoke.rotation.x = (sp * Math.PI) / 4;
          wg.add(spoke);
        }
        bodyGroup.add(wg);
        wheels.push(wg);
      }
    }
    hpBarY = 2.25;
  }

  // =========================================================================
  // 7. CRIMSON WYVERN & 8. ANCIENT DREAD DRAGON (Anatomical Reptile Sculpt)
  // =========================================================================
  else if (type === 'wyvern' || type === 'dragon') {
    const isBoss = type === 'dragon';

    const scaleMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0x352b2d : 0x7b2d24,
      map: textures.dragonScaleColor,
      bumpMap: textures.dragonScaleBump,
      bumpScale: 0.14,
      roughness: isBoss ? 0.42 : 0.48,
      metalness: isBoss ? 0.28 : 0.16,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0x5c493e : 0x99795c,
      bumpMap: textures.dragonScaleBump,
      bumpScale: 0.08,
      roughness: 0.65,
      metalness: 0.08,
    });
    const wingMembraneMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0x3b1611 : 0x4d1d17,
      roughness: 0.76,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const throatEmberMat = new THREE.MeshStandardMaterial({
      color: 0xff9338,
      emissive: 0xff4500,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    });
    const eyeAmberMat = new THREE.MeshStandardMaterial({
      color: 0xffcc44,
      emissive: 0xff8c1a,
      emissiveIntensity: 2.0,
      roughness: 0.18,
    });

    // Hover altitude above the labyrinth
    bodyGroup.position.y = isBoss ? 3.85 : 3.05;

    // 1) Muscular Ribbed Torso (deep chest, tapered waist, armored belly plates)
    const chest = register(new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), scaleMat));
    chest.scale.set(0.95, 0.88, 1.38);
    chest.position.set(0, 0.02, 0.38);
    bodyGroup.add(chest);

    const midBody = register(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 1.08, 10), scaleMat));
    midBody.rotation.x = Math.PI * 0.5;
    midBody.scale.set(0.96, 1, 0.86);
    midBody.position.set(0, 0.02, -0.38);
    bodyGroup.add(midBody);

    const pelvis = register(new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), scaleMat));
    pelvis.scale.set(0.95, 0.84, 1.2);
    pelvis.position.set(0, 0.0, -0.86);
    bodyGroup.add(pelvis);

    // Segmented armored ventral belly plates
    for (let b = 0; b < 5; b++) {
      const plate = register(
        new THREE.Mesh(new THREE.SphereGeometry(0.28 - b * 0.024, 8, 6), bellyMat)
      );
      plate.scale.set(1.05, 0.42, 0.95);
      plate.position.set(0, -0.34 + b * 0.022, 0.58 - b * 0.34);
      bodyGroup.add(plate);
    }

    // Swept dorsal spine ridge along the back
    for (let sp = 0; sp < 6; sp++) {
      const h = (isBoss ? 0.34 : 0.24) * (1 - Math.abs(sp - 1.5) * 0.11);
      const spine = register(new THREE.Mesh(new THREE.ConeGeometry(0.065, h, 5), boneMat));
      spine.position.set(0, 0.44 - sp * 0.032, 0.65 - sp * 0.3);
      spine.rotation.x = -0.62;
      bodyGroup.add(spine);
    }

    // 2) S-Curved Serpentine Neck & Sculpted Horned Dragon Skull
    dragonNeck = new THREE.Group();
    dragonNeck.position.set(0, 0.16, 0.92);
    bodyGroup.add(dragonNeck);

    const neckSeg1 = register(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.33, 0.58, 9), scaleMat));
    neckSeg1.rotation.x = Math.PI * 0.38;
    neckSeg1.position.set(0, 0.14, 0.22);
    const neckSeg2 = register(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.26, 0.58, 9), scaleMat));
    neckSeg2.rotation.x = Math.PI * 0.44;
    neckSeg2.position.set(0, 0.29, 0.68);
    const neckSeg3 = register(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.44, 9), scaleMat));
    neckSeg3.rotation.x = Math.PI * 0.52;
    neckSeg3.position.set(0, 0.36, 1.08);
    dragonNeck.add(neckSeg1, neckSeg2, neckSeg3);

    // Neck crest spines
    for (let n = 0; n < 3; n++) {
      const nSpine = register(new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.24, 5), boneMat));
      nSpine.position.set(0, 0.36 + n * 0.1, 0.22 + n * 0.38);
      nSpine.rotation.x = -0.78;
      dragonNeck.add(nSpine);
    }

    // Sculpted Dragon Head + Hinged Jaw + Swept Horns
    dragonHead = new THREE.Group();
    dragonHead.position.set(0, 0.38, 1.28);
    dragonNeck.add(dragonHead);

    const cranium = register(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.46), scaleMat));
    cranium.position.set(0, 0.06, 0.14);
    const upperSnout = register(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.21, 0.58, 6), scaleMat));
    upperSnout.rotation.x = Math.PI * 0.5;
    upperSnout.scale.set(1.0, 1, 0.65);
    upperSnout.position.set(0, 0.04, 0.52);
    dragonHead.add(cranium, upperSnout);

    // Fierce brow ridges, glowing slit eyes, and twin swept curved horns
    for (const sx of [-1, 1] as const) {
      const brow = register(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.28), scaleMat));
      brow.position.set(sx * 0.18, 0.16, 0.26);
      brow.rotation.z = -sx * 0.22;
      dragonHead.add(brow);

      const eye = register(new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), eyeAmberMat));
      eye.scale.set(0.75, 0.6, 1.25);
      eye.position.set(sx * 0.19, 0.1, 0.31);
      dragonHead.add(eye);

      // Primary long swept curved horn (two segments for natural curvature)
      const hornBase = register(new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.54, 6), boneMat));
      hornBase.position.set(sx * 0.18, 0.24, -0.08);
      hornBase.rotation.x = -1.1;
      hornBase.rotation.z = -sx * 0.24;
      dragonHead.add(hornBase);

      const hornTip = register(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.44, 5), boneMat));
      hornTip.position.set(sx * 0.28, 0.38, -0.44);
      hornTip.rotation.x = -1.35;
      hornTip.rotation.z = -sx * 0.18;
      dragonHead.add(hornTip);

      // Cheek flare horn
      const cheekHorn = register(new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.3, 5), boneMat));
      cheekHorn.position.set(sx * 0.22, -0.02, -0.02);
      cheekHorn.rotation.x = -1.25;
      cheekHorn.rotation.z = -sx * 0.45;
      dragonHead.add(cheekHorn);

      // Upper fangs
      const fang = register(new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 4), boneMat));
      fang.rotation.x = Math.PI;
      fang.position.set(sx * 0.1, -0.07, 0.66);
      dragonHead.add(fang);
    }

    // Hinged Lower Jaw with internal ember throat glow
    dragonJaw = new THREE.Group();
    dragonJaw.position.set(0, -0.06, 0.14);
    const lowerJaw = register(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 0.56, 6), bellyMat));
    lowerJaw.rotation.x = Math.PI * 0.5;
    lowerJaw.scale.set(1.0, 1, 0.55);
    lowerJaw.position.set(0, -0.05, 0.32);
    const emberThroat = register(new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), throatEmberMat));
    emberThroat.scale.set(1.0, 0.55, 1.3);
    emberThroat.position.set(0, 0.0, 0.22);
    dragonJaw.add(lowerJaw, emberThroat);
    dragonHead.add(dragonJaw);

    // 3) Tucked Clawed Hind Legs (and small forelimbs on Ancient Dread Dragon)
    for (const sx of [-1, 1] as const) {
      const thigh = register(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.52, 7), scaleMat));
      thigh.position.set(sx * 0.36, -0.26, -0.68);
      thigh.rotation.x = 0.52;
      thigh.rotation.z = -sx * 0.2;
      const shin = register(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.065, 0.48, 7), scaleMat));
      shin.position.set(sx * 0.42, -0.58, -0.84);
      shin.rotation.x = -0.35;
      bodyGroup.add(thigh, shin);
      for (const tc of [-0.06, 0, 0.06]) {
        const talon = register(new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.18, 4), boneMat));
        talon.position.set(sx * 0.42 + tc, -0.8, -0.74);
        talon.rotation.x = 0.72;
        bodyGroup.add(talon);
      }
      if (isBoss) {
        const foreArm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.46, 7), scaleMat));
        foreArm.position.set(sx * 0.38, -0.34, 0.46);
        foreArm.rotation.x = 0.42;
        bodyGroup.add(foreArm);
      }
    }

    // 4) Articulated 5-Segment Whipping Reptile Tail with Spade Tip
    let tailParent: THREE.Object3D = bodyGroup;
    for (let seg = 0; seg < 5; seg++) {
      const tg = new THREE.Group();
      tg.position.set(0, seg === 0 ? -0.02 : 0, seg === 0 ? -1.08 : -0.54);
      const rStart = 0.26 * Math.pow(0.76, seg);
      const rEnd = 0.26 * Math.pow(0.76, seg + 1);
      const segMesh = register(
        new THREE.Mesh(new THREE.CylinderGeometry(rEnd, rStart, 0.58, 8), scaleMat)
      );
      segMesh.rotation.x = Math.PI * 0.5;
      segMesh.position.z = -0.27;
      tg.add(segMesh);

      const tSpine = register(
        new THREE.Mesh(new THREE.ConeGeometry(0.04 * (1 - seg * 0.14), 0.18 * (1 - seg * 0.12), 4), boneMat)
      );
      tSpine.position.set(0, rStart * 0.95, -0.25);
      tSpine.rotation.x = -0.7;
      tg.add(tSpine);

      if (seg === 4) {
        // Sharp blade-spade tip on the tail
        const spade = register(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 4), boneMat));
        spade.scale.set(1.1, 1, 0.25);
        spade.rotation.x = -Math.PI * 0.5;
        spade.position.z = -0.68;
        tg.add(spade);
      }

      tailParent.add(tg);
      tailSegments.push(tg);
      tailParent = tg;
    }

    // 5) Anatomical Two-Stage Scalloped Bat Wings (Shoulder -> Elbow -> Carpal Claw -> 3 Fanned Finger Spars)
    const innerSpan = isBoss ? 1.48 : 1.12;
    const outerSpan = isBoss ? 1.85 : 1.38;
    const wingChord = isBoss ? 1.55 : 1.18;

    const buildRealisticWing = (side: -1 | 1) => {
      const innerGroup = new THREE.Group();
      innerGroup.position.set(side * 0.42, 0.26, 0.34);

      // Muscular wing shoulder & humerus arm bone
      const shoulder = register(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), scaleMat));
      const armBone = register(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, innerSpan, 8), scaleMat));
      armBone.rotation.z = side * Math.PI * 0.5;
      armBone.rotation.y = -side * 0.14;
      armBone.position.set(side * innerSpan * 0.5, 0.02, 0.14);

      const innerMem = register(
        new THREE.Mesh(createInnerWingMembraneGeo(side, innerSpan, wingChord), wingMembraneMat)
      );
      innerMem.position.set(0, -0.02, 0);
      innerGroup.add(shoulder, armBone, innerMem);

      // Outer wrist/hand pivot (folds realistically during wingbeat)
      const outerGroup = new THREE.Group();
      outerGroup.position.set(side * innerSpan, 0.02, 0.22);

      // Curved thumb claw at the wing wrist joint
      const thumbClaw = register(new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.34, 5), boneMat));
      thumbClaw.position.set(side * 0.05, 0.08, 0.18);
      thumbClaw.rotation.x = 0.85;
      outerGroup.add(thumbClaw);

      // 3 Fanned Wing-Finger Spars
      const fingerConfigs = [
        { len: outerSpan * 1.18, yaw: -side * 0.08, r: 0.052 },
        { len: outerSpan * 1.02, yaw: side * 0.42, r: 0.04 },
        { len: outerSpan * 0.86, yaw: side * 0.92, r: 0.034 },
      ];
      for (const f of fingerConfigs) {
        const finger = register(new THREE.Mesh(new THREE.CylinderGeometry(0.016, f.r, f.len, 6), scaleMat));
        finger.rotation.z = side * Math.PI * 0.5;
        finger.rotation.y = f.yaw;
        finger.position.set(
          side * Math.cos(Math.abs(f.yaw)) * f.len * 0.5,
          0,
          -Math.sin(Math.abs(f.yaw)) * f.len * 0.5 + 0.16
        );
        outerGroup.add(finger);
      }

      const outerMem = register(
        new THREE.Mesh(createOuterWingMembraneGeo(side, outerSpan, wingChord), wingMembraneMat)
      );
      outerMem.position.set(0, -0.02, -0.22);
      outerGroup.add(outerMem);

      innerGroup.add(outerGroup);
      bodyGroup.add(innerGroup);
      return { innerGroup, outerGroup };
    };

    const lw = buildRealisticWing(-1);
    const rw = buildRealisticWing(1);
    leftInnerWing = lw.innerGroup;
    leftOuterWing = lw.outerGroup;
    rightInnerWing = rw.innerGroup;
    rightOuterWing = rw.outerGroup;

    hpBarY = isBoss ? 5.65 : 4.45;
  }

  // =========================================================================
  // 8. IRONJAW BERSERKER (Dual Greataxe Reaver, Wolf-Pelt Mantle, Horned Helm)
  // =========================================================================
  if (type === 'berserker') {
    bodyGroup.clear();
    hitMeshes.length = 0;
    leftLeg = null;
    rightLeg = null;
    leftInnerWing = null;
    rightInnerWing = null;
    leftOuterWing = null;
    rightOuterWing = null;
    tailSegments.length = 0;

    const furMat = new THREE.MeshStandardMaterial({
      color: 0x3b312a,
      roughness: 0.96,
      metalness: 0.0,
    });
    const warSkinMat = new THREE.MeshStandardMaterial({
      color: 0xb48668,
      roughness: 0.8,
      metalness: 0.02,
    });
    const paintMat = new THREE.MeshStandardMaterial({
      color: 0x7c1518,
      roughness: 0.85,
      metalness: 0.0,
    });

    const makeLeg = (x: number) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0.58, 0);
      const thigh = register(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.34, 8), leatherMat));
      thigh.position.y = -0.15;
      const shin = register(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.3, 8), furMat));
      shin.position.y = -0.42;
      const boot = register(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.24), darkLeatherMat));
      boot.position.set(0, -0.54, 0.04);
      lg.add(thigh, shin, boot);
      bodyGroup.add(lg);
      return lg;
    };
    leftLeg = makeLeg(-0.15);
    rightLeg = makeLeg(0.15);

    // Broad muscular chest & fur pelt mantle
    const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.23, 0.62, 10), warSkinMat));
    torso.scale.set(1.16, 1, 0.78);
    torso.position.y = 0.9;
    bodyGroup.add(torso);

    const warStripe = register(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.26), paintMat));
    warStripe.position.set(0, 0.96, 0.08);
    warStripe.rotation.z = 0.28;
    bodyGroup.add(warStripe);

    const furMantle = register(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.24, 10), furMat));
    furMantle.scale.set(1.12, 1, 0.86);
    furMantle.position.y = 1.18;
    bodyGroup.add(furMantle);

    const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.14, 10), darkIronMat));
    belt.position.y = 0.62;
    bodyGroup.add(belt);

    // Head + Horned Iron Brow-Helm
    const head = register(new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), warSkinMat));
    head.position.set(0, 1.4, 0.03);
    bodyGroup.add(head);

    const helm = register(
      new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56), darkIronMat)
    );
    helm.position.set(0, 1.44, 0.02);
    bodyGroup.add(helm);

    for (const side of [-1, 1]) {
      const horn = register(new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.3, 6), boneMat));
      horn.position.set(side * 0.19, 1.56, 0.02);
      horn.rotation.z = -side * 0.65;
      horn.rotation.x = 0.25;
      bodyGroup.add(horn);
    }

    // Dual Bearded Greataxes
    const makeAxeArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.42, 1.12, 0.04);
      const biceps = register(new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.44, 8), warSkinMat));
      biceps.rotation.x = 0.5;
      biceps.position.set(0, -0.14, 0.12);
      const haft = register(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.92, 6), woodMat));
      haft.rotation.x = 0.85;
      haft.position.set(0, -0.02, 0.42);
      const axeBlade = register(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.28), steelMat));
      axeBlade.position.set(0, 0.24, 0.66);
      axeBlade.rotation.x = 0.35;
      arm.add(biceps, haft, axeBlade);
      bodyGroup.add(arm);
      return arm;
    };
    weaponArm = makeAxeArm(1);
    shieldArm = makeAxeArm(-1);
    hpBarY = 2.28;
  }

  // =========================================================================
  // 9. OBSIDIAN SIEGE GOLEM (Towering Fractured Basalt Monolith w/ Molten Core)
  // =========================================================================
  else if (type === 'golem') {
    bodyGroup.clear();
    hitMeshes.length = 0;
    leftLeg = null;
    rightLeg = null;
    leftInnerWing = null;
    rightInnerWing = null;
    leftOuterWing = null;
    rightOuterWing = null;
    tailSegments.length = 0;

    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x262428,
      map: textures.stoneColor,
      bumpMap: textures.stoneBump,
      bumpScale: 0.14,
      roughness: 0.9,
      metalness: 0.16,
      flatShading: true,
    });
    const magmaCoreMat = new THREE.MeshStandardMaterial({
      color: 0xff7b28,
      emissive: 0xe64a12,
      emissiveIntensity: 1.9,
      roughness: 0.32,
      metalness: 0.1,
    });

    const makeStoneLeg = (x: number) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0.78, 0);
      const upper = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), basaltMat));
      upper.scale.set(0.95, 1.35, 0.95);
      upper.position.y = -0.24;
      const foot = register(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.52), basaltMat));
      foot.position.set(0, -0.62, 0.05);
      lg.add(upper, foot);
      bodyGroup.add(lg);
      return lg;
    };
    leftLeg = makeStoneLeg(-0.34);
    rightLeg = makeStoneLeg(0.34);

    // Massive cracked basalt torso with incandescent magma furnace inside
    const core = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), magmaCoreMat));
    core.position.set(0, 1.32, 0.04);
    bodyGroup.add(core);

    const chestL = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), basaltMat));
    chestL.scale.set(1.05, 1.2, 0.95);
    chestL.position.set(-0.28, 1.38, 0.04);
    const chestR = chestL.clone();
    chestR.position.x = 0.28;
    const pelvis = register(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.54), basaltMat));
    pelvis.position.set(0, 0.92, 0);
    bodyGroup.add(chestL, chestR, pelvis);

    // Heavy stone cranium & glowing slit eyes
    const cranium = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), basaltMat));
    cranium.position.set(0, 1.92, 0.08);
    bodyGroup.add(cranium);
    const visorGlow = register(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), magmaCoreMat));
    visorGlow.position.set(0, 1.94, 0.3);
    bodyGroup.add(visorGlow);

    // Massive crushing basalt fists
    const makeStoneArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.72, 1.54, 0.02);
      const pauldron = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), basaltMat));
      pauldron.position.set(side * 0.05, 0.06, 0);
      const forearm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.78, 7), basaltMat));
      forearm.position.set(side * 0.08, -0.44, 0.14);
      forearm.rotation.x = 0.22;
      const fist = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), basaltMat));
      fist.position.set(side * 0.1, -0.86, 0.24);
      const knuckleGlow = register(new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), magmaCoreMat));
      knuckleGlow.position.set(side * 0.1, -0.84, 0.36);
      arm.add(pauldron, forearm, fist, knuckleGlow);
      bodyGroup.add(arm);
      return arm;
    };
    weaponArm = makeStoneArm(1);
    shieldArm = makeStoneArm(-1);
    hpBarY = 2.85;
  }

  // =========================================================================
  // 10. SKYSCREAM HARPY (Agile Winged Aerial Predator w/ Articulated Pinions)
  // =========================================================================
  else if (type === 'harpy') {
    bodyGroup.clear();
    hitMeshes.length = 0;
    leftLeg = null;
    rightLeg = null;
    tailSegments.length = 0;

    const plumageMat = new THREE.MeshStandardMaterial({
      color: 0x3b2d3c,
      roughness: 0.78,
      metalness: 0.08,
    });
    const wingFeatherMat = new THREE.MeshStandardMaterial({
      color: 0x5c3c48,
      roughness: 0.82,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const talonMat = new THREE.MeshStandardMaterial({
      color: 0xb8a07c,
      roughness: 0.48,
      metalness: 0.35,
    });

    bodyGroup.position.y = 2.65;

    // Streamlined forward-tilted raptor body
    const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.72, 8), plumageMat));
    torso.rotation.x = Math.PI * 0.38;
    bodyGroup.add(torso);

    const head = register(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 7), skinMat));
    head.position.set(0, 0.2, 0.42);
    const crest = register(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 5), plumageMat));
    crest.rotation.x = -0.95;
    crest.position.set(0, 0.28, 0.3);
    const beak = register(new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 5), talonMat));
    beak.rotation.x = Math.PI * 0.56;
    beak.position.set(0, 0.16, 0.56);
    bodyGroup.add(head, crest, beak);

    // Swept fan tail
    const tail = new THREE.Group();
    tail.position.set(0, -0.1, -0.36);
    const tailFan = register(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 5), wingFeatherMat));
    tailFan.scale.set(1.2, 1, 0.18);
    tailFan.rotation.x = -Math.PI * 0.52;
    tailFan.position.z = -0.28;
    tail.add(tailFan);
    bodyGroup.add(tail);
    tailSegments.push(tail);

    // Swept hanging talons
    for (const sx of [-0.11, 0.11]) {
      const talon = register(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34, 5), talonMat));
      talon.rotation.x = Math.PI * 0.85;
      talon.position.set(sx, -0.28, -0.05);
      bodyGroup.add(talon);
    }

    // Two-stage swept feathered wings
    const buildHarpyWing = (side: -1 | 1) => {
      const inner = new THREE.Group();
      inner.position.set(side * 0.16, 0.1, 0.12);
      const innerSpar = register(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.04, 0.32), plumageMat));
      innerSpar.position.set(side * 0.36, 0, -0.04);
      inner.add(innerSpar);

      const outer = new THREE.Group();
      outer.position.set(side * 0.7, 0, 0);
      const outerBlade = register(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.03, 0.28), wingFeatherMat));
      outerBlade.position.set(side * 0.4, 0, -0.08);
      outerBlade.rotation.y = side * 0.22;
      outer.add(outerBlade);

      inner.add(outer);
      bodyGroup.add(inner);
      return { inner, outer };
    };
    const hL = buildHarpyWing(-1);
    const hR = buildHarpyWing(1);
    leftInnerWing = hL.inner;
    leftOuterWing = hL.outer;
    rightInnerWing = hR.inner;
    rightOuterWing = hR.outer;
    hpBarY = 3.75;
  }

  // =========================================================================
  // 11. IRONCLAD SKY-GALLEON (Armored Flying War-Dirigible w/ Brass Propellers)
  // =========================================================================
  else if (type === 'dreadship') {
    bodyGroup.clear();
    hitMeshes.length = 0;
    leftLeg = null;
    rightLeg = null;
    leftInnerWing = null;
    rightInnerWing = null;
    leftOuterWing = null;
    rightOuterWing = null;
    tailSegments.length = 0;

    const envelopeMat = new THREE.MeshStandardMaterial({
      color: 0x3b3532,
      map: textures.stoneColor,
      roughness: 0.82,
      metalness: 0.14,
    });
    const hullIronMat = new THREE.MeshStandardMaterial({
      color: 0x3a404a,
      map: textures.steelColor,
      bumpMap: textures.steelBump,
      bumpScale: 0.08,
      roughness: 0.36,
      metalness: 0.84,
    });
    const furnaceMat = new THREE.MeshStandardMaterial({
      color: 0xff8a30,
      emissive: 0xe64e10,
      emissiveIntensity: 1.7,
      roughness: 0.25,
    });

    bodyGroup.position.y = 3.55;

    // Armored ribbed airship envelope (elongated blimp hull)
    const gasbag = register(new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), envelopeMat));
    gasbag.scale.set(0.88, 0.82, 1.95);
    gasbag.position.set(0, 0.58, 0);
    bodyGroup.add(gasbag);

    // Iron armor rib bands wrapped around the envelope
    for (const rz of [-1.0, -0.35, 0.35, 1.0]) {
      const bandRadius = 0.84 * Math.sqrt(Math.max(0.2, 1 - (rz / 1.9) * (rz / 1.9)));
      const band = register(new THREE.Mesh(new THREE.TorusGeometry(bandRadius, 0.055, 6, 16), hullIronMat));
      band.position.set(0, 0.58, rz);
      bodyGroup.add(band);
    }

    // Ironclad nose ram cone
    const noseCone = register(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.62, 8), hullIronMat));
    noseCone.rotation.x = Math.PI * 0.5;
    noseCone.position.set(0, 0.58, 1.98);
    bodyGroup.add(noseCone);

    // Stabilizer fins & crimson rudder at stern
    const dorsalFin = register(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.82), crimsonClothMat));
    dorsalFin.position.set(0, 1.24, -1.35);
    const sideFins = register(new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 0.64), hullIronMat));
    sideFins.position.set(0, 0.58, -1.35);
    bodyGroup.add(dorsalFin, sideFins);

    // Suspended armored war-gondola underneath
    const gondola = register(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 1.56), hullIronMat));
    gondola.position.set(0, -0.42, 0.05);
    bodyGroup.add(gondola);

    const keel = register(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 1.72), woodMat));
    keel.position.set(0, -0.66, 0.05);
    bodyGroup.add(keel);

    const boilerGlow = register(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.48), furnaceMat));
    boilerGlow.position.set(0, -0.4, -0.2);
    bodyGroup.add(boilerGlow);

    // Rigging struts connecting gondola to airship
    for (const sx of [-0.32, 0.32]) {
      for (const sz of [-0.5, 0.55]) {
        const strut = register(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 5), darkIronMat));
        strut.position.set(sx, -0.02, sz);
        bodyGroup.add(strut);
      }
    }

    // Twin spinning brass stern propellers
    for (const side of [-1, 1]) {
      const mount = register(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.24), hullIronMat));
      mount.position.set(side * 0.48, -0.38, -0.68);
      bodyGroup.add(mount);

      const propHub = new THREE.Group();
      propHub.position.set(side * 0.54, -0.38, -0.86);
      const b1 = register(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.03), bronzeMat));
      const b2 = register(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.56, 0.03), bronzeMat));
      const cap = register(new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), bronzeMat));
      propHub.add(b1, b2, cap);
      bodyGroup.add(propHub);
      propellers.push(propHub);
    }

    hpBarY = 5.35;
  }

  // ---------------------------------------------------------------------------
  // WORLD-SPACE HEALTH BAR ABOVE ENEMY (Aged Iron Frame + Arterial Crimson Fill)
  // ---------------------------------------------------------------------------
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y = hpBarY;
  const barW =
    type === 'dragon'
      ? 2.5
      : type === 'dreadship'
      ? 2.15
      : type === 'ram' || type === 'golem'
      ? 1.68
      : 1.08;
  const barH = type === 'dragon' || type === 'dreadship' ? 0.2 : 0.13;

  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW + 0.1, barH + 0.07),
    new THREE.MeshBasicMaterial({ color: 0x120f0d, side: THREE.DoubleSide })
  );
  hpBarGroup.add(hpBg);

  const fillGeo = new THREE.PlaneGeometry(barW, barH);
  fillGeo.translate(barW * 0.5, 0, 0);
  const hpBarFill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({
      color: type === 'dragon' || type === 'dreadship' ? 0xc83724 : 0xb82e2a,
      side: THREE.DoubleSide,
    })
  );
  hpBarFill.position.set(-barW * 0.5, 0, 0.01);
  hpBarGroup.add(hpBarFill);
  root.add(hpBarGroup);

  // Cache unique MeshStandardMaterials on this enemy for impact flash
  const flashMaterials: Array<{
    mat: THREE.MeshStandardMaterial;
    baseEmissive: THREE.Color;
    baseIntensity: number;
  }> = [];
  const seenMats = new Set<THREE.Material>();
  for (const hm of hitMeshes) {
    const m = hm.material;
    if (m instanceof THREE.MeshStandardMaterial && !seenMats.has(m)) {
      seenMats.add(m);
      flashMaterials.push({
        mat: m,
        baseEmissive: m.emissive.clone(),
        baseIntensity: m.emissiveIntensity,
      });
    }
  }
  const hitFlashColor = new THREE.Color(0xc4181e);
  let lastFlashAmount = 0;

  const setHitFlash = (amount: number) => {
    const clamped = Math.max(0, Math.min(1, amount));
    if (clamped === 0 && lastFlashAmount === 0) return;
    lastFlashAmount = clamped;
    for (const entry of flashMaterials) {
      if (clamped > 0.01) {
        entry.mat.emissive.copy(entry.baseEmissive).lerp(hitFlashColor, clamped * 0.85);
        entry.mat.emissiveIntensity = entry.baseIntensity + clamped * 1.85;
      } else {
        entry.mat.emissive.copy(entry.baseEmissive);
        entry.mat.emissiveIntensity = entry.baseIntensity;
      }
    }
  };

  const phaseOffset = Math.random() * Math.PI * 2;
  const animateWalk = (elapsed: number, speedFactor: number, hitRecoil: number) => {
    const strideRate =
      type === 'golem'
        ? 3.1 + speedFactor * 1.1
        : type === 'berserker'
        ? 6.6 + speedFactor * 2.4
        : 4.8 + speedFactor * 1.9;
    const t = elapsed * strideRate + phaseOffset;

    // Weighted, critically damped hit flinch (eliminates frantic cartoon shaking)
    const recoilPitch = -hitRecoil * 0.16;
    const recoilRoll = hitRecoil > 0.02 ? Math.sin(elapsed * 13 + phaseOffset) * hitRecoil * 0.045 : 0;

    if (type === 'dreadship') {
      // Heavy buoyant airship heave, subtle nautical roll & rapid spinning brass stern propellers
      const heave = Math.sin(elapsed * 1.35 + phaseOffset) * 0.14;
      bodyGroup.position.y = 3.55 + heave - hitRecoil * 0.12;
      bodyGroup.rotation.x = Math.cos(elapsed * 1.15 + phaseOffset) * 0.035 + recoilPitch * 0.45;
      bodyGroup.rotation.z = Math.sin(elapsed * 0.95 + phaseOffset) * 0.05 + recoilRoll;
      const propAngle = elapsed * (15 + speedFactor * 4);
      for (let i = 0; i < propellers.length; i++) {
        propellers[i].rotation.z = i % 2 === 0 ? propAngle : -propAngle;
      }
    } else if (leftInnerWing && rightInnerWing && leftOuterWing && rightOuterWing) {
      // Asymmetrical aerodynamic power-downstroke vs tucked recovery upstroke
      const wingFreq = type === 'dragon' ? 3.2 : type === 'harpy' ? 6.8 : 4.8;
      const cycle = elapsed * wingFreq + phaseOffset;
      const s = Math.sin(cycle);
      // Sharpened downstroke & softer tucked upstroke
      const asym = s + 0.24 * Math.sin(cycle * 2 - 0.5);
      const innerAmp = type === 'harpy' ? 0.56 : type === 'dragon' ? 0.44 : 0.48;
      const innerFlap = asym * innerAmp + 0.04;
      // Outer pinion folds on the upstroke to reduce drag, extends flat on downstroke
      const outerFold = Math.sin(cycle - 0.72) * (type === 'harpy' ? 0.48 : 0.42) - 0.16;

      leftInnerWing.rotation.z = innerFlap;
      rightInnerWing.rotation.z = -innerFlap;
      leftOuterWing.rotation.z = outerFold;
      rightOuterWing.rotation.z = -outerFold;

      // Subtle aerodynamic lift coupled to wing downstroke
      const baseAlt = type === 'dragon' ? 3.85 : type === 'harpy' ? 2.65 : 3.05;
      const liftAmp = type === 'harpy' ? 0.14 : 0.18;
      bodyGroup.position.y = baseAlt - s * liftAmp - hitRecoil * 0.16;
      bodyGroup.rotation.x = Math.cos(cycle) * 0.045 + recoilPitch * 0.7;
      bodyGroup.rotation.z = Math.sin(elapsed * 1.6 + phaseOffset) * 0.055 + recoilRoll;

      if (dragonNeck && dragonHead && dragonJaw) {
        dragonNeck.rotation.y = Math.sin(elapsed * 1.3 + phaseOffset) * 0.08;
        dragonNeck.rotation.x = s * 0.04;
        dragonHead.rotation.y = Math.sin(elapsed * 1.6 + phaseOffset) * 0.07;
        dragonJaw.rotation.x = 0.16 + Math.max(0, Math.sin(elapsed * 2.1 + phaseOffset)) * 0.18 + hitRecoil * 0.26;
      }

      // Weighted trailing tail wave
      for (let i = 0; i < tailSegments.length; i++) {
        tailSegments[i].rotation.y = Math.sin(elapsed * 2.8 - i * 0.65 + phaseOffset) * (0.11 + i * 0.025);
        tailSegments[i].rotation.x = Math.cos(cycle - i * 0.5) * 0.05;
      }
    } else if (type === 'witch') {
      // Grounded measured occult stride with sweeping cloak lean (zero cartoon hover-bounce)
      bodyGroup.position.y = 0.04 + Math.cos(t * 2) * 0.014;
      bodyGroup.rotation.x = 0.07 + recoilPitch;
      bodyGroup.rotation.z = Math.sin(t) * 0.032 + recoilRoll;
      if (weaponArm) {
        weaponArm.rotation.x = -0.06 + Math.sin(t) * 0.1 - hitRecoil * 0.22;
        weaponArm.rotation.z = Math.cos(t * 0.5) * 0.045;
      }
    } else if (type === 'ram') {
      // Heavy iron-bound rolling wheels + faint cobblestone vibration
      bodyGroup.position.y = Math.sin(t * 1.6) * 0.012;
      bodyGroup.rotation.x = recoilPitch * 0.25;
      bodyGroup.rotation.z = recoilRoll * 0.3;
      const wheelRot = elapsed * (2.6 + speedFactor * 1.4);
      for (const w of wheels) {
        w.rotation.x = wheelRot;
      }
    } else if (type === 'golem' && leftLeg && rightLeg) {
      // Heavy seismic stone lumbering gait with shoulder sway
      const step = Math.sin(t);
      const lift = Math.pow(Math.abs(step), 1.4);
      bodyGroup.position.y = lift * 0.035;
      bodyGroup.rotation.x = 0.05 + recoilPitch * 0.4;
      bodyGroup.rotation.z = step * 0.06 + recoilRoll * 0.5;
      leftLeg.rotation.x = step * 0.36;
      rightLeg.rotation.x = -step * 0.36;
      if (weaponArm) {
        weaponArm.rotation.x = -step * 0.26 - hitRecoil * 0.18;
      }
      if (shieldArm) {
        shieldArm.rotation.x = step * 0.26;
      }
    } else if (type === 'cavalier' && leftLeg && rightLeg && backLeftLeg && backRightLeg) {
      // Realistic 4-beat warhorse gallop gait (asymmetric lead/trailing legs + restrained suspension)
      const g = elapsed * (6.4 + speedFactor * 2.1) + phaseOffset;
      bodyGroup.position.y = (Math.sin(g) * 0.5 + 0.5) * 0.055;
      bodyGroup.rotation.x = Math.cos(g) * 0.055 + recoilPitch * 0.7;
      bodyGroup.rotation.z = recoilRoll * 0.6;
      leftLeg.rotation.x = Math.sin(g) * 0.58;
      rightLeg.rotation.x = Math.sin(g + 0.52) * 0.58;
      backLeftLeg.rotation.x = -Math.sin(g + 0.38) * 0.54;
      backRightLeg.rotation.x = -Math.sin(g + 0.92) * 0.54;
      if (weaponArm) {
        weaponArm.rotation.x = Math.sin(g) * 0.06 - hitRecoil * 0.2;
      }
    } else {
      // Grounded military march / aggressive sprint (natural double-frequency heel-strike settle, no cartoon hop)
      const s = Math.sin(t);
      const forwardLean = type === 'berserker' ? 0.15 : type === 'raider' ? 0.1 : 0.04;
      bodyGroup.position.y = (1 - Math.abs(s)) * 0.026;
      bodyGroup.rotation.x = forwardLean + recoilPitch;
      bodyGroup.rotation.z = s * (type === 'berserker' ? 0.055 : 0.032) + recoilRoll;
      if (leftLeg && rightLeg) {
        const legAmp = type === 'berserker' ? 0.64 : type === 'knight' ? 0.42 : 0.52;
        leftLeg.rotation.x = s * legAmp;
        rightLeg.rotation.x = -s * legAmp;
      }
      if (weaponArm) {
        const armAmp = type === 'berserker' ? 0.42 : 0.22;
        weaponArm.rotation.x = -s * armAmp - hitRecoil * 0.28;
      }
      if (shieldArm) {
        const shAmp = type === 'berserker' ? 0.42 : 0.14;
        shieldArm.rotation.x = s * shAmp;
      }
    }
  };

  return {
    root,
    bodyGroup,
    hpBarFill,
    hpBarGroup,
    statusRing,
    hitMeshes,
    setHitFlash,
    animateWalk,
  };
}

/**
 * Builds grounded, realistic medieval 3D Road Traps (Boiling Pitch Tar, Forged Caltrops, Runic Frost Snare)
 */
export function buildTrapModel(type: TrapType): THREE.Group {
  const g = new THREE.Group();

  if (type === 'tar') {
    const tarMat = new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.14,
      metalness: 0.38,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.24, 0.06, 16), tarMat);
    pool.position.y = 0.16;
    g.add(pool);

    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0x2c1d13,
      roughness: 0.2,
      metalness: 0.35,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const r = 0.32 + (i % 3) * 0.25;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 2) * 0.04, 7, 7), bubbleMat);
      b.scale.set(1.2, 0.55, 1.1);
      b.position.set(Math.cos(a) * r, 0.19, Math.sin(a) * r);
      g.add(b);
    }
  } else if (type === 'caltrops') {
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0x808892,
      roughness: 0.34,
      metalness: 0.88,
    });
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.84, 0.98, 14),
      new THREE.MeshBasicMaterial({
        color: 0x5c636d,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.18;
    g.add(baseRing);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + i * 0.37;
      const r = i === 0 ? 0 : 0.3 + (i % 3) * 0.26;
      const spike = new THREE.Mesh(new THREE.TetrahedronGeometry(0.16), spikeMat);
      spike.position.set(Math.cos(a) * r, 0.27, Math.sin(a) * r);
      spike.rotation.set(i * 0.5, i * 1.1, 0.3);
      spike.castShadow = true;
      g.add(spike);
    }
  } else {
    // Runic Frost Snare (carved stone plate + crystalline ice shards)
    const frostMat = new THREE.MeshStandardMaterial({
      color: 0x8be0f7,
      emissive: 0x268eb8,
      emissiveIntensity: 1.05,
      roughness: 0.18,
      metalness: 0.22,
    });
    const runeDisc = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 1.12, 18),
      new THREE.MeshBasicMaterial({
        color: 0x77d6f2,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
      })
    );
    runeDisc.rotation.x = -Math.PI / 2;
    runeDisc.position.y = 0.18;
    g.add(runeDisc);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.5, 5), frostMat);
      shard.position.set(Math.cos(a) * 0.82, 0.34, Math.sin(a) * 0.82);
      shard.rotation.z = -Math.cos(a) * 0.28;
      shard.rotation.x = Math.sin(a) * 0.28;
      g.add(shard);
    }
  }

  return g;
}
