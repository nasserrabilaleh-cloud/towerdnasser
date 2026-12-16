import * as THREE from 'three';
import { TowerType } from '../types';
import { ProceduralTextureSet } from '../textures';

export interface TowerModelRig {
  root: THREE.Group;
  turret: THREE.Group; // Rotates toward current target
  muzzleOffset: THREE.Vector3; // Local origin for projectiles
  animateParts: (elapsed: number, recoil: number) => void;
}

export function buildTowerModel(
  type: TowerType,
  tierA: number,
  tierB: number,
  textures: ProceduralTextureSet
): TowerModelRig {
  const root = new THREE.Group();
  const turret = new THREE.Group();
  const totalTier = tierA + tierB; // 0..6
  // Towers visibly grow in overall footprint & majestic stature as upgrades accumulate!
  const statureScale = 1.0 + totalTier * 0.065;
  const heightBoost = totalTier * 0.34;

  // Shared PBR materials
  const stoneMat = new THREE.MeshStandardMaterial({
    color: totalTier >= 4 ? 0xada79c : 0x8e8980,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.1,
    roughness: 0.85,
    metalness: 0.05,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x4b4a4e,
    map: textures.stoneColor,
    roughness: 0.88,
    metalness: 0.08,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x765134,
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.08,
    roughness: 0.8,
    metalness: 0.04,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x353a44,
    roughness: 0.34,
    metalness: 0.86,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a24c,
    roughness: 0.24,
    metalness: 0.9,
  });

  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x2c394d,
    map: textures.roofSlateColor,
    roughness: 0.62,
    metalness: 0.2,
  });

  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xa4222b,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  const royalBlueMat = new THREE.MeshStandardMaterial({
    color: 0x244c8a,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9b2f });

  const animatedOrbiters: THREE.Object3D[] = [];
  const animatedBanners: THREE.Object3D[] = [];
  const animatedFlames: THREE.Object3D[] = [];
  let floatingCore: THREE.Object3D | null = null;
  let floatingCoreBaseY = 0;
  let catapultArm: THREE.Object3D | null = null;
  let muzzleY = 2.6 + heightBoost;

  const addBattlementRing = (
    parent: THREE.Group,
    y: number,
    radius: number,
    merlons: number,
    gilded: boolean
  ) => {
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.08, radius * 0.96, 0.32, merlons),
      gilded ? brassMat : darkStoneMat
    );
    rim.position.y = y;
    rim.castShadow = true;
    parent.add(rim);

    for (let i = 0; i < merlons; i++) {
      const a = (i / merlons) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.22), stoneMat);
      m.position.set(Math.cos(a) * radius * 0.98, y + 0.32, Math.sin(a) * radius * 0.98);
      m.rotation.y = -a;
      m.castShadow = true;
      parent.add(m);
    }
  };

  const addBrazier = (parent: THREE.Group, x: number, y: number, z: number, sc = 1) => {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * sc, 0.12 * sc, 0.2 * sc, 7),
      ironMat
    );
    bowl.position.set(x, y, z);
    parent.add(bowl);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.18 * sc, 0.45 * sc, 6), flameMat);
    fl.position.set(x, y + 0.28 * sc, z);
    parent.add(fl);
    animatedFlames.push(fl);
  };

  const addPennant = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.35, 6), brassMat);
    pole.position.set(x, y + 0.65, z);
    parent.add(pole);
    const flagGeo = new THREE.PlaneGeometry(0.75, 0.38);
    flagGeo.translate(0.375, 0, 0);
    const flag = new THREE.Mesh(flagGeo, mat);
    flag.position.set(x, y + 1.05, z);
    parent.add(flag);
    animatedBanners.push(flag);
  };

  // =========================================================================
  // 1. WATCHTOWER (Archer -> Heavy Ballista / Royal Marksmen Keep)
  // =========================================================================
  if (type === 'archer') {
    const baseH = 1.65 + heightBoost;

    if (totalTier === 0) {
      // Base: Sturdy timber watchtower on 4 angled struts
      for (const sx of [-0.62, 0.62]) {
        for (const sz of [-0.62, 0.62]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, baseH, 0.2), woodMat);
          post.position.set(sx, baseH * 0.5, sz);
          post.castShadow = true;
          root.add(post);
        }
      }
      // Cross braces
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.24, 1.68), woodMat);
      deck.position.y = baseH;
      deck.castShadow = true;
      root.add(deck);

      // Low timber parapet
      for (const s of [-1, 1]) {
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.48, 0.14), woodMat);
        p1.position.set(0, baseH + 0.32, s * 0.78);
        root.add(p1);
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 1.68), woodMat);
        p2.position.set(s * 0.78, baseH + 0.32, 0);
        root.add(p2);
      }
    } else {
      // Upgraded: Stone octagonal keep that grows taller & gains buttresses
      const shaftR = 0.84 + totalTier * 0.05;
      const foundation = new THREE.Mesh(
        new THREE.CylinderGeometry(shaftR * 1.15, shaftR * 1.28, 0.55, 8),
        darkStoneMat
      );
      foundation.position.y = 0.28;
      foundation.castShadow = true;
      root.add(foundation);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(shaftR * 0.94, shaftR * 1.06, baseH, 8),
        stoneMat
      );
      shaft.position.y = 0.4 + baseH * 0.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      root.add(shaft);

      // Corner stone buttresses at tier >= 2
      if (totalTier >= 2) {
        for (let b = 0; b < 4; b++) {
          const a = (b / 4) * Math.PI * 2 + Math.PI / 4;
          const buttress = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, baseH * 0.75, 0.48),
            darkStoneMat
          );
          buttress.position.set(
            Math.cos(a) * shaftR * 1.02,
            0.3 + baseH * 0.36,
            Math.sin(a) * shaftR * 1.02
          );
          buttress.rotation.y = -a;
          buttress.castShadow = true;
          root.add(buttress);
        }
      }

      addBattlementRing(root, 0.45 + baseH, shaftR * 1.14, 8, totalTier >= 5);

      if (totalTier >= 3) {
        addPennant(root, -shaftR * 0.95, 0.7 + baseH, 0, tierA >= tierB ? crimsonMat : royalBlueMat);
        addPennant(root, shaftR * 0.95, 0.7 + baseH, 0, tierA >= tierB ? crimsonMat : royalBlueMat);
      }
    }

    const deckY = (totalTier === 0 ? baseH + 0.14 : baseH + 0.62);
    turret.position.y = deckY;
    muzzleY = deckY + 0.85;

    // Path A: Scorpion Ballista / Twin Dragonslayer Harpoon!
    if (tierA >= 2 && tierA >= tierB) {
      const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.55, 8), ironMat);
      mount.position.y = 0.28;
      turret.add(mount);

      const stockCount = tierA >= 4 ? 2 : 1;
      for (let i = 0; i < stockCount; i++) {
        const xOff = stockCount === 2 ? (i === 0 ? -0.34 : 0.34) : 0;
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 1.55), woodMat);
        stock.position.set(xOff, 0.68, 0.15);
        stock.castShadow = true;
        turret.add(stock);

        // Swept steel torsion arms
        const arms = new THREE.Mesh(
          new THREE.BoxGeometry(tierA >= 3 ? 1.5 : 1.15, 0.12, 0.16),
          tierA >= 4 ? brassMat : ironMat
        );
        arms.position.set(xOff, 0.72, 0.65);
        arms.castShadow = true;
        turret.add(arms);

        // Loaded bolt tip
        const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 5), brassMat);
        bolt.rotation.x = Math.PI * 0.5;
        bolt.position.set(xOff, 0.78, 1.0);
        turret.add(bolt);
      }
      if (tierA >= 2) {
        addBrazier(turret, -0.78, 0.45, 0.25, 0.85);
        addBrazier(turret, 0.78, 0.45, 0.25, 0.85);
      }
    } else {
      // Base / Path B: Royal Marksman Gallery + Soaring Slate Roof at Tier 3+
      const archerCount = tierB >= 3 ? 2 : 1;
      for (let i = 0; i < archerCount; i++) {
        const xo = archerCount === 2 ? (i === 0 ? -0.34 : 0.34) : 0;
        const torso = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.2, 0.55, 7),
          tierB >= 2 ? royalBlueMat : crimsonMat
        );
        torso.position.set(xo, 0.35, 0);
        turret.add(torso);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), ironMat);
        head.position.set(xo, 0.74, 0);
        turret.add(head);
        const bow = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.04, 6, 12, Math.PI),
          tierB >= 4 ? brassMat : woodMat
        );
        bow.rotation.y = Math.PI * 0.5;
        bow.position.set(xo, 0.52, 0.32);
        turret.add(bow);
      }

      // Grand Royal Spire Roof above the marksmen at Tier B >= 3
      if (tierB >= 3) {
        for (let p = 0; p < 4; p++) {
          const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.35, 6), brassMat);
          col.position.set(Math.cos(a) * 0.85, deckY + 0.68, Math.sin(a) * 0.85);
          root.add(col);
        }
        const spireRoof = new THREE.Mesh(
          new THREE.ConeGeometry(1.38, tierB >= 4 ? 2.1 : 1.55, 8),
          slateMat
        );
        spireRoof.position.y = deckY + 1.25 + (tierB >= 4 ? 1.0 : 0.72);
        spireRoof.castShadow = true;
        root.add(spireRoof);

        const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), brassMat);
        finial.position.y = deckY + (tierB >= 4 ? 3.4 : 2.85);
        root.add(finial);
      }
    }
    root.add(turret);
  }

  // =========================================================================
  // 2. SIEGE TREBUCHET (Counterweight Catapult -> Greek Fire / Brass Bombard)
  // =========================================================================
  else if (type === 'trebuchet') {
    const platH = 0.55 + totalTier * 0.28;
    const platR = 1.18 + totalTier * 0.06;

    const bastion = new THREE.Mesh(
      new THREE.CylinderGeometry(platR, platR * 1.15, platH, 8),
      totalTier >= 1 ? stoneMat : darkStoneMat
    );
    bastion.position.y = platH * 0.5;
    bastion.castShadow = true;
    bastion.receiveShadow = true;
    root.add(bastion);

    if (totalTier >= 2) {
      addBattlementRing(root, platH, platR * 1.02, 8, totalTier >= 5);
    }

    turret.position.y = platH + 0.08;
    muzzleY = platH + 2.4;

    if (tierB >= 3 && tierB > tierA) {
      // Path B Tier 3-4: Imperial Brass Siege Bombard / Multi-Barrel Thunder Battery!
      const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.45, 1.45), woodMat);
      carriage.position.y = 0.35;
      carriage.castShadow = true;
      turret.add(carriage);

      // Iron wheels
      for (const sx of [-0.74, 0.74]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.14, 12), ironMat);
        wheel.rotation.z = Math.PI * 0.5;
        wheel.position.set(sx, 0.38, 0.1);
        turret.add(wheel);
      }

      const barrels = tierB >= 4 ? 3 : 2;
      for (let b = 0; b < barrels; b++) {
        const xo = barrels === 3 ? (b - 1) * 0.44 : (b - 0.5) * 0.52;
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.25, 1.85, 10),
          tierB >= 4 ? brassMat : ironMat
        );
        barrel.rotation.x = Math.PI * 0.38;
        barrel.position.set(xo, 0.92, 0.42);
        barrel.castShadow = true;
        turret.add(barrel);

        const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 12), brassMat);
        muzzleRing.rotation.x = Math.PI * 0.38;
        muzzleRing.position.set(xo, 1.25, 1.24);
        turret.add(muzzleRing);
      }
      addBrazier(turret, -0.78, 0.55, -0.55, 0.9);
      addBrazier(turret, 0.78, 0.55, -0.55, 0.9);
    } else {
      // Base & Path A: Towering Timber & Iron War-Trebuchet with Swinging Arm!
      const frameScale = 1.0 + totalTier * 0.11;
      const baseFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.4 * frameScale, 0.24, 1.85 * frameScale),
        woodMat
      );
      baseFrame.position.y = 0.14;
      baseFrame.castShadow = true;
      turret.add(baseFrame);

      // Twin A-frame uprights
      for (const sx of [-0.52 * frameScale, 0.52 * frameScale]) {
        const leg1 = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 1.95 * frameScale, 0.18),
          tierA >= 3 ? ironMat : woodMat
        );
        leg1.position.set(sx, 0.95 * frameScale, 0.32);
        leg1.rotation.x = -0.26;
        leg1.castShadow = true;
        turret.add(leg1);

        const leg2 = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 1.95 * frameScale, 0.18),
          tierA >= 3 ? ironMat : woodMat
        );
        leg2.position.set(sx, 0.95 * frameScale, -0.32);
        leg2.rotation.x = 0.26;
        leg2.castShadow = true;
        turret.add(leg2);
      }

      // Pivoting throwing arm + counterweight
      const armGroup = new THREE.Group();
      armGroup.position.set(0, 1.72 * frameScale, 0);
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.18, 2.75 * frameScale),
        woodMat
      );
      beam.position.z = -0.35;
      beam.castShadow = true;
      armGroup.add(beam);

      // Heavy iron counterweight box
      const weight = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.68, 0.68),
        tierA >= 1 ? ironMat : darkStoneMat
      );
      weight.position.set(0, -0.35, 0.85 * frameScale);
      weight.castShadow = true;
      armGroup.add(weight);

      // Glowing magma / stone boulder in sling cup
      const stoneMatAmmo =
        tierA >= 2
          ? new THREE.MeshStandardMaterial({
              color: 0xff5a1f,
              emissive: 0xff4400,
              emissiveIntensity: 1.8,
              roughness: 0.4,
            })
          : darkStoneMat;
      const ammo = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), stoneMatAmmo);
      ammo.position.set(0, 0.2, -1.55 * frameScale);
      armGroup.add(ammo);

      turret.add(armGroup);
      catapultArm = armGroup;

      if (tierA >= 2) {
        addBrazier(turret, -0.82, 0.35, 0.6, 1.0);
        addBrazier(turret, 0.82, 0.35, 0.6, 1.0);
      }
      if (tierA >= 4) {
        addPennant(root, -platR * 0.9, platH + 0.3, 0, crimsonMat);
        addPennant(root, platR * 0.9, platH + 0.3, 0, crimsonMat);
      }
    }
    root.add(turret);
  }

  // =========================================================================
  // 3. ARCANE SPIRE (Rune Plinth -> Stormcaller Obelisk / Runic Cataclysm)
  // =========================================================================
  else if (type === 'arcane') {
    const isCataclysm = tierB > tierA && tierB >= 2;
    const primaryGlow = isCataclysm ? 0xe84878 : 0x4ca6ff;
    const crystalMat = new THREE.MeshStandardMaterial({
      color: primaryGlow,
      emissive: primaryGlow,
      emissiveIntensity: 1.6 + totalTier * 0.25,
      roughness: 0.14,
      metalness: 0.25,
    });
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x262835,
      roughness: 0.35,
      metalness: 0.55,
    });

    const spireH = 1.9 + totalTier * 0.46;

    // Carved hexagonal stepped plinth
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.32, 0.48, 6), darkStoneMat);
    step1.position.y = 0.24;
    step1.castShadow = true;
    root.add(step1);

    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55 + totalTier * 0.04, 0.88 + totalTier * 0.05, spireH, 6),
      totalTier >= 2 ? obsidianMat : stoneMat
    );
    column.position.y = 0.45 + spireH * 0.5;
    column.castShadow = true;
    root.add(column);

    // Glowing inlaid rune collar bands
    const bands = 1 + Math.min(3, Math.floor(totalTier / 2));
    for (let b = 0; b < bands; b++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.76 - b * 0.06 + totalTier * 0.03, 0.065, 6, 18),
        crystalMat
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 0.9 + b * (spireH / (bands + 0.3));
      root.add(ring);
    }

    // Gothic flying buttress fins at higher tiers
    if (totalTier >= 2) {
      const finCount = totalTier >= 4 ? 6 : 3;
      for (let f = 0; f < finCount; f++) {
        const a = (f / finCount) * Math.PI * 2;
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, spireH * 0.85, 0.56),
          totalTier >= 4 ? brassMat : obsidianMat
        );
        fin.position.set(
          Math.cos(a) * (0.85 + totalTier * 0.04),
          0.6 + spireH * 0.42,
          Math.sin(a) * (0.85 + totalTier * 0.04)
        );
        fin.rotation.y = -a;
        fin.castShadow = true;
        root.add(fin);
      }
    }

    // Floating Arcane Crystal Core atop the Spire
    const coreY = spireH + 1.15;
    muzzleY = coreY;
    const coreGroup = new THREE.Group();
    coreGroup.position.y = coreY;

    const crystalSize = 0.44 + totalTier * 0.075;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(crystalSize, 0), crystalMat);
    crystal.scale.set(0.82, 1.55, 0.82);
    coreGroup.add(crystal);

    // Orbiting brass astrolabe rings & rune shards
    if (totalTier >= 1) {
      const astro1 = new THREE.Mesh(
        new THREE.TorusGeometry(crystalSize * 1.65, 0.055, 8, 24),
        brassMat
      );
      coreGroup.add(astro1);
      animatedOrbiters.push(astro1);
    }
    if (totalTier >= 3) {
      const astro2 = new THREE.Mesh(
        new THREE.TorusGeometry(crystalSize * 2.15, 0.05, 8, 24),
        crystalMat
      );
      astro2.rotation.x = Math.PI * 0.45;
      coreGroup.add(astro2);
      animatedOrbiters.push(astro2);
    }
    if (totalTier >= 4) {
      const orbGroup = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.2, 0),
          isCataclysm ? obsidianMat : crystalMat
        );
        shard.position.set(Math.cos(a) * 1.18, 0, Math.sin(a) * 1.18);
        orbGroup.add(shard);
      }
      coreGroup.add(orbGroup);
      animatedOrbiters.push(orbGroup);
    }

    root.add(coreGroup);
    floatingCore = coreGroup;
    floatingCoreBaseY = coreY;
    turret.position.y = coreY;
    root.add(turret);
  }

  // =========================================================================
  // 4. KNIGHT'S BASTION (Guardhouse -> Solar Paladin Cathedral / Warlord Keep)
  // =========================================================================
  else if (type === 'bastion') {
    const keepH = 1.65 + totalTier * 0.4;
    const keepW = 1.55 + totalTier * 0.1;
    const isSolar = tierA >= tierB;

    const body = new THREE.Mesh(new THREE.BoxGeometry(keepW, keepH, keepW), stoneMat);
    body.position.y = keepH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // Four Corner Turret Pillars that rise with stature
    const cornerOff = keepW * 0.48;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28 + totalTier * 0.02, 0.34 + totalTier * 0.02, keepH + 0.55, 8),
          totalTier >= 3 ? darkStoneMat : stoneMat
        );
        pillar.position.set(sx * cornerOff, (keepH + 0.55) * 0.5, sz * cornerOff);
        pillar.castShadow = true;
        root.add(pillar);

        if (totalTier >= 2) {
          const cap = new THREE.Mesh(
            new THREE.ConeGeometry(0.36 + totalTier * 0.02, 0.72, 8),
            isSolar ? brassMat : ironMat
          );
          cap.position.set(sx * cornerOff, keepH + 0.9, sz * cornerOff);
          root.add(cap);
        }
      }
    }

    // Mounted heraldic shields on walls
    const shieldMat = new THREE.MeshStandardMaterial({
      color: isSolar ? 0xe5b85c : 0x9b222a,
      roughness: 0.32,
      metalness: 0.75,
    });
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2;
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.1, 6), shieldMat);
      sh.rotation.z = Math.PI * 0.5;
      sh.rotation.y = a;
      sh.position.set(Math.cos(a) * (keepW * 0.52), keepH * 0.55, Math.sin(a) * (keepW * 0.52));
      root.add(sh);
    }

    // Glowing Sun Dome (Path A) OR Spiked Iron Crown & War-Standards (Path B)
    const topY = keepH + 0.25;
    muzzleY = topY + 1.4;
    if (isSolar) {
      const sunMat = new THREE.MeshStandardMaterial({
        color: 0xffe294,
        emissive: 0xffb738,
        emissiveIntensity: 1.4 + totalTier * 0.25,
        roughness: 0.18,
        metalness: 0.4,
      });

      if (totalTier >= 2) {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(keepW * 0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
          brassMat
        );
        dome.position.y = topY;
        dome.castShadow = true;
        root.add(dome);
      }

      const sunCore = new THREE.Group();
      sunCore.position.y = topY + (totalTier >= 2 ? 1.1 : 0.75);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 + totalTier * 0.05, 1), sunMat);
      sunCore.add(orb);

      if (totalTier >= 3) {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75 + totalTier * 0.06, 0.06, 8, 24), brassMat);
        sunCore.add(halo);
        animatedOrbiters.push(halo);
      }
      root.add(sunCore);
      floatingCore = sunCore;
      floatingCoreBaseY = sunCore.position.y;
    } else {
      // Warlord Citadel: heavy iron war-crown, crossed steel blades, crimson standards
      const warCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(keepW * 0.46, keepW * 0.52, 0.75, 8),
        ironMat
      );
      warCrown.position.y = topY + 0.35;
      warCrown.castShadow = true;
      root.add(warCrown);

      // Crossed giant steel halberd blades
      for (const s of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9 + totalTier * 0.18, 0.26), ironMat);
        blade.position.set(0, topY + 1.0, 0);
        blade.rotation.z = s * 0.42;
        root.add(blade);
      }
      addBrazier(root, 0, topY + 0.85, 0, 1.15);
    }

    if (totalTier >= 1) {
      addPennant(root, -cornerOff, keepH + 0.3, cornerOff, isSolar ? brassMat : crimsonMat);
      addPennant(root, cornerOff, keepH + 0.3, -cornerOff, isSolar ? brassMat : crimsonMat);
    }

    turret.position.y = topY + 0.6;
    root.add(turret);
  }

  // =========================================================================
  // 5. FROST ALCHEMIST (Apothecary -> Glacial Spire / Plague Crucible)
  // =========================================================================
  else if (type === 'alchemist') {
    const isPlague = tierB > tierA;
    const liquidColor = isPlague ? 0x4de06b : 0x62e2ff;
    const liquidMat = new THREE.MeshStandardMaterial({
      color: liquidColor,
      emissive: liquidColor,
      emissiveIntensity: 1.5 + totalTier * 0.2,
      roughness: 0.15,
      metalness: 0.15,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xb86e44,
      roughness: 0.28,
      metalness: 0.85,
    });

    const towerH = 1.45 + totalTier * 0.38;
    const rad = 0.92 + totalTier * 0.05;

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.95, rad * 1.12, towerH, 10),
      stoneMat
    );
    base.position.y = towerH * 0.5;
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    // Copper pressurized alchemical pipes wrapping the sides
    const pipeCount = 2 + Math.min(4, totalTier);
    for (let p = 0; p < pipeCount; p++) {
      const a = (p / pipeCount) * Math.PI * 2;
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, towerH + 0.45, 7),
        copperMat
      );
      pipe.position.set(Math.cos(a) * (rad * 1.02), towerH * 0.55, Math.sin(a) * (rad * 1.02));
      pipe.castShadow = true;
      root.add(pipe);
    }

    // Glowing Alchemical Vat / Cryo Conservatory Dome atop
    const vatY = towerH + 0.32;
    muzzleY = vatY + 1.0;

    const vatRim = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.9, rad * 0.72, 0.62, 10),
      copperMat
    );
    vatRim.position.y = vatY;
    vatRim.castShadow = true;
    root.add(vatRim);

    const vatPool = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.78, rad * 0.78, 0.16, 10), liquidMat);
    vatPool.position.y = vatY + 0.28;
    root.add(vatPool);

    const topGroup = new THREE.Group();
    topGroup.position.y = vatY + 0.95;

    if (!isPlague) {
      // Path A: Glacial Cryo-Crystal Spire + orbiting ice shards
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.36 + totalTier * 0.05, 1.25 + totalTier * 0.24, 6),
        liquidMat
      );
      spire.position.y = 0.2;
      topGroup.add(spire);

      const shardRing = new THREE.Group();
      const shards = 3 + Math.min(4, totalTier);
      for (let k = 0; k < shards; k++) {
        const a = (k / shards) * Math.PI * 2;
        const sh = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 5), liquidMat);
        sh.position.set(Math.cos(a) * (0.78 + totalTier * 0.06), 0.1, Math.sin(a) * (0.78 + totalTier * 0.06));
        sh.rotation.z = Math.PI;
        shardRing.add(sh);
      }
      topGroup.add(shardRing);
      animatedOrbiters.push(shardRing);
    } else {
      // Path B: Plague-Fire Crucible + Brass Chimney Condenser Stacks
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.45 + totalTier * 0.05, 10, 10),
        liquidMat
      );
      topGroup.add(sphere);

      const stackRing = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 8), liquidMat);
        vial.position.set(Math.cos(a) * 0.85, 0.05, Math.sin(a) * 0.85);
        stackRing.add(vial);
      }
      topGroup.add(stackRing);
      animatedOrbiters.push(stackRing);
    }

    root.add(topGroup);
    floatingCore = topGroup;
    floatingCoreBaseY = topGroup.position.y;
    turret.position.y = vatY + 0.5;
    root.add(turret);
  }

  root.scale.setScalar(statureScale);

  const animateParts = (elapsed: number, recoil: number) => {
    if (floatingCore) {
      floatingCore.position.y = floatingCoreBaseY + Math.sin(elapsed * 2.8) * 0.14;
      floatingCore.rotation.y = elapsed * 0.75;
    }
    for (let i = 0; i < animatedOrbiters.length; i++) {
      const o = animatedOrbiters[i];
      o.rotation.y = elapsed * (i % 2 === 0 ? 1.4 : -1.1);
      o.rotation.x = Math.sin(elapsed * 0.9 + i) * 0.45;
    }
    for (let i = 0; i < animatedBanners.length; i++) {
      animatedBanners[i].rotation.y = Math.sin(elapsed * 3.5 + i) * 0.25;
    }
    for (let i = 0; i < animatedFlames.length; i++) {
      const fl = 0.85 + Math.sin(elapsed * 15 + i * 2) * 0.2;
      animatedFlames[i].scale.set(1, fl, 1);
    }
    if (catapultArm) {
      // Swing catapult throwing arm dramatically during shot recoil!
      catapultArm.rotation.x = -0.35 + recoil * 1.45;
    }
  };

  return {
    root,
    turret,
    muzzleOffset: new THREE.Vector3(0, muzzleY * statureScale, 0),
    animateParts,
  };
}
