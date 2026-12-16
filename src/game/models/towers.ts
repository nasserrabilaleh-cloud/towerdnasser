import * as THREE from 'three';
import { ARMY_DEFINITIONS } from '../armies';
import { ProceduralTextureSet } from '../textures';
import { ArmyId, TechEra, TowerType } from '../types';

export interface TowerModelRig {
  root: THREE.Group;
  turret: THREE.Group;
  muzzleOffset: THREE.Vector3;
  animateParts: (time: number, recoil: number) => void;
}

interface EraPalette {
  masonry: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  modernMetal: THREE.MeshPhysicalMaterial;
  roof: THREE.MeshStandardMaterial;
  banner: THREE.MeshStandardMaterial;
  emissiveAccent: THREE.MeshStandardMaterial;
}

function makeEraPalette(
  textures: ProceduralTextureSet,
  techEra: TechEra,
  armyId: ArmyId
): EraPalette {
  const army = ARMY_DEFINITIONS[armyId] || ARMY_DEFINITIONS.iron_crown;

  // Masonry evolves from warm weathered fieldstone -> cut ashlar -> imperial dark slate -> ironclad basalt steel
  const stoneColors: Record<TechEra, number> = {
    1: armyId === 'crimson_horde' ? 0x6c5e58 : armyId === 'aether_order' ? 0x8690a0 : 0x9b9282,
    2: armyId === 'crimson_horde' ? 0x5d504c : armyId === 'aether_order' ? 0x7a889e : 0x8f887d,
    3: armyId === 'crimson_horde' ? 0x4b4240 : armyId === 'aether_order' ? 0x62738c : 0x767474,
    4: armyId === 'crimson_horde' ? 0x342d2d : armyId === 'aether_order' ? 0x3b485e : 0x444c56,
  };

  const masonry = new THREE.MeshStandardMaterial({
    color: stoneColors[techEra],
    map: techEra === 4 ? textures.gunmetalColor : textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: techEra === 4 ? 0.06 : 0.12,
    roughness: techEra === 4 ? 0.44 : techEra === 3 ? 0.68 : 0.86,
    metalness: techEra === 4 ? 0.65 : techEra === 3 ? 0.28 : 0.08,
  });

  const trim = new THREE.MeshStandardMaterial({
    color: techEra >= 3 ? 0xd9ad50 : army.metalHex,
    map: techEra >= 3 ? textures.brassColor : textures.stoneColor,
    roughness: techEra >= 3 ? 0.34 : 0.65,
    metalness: techEra >= 3 ? 0.78 : 0.25,
  });

  const wood = new THREE.MeshStandardMaterial({
    color: techEra >= 3 ? 0x665446 : 0x8a6440,
    map: techEra >= 4 ? textures.gunmetalColor : textures.woodColor,
    roughness: techEra >= 4 ? 0.48 : 0.82,
    metalness: techEra >= 4 ? 0.58 : 0.08,
  });

  const metal = new THREE.MeshStandardMaterial({
    color: techEra === 3 ? 0xcfa24a : techEra === 4 ? 0x9aa8b8 : 0x8c96a4,
    map: techEra === 3 ? textures.brassColor : textures.steelColor,
    roughness: techEra >= 3 ? 0.28 : 0.38,
    metalness: techEra >= 3 ? 0.86 : 0.78,
  });

  const modernMetal = new THREE.MeshPhysicalMaterial({
    color: techEra === 4 ? 0x5c6a7d : techEra === 3 ? 0xd4a448 : 0x7b8594,
    map: techEra === 4 ? textures.gunmetalColor : textures.brassColor,
    roughness: techEra === 4 ? 0.26 : 0.34,
    metalness: 0.88,
    clearcoat: techEra >= 3 ? 0.65 : 0.2,
    clearcoatRoughness: 0.22,
  });

  const roof = new THREE.MeshStandardMaterial({
    color: army.bannerHex,
    map: textures.roofSlateColor,
    roughness: 0.56,
    metalness: techEra >= 3 ? 0.42 : 0.16,
  });

  const banner = new THREE.MeshStandardMaterial({
    color: army.bannerHex,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });

  const emissiveAccent = new THREE.MeshStandardMaterial({
    color: army.emissiveHex,
    emissive: army.emissiveHex,
    emissiveIntensity: techEra === 4 ? 1.85 : 1.25,
    roughness: 0.2,
    metalness: 0.3,
  });

  return { masonry, trim, wood, metal, modernMetal, roof, banner, emissiveAccent };
}

