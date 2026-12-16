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
    hitMeshes.push(mesh);
    return mesh;
  };

  // Contact shadow disc grounded at Y=0.04
  const shadowSize = type === 'dragon' ? 3.8 : type === 'ram' ? 2.6 : 1.35;
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: type === 'dragon' || type === 'wyvern' ? 0.42 : 0.65,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.04;
  root.add(shadowMesh);

  // Status ring on ground (frost blue / burn orange / poison green)
  const statusRingMat = new THREE.MeshBasicMaterial({
    color: 0x62e2ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const statusRing = new THREE.Mesh(
    new THREE.RingGeometry(shadowSize * 0.42, shadowSize * 0.56, 16),
    statusRingMat
  );
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.06;
  root.add(statusRing);

  // Materials
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8e98a6,
    roughness: 0.28,
    metalness: 0.85,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x2d3038,
    roughness: 0.42,
    metalness: 0.8,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e2a,
    roughness: 0.86,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0x9e1f28,
    roughness: 0.65,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd1a98a,
    roughness: 0.78,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6c482c,
    roughness: 0.85,
  });

  let leftWing: THREE.Object3D | null = null;
  let rightWing: THREE.Object3D | null = null;
  let leftLeg: THREE.Object3D | null = null;
  let rightLeg: THREE.Object3D | null = null;
  let weaponArm: THREE.Object3D | null = null;
  let hpBarY = 2.0;

  // =========================================================================
  // 1. IRON MARAUDER (Footman)
  // =========================================================================
  if (type === 'footman') {
    leftLeg = register(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.16), leatherMat));
    leftLeg.position.set(-0.14, 0.26, 0);
    rightLeg = register(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.16), leatherMat));
    rightLeg.position.set(0.14, 0.26, 0);
    bodyGroup.add(leftLeg, rightLeg);

    const torso = register(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.32), leatherMat));
    torso.position.y = 0.82;
    bodyGroup.add(torso);

    const pauldrons = register(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 0.36), darkIronMat));
    pauldrons.position.y = 1.08;
    bodyGroup.add(pauldrons);

    const head = register(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), skinMat));
    head.position.y = 1.3;
    bodyGroup.add(head);

    const helm = register(
      new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 8), darkIronMat)
    );
    helm.position.y = 1.44;
    bodyGroup.add(helm);

    // Buckler shield
    const shield = register(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 8), woodMat));
    shield.rotation.z = Math.PI * 0.5;
    shield.position.set(-0.36, 0.85, 0.16);
    bodyGroup.add(shield);

    // Axe arm
    weaponArm = new THREE.Group();
    weaponArm.position.set(0.35, 0.96, 0.08);
    const axeHandle = register(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 5), woodMat));
    axeHandle.rotation.x = Math.PI * 0.35;
    axeHandle.position.set(0, -0.05, 0.24);
    const axeBlade = register(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.22), steelMat));
    axeBlade.position.set(0, 0.1, 0.52);
    weaponArm.add(axeHandle, axeBlade);
    bodyGroup.add(weaponArm);
    hpBarY = 1.95;
  }

  // =========================================================================
  // 2. SHADOW RAIDER (Fast Hooded Skirmisher)
  // =========================================================================
  else if (type === 'raider') {
    const cloakMat = new THREE.MeshStandardMaterial({ color: 0x262934, roughness: 0.82 });
    leftLeg = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.14), darkIronMat));
    leftLeg.position.set(-0.12, 0.27, 0);
    rightLeg = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.14), darkIronMat));
    rightLeg.position.set(0.12, 0.27, 0);
    bodyGroup.add(leftLeg, rightLeg);

    const cloak = register(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.88, 7), cloakMat));
    cloak.position.y = 0.82;
    bodyGroup.add(cloak);

    const hood = register(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 7), cloakMat));
    hood.position.set(0, 1.38, -0.02);
    hood.rotation.x = -0.2;
    bodyGroup.add(hood);

    const scarf = register(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), crimsonMat));
    scarf.position.y = 1.18;
    bodyGroup.add(scarf);

    // Twin daggers
    for (const sx of [-0.32, 0.32]) {
      const blade = register(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.48), steelMat));
      blade.position.set(sx, 0.78, 0.28);
      bodyGroup.add(blade);
    }
    hpBarY = 1.95;
  }

  // =========================================================================
  // 3. IRONCLAD KNIGHT (Heavy Plate + Visored Helm + Kite Shield + Sword)
  // =========================================================================
  else if (type === 'knight') {
    leftLeg = register(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.58, 0.2), steelMat));
    leftLeg.position.set(-0.17, 0.29, 0);
    rightLeg = register(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.58, 0.2), steelMat));
    rightLeg.position.set(0.17, 0.29, 0);
    bodyGroup.add(leftLeg, rightLeg);

    const cuirass = register(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.42), steelMat));
    cuirass.position.y = 0.9;
    bodyGroup.add(cuirass);

    const tabard = register(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.45), crimsonMat));
    tabard.position.y = 0.75;
    bodyGroup.add(tabard);

    const helm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.38, 8), steelMat));
    helm.position.y = 1.46;
    bodyGroup.add(helm);

    const plume = register(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.42), crimsonMat));
    plume.position.set(0, 1.72, -0.06);
    bodyGroup.add(plume);

    // Tall Kite Shield
    const shield = register(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.76, 0.46), darkIronMat));
    shield.position.set(-0.42, 0.88, 0.16);
    bodyGroup.add(shield);

    // Broadsword
    weaponArm = new THREE.Group();
    weaponArm.position.set(0.42, 1.0, 0.08);
    const sword = register(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.86, 0.12), steelMat));
    sword.position.set(0, 0.26, 0.28);
    sword.rotation.x = 0.45;
    weaponArm.add(sword);
    bodyGroup.add(weaponArm);
    hpBarY = 2.25;
  }

  // =========================================================================
  // 4. BLIGHT WITCH (Pointed Hat, Violet Cloak, Glowing Arcane Staff, Hovering)
  // =========================================================================
  else if (type === 'witch') {
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x3b1f4f, roughness: 0.72 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xbe5aff,
      emissive: 0xa438ff,
      emissiveIntensity: 2.0,
    });

    const robe = register(new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.15, 8), robeMat));
    robe.position.y = 0.75;
    bodyGroup.add(robe);

    const head = register(new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), skinMat));
    head.position.y = 1.42;
    bodyGroup.add(head);

    const brim = register(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.06, 10), darkIronMat));
    brim.position.y = 1.56;
    bodyGroup.add(brim);

    const hatCone = register(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 8), robeMat));
    hatCone.position.set(0, 1.88, -0.04);
    hatCone.rotation.x = -0.18;
    bodyGroup.add(hatCone);

    // Arcane staff with glowing crystal orb
    const staff = register(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.65, 6), woodMat));
    staff.position.set(0.42, 0.95, 0.16);
    bodyGroup.add(staff);

    const orb = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat));
    orb.position.set(0.42, 1.82, 0.16);
    bodyGroup.add(orb);
    hpBarY = 2.45;
  }

  // =========================================================================
  // 5. DREAD CAVALIER (Armored Warhorse + Dark Lance Knight)
  // =========================================================================
  else if (type === 'cavalier') {
    const horseMat = new THREE.MeshStandardMaterial({ color: 0x262124, roughness: 0.7 });
    const bardingMat = new THREE.MeshStandardMaterial({
      color: 0x454b58,
      roughness: 0.35,
      metalness: 0.78,
    });

    // Horse torso & barding
    const hBody = register(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, 1.38), horseMat));
    hBody.position.y = 0.82;
    bodyGroup.add(hBody);

    const barding = register(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.42, 0.92), bardingMat));
    barding.position.set(0, 0.85, 0.15);
    bodyGroup.add(barding);

    const hNeck = register(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.34), horseMat));
    hNeck.position.set(0, 1.18, 0.66);
    hNeck.rotation.x = 0.45;
    bodyGroup.add(hNeck);

    const hHead = register(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.52), bardingMat));
    hHead.position.set(0, 1.36, 0.92);
    hHead.rotation.x = 0.25;
    bodyGroup.add(hHead);

    // Legs
    leftLeg = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), horseMat));
    leftLeg.position.set(-0.22, 0.31, 0.45);
    rightLeg = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), horseMat));
    rightLeg.position.set(0.22, 0.31, -0.45);
    bodyGroup.add(leftLeg, rightLeg);

    // Rider
    const rider = register(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.65, 0.36), darkIronMat));
    rider.position.set(0, 1.38, -0.05);
    bodyGroup.add(rider);

    const helm = register(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 6), steelMat));
    helm.position.set(0, 1.88, -0.05);
    bodyGroup.add(helm);

    // Long Jousting Lance
    const lance = register(new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.9, 6), steelMat));
    lance.rotation.x = Math.PI * 0.5;
    lance.position.set(0.36, 1.38, 0.85);
    bodyGroup.add(lance);

    const cape = register(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.65, 0.08), crimsonMat));
    cape.position.set(0, 1.3, -0.35);
    cape.rotation.x = 0.32;
    bodyGroup.add(cape);
    hpBarY = 2.45;
  }

  // =========================================================================
  // 6. SIEGE BATTERING RAM (Armored Timber Roof, Iron Ram Head, 4 Wheels)
  // =========================================================================
  else if (type === 'ram') {
    const hull = register(new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.88, 1.85), woodMat));
    hull.position.y = 0.72;
    bodyGroup.add(hull);

    // Pitched armored iron roof + heavy iron ridge beam
    const pitchedRoof = register(new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.95), darkIronMat));
    pitchedRoof.position.y = 1.24;
    bodyGroup.add(pitchedRoof);

    const roofRidge = register(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 1.98), steelMat));
    roofRidge.position.y = 1.48;
    bodyGroup.add(roofRidge);

    // Massive iron-capped battering log protruding forward
    const ramLog = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.35, 8), woodMat));
    ramLog.rotation.x = Math.PI * 0.5;
    ramLog.position.set(0, 0.65, 0.38);
    bodyGroup.add(ramLog);

    const ramHead = register(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 7), steelMat));
    ramHead.rotation.x = Math.PI * 0.5;
    ramHead.position.set(0, 0.65, 1.65);
    bodyGroup.add(ramHead);

    // 4 Heavy Iron-Rimmed Wheels
    for (const sx of [-0.72, 0.72]) {
      for (const sz of [-0.62, 0.62]) {
        const w = register(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 10), darkIronMat));
        w.rotation.z = Math.PI * 0.5;
        w.position.set(sx, 0.36, sz);
        bodyGroup.add(w);
      }
    }
    hpBarY = 2.15;
  }

  // =========================================================================
  // 7. CRIMSON WYVERN & 8. ANCIENT DREAD DRAGON (Articulated Flapping Wings!)
  // =========================================================================
  else if (type === 'wyvern' || type === 'dragon') {
    const isBoss = type === 'dragon';
    const scaleMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0x24161b : 0x8a2323,
      roughness: 0.45,
      metalness: isBoss ? 0.38 : 0.22,
    });
    const wingMembraneMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0x5c1814 : 0x591919,
      emissive: isBoss ? 0x450d00 : 0x000000,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const magmaMat = new THREE.MeshStandardMaterial({
      color: 0xff7722,
      emissive: 0xff4c00,
      emissiveIntensity: 2.2,
    });

    // Hover altitude above maze
    bodyGroup.position.y = isBoss ? 3.55 : 2.85;

    const torso = register(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 1.65), scaleMat));
    bodyGroup.add(torso);

    // Glowing magma chest core on Ancient Dread Dragon
    if (isBoss) {
      const chest = register(new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), magmaMat));
      chest.position.set(0, -0.1, 0.42);
      bodyGroup.add(chest);
    }

    // Neck & Horned Head
    const neck = register(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.85), scaleMat));
    neck.position.set(0, 0.22, 1.05);
    neck.rotation.x = -0.25;
    bodyGroup.add(neck);

    const head = register(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.72), scaleMat));
    head.position.set(0, 0.35, 1.55);
    bodyGroup.add(head);

    // Swept horns
    for (const sx of [-0.22, 0.22]) {
      const horn = register(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.55, 5), darkIronMat));
      horn.position.set(sx, 0.62, 1.28);
      horn.rotation.x = -0.85;
      bodyGroup.add(horn);

      // Glowing eyes
      const eye = register(new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), magmaMat));
      eye.position.set(sx * 0.85, 0.42, 1.82);
      bodyGroup.add(eye);
    }

    // Spiked Tail
    const tail = register(new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.8, 6), scaleMat));
    tail.rotation.x = -Math.PI * 0.5;
    tail.position.set(0, 0.02, -1.6);
    bodyGroup.add(tail);

    // Articulated Wings
    const wingSpan = isBoss ? 2.45 : 1.85;
    const makeWing = (side: -1 | 1) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.36, 0.22, 0.18);
      const spar = register(new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.1, 0.14), scaleMat));
      spar.position.set(side * wingSpan * 0.5, 0, 0.28);
      wg.add(spar);

      const mem = register(
        new THREE.Mesh(new THREE.PlaneGeometry(wingSpan, 1.25), wingMembraneMat)
      );
      mem.rotation.x = -Math.PI * 0.5;
      mem.position.set(side * wingSpan * 0.52, -0.04, -0.24);
      wg.add(mem);
      bodyGroup.add(wg);
      return wg;
    };
    leftWing = makeWing(-1);
    rightWing = makeWing(1);

    hpBarY = isBoss ? 5.15 : 4.1;
  }

  // ---------------------------------------------------------------------------
  // CRISP 3D WORLD-SPACE HEALTH BAR ABOVE ENEMY
  // ---------------------------------------------------------------------------
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y = hpBarY;
  const barW = type === 'dragon' ? 2.3 : type === 'ram' ? 1.55 : 1.05;
  const barH = type === 'dragon' ? 0.2 : 0.13;

  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW + 0.08, barH + 0.06),
    new THREE.MeshBasicMaterial({ color: 0x101217, side: THREE.DoubleSide })
  );
  hpBarGroup.add(hpBg);

  const fillGeo = new THREE.PlaneGeometry(barW, barH);
  fillGeo.translate(barW * 0.5, 0, 0);
  const hpBarFill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({
      color: type === 'dragon' ? 0xe04838 : 0xd94444,
      side: THREE.DoubleSide,
    })
  );
  hpBarFill.position.set(-barW * 0.5, 0, 0.01);
  hpBarGroup.add(hpBarFill);
  root.add(hpBarGroup);

  // Cache unique MeshStandardMaterials on this enemy so hit-flash glows bright crimson on impact!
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
  const hitFlashColor = new THREE.Color(0xd91822);
  let lastFlashAmount = 0;

  const setHitFlash = (amount: number) => {
    const clamped = Math.max(0, Math.min(1, amount));
    if (clamped === 0 && lastFlashAmount === 0) return;
    lastFlashAmount = clamped;
    for (const entry of flashMaterials) {
      if (clamped > 0.01) {
        entry.mat.emissive.copy(entry.baseEmissive).lerp(hitFlashColor, clamped * 0.9);
        entry.mat.emissiveIntensity = entry.baseIntensity + clamped * 2.1;
      } else {
        entry.mat.emissive.copy(entry.baseEmissive);
        entry.mat.emissiveIntensity = entry.baseIntensity;
      }
    }
  };

  const phaseOffset = Math.random() * Math.PI * 2;
  const animateWalk = (elapsed: number, speedFactor: number, hitRecoil: number) => {
    const t = elapsed * (5.5 + speedFactor * 2.2) + phaseOffset;
    // Physical backward stagger tilt & impact shudder when hit!
    bodyGroup.rotation.x = -hitRecoil * 0.42;
    bodyGroup.rotation.z = hitRecoil > 0.02 ? Math.sin(elapsed * 55) * hitRecoil * 0.24 : 0;

    if (leftWing && rightWing) {
      const flap = Math.sin(elapsed * (type === 'dragon' ? 4.4 : 6.8) + phaseOffset) * 0.58;
      leftWing.rotation.z = flap;
      rightWing.rotation.z = -flap;
      bodyGroup.position.y =
        (type === 'dragon' ? 3.55 : 2.85) +
        Math.sin(elapsed * 3.8 + phaseOffset) * 0.22 -
        hitRecoil * 0.25;
    } else if (type === 'witch') {
      bodyGroup.position.y = 0.2 + Math.sin(elapsed * 3.5 + phaseOffset) * 0.14;
    } else if (type === 'ram') {
      bodyGroup.position.y = Math.abs(Math.sin(t * 0.6)) * 0.06;
    } else {
      bodyGroup.position.y = Math.abs(Math.sin(t)) * 0.12;
      if (leftLeg && rightLeg) {
        leftLeg.rotation.x = Math.sin(t) * 0.55;
        rightLeg.rotation.x = -Math.sin(t) * 0.55;
      }
      if (weaponArm) {
        weaponArm.rotation.x = Math.sin(t) * 0.3 - hitRecoil * 0.55;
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
 * Builds crisp, ground-hugging 3D Road Traps (Tar Pitch Pit, Iron Caltrops, Runic Frost Snare)
 */
export function buildTrapModel(type: TrapType): THREE.Group {
  const g = new THREE.Group();

  if (type === 'tar') {
    const tarMat = new THREE.MeshStandardMaterial({
      color: 0x191512,
      roughness: 0.12,
      metalness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.25, 0.08, 14), tarMat);
    pool.position.y = 0.16;
    g.add(pool);

    // Subtle ember-lit tar bubbles & wooden pitch bucket edge
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0x3b2618,
      roughness: 0.18,
      metalness: 0.4,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = 0.35 + (i % 3) * 0.25;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.14 + (i % 2) * 0.05, 7, 7), bubbleMat);
      b.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r);
      g.add(b);
    }
  } else if (type === 'caltrops') {
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0x8e99a8,
      roughness: 0.3,
      metalness: 0.88,
    });
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.02, 12),
      new THREE.MeshBasicMaterial({
        color: 0x6f7782,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.18;
    g.add(baseRing);

    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + i * 0.3;
      const r = i === 0 ? 0 : 0.35 + (i % 3) * 0.26;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 4), spikeMat);
      spike.position.set(Math.cos(a) * r, 0.35, Math.sin(a) * r);
      spike.castShadow = true;
      g.add(spike);
    }
  } else {
    // Runic Frost Snare
    const frostMat = new THREE.MeshStandardMaterial({
      color: 0x62e2ff,
      emissive: 0x26b6e8,
      emissiveIntensity: 1.6,
      roughness: 0.18,
      metalness: 0.2,
    });
    const runeDisc = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.18, 18),
      new THREE.MeshBasicMaterial({
        color: 0x6be8ff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    runeDisc.rotation.x = -Math.PI / 2;
    runeDisc.position.y = 0.18;
    g.add(runeDisc);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 5), frostMat);
      shard.position.set(Math.cos(a) * 0.85, 0.36, Math.sin(a) * 0.85);
      shard.rotation.z = -Math.cos(a) * 0.25;
      shard.rotation.x = Math.sin(a) * 0.25;
      g.add(shard);
    }
  }

  return g;
}
