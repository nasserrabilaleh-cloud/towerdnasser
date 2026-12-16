import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BattleAudio } from './audio';
import {
  BUILD_PLOTS,
  canUpgradePath,
  computeTowerStats,
  ENEMY_DEFINITIONS,
  getTowerStatureTitle,
  MAZE_WAYPOINTS,
  STARTING_GOLD,
  STARTING_LIVES,
  TOTAL_WAVES,
  TOWER_DEFINITIONS,
  TRAP_DEFINITIONS,
  WAVES,
} from './data';
import {
  AnimatedEnvHandles,
  buildBattlefieldEnvironment,
  distanceToMazeRoad,
} from './environment';
import { buildEnemyModel, buildTrapModel, EnemyModelRig } from './models/enemies';
import { buildTowerModel, TowerModelRig } from './models/towers';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  CameraPreset,
  ComputedTowerStats,
  EnemyType,
  GameHUDState,
  TargetingMode,
  TowerSnapshot,
  TowerType,
  TrapType,
} from './types';

// Reusable scratch vectors (Zero GC inside render loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _mouse = new THREE.Vector2();

const STORAGE_BEST_WAVE_KEY = 'bastion_of_iron_best_wave_v1';

interface PlacedTower {
  id: string;
  type: TowerType;
  plotId: number;
  position: THREE.Vector3;
  tierA: number;
  tierB: number;
  targeting: TargetingMode;
  totalInvested: number;
  kills: number;
  damageDealt: number;
  stats: ComputedTowerStats;
  cooldown: number;
  recoil: number;
  rig: TowerModelRig;
  hitProxy: THREE.Mesh;
}

interface PlacedTrap {
  id: string;
  type: TrapType;
  position: THREE.Vector3;
  chargesLeft: number;
  mesh: THREE.Group;
  cooldownMap: Map<string, number>;
}

interface ActiveEnemy {
  id: string;
  type: EnemyType;
  maxHp: number;
  hp: number;
  baseSpeed: number;
  baseArmor: number;
  reward: number;
  livesCost: number;
  flying: boolean;
  witchAura: boolean;
  waypointIndex: number;
  progressDist: number;
  position: THREE.Vector3;
  rig: EnemyModelRig;
  // Status effects
  slowAmount: number;
  slowTimer: number;
  stunTimer: number;
  burnDps: number;
  burnTimer: number;
  poisonDps: number;
  poisonTimer: number;
  armorShred: number;
  fireVulnTimer: number;
  fireVulnMult: number;
  witchHasteTimer: number;
  hitFlashTimer: number;
  dead: boolean;
}

interface Projectile {
  mesh: THREE.Object3D;
  sourceTower: PlacedTower;
  targetEnemy: ActiveEnemy | null;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  elapsed: number;
  duration: number;
  arcHeight: number;
  kind: 'arrow' | 'boulder' | 'orb' | 'flask';
  stats: ComputedTowerStats;
  fireColor: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  scaleStart: number;
  scaleEnd: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface TransientBeam {
  object: THREE.Object3D;
  life: number;
  maxLife: number;
}

interface ScheduledSpawn {
  timeRemaining: number;
  enemyType: EnemyType;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  battle: { pos: [-4, 34, 36], target: [2, 0.5, 0] },
  citadel: { pos: [12, 17, 25], target: [29, 4.5, 4] },
  overview: { pos: [0, 52, 16], target: [1, 0, 0] },
  gate: { pos: [-38, 22, 12], target: [-20, 1.5, -8] },
};

export class BattleEngine {
  private container: HTMLElement;
  private onHudChange: (state: GameHUDState) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureSet;
  private env: AnimatedEnvHandles;
  private audio: BattleAudio;
  private raycaster = new THREE.Raycaster();

  // Dynamic groups
  private towersGroup = new THREE.Group();
  private trapsGroup = new THREE.Group();
  private enemiesGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

  // Placement ghost & selection ring
  private ghostGroup = new THREE.Group();
  private rangeCircle: THREE.Mesh;
  private selectionRing: THREE.Mesh;
  private hoverPlotId: number | null = null;
  private hoverRoadPoint: THREE.Vector3 | null = null;

  // Game entities
  private towers: PlacedTower[] = [];
  private traps: PlacedTrap[] = [];
  private enemies: ActiveEnemy[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private beams: TransientBeam[] = [];
  private spawnQueue: ScheduledSpawn[] = [];
  private idCounter = 1;

  // Shared FX geometries
  private particleGeo = new THREE.DodecahedronGeometry(0.18, 0);
  private shockwaveGeo = new THREE.RingGeometry(0.65, 1.0, 24);

  // Core game state
  private phase: GameHUDState['phase'] = 'title';
  private gold = STARTING_GOLD;
  private lives = STARTING_LIVES;
  private wave = 0;
  private waveActive = false;
  private autoStartWave = false; // OFF by default unless user ticks it!
  private autoStartCountdown: number | null = null;
  private gameSpeed: 1 | 2 | 3 = 1;
  private paused = false;
  private bestWave = 0;
  private totalKills = 0;
  private buildMode: GameHUDState['buildMode'] = { kind: 'none' };
  private selectedTowerId: string | null = null;
  private activeWaveBanner: GameHUDState['activeWaveBanner'] = null;
  private waveBannerTimer = 0;
  private notice: string | null = null;
  private noticeTimer = 0;

  // Camera transition & shake
  private cameraPreset: CameraPreset = 'battle';
  private camTransition: {
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  } = {
    active: false,
    targetPos: new THREE.Vector3(),
    targetLook: new THREE.Vector3(),
  };
  private shakeIntensity = 0;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private lastRaycastMs = 0;
  private lastHudPushMs = 0;
  private hudDirty = true;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement, onHudChange: (state: GameHUDState) => void) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.audio = new BattleAudio();

    try {
      const saved = localStorage.getItem(STORAGE_BEST_WAVE_KEY);
      if (saved) this.bestWave = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      // Ignore storage access restrictions
    }

    // 1. Software WebGL probe (renderer string only, never UA)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    // 3. Scene, Atmospheric Highland Sky & Horizon Fog
    this.scene = new THREE.Scene();
    const horizonHex = 0x768fa8;
    this.scene.background = new THREE.Color(horizonHex);
    this.scene.fog = new THREE.FogExp2(horizonHex, 0.0068);

    // Procedural Studio Environment Map for rich metallic PBR armor/brass/water reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Subtle procedural sky dome gradient
    const skyDome = this.createSkyDome();
    this.scene.add(skyDome);

    // 4. Camera & OrbitControls
    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.5, 260);
    this.camera.position.set(16, 20, 29);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = 0.28;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 68;
    this.controls.target.set(22, 4, 4);
    this.controls.addEventListener('start', () => {
      this.camTransition.active = false;
    });