function addShadows(obj: THREE.Object3D): void {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

/** Adds Era-specific architectural modernization rings, brass pipes, or glowing steel armor plates */
function applyEraModernizationShell(
  root: THREE.Group,
  baseRadius: number,
  height: number,
  techEra: TechEra,
  pal: EraPalette
): void {
  if (techEra >= 2) {
    // Cut-stone / steel reinforcement collar at parapet level
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius * 0.96, baseRadius * 1.0, 0.22, 8),
      pal.metal
    );
    collar.position.y = height * 0.62;
    root.add(collar);
  }
  if (techEra >= 3) {
    // Imperial brass steam-vents / stabilizer buttresses at 4 corners
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, height * 0.68, 6),
        pal.modernMetal
      );
      pipe.position.set(
        Math.cos(a) * (baseRadius * 0.88),
        height * 0.36,
        Math.sin(a) * (baseRadius * 0.88)
      );
      root.add(pipe);
    }
  }
  if (techEra >= 4) {
    // Ironclad Dreadnought glowing energy conduit ring + armored corner pauldrons
    const conduit = new THREE.Mesh(
      new THREE.TorusGeometry(baseRadius * 0.9, 0.055, 8, 24),
      pal.emissiveAccent
    );
    conduit.rotation.x = Math.PI / 2;
    conduit.position.y = height * 0.78;
    root.add(conduit);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const shieldPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.14),
        pal.modernMetal
      );
      shieldPlate.position.set(
        Math.cos(a) * (baseRadius * 0.94),
        height * 0.42,
        Math.sin(a) * (baseRadius * 0.94)
      );
      shieldPlate.lookAt(0, height * 0.42, 0);
      root.add(shieldPlate);
    }
  }
}

export function buildTowerModel(
  type: TowerType,
  tierA: number,
  tierB: number,
  textures: ProceduralTextureSet,
  techEra: TechEra = 1,
  armyId: ArmyId = 'iron_crown'
): TowerModelRig {
  const root = new THREE.Group();
  const turret = new THREE.Group();
  const pal = makeEraPalette(textures, techEra, armyId);
  const totalTier = tierA + tierB;
  const statureScale = 1 + totalTier * 0.068 + (techEra - 1) * 0.04;
  let animFn: (time: number, recoil: number) => void = () => {};
  let muzzleY = 2.4;

  // =========================================================================
  // 1. ROYAL GOLD MINE (Economy Building — evolves into Steam Foundry & Mint!)
  // =========================================================================
  if (type === 'gold_mine') {
    const goldOreMat = new THREE.MeshStandardMaterial({
      color: 0xffd560,
      map: textures.goldOreColor,
      roughness: 0.48,
      metalness: 0.62,
      emissive: 0x6e4700,
      emissiveIntensity: 0.25 + totalTier * 0.08,
    });
    const pureGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd24c,
      roughness: 0.22,
      metalness: 0.94,
      clearcoat: 0.7,
      emissive: 0x704800,
      emissiveIntensity: 0.3,
    });

    // Rocky gold-veined ore mound & cut stone terrace
    const mound = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.38, 0.6, 8),
      pal.masonry
    );
    mound.position.y = 0.3;
    root.add(mound);

    const oreHeap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), goldOreMat);
    oreHeap.scale.set(1.15, 0.85, 1.0);
    oreHeap.position.set(0, 0.95, -0.18);
    root.add(oreHeap);

    // Timber / Steel Mine Portal Frame
    const frameMat = techEra >= 3 ? pal.modernMetal : pal.wood;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 0.18), frameMat);
    postL.position.set(-0.56, 1.15, 0.56);
    const postR = postL.clone();
    postR.position.x = 0.56;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.2, 0.22), frameMat);
    beam.position.set(0, 1.88, 0.56);
    const tunnel = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.18, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.98 })
    );
    tunnel.position.set(0, 1.15, 0.36);
    root.add(postL, postR, beam, tunnel);

    // Mining rail track & overflowing gold cart
    const cart = new THREE.Group();
    const cartBox = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.4, 0.82), pal.metal);
    cartBox.position.y = 0.3;
    const nuggetPile = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), pureGoldMat);
    nuggetPile.scale.set(1.1, 0.75, 1.2);
    nuggetPile.position.y = 0.54;
    cart.add(cartBox, nuggetPile);
    cart.position.set(0, 0.58, 0.82);
    root.add(cart);

    // Spinning mine hoist / flywheel tower
    const headFrameH = 2.0 + totalTier * 0.22;
    const derrick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.26, headFrameH, 6),
      techEra >= 3 ? pal.modernMetal : pal.wood
    );
    derrick.position.set(0.62, 0.6 + headFrameH / 2, -0.35);
    root.add(derrick);

    const wheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 8, 18), pal.trim);
    const spoke1 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.06), pal.metal);
    const spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), pal.metal);
    wheel.add(rim, spoke1, spoke2);
    wheel.position.set(0.62, 0.6 + headFrameH, -0.35);
    root.add(wheel);

    // Era III+ / High-Tier Steam Smokestack & Gilded Imperial Mint Dome!
    if (techEra >= 3 || tierA >= 2 || tierB >= 2) {
      const stack = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.28, 2.1 + totalTier * 0.2, 8),
        pal.modernMetal
      );
      stack.position.set(-0.62, 1.65, -0.45);
      const stackRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), pal.trim);
      stackRim.rotation.x = Math.PI / 2;
      stackRim.position.set(-0.62, 2.7 + totalTier * 0.1, -0.45);
      root.add(stack, stackRim);
    }

    // Floating spinning golden bullion crown emblem on top!
    const crownCoin = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36 + totalTier * 0.04, 0),
      pureGoldMat
    );
    crownCoin.position.set(0, 2.45 + totalTier * 0.22, 0);
    root.add(crownCoin);

    if (tierB >= 2 || techEra >= 4) {
      const mintDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        pureGoldMat
      );
      mintDome.position.set(0, 1.85, -0.18);
      root.add(mintDome);
    }

    root.add(turret);
    muzzleY = 2.6;
    animFn = (time) => {
      wheel.rotation.z = -time * (1.8 + techEra * 0.45);
      crownCoin.rotation.y = time * 1.15;
      cart.position.z = 0.8 + Math.sin(time * 1.2) * 0.08;
    };
  }

  // =========================================================================
  // 2. COMMAND BEACON / WAR FORGE (Support Buff Building!)
  // =========================================================================
  else if (type === 'war_beacon') {
    const h = 2.8 + totalTier * 0.26;
    const beaconColor = tierB > tierA ? 0xff9442 : 0x52f2c8;
    const crystalMat = new THREE.MeshStandardMaterial({
      color: beaconColor,
      emissive: beaconColor,
      emissiveIntensity: 1.65 + totalTier * 0.15,
      roughness: 0.15,
      metalness: 0.25,
    });

    // Stepped octagonal command dais
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 0.72, 8), pal.masonry);
    dais.position.y = 0.36;
    root.add(dais);

    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.82, h, 8),
      pal.masonry
    );
    column.position.y = 0.72 + h / 2;
    root.add(column);

    applyEraModernizationShell(root, 0.92, h + 0.7, techEra, pal);

    // 4 angled war-braziers / signal pylons around the dais
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pylon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.18, 1.45 + totalTier * 0.1, 6),
        pal.modernMetal
      );
      pylon.position.set(Math.cos(a) * 0.98, 1.05, Math.sin(a) * 0.98);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalMat);
      tip.position.set(Math.cos(a) * 0.98, 1.85 + totalTier * 0.08, Math.sin(a) * 0.98);
      root.add(pylon, tip);
    }

    // Rotating Observatory Telemetry Ring & Levitating Core
    turret.position.y = 0.72 + h + 0.45;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48 + totalTier * 0.05, 0),
      crystalMat
    );
    turret.add(core);

    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.88 + totalTier * 0.05, 0.065, 8, 24),
      pal.trim
    );
    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(1.1 + totalTier * 0.05, 0.05, 8, 24),
      pal.modernMetal
    );
    ringB.rotation.x = Math.PI / 3;
    turret.add(ringA, ringB);

    // Path A Spyglass / Radar Dish
    if (tierA >= 1 || techEra >= 3) {
      const dish = new THREE.Mesh(
        new THREE.ConeGeometry(0.52, 0.24, 12, 1, true),
        pal.modernMetal
      );
      dish.rotation.x = -Math.PI * 0.35;
      dish.position.set(0, 0.45, 0.55);
      turret.add(dish);
    }

    root.add(turret);
    muzzleY = turret.position.y;
    animFn = (time) => {
      core.rotation.y = time * 1.2;
      core.position.y = Math.sin(time * 1.8) * 0.05;
      ringA.rotation.x = time * 0.85;
      ringA.rotation.y = time * 0.55;
      ringB.rotation.y = -time * 1.0;
      ringB.rotation.z = time * 0.4;
    };
  }

  // =========================================================================
  // 3. PRECISION MARKSMAN / BALLISTA / SENTINEL / REAPER TOWERS
  // =========================================================================
  else if (type === 'archer' || type === 'reaper' || type === 'sentinel') {
    const shaftH = 2.6 + totalTier * 0.34;
    const baseR = 0.94 + totalTier * 0.05;

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(baseR * 1.06, baseR * 1.24, 0.78, 16),
      pal.masonry
    );
    plinth.position.y = 0.39;
    root.add(plinth);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(baseR * 0.76, baseR * 0.94, shaftH, 16),
      pal.masonry
    );
    shaft.position.y = 0.78 + shaftH / 2;
    root.add(shaft);

    const deckY = 0.78 + shaftH;
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(baseR * 1.08, baseR * 0.88, 0.42, 16),
      techEra >= 3 ? pal.modernMetal : pal.wood
    );
    deck.position.y = deckY + 0.18;
    root.add(deck);

    const deckCollar = new THREE.Mesh(
      new THREE.TorusGeometry(baseR * 1.05, 0.065, 8, 22),
      pal.trim
    );
    deckCollar.rotation.x = Math.PI * 0.5;
    deckCollar.position.y = deckY + 0.36;
    root.add(deckCollar);

    applyEraModernizationShell(root, baseR, deckY, techEra, pal);

    // Rounded Stone Battlements (chamfered rounded merlons instead of sharp cubes!)
    const merlonGeo = new THREE.CylinderGeometry(0.17, 0.19, 0.42, 10);
    merlonGeo.scale(1.15, 1, 0.7);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const m = new THREE.Mesh(merlonGeo, pal.masonry);
      m.position.set(
        Math.cos(a) * (baseR * 0.96),
        deckY + 0.52,
        Math.sin(a) * (baseR * 0.96)
      );
      m.rotation.y = -a + Math.PI / 2;
      root.add(m);
    }

    // Faction Banner
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.95), pal.banner);
    flag.position.set(0, deckY - 0.55, baseR * 0.88 + 0.04);
    root.add(flag);

    // Weapon Turret — Modernizes visibly across Eras I -> IV!
    turret.position.y = deckY + 0.72;
    const weapon = new THREE.Group();

    if (type === 'sentinel') {
      // Sleek Aether Rail-Lance / Winged Crystal Turret
      const wingMat = pal.modernMetal;
      const prongL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.9 + techEra * 0.2), wingMat);
      prongL.position.set(-0.22, 0.12, 0.65);
      const prongR = prongL.clone();
      prongR.position.x = 0.22;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), pal.emissiveAccent);
      core.position.set(0, 0.16, 0.25);
      weapon.add(prongL, prongR, core);
    } else if (techEra >= 4) {
      // Era IV: Twin Armored Rotary Gatling / Autocannon Turret!
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.72), pal.modernMetal);
      shield.position.y = 0.18;
      weapon.add(shield);
      const barrelOffsets = [-0.24, 0.24];
      for (const bx of barrelOffsets) {
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.09, 1.75, 8),
          pal.metal
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(bx, 0.22, 0.95);
        const muzzleGlow = new THREE.Mesh(
          new THREE.TorusGeometry(0.1, 0.03, 6, 12),
          pal.emissiveAccent
        );
        muzzleGlow.position.set(bx, 0.22, 1.8);
        weapon.add(barrel, muzzleGlow);
      }
    } else if (techEra === 3) {
      // Era III: Imperial Brass Rifle / Swivel Culverin Turret
      const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.9), pal.wood);
      carriage.position.y = 0.14;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.13, 1.75, 10),
        pal.modernMetal
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.28, 0.75);
      weapon.add(carriage, barrel);
      if (tierB >= 2) {
        const b2 = barrel.clone();
        b2.position.x = 0.26;
        barrel.position.x = -0.26;
        weapon.add(b2);
      }
    } else {
      // Era I & II: Heavy Medieval Ballista / Scorpion Crossbow
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 1.48), pal.wood);
      stock.position.set(0, 0.18, 0.28);
      const prod = new THREE.Mesh(
        new THREE.BoxGeometry(1.55 + tierA * 0.14, 0.12, 0.16),
        type === 'reaper' ? pal.metal : pal.wood
      );
      prod.position.set(0, 0.24, 0.74);
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 1.25, 6),
        tierB >= 2 ? pal.emissiveAccent : pal.metal
      );
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(0, 0.3, 0.65);
      weapon.add(stock, prod, bolt);
    }

    turret.add(weapon);
    root.add(turret);
    muzzleY = deckY + 1.05;
    animFn = (_t, recoil) => {
      weapon.position.z = -recoil * 0.26;
    };
  }

  // =========================================================================
  // 4. HEAVY SIEGE ARTILLERY (Trebuchet, Mortar, Hellcannon, Runecaster)
  // =========================================================================
  else if (
    type === 'trebuchet' ||
    type === 'mortar' ||
    type === 'hellcannon' ||
    type === 'runecaster'
  ) {
    const platH = 1.05 + totalTier * 0.18;
    const platR = 1.26 + totalTier * 0.05;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(platR, platR * 1.12, platH, 8),
      pal.masonry
    );
    base.position.y = platH / 2;
    root.add(base);

    applyEraModernizationShell(root, platR * 0.94, platH + 0.5, techEra, pal);

    turret.position.y = platH;
    const pivot = new THREE.Group();

    const isModernCannon =
      techEra >= 3 || type === 'mortar' || type === 'hellcannon' || type === 'runecaster';

    if (isModernCannon) {
      // Heavy Brass Siege Cannon / Obsidian Hellcannon / Runic Mortar / Ironclad Howitzer!
      const carriage = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.45, 1.38),
        techEra >= 3 ? pal.modernMetal : pal.wood
      );
      carriage.position.y = 0.26;
      turret.add(carriage);

      const barrelLen = type === 'mortar' ? 1.45 : 2.15 + totalTier * 0.12;
      const barrelR = type === 'hellcannon' ? 0.34 : 0.26 + tierA * 0.025;
      const barrelMat =
        type === 'hellcannon'
          ? new THREE.MeshStandardMaterial({
              color: 0x261d1c,
              map: textures.gunmetalColor,
              roughness: 0.4,
              metalness: 0.8,
              emissive: 0x992600,
              emissiveIntensity: 0.45 + totalTier * 0.08,
            })
          : pal.modernMetal;

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(barrelR * 0.82, barrelR * 1.18, barrelLen, 12),
        barrelMat
      );
      barrel.rotation.x = type === 'mortar' ? Math.PI * 0.28 : Math.PI * 0.38;
      barrel.position.set(0, 0.82, 0.58);
      pivot.add(barrel);

      // Glowing bore core / brass reinforce rings
      const muzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(barrelR * 0.88, 0.06, 8, 16),
        type === 'runecaster' || type === 'hellcannon' || techEra === 4
          ? pal.emissiveAccent
          : pal.trim
      );
      muzzleRing.position.set(0, 1.24, 1.18);
      muzzleRing.rotation.x = type === 'mortar' ? -Math.PI * 0.22 : -Math.PI * 0.12;
      pivot.add(muzzleRing);

      if (tierB >= 2 || techEra === 4) {
        // Twin-barrel battery on higher upgrades/Era IV
        const bLeft = barrel.clone();
        bLeft.scale.set(0.75, 1, 0.75);
        bLeft.position.x = -0.34;
        const bRight = bLeft.clone();
        bRight.position.x = 0.34;
        pivot.add(bLeft, bRight);
      }

      turret.add(pivot);
      muzzleY = platH + 1.85;
      animFn = (_t, recoil) => {
        pivot.position.z = -recoil * 0.34;
        pivot.rotation.x = -recoil * 0.18;
      };
    } else {
      // Classic Era I & II Counterweight Siege Trebuchet
      const frameH = 1.95 + totalTier * 0.16;
      for (const side of [-0.56, 0.56]) {
        const legA = new THREE.Mesh(new THREE.BoxGeometry(0.18, frameH, 0.18), pal.wood);
        legA.position.set(side, frameH * 0.48, -0.32);
        legA.rotation.x = 0.22;
        const legB = new THREE.Mesh(new THREE.BoxGeometry(0.18, frameH, 0.18), pal.wood);
        legB.position.set(side, frameH * 0.48, 0.32);
        legB.rotation.x = -0.22;
        turret.add(legA, legB);
      }
      pivot.position.set(0, frameH * 0.9, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 3.1), pal.wood);
      arm.position.set(0, 0, -0.32);
      const weight = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), pal.metal);
      weight.position.set(0, -0.58, 0.92);
      const payload = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.32, 0),
        pal.emissiveAccent
      );
      payload.position.set(0, 0.26, -1.68);
      pivot.add(arm, weight, payload);
      turret.add(pivot);
      muzzleY = platH + frameH + 0.9;
      animFn = (_t, recoil) => {
        pivot.rotation.x = -0.28 + recoil * 1.18;
      };
    }

    root.add(turret);
  }

  // =========================================================================
  // 5. ARCANE SPIRE, SOLAR PRISM & CHRONO ASTROLABE (Order of the Aether!)
  // =========================================================================
  else if (type === 'arcane' || type === 'prism' || type === 'chrono') {
    const spireH = 2.85 + totalTier * 0.36;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.24, 0.85, 6),
      pal.masonry
    );
    base.position.y = 0.425;
    root.add(base);

    const obelisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.78, spireH, 6),
      pal.masonry
    );
    obelisk.position.y = 0.85 + spireH / 2;
    root.add(obelisk);

    applyEraModernizationShell(root, 0.86, spireH + 0.8, techEra, pal);

    const glowHex =
      type === 'chrono' ? 0xa385ff : type === 'prism' ? 0x7ef0ff : 0x52b8ff;
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: glowHex,
      emissive: glowHex,
      emissiveIntensity: 1.55 + totalTier * 0.14,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1.0,
    });

    turret.position.y = 0.85 + spireH + 0.65;
    const crystal = new THREE.Mesh(
      type === 'prism'
        ? new THREE.CylinderGeometry(0.14, 0.44, 1.35 + totalTier * 0.1, 6)
        : new THREE.OctahedronGeometry(0.5 + totalTier * 0.06, 0),
      crystalMat
    );
    turret.add(crystal);

    // Intersecting Brass Clockwork Rings / Tesla Coils
    const ringCount = type === 'chrono' ? 3 : techEra >= 3 ? 2 : 1;
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < ringCount; i++) {
      const rMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.74 + i * 0.22 + totalTier * 0.04, 0.055, 8, 22),
        i % 2 === 0 ? pal.trim : pal.modernMetal
      );
      rMesh.rotation.set(i * 0.9, i * 0.6, 0);
      turret.add(rMesh);
      rings.push(rMesh);
    }

    // Era III/IV Tesla Coil Copper Conductors
    if (techEra >= 3) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const rod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.07, 1.25, 6),
          pal.modernMetal
        );
        rod.position.set(Math.cos(a) * 0.72, -0.3, Math.sin(a) * 0.72);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), crystalMat);
        orb.position.set(Math.cos(a) * 0.72, 0.35, Math.sin(a) * 0.72);
        turret.add(rod, orb);
      }
    }

    root.add(turret);
    muzzleY = turret.position.y;
    animFn = (time, recoil) => {
      crystal.position.y = Math.sin(time * 2.0) * 0.055;
      crystal.rotation.y = time * 1.25;
      crystal.scale.setScalar(1 + recoil * 0.14);
      rings.forEach((rg, idx) => {
        rg.rotation.x = time * (0.85 + idx * 0.3) * (idx % 2 === 0 ? 1 : -1);
        rg.rotation.y = time * (0.65 + idx * 0.25);
      });
    };
  }

  // =========================================================================
  // 6. DRAGONFIRE FLAMETHROWER, GLACIAL ALCHEMIST & BLIGHT PLAGUE TOWERS
  // =========================================================================
  else if (type === 'flamethrower' || type === 'alchemist' || type === 'plague') {
    const h = 2.0 + totalTier * 0.24;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.24, 0.75, 8),
      pal.masonry
    );
    base.position.y = 0.375;
    root.add(base);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 1.0, h, 8),
      pal.masonry
    );
    body.position.y = 0.75 + h / 2;
    root.add(body);

    applyEraModernizationShell(root, 0.96, h + 0.75, techEra, pal);

    const fluidHex =
      type === 'flamethrower' ? 0xff5a18 : type === 'plague' ? 0x56f04a : 0x5be4ff;
    const fluidMat = new THREE.MeshStandardMaterial({
      color: fluidHex,
      emissive: fluidHex,
      emissiveIntensity: 1.55,
      roughness: 0.18,
    });

    turret.position.y = 0.75 + h;
    // Pressurized cauldron / tank dome
    const vat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.72, 0.65, 12),
      pal.modernMetal
    );
    vat.position.y = 0.35;
    const glowTop = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), fluidMat);
    glowTop.scale.set(1, 0.55, 1);
    glowTop.position.y = 0.68;
    turret.add(vat, glowTop);

    // Nozzle / Flame Projector
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.13, 1.25 + techEra * 0.14, 10),
      pal.modernMetal
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.52, 0.75);
    const pilotFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), fluidMat);
    pilotFlame.position.set(0, 0.52, 1.45);
    turret.add(nozzle, pilotFlame);

    if (tierB >= 2 || techEra >= 4) {
      const n2 = nozzle.clone();
      n2.position.x = 0.28;
      nozzle.position.x = -0.28;
      turret.add(n2);
    }

    root.add(turret);
    muzzleY = turret.position.y + 0.62;
    animFn = (time, recoil) => {
      const pulse = 1 + Math.sin(time * 9.0) * 0.07 + recoil * 0.22;
      pilotFlame.scale.set(pulse * 0.9, pulse * 1.15, pulse * 0.9);
      glowTop.scale.set(1, 0.54 + Math.sin(time * 2.6) * 0.03, 1);
    };
  }

  // =========================================================================
  // 7A. WYRM-PIERCER BALLISTA / SKY-RAILGUN (Air-Only Heavy Boss Hunter!)
  // =========================================================================
  else if (type === 'skyhunter') {
    const towerH = 2.4 + totalTier * 0.28;
    const baseR = 1.06 + totalTier * 0.04;
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(baseR * 1.06, baseR * 1.22, 0.72, 8),
      pal.masonry
    );
    plinth.position.y = 0.36;
    root.add(plinth);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(baseR * 0.8, baseR * 0.96, towerH, 8),
      pal.masonry
    );
    shaft.position.y = 0.72 + towerH * 0.5;
    root.add(shaft);

    const deckY = 0.72 + towerH;
    const ringTrack = new THREE.Mesh(
      new THREE.TorusGeometry(baseR * 0.86, 0.1, 8, 20),
      pal.trim
    );
    ringTrack.rotation.x = Math.PI * 0.5;
    ringTrack.position.y = deckY + 0.08;
    root.add(ringTrack);

    applyEraModernizationShell(root, baseR * 0.92, deckY, techEra, pal);

    // Steeply elevated gimballed Sky-Harpoon Battery aimed toward the heavens!
    turret.position.y = deckY + 0.48;
    const yokeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 0.32), pal.modernMetal);
    yokeL.position.set(-0.44, 0.36, 0);
    const yokeR = yokeL.clone();
    yokeR.position.x = 0.44;
    const quadrant = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 6, 14, Math.PI * 0.65), pal.trim);
    quadrant.rotation.y = Math.PI * 0.5;
    quadrant.position.set(0.52, 0.46, 0.08);
    turret.add(yokeL, yokeR, quadrant);

    const pitchGroup = new THREE.Group();
    pitchGroup.position.set(0, 0.64, 0);
    pitchGroup.rotation.x = -0.52; // Steeply elevated anti-air pitch!

    const slideGroup = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.24, 1.95),
      techEra >= 3 ? pal.modernMetal : pal.wood
    );
    chassis.position.set(0, 0, 0.35);
    slideGroup.add(chassis);

    if (techEra >= 3) {
      // Era III–IV: Heavy Twin-Rail Sky-Harpoon Cannon / Ironclad Sky-Railgun
      for (const sx of [-0.18, 0.18]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 2.55, 10), pal.modernMetal);
        rail.rotation.x = Math.PI * 0.5;
        rail.position.set(sx, 0.14, 0.92);
        slideGroup.add(rail);
      }
      const coilRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 16), pal.emissiveAccent);
      coilRing.position.set(0, 0.14, 1.82);
      slideGroup.add(coilRing);
    } else {
      // Era I–II: Massive Counterweighted Anti-Dragon Sky-Ballista
      const bowArm = new THREE.Mesh(new THREE.BoxGeometry(2.05 + tierA * 0.14, 0.14, 0.18), pal.metal);
      bowArm.position.set(0, 0.1, 0.92);
      const stringL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.35, 5), pal.trim);
      stringL.position.set(-0.5, 0.12, 0.34);
      stringL.rotation.z = 0.72;
      stringL.rotation.x = Math.PI * 0.5;
      const stringR = stringL.clone();
      stringR.position.x = 0.5;
      stringR.rotation.z = -0.72;
      const harpoon = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 2.15, 6), pal.trim);
      harpoon.rotation.x = Math.PI * 0.5;
      harpoon.position.set(0, 0.18, 0.95);
      const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 4), pal.emissiveAccent);
      spearTip.rotation.x = Math.PI * 0.5;
      spearTip.position.set(0, 0.18, 2.12);
      slideGroup.add(bowArm, stringL, stringR, harpoon, spearTip);
    }

    pitchGroup.add(slideGroup);
    turret.add(pitchGroup);
    root.add(turret);
    muzzleY = deckY + 1.88;
    animFn = (_t, recoil) => {
      slideGroup.position.z = -recoil * 0.42;
      pitchGroup.rotation.x = -0.52 - recoil * 0.08;
    };
  }

  // =========================================================================
  // 7B. SKYBURST FLAK BATTERY (Air-Only Rapid Shrapnel Airburst Cannon!)
  // =========================================================================
  else if (type === 'flak_battery') {
    const platH = 1.45 + totalTier * 0.2;
    const platR = 1.2 + totalTier * 0.04;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(platR, platR * 1.14, platH, 10),
      pal.masonry
    );
    base.position.y = platH * 0.5;
    root.add(base);

    // Armored barbette parapet ring around the flak mount
    const parapet = new THREE.Mesh(
      new THREE.CylinderGeometry(platR * 1.06, platR * 1.06, 0.48, 10, 1, true),
      pal.modernMetal
    );
    parapet.position.y = platH + 0.22;
    root.add(parapet);

    applyEraModernizationShell(root, platR * 0.95, platH + 0.4, techEra, pal);

    turret.position.y = platH + 0.32;
    // Armored gun-shield & rotating turret breech
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.86, 0.18), pal.modernMetal);
    shield.position.set(0, 0.52, 0.48);
    shield.rotation.x = -0.22;
    const breech = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 1.05), pal.metal);
    breech.position.set(0, 0.42, -0.05);
    turret.add(shield, breech);

    // Side brass flak ammunition drums
    for (const sx of [-0.62, 0.62]) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 10), pal.trim);
      drum.rotation.z = Math.PI * 0.5;
      drum.position.set(sx, 0.46, -0.05);
      turret.add(drum);
    }

    // Steeply elevated twin or quad flak barrels
    const pitchGroup = new THREE.Group();
    pitchGroup.position.set(0, 0.62, 0.12);
    pitchGroup.rotation.x = -0.64;

    const barrelGroup = new THREE.Group();
    const isQuad = tierB >= 2 || techEra >= 4;
    const offsets: Array<[number, number]> = isQuad
      ? [
          [-0.24, 0.16],
          [0.24, 0.16],
          [-0.24, -0.14],
          [0.24, -0.14],
        ]
      : [
          [-0.22, 0.04],
          [0.22, 0.04],
        ];
    const bLen = 1.85 + tierA * 0.14;
    for (const [bx, by] of offsets) {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.13, bLen, 10),
        pal.modernMetal
      );
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(bx, by, bLen * 0.5);
      const flashCone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.09, 0.24, 8, 1, true),
        pal.trim
      );
      flashCone.rotation.x = Math.PI * 0.5;
      flashCone.position.set(bx, by, bLen + 0.08);
      barrelGroup.add(barrel, flashCone);
    }

    pitchGroup.add(barrelGroup);
    turret.add(pitchGroup);
    root.add(turret);
    muzzleY = platH + 2.15;
    animFn = (_t, recoil) => {
      barrelGroup.position.z = -recoil * 0.38;
      pitchGroup.rotation.x = -0.64 - recoil * 0.09;
    };
  }

  // =========================================================================
  // 8. KNIGHT'S BASTION & WARLORD KEEP (Command Keeps with Sky-Smite & Aura)
  // =========================================================================
  else {
    const keepH = 2.4 + totalTier * 0.28;
    const w = 1.62 + totalTier * 0.08;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.74, w * 0.84, 0.72, 12),
      pal.masonry
    );
    base.position.y = 0.36;
    root.add(base);

    const baseCollar = new THREE.Mesh(
      new THREE.TorusGeometry(w * 0.72, 0.075, 8, 20),
      pal.trim
    );
    baseCollar.rotation.x = Math.PI * 0.5;
    baseCollar.position.y = 0.72;
    root.add(baseCollar);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.64, w * 0.7, keepH, 12),
      pal.masonry
    );
    body.position.y = 0.72 + keepH / 2;
    root.add(body);

    const topCollar = new THREE.Mesh(
      new THREE.TorusGeometry(w * 0.66, 0.07, 8, 20),
      pal.trim
    );
    topCollar.rotation.x = Math.PI * 0.5;
    topCollar.position.y = 0.72 + keepH;
    root.add(topCollar);

    applyEraModernizationShell(root, w * 0.65, keepH + 0.7, techEra, pal);

    // 4 Smooth Cylindrical Corner Turrets
    const topY = 0.72 + keepH;
    for (const cx of [-w * 0.46, w * 0.46]) {
      for (const cz of [-w * 0.46, w * 0.46]) {
        const corner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.34, keepH + 0.65, 14),
          pal.masonry
        );
        corner.position.set(cx, 0.72 + (keepH + 0.65) / 2, cz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.64, 14), pal.roof);
        cap.position.set(cx, 0.72 + keepH + 0.92, cz);
        root.add(corner, cap);
      }
    }

    // Center War-Standard & Floating Halo / Crimson Brazier
    turret.position.y = topY + 0.6;
    const beaconMat =
      type === 'warlord'
        ? new THREE.MeshStandardMaterial({
            color: 0xff4c29,
            emissive: 0xff3b18,
            emissiveIntensity: 1.65,
          })
        : new THREE.MeshStandardMaterial({
            color: 0xffd25a,
            emissive: 0xffb830,
            emissiveIntensity: 1.55,
          });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.3, 4), pal.trim);
    spire.position.y = 0.45;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68 + totalTier * 0.05, 0.065, 8, 22),
      beaconMat
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.82;
    turret.add(spire, halo);
    root.add(turret);

    muzzleY = topY + 1.45;
    animFn = (time, recoil) => {
      halo.rotation.z = time * 1.1;
      halo.position.y = 0.82 + Math.sin(time * 1.9) * 0.045 + recoil * 0.12;
      halo.scale.setScalar(1 + recoil * 0.14);
    };
  }

  root.scale.setScalar(statureScale);
  addShadows(root);

  return {
    root,
    turret,
    muzzleOffset: new THREE.Vector3(0, muzzleY * statureScale, 0),
    animateParts: animFn,
  };
}