    // 5. Three-Point Dramatic Golden-Hour Medieval Lighting Rig
    const hemi = new THREE.HemisphereLight(0x9ac0e8, 0x3b4931, 0.92);
    hemi.position.set(0, 60, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe1ad, 2.25);
    sun.position.set(28, 46, 26);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 130;
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 48;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7ca2d6, 0.65);
    rim.position.set(-38, 22, -28);
    this.scene.add(rim);

    // 6. Procedural Textures & AAA 3D World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.env = buildBattlefieldEnvironment(this.scene, this.textures);

    this.scene.add(this.towersGroup, this.trapsGroup, this.enemiesGroup, this.fxGroup);

    // Range indicator ring + selection ring + placement ghost
    const rangeGeo = new THREE.RingGeometry(0.955, 1.0, 64);
    rangeGeo.rotateX(-Math.PI / 2);
    this.rangeCircle = new THREE.Mesh(
      rangeGeo,
      new THREE.MeshBasicMaterial({
        color: 0xe8c170,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.rangeCircle.visible = false;
    this.scene.add(this.rangeCircle);

    const selGeo = new THREE.RingGeometry(1.42, 1.66, 24);
    selGeo.rotateX(-Math.PI / 2);
    this.selectionRing = new THREE.Mesh(
      selGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd573,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    this.ghostGroup.visible = false;
    this.scene.add(this.ghostGroup);
    this.shockwaveGeo.rotateX(-Math.PI / 2);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);

    this.pushHudState(true);
    this.lastTimestamp = performance.now();
    this.tick();
  }

  private createSkyDome(): THREE.Mesh {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#1e3552');
    grad.addColorStop(0.35, '#466789');
    grad.addColorStop(0.62, '#7d98b0');
    grad.addColorStop(0.82, '#c8b39a');
    grad.addColorStop(1.0, '#768fa8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(185, 24, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
    );
    return dome;
  }

  // =========================================================================
  // PUBLIC COMMANDS FROM REACT HUD
  // =========================================================================
  public startGame(): void {
    this.resetWorldEntities();
    this.phase = 'playing';
    this.gold = STARTING_GOLD;
    this.lives = STARTING_LIVES;
    this.wave = 0;
    this.waveActive = false;
    this.autoStartCountdown = null;
    this.totalKills = 0;
    this.paused = false;
    this.gameSpeed = 1;
    this.buildMode = { kind: 'none' };
    this.selectedTowerId = null;
    this.activeWaveBanner = null;
    this.setCameraPreset('battle');
    this.audio.playWarHorn();
    this.pushHudState(true);
  }

  public startNextWave(): void {
    if (this.phase !== 'playing') return;
    if (this.waveActive || this.wave >= TOTAL_WAVES) return;

    this.wave += 1;
    this.waveActive = true;
    this.autoStartCountdown = null;

    const waveDef = WAVES[this.wave - 1];
    this.spawnQueue = [];
    for (const grp of waveDef.groups) {
      for (let i = 0; i < grp.count; i++) {
        this.spawnQueue.push({
          timeRemaining: grp.delay + i * grp.interval,
          enemyType: grp.enemy,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.timeRemaining - b.timeRemaining);

    this.activeWaveBanner = {
      wave: waveDef.waveNumber,
      title: waveDef.title,
      subtitle: waveDef.subtitle,
    };
    this.waveBannerTimer = 4.2;

    const hasDragon = waveDef.groups.some((g) => g.enemy === 'dragon');
    if (hasDragon) {
      this.audio.playDragonRoar();
    } else {
      this.audio.playWarHorn();
    }
    this.pushHudState(true);
  }

  public setAutoStartWave(enabled: boolean): void {
    this.autoStartWave = enabled;
    if (!enabled) {
      this.autoStartCountdown = null;
    } else if (
      this.phase === 'playing' &&
      !this.waveActive &&
      this.wave > 0 &&
      this.wave < TOTAL_WAVES
    ) {
      this.autoStartCountdown = 3.0;
    }
    this.pushHudState(true);
  }

  public setGameSpeed(speed: 1 | 2 | 3): void {
    this.gameSpeed = speed;
    this.pushHudState(true);
  }

  public togglePause(): void {
    if (this.phase !== 'playing') return;
    this.paused = !this.paused;
    this.pushHudState(true);
  }

  public toggleMute(): void {
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHudState(true);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
    const cfg = CAMERA_PRESETS[preset];
    this.camTransition.targetPos.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    this.camTransition.targetLook.set(cfg.target[0], cfg.target[1], cfg.target[2]);
    this.camTransition.active = true;
    this.pushHudState(true);
  }

  public setBuildTowerMode(type: TowerType): void {
    if (this.phase !== 'playing') return;
    if (this.buildMode.kind === 'tower' && this.buildMode.type === type) {
      this.cancelBuildMode();
      return;
    }
    this.selectedTowerId = null;
    this.buildMode = { kind: 'tower', type };
    this.rebuildPlacementGhost();
    this.pushHudState(true);
  }

  public setBuildTrapMode(type: TrapType): void {
    if (this.phase !== 'playing') return;
    if (this.buildMode.kind === 'trap' && this.buildMode.type === type) {
      this.cancelBuildMode();
      return;
    }
    this.selectedTowerId = null;
    this.buildMode = { kind: 'trap', type };
    this.rebuildPlacementGhost();
    this.pushHudState(true);
  }

  public cancelBuildMode(): void {
    this.buildMode = { kind: 'none' };
    this.ghostGroup.visible = false;
    this.hoverPlotId = null;
    this.hoverRoadPoint = null;
    this.updateSelectionVisuals();
    this.pushHudState(true);
  }

  public deselectTower(): void {
    this.selectedTowerId = null;
    this.updateSelectionVisuals();
    this.pushHudState(true);
  }

  public setTowerTargeting(towerId: string, mode: TargetingMode): void {
    const t = this.towers.find((x) => x.id === towerId);
    if (!t) return;
    t.targeting = mode;
    this.pushHudState(true);
  }

  public upgradeSelectedTower(path: 'A' | 'B'): void {
    const t = this.towers.find((x) => x.id === this.selectedTowerId);
    if (!t) return;

    const check = canUpgradePath(t.tierA, t.tierB, path);
    if (!check.allowed) {
      this.showNotice(check.reason || 'Cannot upgrade further');
      return;
    }

    const def = TOWER_DEFINITIONS[t.type];
    const nextTierIndex = path === 'A' ? t.tierA : t.tierB;
    const node = path === 'A' ? def.pathA[nextTierIndex] : def.pathB[nextTierIndex];

    if (this.gold < node.cost) {
      this.showNotice(`Need ${node.cost} gold for ${node.name}`);
      return;
    }

    this.gold -= node.cost;
    t.totalInvested += node.cost;
    if (path === 'A') t.tierA += 1;
    else t.tierB += 1;

    t.stats = computeTowerStats(t.type, t.tierA, t.tierB);

    // Rebuild 3D model so tower visibly grows taller & more imposing!
    this.towersGroup.remove(t.rig.root);
    this.disposeObject3D(t.rig.root);

    const newRig = buildTowerModel(t.type, t.tierA, t.tierB, this.textures);
    newRig.root.position.copy(t.position);
    this.towersGroup.add(newRig.root);
    t.rig = newRig;

    // Golden ascending celebration burst
    this.spawnBurst(
      t.position.x,
      t.position.y + 1.8,
      t.position.z,
      0xffd268,
      18,
      4.5,
      0.8
    );
    this.spawnShockwave(t.position.x, t.position.y + 0.25, t.position.z, 2.8, 0xffd268, 0.45);
    this.audio.playBuildOrUpgrade(true);
    this.updateSelectionVisuals();
    this.pushHudState(true);
  }

  public sellSelectedTower(): void {
    const idx = this.towers.findIndex((x) => x.id === this.selectedTowerId);
    if (idx === -1) return;
    const t = this.towers[idx];
    const refund = Math.round(t.totalInvested * 0.75);
    this.gold += refund;

    this.towersGroup.remove(t.rig.root);
    this.towersGroup.remove(t.hitProxy);
    this.disposeObject3D(t.rig.root);
    t.hitProxy.geometry.dispose();
    (t.hitProxy.material as THREE.Material).dispose();
    this.towers.splice(idx, 1);

    // Restore plot brass ring visibility
    const pm = this.env.plotMeshes.get(t.plotId);
    if (pm) pm.ring.visible = true;

    this.spawnBurst(t.position.x, t.position.y + 1.0, t.position.z, 0xcabca4, 12, 3.0, 0.55);
    this.selectedTowerId = null;
    this.audio.playCoin();
    this.updateSelectionVisuals();
    this.pushHudState(true);
  }

  private showNotice(msg: string): void {
    this.notice = msg;
    this.noticeTimer = 2.4;
    this.pushHudState(true);
  }

  // =========================================================================
  // PLACEMENT & INTERACTION
  // =========================================================================
  private rebuildPlacementGhost(): void {
    while (this.ghostGroup.children.length > 0) {
      const c = this.ghostGroup.children[0];
      this.ghostGroup.remove(c);
      this.disposeObject3D(c);
    }

    if (this.buildMode.kind === 'tower') {
      const rig = buildTowerModel(this.buildMode.type, 0, 0, this.textures);
      rig.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = false;
          const cloneMat = (m.material as THREE.Material).clone() as THREE.MeshStandardMaterial;
          cloneMat.transparent = true;
          cloneMat.opacity = 0.6;
          m.material = cloneMat;
        }
      });
      this.ghostGroup.add(rig.root);
    } else if (this.buildMode.kind === 'trap') {
      const trapMesh = buildTrapModel(this.buildMode.type);
      trapMesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = false;
          const cloneMat = (m.material as THREE.Material).clone() as THREE.MeshStandardMaterial;
          cloneMat.transparent = true;
          cloneMat.opacity = 0.72;
          m.material = cloneMat;
        }
      });
      this.ghostGroup.add(trapMesh);
    }
    this.ghostGroup.visible = false;
  }

  private isPlotOccupied(plotId: number): boolean {
    return this.towers.some((t) => t.plotId === plotId);
  }

  private getPlotWorldTop(plotId: number): THREE.Vector3 {
    const pm = this.env.plotMeshes.get(plotId);
    if (!pm) return new THREE.Vector3();
    return new THREE.Vector3(
      pm.group.position.x,
      pm.group.position.y + 0.36,
      pm.group.position.z
    );
  }

  private tryPlaceTowerOnPlot(plotId: number, type: TowerType): void {
    if (this.isPlotOccupied(plotId)) {
      this.showNotice('Plot already occupied');
      return;
    }
    const def = TOWER_DEFINITIONS[type];
    if (this.gold < def.cost) {
      this.showNotice(`Need ${def.cost} gold to build ${def.name}`);
      return;
    }

    this.gold -= def.cost;
    const pos = this.getPlotWorldTop(plotId);
    const rig = buildTowerModel(type, 0, 0, this.textures);
    rig.root.position.copy(pos);
    this.towersGroup.add(rig.root);

    const id = `tower_${this.idCounter++}`;
    const hitProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.55, 5.2, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.position.set(pos.x, pos.y + 2.5, pos.z);
    hitProxy.userData = { towerId: id };
    this.towersGroup.add(hitProxy);

    const tower: PlacedTower = {
      id,
      type,
      plotId,
      position: pos,
      tierA: 0,
      tierB: 0,
      targeting: 'first',
      totalInvested: def.cost,
      kills: 0,
      damageDealt: 0,
      stats: computeTowerStats(type, 0, 0),
      cooldown: 0.15,
      recoil: 0,
      rig,
      hitProxy,
    };
    this.towers.push(tower);

    const pm = this.env.plotMeshes.get(plotId);
    if (pm) pm.ring.visible = false;

    this.spawnBurst(pos.x, pos.y + 0.8, pos.z, 0xd8b46c, 14, 3.2, 0.55);
    this.audio.playBuildOrUpgrade(false);
    this.buildMode = { kind: 'none' };
    this.ghostGroup.visible = false;
    this.selectedTowerId = id;
    this.updateSelectionVisuals();
    this.pushHudState(true);
  }

  private tryPlaceTrapAt(point: THREE.Vector3, type: TrapType): void {
    const def = TRAP_DEFINITIONS[type];
    if (this.gold < def.cost) {
      this.showNotice(`Need ${def.cost} gold for ${def.name}`);
      return;
    }
    // Check spacing against existing traps so they don't stack on identical spot
    for (const tr of this.traps) {
      if (tr.position.distanceTo(point) < 1.8) {
        this.showNotice('Too close to an existing trap');
        return;
      }
    }

    this.gold -= def.cost;
    const mesh = buildTrapModel(type);
    mesh.position.set(point.x, point.y, point.z);
    this.trapsGroup.add(mesh);

    this.traps.push({
      id: `trap_${this.idCounter++}`,
      type,
      position: new THREE.Vector3(point.x, point.y, point.z),
      chargesLeft: def.charges,
      mesh,
      cooldownMap: new Map(),
    });

    this.spawnBurst(point.x, point.y + 0.4, point.z, 0x9aa4b2, 10, 2.5, 0.45);
    this.audio.playBuildOrUpgrade(false);
    // Keep trap build mode active if player still has enough gold to lay multiple quickly!
    if (this.gold < def.cost) {
      this.buildMode = { kind: 'none' };
      this.ghostGroup.visible = false;
      this.rangeCircle.visible = false;
    }
    this.pushHudState(true);
  }

  private updateSelectionVisuals(): void {
    const sel = this.towers.find((t) => t.id === this.selectedTowerId);
    if (sel && this.buildMode.kind === 'none') {
      this.rangeCircle.visible = true;
      this.rangeCircle.position.set(sel.position.x, sel.position.y + 0.08, sel.position.z);
      this.rangeCircle.scale.setScalar(sel.stats.range);
      (this.rangeCircle.material as THREE.MeshBasicMaterial).color.setHex(0xe8c170);

      this.selectionRing.visible = true;
      this.selectionRing.position.set(sel.position.x, sel.position.y + 0.1, sel.position.z);
    } else if (this.buildMode.kind === 'none') {
      this.rangeCircle.visible = false;
      this.selectionRing.visible = false;
    }
  }

  // =========================================================================
  // POINTER & KEYBOARD EVENTS
  // =========================================================================
  private updateMouseFromEvent(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (this.buildMode.kind !== 'none' || this.selectedTowerId) {
      e.preventDefault();
      this.cancelBuildMode();
      this.deselectTower();
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    const now = performance.now();
    if (now - this.lastRaycastMs < 35) return;
    this.lastRaycastMs = now;

    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    if (this.buildMode.kind === 'tower') {
      const pads: THREE.Object3D[] = [];
      this.env.plotMeshes.forEach((v, id) => {
        if (!this.isPlotOccupied(id)) pads.push(v.pad);
      });
      const hits = this.raycaster.intersectObjects(pads, false);
      if (hits.length > 0) {
        const plotId = hits[0].object.userData.plotId as number;
        this.hoverPlotId = plotId;
        const pos = this.getPlotWorldTop(plotId);
        this.ghostGroup.position.copy(pos);
        this.ghostGroup.visible = true;

        const def = TOWER_DEFINITIONS[this.buildMode.type];
        const canAfford = this.gold >= def.cost;
        this.rangeCircle.visible = true;
        this.rangeCircle.position.set(pos.x, pos.y + 0.08, pos.z);
        this.rangeCircle.scale.setScalar(def.baseStats.range);
        (this.rangeCircle.material as THREE.MeshBasicMaterial).color.setHex(
          canAfford ? 0x62d98e : 0xe05252
        );
        this.renderer.domElement.style.cursor = 'pointer';
      } else {
        this.hoverPlotId = null;
        this.ghostGroup.visible = false;
        this.rangeCircle.visible = false;
        this.renderer.domElement.style.cursor = 'crosshair';
      }
    } else if (this.buildMode.kind === 'trap') {
      const hits = this.raycaster.intersectObjects(this.env.roadColliderMeshes, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        // Avoid placing directly inside spawn gate or castle gate
        if (pt.x > -26.5 && pt.x < 22.8 && distanceToMazeRoad(pt.x, pt.z) < 1.35) {
          this.hoverRoadPoint = pt.clone();
          this.ghostGroup.position.set(pt.x, pt.y, pt.z);
          this.ghostGroup.visible = true;

          const def = TRAP_DEFINITIONS[this.buildMode.type];
          const canAfford = this.gold >= def.cost;
          this.rangeCircle.visible = true;
          this.rangeCircle.position.set(pt.x, pt.y + 0.14, pt.z);
          this.rangeCircle.scale.setScalar(def.radius);
          (this.rangeCircle.material as THREE.MeshBasicMaterial).color.setHex(
            canAfford ? 0x67d4e8 : 0xe05252
          );
          this.renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }
      this.hoverRoadPoint = null;
      this.ghostGroup.visible = false;
      this.rangeCircle.visible = false;
      this.renderer.domElement.style.cursor = 'crosshair';
    } else {
      // Hover cursor check for placed towers
      const proxies = this.towers.map((t) => t.hitProxy);
      const hits = this.raycaster.intersectObjects(proxies, false);
      this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.phase !== 'playing' || e.button !== 0) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist > 7) return; // User was orbiting camera

    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    if (this.buildMode.kind === 'tower') {
      const pads: THREE.Object3D[] = [];
      this.env.plotMeshes.forEach((v, id) => {
        if (!this.isPlotOccupied(id)) pads.push(v.pad);
      });
      const hits = this.raycaster.intersectObjects(pads, false);
      if (hits.length > 0) {
        const plotId = hits[0].object.userData.plotId as number;
        this.tryPlaceTowerOnPlot(plotId, this.buildMode.type);
      } else {
        this.cancelBuildMode();
      }
      return;
    }

    if (this.buildMode.kind === 'trap') {
      const hits = this.raycaster.intersectObjects(this.env.roadColliderMeshes, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        if (pt.x > -26.5 && pt.x < 22.8) {
          this.tryPlaceTrapAt(pt, this.buildMode.type);
          return;
        }
      }
      this.cancelBuildMode();
      return;
    }

    // Select placed tower
    const proxies = this.towers.map((t) => t.hitProxy);
    const towerHits = this.raycaster.intersectObjects(proxies, false);
    if (towerHits.length > 0) {
      const towerId = towerHits[0].object.userData.towerId as string;
      this.selectedTowerId = towerId;
      this.updateSelectionVisuals();
      this.pushHudState(true);
    } else {
      if (this.selectedTowerId) {
        this.selectedTowerId = null;
        this.updateSelectionVisuals();
        this.pushHudState(true);
      }
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.phase !== 'playing') return;
    if (e.key === 'Escape') {
      this.cancelBuildMode();
      this.deselectTower();
    } else if (e.key === '1') {
      this.setBuildTowerMode('archer');
    } else if (e.key === '2') {
      this.setBuildTowerMode('trebuchet');
    } else if (e.key === '3') {
      this.setBuildTowerMode('arcane');
    } else if (e.key === '4') {
      this.setBuildTowerMode('bastion');
    } else if (e.key === '5') {
      this.setBuildTowerMode('alchemist');
    } else if (e.key === '6') {
      this.setBuildTrapMode('tar');
    } else if (e.key === '7') {
      this.setBuildTrapMode('caltrops');
    } else if (e.key === '8') {
      this.setBuildTrapMode('frost_snare');
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (!this.waveActive) this.startNextWave();
      else this.togglePause();
    }
  };

  // =========================================================================
  // COMBAT SIMULATION LOOP
  // =========================================================================
  private spawnEnemy(type: EnemyType): void {
    const def = ENEMY_DEFINITIONS[type];
    // Subtle late-wave HP scaling for epic challenge across 15 waves
    const waveScale = 1 + Math.max(0, this.wave - 1) * 0.065;
    const maxHp = Math.round(def.maxHp * waveScale);

    const rig = buildEnemyModel(type, this.textures);
    rig.root.scale.setScalar(def.scale);
    const [sx, sz] = MAZE_WAYPOINTS[0];
    const startPos = new THREE.Vector3(sx, 0.14, sz);
    rig.root.position.copy(startPos);
    this.enemiesGroup.add(rig.root);

    this.enemies.push({
      id: `enemy_${this.idCounter++}`,
      type,
      maxHp,
      hp: maxHp,
      baseSpeed: def.speed,
      baseArmor: def.armor,
      reward: def.reward,
      livesCost: def.livesCost,
      flying: def.flying,
      witchAura: Boolean(def.witchAura),
      waypointIndex: 1,
      progressDist: 0,
      position: startPos,
      rig,
      slowAmount: 0,
      slowTimer: 0,
      stunTimer: 0,
      burnDps: 0,
      burnTimer: 0,
      poisonDps: 0,
      poisonTimer: 0,
      armorShred: 0,
      fireVulnTimer: 0,
      fireVulnMult: 1.0,
      witchHasteTimer: 0,
      hitFlashTimer: 0,
      dead: false,
    });
  }

  private damageEnemy(
    enemy: ActiveEnemy,
    rawDmg: number,
    sourceTower: PlacedTower | null,
    opts?: {
      armorShred?: number;
      isFire?: boolean;
      critChance?: number;
      critMult?: number;
      executeBelowPct?: number;
    }
  ): void {
    if (enemy.dead) return;

    if (opts?.armorShred) {
      enemy.armorShred = Math.max(enemy.armorShred, opts.armorShred);
    }

    const effectiveArmor = Math.max(0, enemy.baseArmor * (1 - enemy.armorShred));
    let dmg = rawDmg * (1 - effectiveArmor);

    if (opts?.isFire && enemy.fireVulnTimer > 0) {
      dmg *= enemy.fireVulnMult;
    }
    if (opts?.critChance && Math.random() < opts.critChance) {
      dmg *= opts.critMult || 1.8;
    }

    enemy.hp -= dmg;
    enemy.hitFlashTimer = 0.09;

    if (sourceTower) {
      sourceTower.damageDealt += Math.round(dmg);
      if (sourceTower.stats.goldOnHit > 0 && Math.random() < 0.45) {
        this.gold += sourceTower.stats.goldOnHit;
      }
    }

    // Execute threshold check (non-boss or low HP boss)
    if (
      opts?.executeBelowPct &&
      enemy.hp > 0 &&
      enemy.hp / enemy.maxHp <= opts.executeBelowPct &&
      enemy.type !== 'dragon'
    ) {
      enemy.hp = 0;
    }

    if (enemy.hp <= 0) {
      this.killEnemy(enemy, sourceTower);
    }
  }

  private killEnemy(enemy: ActiveEnemy, killer: PlacedTower | null): void {
    if (enemy.dead) return;
    enemy.dead = true;
    this.gold += enemy.reward;
    this.totalKills += 1;
    if (killer) killer.kills += 1;

    const burstColor =
      enemy.type === 'dragon'
        ? 0xff5a1f
        : enemy.type === 'witch'
        ? 0xb54cff
        : 0xd9483b;
    this.spawnBurst(
      enemy.position.x,
      enemy.position.y + (enemy.flying ? 3.0 : 1.0),
      enemy.position.z,
      burstColor,
      enemy.type === 'dragon' ? 32 : 11,
      enemy.type === 'dragon' ? 7.5 : 3.6,
      enemy.type === 'dragon' ? 1.1 : 0.55
    );
    if (enemy.type === 'dragon') {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.75);
      this.audio.playExplosion(1.4);
    } else {
      this.audio.playCoin();
    }

    this.enemiesGroup.remove(enemy.rig.root);
    this.disposeObject3D(enemy.rig.root);
    this.hudDirty = true;
  }

  private applyTowerStatusEffects(enemy: ActiveEnemy, stats: ComputedTowerStats): void {
    if (enemy.dead) return;
    if (stats.slowAmount > 0 && stats.slowDuration > 0) {
      enemy.slowAmount = Math.max(enemy.slowAmount, stats.slowAmount);
      enemy.slowTimer = Math.max(enemy.slowTimer, stats.slowDuration);
    }
    if (stats.burnDps > 0 && stats.burnDuration > 0) {
      enemy.burnDps = Math.max(enemy.burnDps, stats.burnDps);
      enemy.burnTimer = Math.max(enemy.burnTimer, stats.burnDuration);
    }
    if (stats.poisonDps > 0 && stats.poisonDuration > 0) {
      enemy.poisonDps = Math.max(enemy.poisonDps, stats.poisonDps);
      enemy.poisonTimer = Math.max(enemy.poisonTimer, stats.poisonDuration);
    }
    if (stats.stunChance > 0 && Math.random() < stats.stunChance) {
      const resist = enemy.type === 'dragon' ? 0.35 : 1.0;
      enemy.stunTimer = Math.max(enemy.stunTimer, stats.stunDuration * resist);
    }
  }

  private selectTargetsForTower(tower: PlacedTower): ActiveEnemy[] {
    const inRange: ActiveEnemy[] = [];
    const rangeSq = tower.stats.range * tower.stats.range;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.flying && !tower.stats.canHitAir) continue;
      const dx = e.position.x - tower.position.x;
      const dz = e.position.z - tower.position.z;
      if (dx * dx + dz * dz <= rangeSq) {
        inRange.push(e);
      }
    }
    if (inRange.length === 0) return [];

    inRange.sort((a, b) => {
      switch (tower.targeting) {
        case 'strong':
          return b.hp - a.hp || b.progressDist - a.progressDist;
        case 'last':
          return a.progressDist - b.progressDist;
        case 'close': {
          const da =
            (a.position.x - tower.position.x) ** 2 +
            (a.position.z - tower.position.z) ** 2;
          const db =
            (b.position.x - tower.position.x) ** 2 +
            (b.position.z - tower.position.z) ** 2;
          return da - db;
        }
        case 'first':
        default:
          return b.progressDist - a.progressDist;
      }
    });

    return inRange.slice(0, Math.max(1, tower.stats.multiShot));
  }

  private fireTowerAt(tower: PlacedTower, targets: ActiveEnemy[]): void {
    const primary = targets[0];
    if (!primary) return;

    // Rotate turret smoothly toward primary target
    const angle = Math.atan2(
      primary.position.x - tower.position.x,
      primary.position.z - tower.position.z
    );
    tower.rig.turret.rotation.y = angle;
    tower.recoil = 1.0;

    const muzzlePos = tower.position.clone().add(tower.rig.muzzleOffset);

    // 1. ARCANE SPIRE — Instant branching chain lightning / cataclysm beam!
    if (tower.type === 'arcane') {
      const isCataclysm = tower.tierB > tower.tierA && tower.tierB >= 2;
      const beamColor = isCataclysm ? 0xf24b88 : 0x5cb3ff;
      this.audio.playArcaneZap();

      for (const firstTarget of targets) {
        const hitSet = new Set<string>();
        let prevPos = muzzlePos.clone();
        let current: ActiveEnemy | null = firstTarget;
        const maxJumps = 1 + tower.stats.chainCount;

        for (let j = 0; j < maxJumps && current; j++) {
          hitSet.add(current.id);
          const curHitPos = current.position
            .clone()
            .add(_vA.set(0, current.flying ? 3.2 : 1.1, 0));
          this.spawnLightningArc(prevPos, curHitPos, beamColor);

          const falloff = Math.pow(0.84, j);
          this.damageEnemy(current, tower.stats.damage * falloff, tower, {
            armorShred: tower.stats.armorShred,
            isFire: isCataclysm,
            critChance: tower.stats.critChance,
            critMult: tower.stats.critMult,
            executeBelowPct: tower.stats.executeBelowPct,
          });
          this.applyTowerStatusEffects(current, tower.stats);

          if (tower.stats.splashRadius > 0 && j === 0) {
            this.applySplashDamage(
              curHitPos,
              tower.stats.splashRadius,
              tower.stats.damage * 0.65,
              tower,
              beamColor,
              true
            );
          }

          prevPos = curHitPos;
          // Find nearest unhit enemy within 6.2m
          let nextBest: ActiveEnemy | null = null;
          let bestDistSq = 6.2 * 6.2;
          for (const cand of this.enemies) {
            if (cand.dead || hitSet.has(cand.id)) continue;
            const dSq = cand.position.distanceToSquared(current.position);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              nextBest = cand;
            }
          }
          current = nextBest;
        }
      }
      return;
    }

    // 2. KNIGHT'S BASTION — Radiant Heavenly Sky-Beam & Golden Cleave Shockwave!
    if (tower.type === 'bastion') {
      const isSolar = tower.tierA >= tower.tierB;
      const beamColor = isSolar ? 0xffd568 : 0xe05248;
      this.audio.playHolySmite();

      for (const tgt of targets) {
        const impactPos = tgt.position.clone().add(_vA.set(0, tgt.flying ? 3.0 : 0.35, 0));
        this.spawnHolyPillar(impactPos, beamColor);
        this.applySplashDamage(
          impactPos,
          tower.stats.splashRadius,
          tower.stats.damage,
          tower,
          beamColor,
          isSolar
        );
      }
      return;
    }

    // 3. PROJECTILE TOWERS (Watchtower Archer, Siege Trebuchet, Frost Alchemist)
    for (const tgt of targets) {
      const targetPos = tgt.position
        .clone()
        .add(new THREE.Vector3(0, tgt.flying ? 3.1 : 1.0, 0));
      const dist = muzzlePos.distanceTo(targetPos);
      const dur = Math.max(0.14, dist / tower.stats.projectileSpeed);

      let mesh: THREE.Object3D;
      let arcH = 1.0;
      let kind: Projectile['kind'] = 'arrow';
      let fireColor = 0xffc15e;

      if (tower.type === 'archer') {
        kind = 'arrow';
        arcH = Math.min(2.2, dist * 0.12);
        const isFlaming = tower.stats.burnDps > 0;
        const heavy = tower.tierA >= 3;
        fireColor = isFlaming ? 0xff7b29 : 0xe8d094;
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(heavy ? 0.065 : 0.04, heavy ? 0.065 : 0.04, heavy ? 1.25 : 0.85, 5),
          new THREE.MeshBasicMaterial({ color: fireColor })
        );
        shaft.rotation.x = Math.PI * 0.5;
        mesh = shaft;
        this.audio.playBowShot(heavy);
      } else if (tower.type === 'trebuchet') {
        kind = 'boulder';
        arcH = Math.max(4.5, dist * 0.38);
        const isFiery = tower.stats.burnDps > 0 || tower.tierB >= 3;
        fireColor = isFiery ? 0xff6a1f : 0x8e867c;
        mesh = new THREE.Mesh(
          new THREE.DodecahedronGeometry(tower.tierA >= 3 ? 0.44 : 0.34, 0),
          new THREE.MeshStandardMaterial({
            color: fireColor,
            emissive: isFiery ? 0xff4500 : 0x000000,
            emissiveIntensity: isFiery ? 1.8 : 0,
            roughness: 0.6,
          })
        );
      } else {
        // Alchemist frost/venom flask
        kind = 'flask';
        arcH = Math.max(2.4, dist * 0.22);
        const isPlague = tower.tierB > tower.tierA;
        fireColor = isPlague ? 0x52eb74 : 0x67e4ff;
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 8),
          new THREE.MeshBasicMaterial({ color: fireColor })
        );
      }

      mesh.position.copy(muzzlePos);
      this.fxGroup.add(mesh);

      this.projectiles.push({
        mesh,
        sourceTower: tower,
        targetEnemy: tgt,
        startPos: muzzlePos.clone(),
        targetPos,
        elapsed: 0,
        duration: dur,
        arcHeight: arcH,
        kind,
        stats: tower.stats,
        fireColor,
      });
    }
  }

  private applySplashDamage(
    center: THREE.Vector3,
    radius: number,
    damage: number,
    sourceTower: PlacedTower,
    vfxColor: number,
    isFire: boolean
  ): void {
    const rSq = radius * radius;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.flying && !sourceTower.stats.canHitAir) continue;
      const dx = e.position.x - center.x;
      const dz = e.position.z - center.z;
      if (dx * dx + dz * dz <= rSq) {
        this.damageEnemy(e, damage, sourceTower, {
          armorShred: sourceTower.stats.armorShred,
          isFire,
          critChance: sourceTower.stats.critChance,
          critMult: sourceTower.stats.critMult,
          executeBelowPct: sourceTower.stats.executeBelowPct,
        });
        this.applyTowerStatusEffects(e, sourceTower.stats);
      }
    }

    this.spawnShockwave(center.x, 0.24, center.z, radius, vfxColor, 0.42);
    this.spawnBurst(center.x, Math.max(0.6, center.y), center.z, vfxColor, 14, 4.8, 0.55);
  }

  private updateSimulation(dt: number): void {
    // Wave banner timer
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) {
        this.activeWaveBanner = null;
        this.hudDirty = true;
      }
    }

    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) {
        this.notice = null;
        this.hudDirty = true;
      }
    }

    if (this.phase !== 'playing' || this.paused) return;

    const simDt = dt * this.gameSpeed;

    // 1. Auto-Start Countdown (ONLY active when autoStartWave checkbox is ticked!)
    if (
      this.autoStartWave &&
      !this.waveActive &&
      this.wave > 0 &&
      this.wave < TOTAL_WAVES &&
      this.autoStartCountdown !== null
    ) {
      this.autoStartCountdown -= dt; // Countdown in real seconds
      this.hudDirty = true;
      if (this.autoStartCountdown <= 0) {
        this.startNextWave();
      }
    }

    // 2. Process Spawn Queue
    if (this.waveActive && this.spawnQueue.length > 0) {
      for (const s of this.spawnQueue) {
        s.timeRemaining -= simDt;
      }
      while (this.spawnQueue.length > 0 && this.spawnQueue[0].timeRemaining <= 0) {
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next.enemyType);
        this.hudDirty = true;
      }
    }

    // 3. Update Enemies, Status Effects, Witch Haste Aura & Road Traps
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Status timers & DoTs
      if (e.slowTimer > 0) {
        e.slowTimer -= simDt;
        if (e.slowTimer <= 0) e.slowAmount = 0;
      }
      if (e.stunTimer > 0) {
        e.stunTimer -= simDt;
      }
      if (e.fireVulnTimer > 0) {
        e.fireVulnTimer -= simDt;
        if (e.fireVulnTimer <= 0) e.fireVulnMult = 1.0;
      }
      if (e.witchHasteTimer > 0) {
        e.witchHasteTimer -= simDt;
      }
      if (e.burnTimer > 0) {
        e.burnTimer -= simDt;
        const mult = e.fireVulnTimer > 0 ? e.fireVulnMult : 1.0;
        e.hp -= e.burnDps * mult * simDt;
        if (e.hp <= 0) {
          this.killEnemy(e, null);
          this.enemies.splice(i, 1);
          continue;
        }
      }
      if (e.poisonTimer > 0) {
        e.poisonTimer -= simDt;
        e.hp -= e.poisonDps * simDt;
        if (e.hp <= 0) {
          this.killEnemy(e, null);
          this.enemies.splice(i, 1);
          continue;
        }
      }

      // Witch haste aura buffs nearby ground allies
      if (e.witchAura) {
        for (const ally of this.enemies) {
          if (ally === e || ally.dead) continue;
          if (ally.position.distanceToSquared(e.position) < 25) {
            ally.witchHasteTimer = 0.6;
          }
        }
      }

      // Road traps affect ground enemies!
      if (!e.flying) {
        for (let ti = this.traps.length - 1; ti >= 0; ti--) {
          const tr = this.traps[ti];
          const trDef = TRAP_DEFINITIONS[tr.type];
          const dSq = e.position.distanceToSquared(tr.position);
          if (dSq <= trDef.radius * trDef.radius) {
            const lastHit = tr.cooldownMap.get(e.id) || -999;
            if (this.elapsedTime - lastHit > 1.35) {
              tr.cooldownMap.set(e.id, this.elapsedTime);
              tr.chargesLeft -= 1;

              e.slowAmount = Math.max(e.slowAmount, trDef.slowAmount);
              e.slowTimer = Math.max(e.slowTimer, trDef.slowDuration);
              if (trDef.freezeDuration) {
                e.stunTimer = Math.max(e.stunTimer, trDef.freezeDuration);
                this.audio.playFrostSplash();
              }
              if (trDef.fireVulnMult) {
                e.fireVulnMult = Math.max(e.fireVulnMult, trDef.fireVulnMult);
                e.fireVulnTimer = Math.max(e.fireVulnTimer, 4.5);
              }
              if (trDef.armorShred) {
                e.armorShred = Math.max(e.armorShred, trDef.armorShred);
              }
              if (trDef.damage > 0) {
                this.damageEnemy(e, trDef.damage, null);
              }
              this.spawnBurst(
                tr.position.x,
                tr.position.y + 0.35,
                tr.position.z,
                tr.type === 'frost_snare' ? 0x6be8ff : tr.type === 'tar' ? 0x3b2a1c : 0xb5bcc7,
                6,
                2.2,
                0.35
              );

              if (tr.chargesLeft <= 0) {
                this.trapsGroup.remove(tr.mesh);
                this.disposeObject3D(tr.mesh);
                this.traps.splice(ti, 1);
                this.hudDirty = true;
              }
              if (e.dead) break;
            }
          }
        }
        if (e.dead) {
          this.enemies.splice(i, 1);
          continue;
        }
      }

      // Movement along the 3D stone labyrinth waypoints
      const hasteMult = e.witchHasteTimer > 0 ? 1.25 : 1.0;
      const slowMult = e.stunTimer > 0 ? 0 : Math.max(0.22, 1 - e.slowAmount);
      const speed = e.baseSpeed * hasteMult * slowMult;

      if (speed > 0 && e.waypointIndex < MAZE_WAYPOINTS.length) {
        const [tx, tz] = MAZE_WAYPOINTS[e.waypointIndex];
        const dx = tx - e.position.x;
        const dz = tz - e.position.z;
        const dist = Math.hypot(dx, dz);
        const step = speed * simDt;

        if (dist <= step) {
          e.position.x = tx;
          e.position.z = tz;
          e.progressDist += dist;
          e.waypointIndex += 1;
        } else {
          const inv = 1 / dist;
          e.position.x += dx * inv * step;
          e.position.z += dz * inv * step;
          e.progressDist += step;
          // Face marching direction smoothly
          const targetYaw = Math.atan2(dx, dz);
          e.rig.bodyGroup.rotation.y = targetYaw;
        }
      }

      // Reached the Grand Citadel Gate!
      if (e.waypointIndex >= MAZE_WAYPOINTS.length) {
        this.lives = Math.max(0, this.lives - e.livesCost);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.65);
        this.audio.playCastleHit();
        this.spawnBurst(25.2, 2.2, 4.0, 0xff4c24, 18, 5.2, 0.7);
        this.enemiesGroup.remove(e.rig.root);
        this.disposeObject3D(e.rig.root);
        this.enemies.splice(i, 1);
        this.hudDirty = true;

        if (this.lives <= 0) {
          this.phase = 'defeat';
          this.waveActive = false;
          this.pushHudState(true);
          return;
        }
        continue;
      }

      // Update Enemy visual transform, HP bar billboard, status ring & walk cycle
      e.rig.root.position.set(e.position.x, e.position.y, e.position.z);
      e.rig.animateWalk(this.elapsedTime, speed);

      const hpRatio = Math.max(0.001, e.hp / e.maxHp);
      e.rig.hpBarFill.scale.x = hpRatio;
      e.rig.hpBarGroup.quaternion.copy(this.camera.quaternion);
      e.rig.hpBarGroup.visible = hpRatio < 0.999 || e.type === 'dragon';

      // Status aura ring color
      const ringMat = e.rig.statusRing.material as THREE.MeshBasicMaterial;
      if (e.stunTimer > 0) {
        ringMat.color.setHex(0x88f2ff);
        ringMat.opacity = 0.85;
      } else if (e.burnTimer > 0) {
        ringMat.color.setHex(0xff6b24);
        ringMat.opacity = 0.72;
      } else if (e.poisonTimer > 0) {
        ringMat.color.setHex(0x52eb74);
        ringMat.opacity = 0.68;
      } else if (e.slowTimer > 0) {
        ringMat.color.setHex(0x58c8f5);
        ringMat.opacity = 0.6;
      } else if (e.witchHasteTimer > 0) {
        ringMat.color.setHex(0xb452ff);
        ringMat.opacity = 0.55;
      } else {
        ringMat.opacity = 0;
      }

      // Brief hit flash
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
      }
    }

    // 4. Update Towers (compute Paladin haste aura + fire at targets)
    for (const tower of this.towers) {
      tower.recoil = Math.max(0, tower.recoil - dt * 3.8);
      tower.rig.animateParts(this.elapsedTime, tower.recoil);

      // Compute nearby Bastion aura speed boost
      let auraBonus = 0;
      for (const other of this.towers) {
        if (other.stats.auraBuffRate > 0) {
          const distSq = other.position.distanceToSquared(tower.position);
          if (distSq <= other.stats.range * other.stats.range) {
            auraBonus = Math.max(auraBonus, other.stats.auraBuffRate);
          }
        }
      }

      tower.cooldown -= simDt * (1 + auraBonus);
      if (tower.cooldown <= 0 && this.enemies.length > 0) {
        const targets = this.selectTargetsForTower(tower);
        if (targets.length > 0) {
          this.fireTowerAt(tower, targets);
          tower.cooldown = 1 / Math.max(0.1, tower.stats.fireRate);
        }
      }
    }

    // 5. Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.elapsed += simDt;
      const t = Math.min(1, p.elapsed / p.duration);

      if (p.targetEnemy && !p.targetEnemy.dead) {
        p.targetPos.set(
          p.targetEnemy.position.x,
          p.targetEnemy.position.y + (p.targetEnemy.flying ? 3.1 : 1.0),
          p.targetEnemy.position.z
        );
      }

      _vB.lerpVectors(p.startPos, p.targetPos, t);
      const parabola = 4 * p.arcHeight * t * (1 - t);
      _vB.y += parabola;

      if (p.kind === 'arrow') {
        const nextT = Math.min(1, t + 0.04);
        _vC.lerpVectors(p.startPos, p.targetPos, nextT);
        _vC.y += 4 * p.arcHeight * nextT * (1 - nextT);
        p.mesh.position.copy(_vB);
        p.mesh.lookAt(_vC);
      } else {
        p.mesh.position.copy(_vB);
        p.mesh.rotation.x += simDt * 6;
        p.mesh.rotation.z += simDt * 4;
      }

      if (t >= 1) {
        if (p.stats.splashRadius > 0) {
          if (p.kind === 'boulder') {
            this.audio.playExplosion(p.sourceTower.tierA >= 3 ? 1.25 : 0.9);
            this.shakeIntensity = Math.max(
              this.shakeIntensity,
              p.sourceTower.tierA >= 3 ? 0.25 : 0.12
            );
          } else if (p.kind === 'flask') {
            this.audio.playFrostSplash();
          }
          this.applySplashDamage(
            p.targetPos,
            p.stats.splashRadius,
            p.stats.damage,
            p.sourceTower,
            p.fireColor,
            p.stats.burnDps > 0
          );
        } else if (p.targetEnemy && !p.targetEnemy.dead) {
          this.damageEnemy(p.targetEnemy, p.stats.damage, p.sourceTower, {
            armorShred: p.stats.armorShred,
            isFire: p.stats.burnDps > 0,
            critChance: p.stats.critChance,
            critMult: p.stats.critMult,
            executeBelowPct: p.stats.executeBelowPct,
          });
          this.applyTowerStatusEffects(p.targetEnemy, p.stats);
          this.spawnBurst(p.targetPos.x, p.targetPos.y, p.targetPos.z, p.fireColor, 5, 2.4, 0.3);
        }

        this.fxGroup.remove(p.mesh);
        this.disposeObject3D(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 6. Check Wave Completion
    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      const waveDef = WAVES[this.wave - 1];
      this.gold += waveDef.rewardBonus;
      if (this.wave > this.bestWave) {
        this.bestWave = this.wave;
        try {
          localStorage.setItem(STORAGE_BEST_WAVE_KEY, String(this.bestWave));
        } catch {
          // ignore
        }
      }

      if (this.wave >= TOTAL_WAVES) {
        this.phase = 'victory';
        this.audio.playBuildOrUpgrade(true);
        this.pushHudState(true);
      } else {
        this.audio.playBuildOrUpgrade(false);
        this.showNotice(`Wave ${this.wave} cleared! +${waveDef.rewardBonus} gold bonus`);
        if (this.autoStartWave) {
          this.autoStartCountdown = 3.0;
        }
        this.pushHudState(true);
      }
    }
  }

  // =========================================================================
  // COMBAT VFX HELPERS
  // =========================================================================
  private spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    life: number
  ): void {
    const cap = this.isSoftwareGl ? Math.min(count, 8) : count;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < cap; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * s, 1.5 + Math.random() * s * 0.9, Math.sin(a) * s),
        life,
        maxLife: life,
        gravity: 9.8,
        scaleStart: 0.7 + Math.random() * 0.6,
        scaleEnd: 0.05,
      });
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    z: number,
    maxRadius: number,
    colorHex: number,
    duration: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.shockwaveGeo, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(0.2);
    this.fxGroup.add(m);
    this.shockwaves.push({ mesh: m, life: duration, maxLife: duration, maxRadius });
  }

  private spawnLightningArc(from: THREE.Vector3, to: THREE.Vector3, colorHex: number): void {
    const segs = 6;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 0.65;
        p.y += (Math.random() - 0.5) * 0.55;
        p.z += (Math.random() - 0.5) * 0.65;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.fxGroup.add(line);
    this.beams.push({ object: line, life: 0.18, maxLife: 0.18 });
  }

  private spawnHolyPillar(at: THREE.Vector3, colorHex: number): void {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.72, 14, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pillar.position.set(at.x, at.y + 7, at.z);
    this.fxGroup.add(pillar);
    this.beams.push({ object: pillar, life: 0.28, maxLife: 0.28 });
  }

  private updateVfx(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const ratio = 1 - p.life / p.maxLife;
      const sc = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, ratio);
      p.mesh.scale.setScalar(sc);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.fxGroup.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const ratio = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(THREE.MathUtils.lerp(0.2, sw.maxRadius, ratio));
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - ratio) * 0.85;
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.fxGroup.remove(b.object);
        this.disposeObject3D(b.object);
        this.beams.splice(i, 1);
        continue;
      }
      const mat = (b.object as THREE.Mesh | THREE.Line).material as THREE.Material & {
        opacity?: number;
      };
      if (mat && typeof mat.opacity === 'number') {
        mat.opacity = (b.life / b.maxLife) * 0.85;
      }
    }
  }

  // =========================================================================
  // MAIN RENDER LOOP (Software-WebGL Fence-Synced Pacing + GPU rAF)
  // =========================================================================
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;
    this.elapsedTime += dt;

    // Cinematic gentle orbit on Title Screen showcasing the Grand Citadel & Stone Maze
    if (this.phase === 'title') {
      const orbitA = this.elapsedTime * 0.14;
      this.camera.position.set(
        8 + Math.cos(orbitA) * 32,
        24 + Math.sin(orbitA * 0.6) * 3.5,
        4 + Math.sin(orbitA) * 32
      );
      this.controls.target.set(14, 3.2, 2);
      this.controls.update();
    } else {
      if (this.camTransition.active) {
        const lambda = 5.5;
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.camTransition.targetPos.x,
          lambda,
          dt
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.camTransition.targetPos.y,
          lambda,
          dt
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.camTransition.targetPos.z,
          lambda,
          dt
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.camTransition.targetLook.x,
          lambda,
          dt
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.camTransition.targetLook.y,
          lambda,
          dt
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.camTransition.targetLook.z,
          lambda,
          dt
        );
        if (
          this.camera.position.distanceTo(this.camTransition.targetPos) < 0.25 &&
          this.controls.target.distanceTo(this.camTransition.targetLook) < 0.2
        ) {
          this.camTransition.active = false;
        }
      }
      this.controls.update();
    }

    // Subtle battle camera shake
    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.6;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 10, dt);
    }

    // Animate environment (water, banners, flames, breach portal, castle damage fires)
    this.env.update(this.elapsedTime, this.lives / STARTING_LIVES);

    // Subtle rotation on selection ring
    if (this.selectionRing.visible) {
      this.selectionRing.rotation.z = this.elapsedTime * 0.8;
    }

    this.updateSimulation(dt);
    this.updateVfx(dt);

    // Throttled HUD pushes
    if (this.hudDirty && now - this.lastHudPushMs > 120) {
      this.pushHudState(false);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  // =========================================================================
  // SNAPSHOT & CLEANUP
  // =========================================================================
  private buildTowerSnapshot(t: PlacedTower): TowerSnapshot {
    return {
      id: t.id,
      type: t.type,
      plotId: t.plotId,
      tierA: t.tierA,
      tierB: t.tierB,
      targeting: t.targeting,
      totalInvested: t.totalInvested,
      kills: t.kills,
      damageDealt: t.damageDealt,
      stats: t.stats,
      statureTitle: getTowerStatureTitle(t.type, t.tierA, t.tierB),
    };
  }

  private pushHudState(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushMs < 100) return;
    this.lastHudPushMs = now;
    this.hudDirty = false;

    const sel = this.towers.find((t) => t.id === this.selectedTowerId) || null;
    this.onHudChange({
      phase: this.phase,
      gold: this.gold,
      lives: this.lives,
      maxLives: STARTING_LIVES,
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      waveActive: this.waveActive,
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      autoStartWave: this.autoStartWave,
      autoStartCountdown:
        this.autoStartCountdown !== null ? Math.ceil(this.autoStartCountdown) : null,
      gameSpeed: this.gameSpeed,
      paused: this.paused,
      muted: this.audio.isMuted(),
      bestWave: this.bestWave,
      totalKills: this.totalKills,
      buildMode: this.buildMode,
      selectedTower: sel ? this.buildTowerSnapshot(sel) : null,
      activeWaveBanner: this.activeWaveBanner,
      activeTrapsCount: this.traps.length,
      towersBuiltCount: this.towers.length,
      cameraPreset: this.cameraPreset,
      notice: this.notice,
    });
  }

  private resetWorldEntities(): void {
    for (const t of this.towers) {
      this.towersGroup.remove(t.rig.root);
      this.towersGroup.remove(t.hitProxy);
      this.disposeObject3D(t.rig.root);
      t.hitProxy.geometry.dispose();
      (t.hitProxy.material as THREE.Material).dispose();
    }
    this.towers = [];

    for (const tr of this.traps) {
      this.trapsGroup.remove(tr.mesh);
      this.disposeObject3D(tr.mesh);
    }
    this.traps = [];

    for (const e of this.enemies) {
      this.enemiesGroup.remove(e.rig.root);
      this.disposeObject3D(e.rig.root);
    }
    this.enemies = [];

    for (const p of this.projectiles) {
      this.fxGroup.remove(p.mesh);
      this.disposeObject3D(p.mesh);
    }
    this.projectiles = [];

    for (const pt of this.particles) this.fxGroup.remove(pt.mesh);
    this.particles = [];
    for (const sw of this.shockwaves) this.fxGroup.remove(sw.mesh);
    this.shockwaves = [];
    for (const bm of this.beams) {
      this.fxGroup.remove(bm.object);
      this.disposeObject3D(bm.object);
    }
    this.beams = [];
    this.spawnQueue = [];

    this.env.plotMeshes.forEach((v) => {
      v.ring.visible = true;
    });
    this.rangeCircle.visible = false;
    this.selectionRing.visible = false;
    this.ghostGroup.visible = false;
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry && m.geometry !== this.particleGeo && m.geometry !== this.shockwaveGeo) {
        m.geometry.dispose();
      }
      if (m.material) {
        if (Array.isArray(m.material)) {
          m.material.forEach((mt) => mt.dispose());
        } else {
          m.material.dispose();
        }
      }
    });
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = () => {
    this.lastTimestamp = performance.now();
    this.tick();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.resetWorldEntities();
    this.particleGeo.dispose();
    this.shockwaveGeo.dispose();
    this.textures.dispose();
    this.controls.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }
}
