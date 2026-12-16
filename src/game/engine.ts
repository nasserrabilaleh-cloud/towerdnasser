import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  ACHIEVEMENT_MAP,
  AchievementStoreState,
  clearAchievementStore,
  loadAchievementStore,
  saveAchievementStore,
} from './achievements';
import {
  ARMY_DEFINITIONS,
  loadSavedArmyId,
  saveArmyId,
  TECH_ERAS,
} from './armies';
import { BattleAudio, SoundtrackMood } from './audio';
import {
  canUpgradePath,
  computeTowerStats,
  EMPTY_BUFFS,
  ENEMY_DEFINITIONS,
  getEffectiveTowerCost,
  getEffectiveTrapCost,
  getEffectiveUpgradeCost,
  getTowerStatureTitle,
  getWaveDefinition,
  STARTING_GOLD,
  STARTING_LIVES,
  TOTAL_WAVES,
  TOWER_DEFINITIONS,
  TRAP_DEFINITIONS,
} from './data';
import {
  DIFFICULTY_DEFINITIONS,
  loadSavedDifficulty,
  saveDifficulty,
} from './difficulty';
import {
  AnimatedEnvHandles,
  buildBattlefieldEnvironment,
  distanceToMazeRoad,
  isValidFreeBuildTerrain,
  terrainHeightAt,
} from './environment';
import {
  createHeraldryBannerTexture,
  HeraldryConfig,
  loadSavedHeraldry,
  saveHeraldry,
} from './heraldry';
import { calculateCampaignScore, recordCampaignResult } from './leaderboard';
import {
  loadSavedMapId,
  MAP_DEFINITIONS,
  MapBiomeTheme,
  MapDefinition,
  saveMapId,
} from './maps';
import { buildEnemyModel, buildTrapModel, EnemyModelRig } from './models/enemies';
import { buildTowerModel, TowerModelRig } from './models/towers';
import type { IncomingTroopEvent, MultiplayerRoundSpawnEvent } from './multiplayerTypes';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ActiveTowerBuffs,
  ArmyId,
  BattleLogCategory,
  BattleLogEntry,
  CameraPreset,
  ComputedTowerStats,
  DifficultyId,
  EnemyType,
  GameHUDState,
  GameMode,
  MapId,
  TargetingMode,
  TechEra,
  TowerSnapshot,
  TowerType,
  TrapType,
} from './types';

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, alpha);
}

// Reusable scratch vectors (Zero GC inside render loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _mouse = new THREE.Vector2();

const STORAGE_BEST_WAVE_KEY = 'bastion_of_iron_best_wave_v1';
const STORAGE_BEST_ENDLESS_KEY = 'bastion_of_iron_best_endless_v1';
const MIN_TOWER_SPACING = 2.75;
const MAX_GROUND_DECALS = 75;

interface PlacedTower {
  id: string;
  type: TowerType;
  position: THREE.Vector3;
  tierA: number;
  tierB: number;
  targeting: TargetingMode;
  totalInvested: number;
  kills: number;
  damageDealt: number;
  stats: ComputedTowerStats;
  activeBuffs: ActiveTowerBuffs;
  cooldown: number;
  recoil: number;
  targetYaw: number;
  rig: TowerModelRig;
  foundationMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  auraRingMesh?: THREE.Mesh;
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
  facingYaw: number;
  rig: EnemyModelRig;
  // Status effects & visceral hit feedback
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
  hitRecoil: number;
  fromRival?: boolean;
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
  trailTimer: number;
  kind: 'arrow' | 'harpoon' | 'boulder' | 'flak' | 'flask';
  stats: ComputedTowerStats;
  fireColor: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  scaleStart: number;
  scaleEnd: number;
  fadeOpacity: boolean;
}

interface ExplosionCloudSprite {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  startOpacity: number;
  rotSpeed: number;
  startColor: THREE.Color;
  endColor: THREE.Color;
  buoyancy: number;
  drag: number;
}

interface GroundDecal {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  baseOpacity: number;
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
  hpScale?: number;
  speedScale?: number;
  fromRival?: boolean;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  // Framed so the entire stone maze, river drawbridge & Grand Citadel fit cleanly on screen
  battle: { pos: [-2, 40, 42], target: [2, 0.5, 1] },
  citadel: { pos: [11, 18, 25], target: [29, 4.8, 4] },
  overview: { pos: [1, 56, 17], target: [2, 0, 0] },
  gate: { pos: [-38, 22, 14], target: [-20, 1.5, -8] },
};

export class BattleEngine {
  private container: HTMLElement;
  private onHudChange: (state: GameHUDState) => void;
  public onMultiplayerLeak?: (damage: number, enemyName: string) => void;
  public onMultiplayerStatsSync?: (stats: {
    gold: number;
    kills: number;
    towersBuilt: number;
    techEra: TechEra;
  }) => void;
  private mpStatsSyncTimer = 0;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureSet;
  private env: AnimatedEnvHandles;
  private skyDome: THREE.Mesh;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private audio: BattleAudio;
  private raycaster = new THREE.Raycaster();

  // Dynamic groups
  private towersGroup = new THREE.Group();
  private trapsGroup = new THREE.Group();
  private enemiesGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private decalsGroup = new THREE.Group();
  private buffLinksGroup = new THREE.Group();

  // Free placement ghost, footprint disc, range ring & selection ring
  private ghostGroup = new THREE.Group();
  private placementDisc: THREE.Mesh;
  private rangeCircle: THREE.Mesh;
  private selectionRing: THREE.Mesh;
  private foundationMat: THREE.MeshStandardMaterial;

  // Game entities
  private towers: PlacedTower[] = [];
  private traps: PlacedTrap[] = [];
  private enemies: ActiveEnemy[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private explosionSprites: ExplosionCloudSprite[] = [];
  private groundDecals: GroundDecal[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private beams: TransientBeam[] = [];
  private spawnQueue: ScheduledSpawn[] = [];
  private idCounter = 1;

  // Dynamic explosion flash point light (illuminates nearby cobbles, armor & walls!)
  private blastLight: THREE.PointLight;
  private blastLightTimer = 0;
  private blastLightDuration = 0.26;
  private blastLightPeak = 0;
  private lastArmorHitMs = 0;

  // Shared FX geometries & materials
  private particleGeo = new THREE.DodecahedronGeometry(0.15, 0);
  private debrisGeo = new THREE.TetrahedronGeometry(0.18, 0);
  private debrisMat = new THREE.MeshStandardMaterial({
    color: 0x332c26,
    roughness: 0.92,
    metalness: 0.08,
  });
  private decalGeo = new THREE.PlaneGeometry(1, 1);
  private shockwaveGeo = new THREE.RingGeometry(0.72, 1.0, 28);

  // Core game state
  private phase: GameHUDState['phase'] = 'splash';
  private gameMode: GameMode = 'campaign';
  private difficulty: DifficultyId = loadSavedDifficulty();
  private armyId: ArmyId = loadSavedArmyId();
  private techEra: TechEra = 1;
  private gold = DIFFICULTY_DEFINITIONS[loadSavedDifficulty()].startGold || STARTING_GOLD;
  private goldPerSec = 0;
  private goldAccum = 0;
  private mineVfxTimer = 0;
  private abilityCooldown = 0;
  private maxLives = DIFFICULTY_DEFINITIONS[loadSavedDifficulty()].startLives || STARTING_LIVES;
  private lives = DIFFICULTY_DEFINITIONS[loadSavedDifficulty()].startLives || STARTING_LIVES;
  private wave = 0;
  private waveActive = false;
  private autoStartWave = false; // OFF by default unless user ticks it!
  private autoStartCountdown: number | null = null;
  private gameSpeed: 1 | 2 | 3 = 1;
  private paused = false;
  private bestWave = 0;
  private bestEndlessWave = 0;
  private totalKills = 0;
  private buildMode: GameHUDState['buildMode'] = { kind: 'none' };
  private selectedTowerId: string | null = null;
  private activeWaveBanner: GameHUDState['activeWaveBanner'] = null;
  private waveBannerTimer = 0;
  private notice: string | null = null;
  private noticeTimer = 0;
  private heraldry: HeraldryConfig = loadSavedHeraldry();
  private heraldryBannerTex: THREE.CanvasTexture | null = null;
  private mapId: MapId = loadSavedMapId();
  private combatKillScore = 0;
  private wavesCleared = 0;
  private campaignTimeSec = 0;
  private lastTimerWholeSec = -1;
  private lastRunRecord: GameHUDState['lastRunRecord'] = null;
  private achievementStore: AchievementStoreState = loadAchievementStore();
  private activeAchievementToast: GameHUDState['activeAchievementToast'] = null;
  private achievementToastTimer = 0;
  private achievementQueue: Array<NonNullable<GameHUDState['activeAchievementToast']>> = [];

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

  // Real-time Battle Log ring buffer (latest 40 combat events)
  private battleLog: BattleLogEntry[] = [];
  private battleLogSeq = 1;
  private lastRegularKillLogMs = 0;
  private lastTrapLogMs = 0;

  constructor(container: HTMLElement, onHudChange: (state: GameHUDState) => void) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.audio = new BattleAudio();

    try {
      const saved = localStorage.getItem(STORAGE_BEST_WAVE_KEY);
      if (saved) this.bestWave = Math.max(0, parseInt(saved, 10) || 0);
      const savedEndless = localStorage.getItem(STORAGE_BEST_ENDLESS_KEY);
      if (savedEndless) this.bestEndlessWave = Math.max(0, parseInt(savedEndless, 10) || 0);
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

    const initialMap = MAP_DEFINITIONS[this.mapId];
    const initTheme = initialMap.theme;

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = initTheme.exposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    // 3. Scene, Biome Sky Dome & Crisp Horizon-Only Fog (zero battlefield haze)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initTheme.horizonHex);
    this.scene.fog = new THREE.Fog(initTheme.horizonHex, initTheme.fogNear, initTheme.fogFar);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.skyDome = this.createSkyDome(initTheme);
    this.scene.add(this.skyDome);

    // 4. Camera & OrbitControls
    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.5, 280);
    this.camera.position.set(16, 22, 31);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = 0.25;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 76;
    this.controls.target.set(22, 4, 4);
    this.controls.addEventListener('start', () => {
      this.camTransition.active = false;
    });

    // 5. Three-Point Cinematic Medieval Lighting Rig + Dynamic Blast Flash Light
    this.hemiLight = new THREE.HemisphereLight(
      initTheme.hemiSky,
      initTheme.hemiGround,
      initTheme.hemiIntensity
    );
    this.hemiLight.position.set(0, 65, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initTheme.sunColor, initTheme.sunIntensity * 1.08);
    this.sunLight.position.set(initTheme.sunPos[0], initTheme.sunPos[1], initTheme.sunPos[2]);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 132;
    this.sunLight.shadow.camera.left = -42;
    this.sunLight.shadow.camera.right = 46;
    this.sunLight.shadow.camera.top = 36;
    this.sunLight.shadow.camera.bottom = -36;
    this.sunLight.shadow.radius = 2.6;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.018;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(initTheme.rimColor, initTheme.rimIntensity * 1.15);
    this.rimLight.position.set(-40, 22, -30);
    this.scene.add(this.rimLight);

    // Subtle warm ground-bounce fill light for deeper architectural relief on shaded walls
    const bounceLight = new THREE.DirectionalLight(0xd9b382, 0.32);
    bounceLight.position.set(-14, 12, 34);
    this.scene.add(bounceLight);

    this.blastLight = new THREE.PointLight(0xff7824, 0, 26, 1.65);
    this.blastLight.position.set(0, 3, 0);
    this.scene.add(this.blastLight);

    // 6. High-Res Procedural Textures & AAA 3D World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.env = buildBattlefieldEnvironment(this.scene, this.textures, initialMap);
    this.applyHeraldryToWorld();

    this.foundationMat = new THREE.MeshStandardMaterial({
      color: initTheme.stoneTint,
      map: this.textures.stoneColor,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.1,
      roughness: 0.86,
      metalness: 0.06,
    });

    this.scene.add(
      this.decalsGroup,
      this.buffLinksGroup,
      this.towersGroup,
      this.trapsGroup,
      this.enemiesGroup,
      this.fxGroup
    );

    // Cinematic GPU-only HDR UnrealBloom post-processing (strictly skipped on software WebGL)
    if (!this.isSoftwareGl) {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.2, 0.28, 0.91);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // Range indicator ring + footprint placement disc + selection ring + ghost
    const rangeGeo = new THREE.RingGeometry(0.96, 1.0, 64);
    rangeGeo.rotateX(-Math.PI / 2);
    this.rangeCircle = new THREE.Mesh(
      rangeGeo,
      new THREE.MeshBasicMaterial({
        color: 0xe8c170,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.rangeCircle.visible = false;
    this.scene.add(this.rangeCircle);

    const discGeo = new THREE.CircleGeometry(1.45, 24);
    discGeo.rotateX(-Math.PI / 2);
    this.placementDisc = new THREE.Mesh(
      discGeo,
      new THREE.MeshBasicMaterial({
        color: 0x4ee68a,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.placementDisc.visible = false;
    this.scene.add(this.placementDisc);

    const selGeo = new THREE.RingGeometry(1.45, 1.72, 24);
    selGeo.rotateX(-Math.PI / 2);
    this.selectionRing = new THREE.Mesh(
      selGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd573,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    this.ghostGroup.visible = false;
    this.scene.add(this.ghostGroup);
    this.shockwaveGeo.rotateX(-Math.PI / 2);
    this.decalGeo.rotateX(-Math.PI / 2);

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

  private createSkyDome(theme: MapBiomeTheme): THREE.Mesh {
    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0.0, theme.skyStops[0]);
    grad.addColorStop(0.26, theme.skyStops[1]);
    grad.addColorStop(0.52, theme.skyStops[2]);
    grad.addColorStop(0.76, theme.skyStops[3]);
    grad.addColorStop(1.0, theme.skyStops[4]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle crisp starlight near zenith for darker alpine/volcanic atmospheres
    let s = 31337;
    const r = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 120; i++) {
      const sx = r() * W;
      const sy = r() * (H * 0.34);
      const alpha = (0.14 + r() * 0.45) * (1 - sy / (H * 0.34));
      ctx.fillStyle = `rgba(245, 248, 255, ${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, r() > 0.8 ? 2 : 1.3, r() > 0.8 ? 2 : 1.3);
    }

    // Radiant Solar / Lunar Disc + Atmospheric Mie Scattering Halo aligned with sun direction
    const sunAz = Math.atan2(theme.sunPos[2], theme.sunPos[0]);
    const sunU = (((sunAz / (Math.PI * 2)) % 1) + 1) % 1;
    const sunX = sunU * W;
    const sunY = H * 0.36;
    const sunHex = `#${theme.sunColor.toString(16).padStart(6, '0')}`;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 210);
    halo.addColorStop(0.0, 'rgba(255, 250, 232, 0.96)');
    halo.addColorStop(0.09, 'rgba(255, 236, 188, 0.72)');
    halo.addColorStop(0.32, `${sunHex}44`);
    halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
    ctx.fill();

    // Layered Volumetric Cumulus Cloud Shelves (shadowed underside + sunlit tops)
    for (let i = 0; i < 64; i++) {
      const cx = r() * W;
      const cy = H * 0.24 + r() * (H * 0.38);
      const rw = 42 + r() * 128;
      const rh = 11 + r() * 26;

      // Shadowed cloud base
      const baseG = ctx.createRadialGradient(cx, cy + rh * 0.28, 3, cx, cy + rh * 0.28, rw);
      baseG.addColorStop(0, 'rgba(18, 22, 32, 0.24)');
      baseG.addColorStop(0.65, 'rgba(18, 22, 32, 0.08)');
      baseG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = baseG;
      ctx.beginPath();
      ctx.ellipse(cx, cy + rh * 0.28, rw * 1.05, rh * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit cloud crown
      const topG = ctx.createRadialGradient(cx, cy - rh * 0.12, 3, cx, cy, rw);
      topG.addColorStop(0, theme.cloudRgba[0]);
      topG.addColorStop(0.55, theme.cloudRgba[1]);
      topG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = topG;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(
      new THREE.SphereGeometry(208, 36, 22),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
    );
  }

  private disposeSkyDome(): void {
    if (!this.skyDome) return;
    this.scene.remove(this.skyDome);
    this.skyDome.geometry.dispose();
    const mat = this.skyDome.material as THREE.MeshBasicMaterial;
    if (mat.map) mat.map.dispose();
    mat.dispose();
  }

  private applyBiomeAtmosphere(mapDef: MapDefinition): void {
    const t = mapDef.theme;
    this.renderer.toneMappingExposure = t.exposure;
    this.scene.background = new THREE.Color(t.horizonHex);
    this.scene.fog = new THREE.Fog(t.horizonHex, t.fogNear, t.fogFar);

    this.hemiLight.color.setHex(t.hemiSky);
    this.hemiLight.groundColor.setHex(t.hemiGround);
    this.hemiLight.intensity = t.hemiIntensity;

    this.sunLight.color.setHex(t.sunColor);
    this.sunLight.intensity = t.sunIntensity;
    this.sunLight.position.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]);

    this.rimLight.color.setHex(t.rimColor);
    this.rimLight.intensity = t.rimIntensity;

    this.disposeSkyDome();
    this.skyDome = this.createSkyDome(t);
    this.scene.add(this.skyDome);
  }

  // =========================================================================
  // PUBLIC COMMANDS FROM REACT HUD
  // =========================================================================
  public enterSetupFromSplash(): void {
    this.phase = 'title';
    this.audio.startSoundtrack();
    this.syncSoundtrackMood();
    this.pushHudState(true);
  }

  public returnToSplash(): void {
    this.resetWorldEntities();
    this.phase = 'splash';
    this.syncSoundtrackMood();
    this.pushHudState(true);
  }

  public setArmy(armyId: ArmyId): void {
    if (!ARMY_DEFINITIONS[armyId] || this.armyId === armyId) return;
    this.armyId = armyId;
    saveArmyId(armyId);
    if (this.buildMode.kind === 'tower') {
      this.cancelBuildMode();
    }
    this.recomputeAllTowerStatsAndBuffs();
    this.pushHudState(true);
  }

  public setGameMode(mode: GameMode): void {
    if (this.gameMode === mode) return;
    this.gameMode = mode;
    this.pushHudState(true);
  }

  public setDifficulty(difficulty: DifficultyId): void {
    if (!DIFFICULTY_DEFINITIONS[difficulty] || this.difficulty === difficulty) return;
    this.difficulty = difficulty;
    saveDifficulty(difficulty);
    const diffDef = DIFFICULTY_DEFINITIONS[difficulty];
    if (this.phase !== 'playing') {
      this.gold = diffDef.startGold;
      this.maxLives = diffDef.startLives;
      this.lives = diffDef.startLives;
    }
    this.pushHudState(true);
  }

  /**
   * Transitions seamlessly from a Wave 20 Campaign Victory directly into Endless Siege,
   * preserving every fortification, Gold Mine, War Beacon, Tech Era, gold, and castle integrity.
   */
  public continueIntoEndless(): void {
    if (this.phase !== 'victory') return;
    this.gameMode = 'endless';
    this.phase = 'playing';
    this.paused = false;
    this.lastRunRecord = null;
    this.setCameraPreset('battle');
    this.audio.playWarHorn();
    this.showNotice('Endless Siege unlocked! Prepare for Wave 21 and beyond.');
    this.pushBattleLog('wave', 'Endless Siege begun — prepare for Wave 21+');
    if (this.autoStartWave) {
      this.autoStartCountdown = 3.5;
    }
    this.pushHudState(true);
  }

  public advanceTechEra(): void {
    if (this.phase !== 'playing') return;
    if (this.techEra >= 4) return;
    const nextEra = (this.techEra + 1) as TechEra;
    const eraDef = TECH_ERAS[nextEra];

    if (this.wave < eraDef.unlockWave) {
      this.showNotice(`Reach Wave ${eraDef.unlockWave} to unlock ${eraDef.name}`);
      return;
    }
    if (this.gold < eraDef.cost) {
      this.showNotice(`Need ${eraDef.cost} gold to advance to ${eraDef.name}`);
      return;
    }

    this.gold -= eraDef.cost;
    this.techEra = nextEra;

    // Immediately modernize ALL existing towers & buildings in 3D with golden shockwaves!
    for (const t of this.towers) {
      this.towersGroup.remove(t.rig.root);
      this.disposeObject3D(t.rig.root);
      const newRig = buildTowerModel(
        t.type,
        t.tierA,
        t.tierB,
        this.textures,
        this.techEra,
        this.armyId
      );
      newRig.root.position.copy(t.position);
      this.towersGroup.add(newRig.root);
      t.rig = newRig;
      this.spawnBurst(t.position.x, t.position.y + 2.0, t.position.z, 0xffd268, 16, 4.4, 0.85);
      this.spawnShockwave(t.position.x, t.position.y + 0.25, t.position.z, 3.6, 0xffd268, 0.55);
    }

    if (this.buildMode.kind === 'tower') {
      this.rebuildPlacementGhost();
    }

    this.recomputeAllTowerStatsAndBuffs();
    this.updateSelectionVisuals();
    this.audio.playAgeAdvanceFanfare(this.techEra);
    if (this.techEra === 4) {
      this.unlockAchievement('ironclad_age');
    }
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);
    this.activeWaveBanner = {
      wave: this.wave,
      title: `Advanced to ${eraDef.name}`,
      subtitle: `${eraDef.summary} All towers modernized!`,
    };
    this.waveBannerTimer = 4.2;
    this.pushHudState(true);
  }

  public triggerArmyAbility(): void {
    if (this.phase !== 'playing' || this.paused) return;
    if (this.abilityCooldown > 0) {
      this.showNotice(`Ability recharging (${Math.ceil(this.abilityCooldown)}s)`);
      return;
    }
    const living = this.enemies.filter((e) => !e.dead);
    if (living.length === 0) {
      this.showNotice('Wait for enemies to enter the battlefield before unleashing your ability');
      return;
    }

    const army = ARMY_DEFINITIONS[this.armyId];
    const eraMult = TECH_ERAS[this.techEra].damageMult;
    this.abilityCooldown = army.abilityCooldown;
    this.audio.playAbilityCast(this.armyId);

    if (this.armyId === 'iron_crown') {
      // Royal Artillery Barrage — 7 explosive heavy shells onto densest enemy cluster!
      let bestTarget = living[0];
      let bestScore = -1;
      for (const e of living) {
        let count = 0;
        for (const o of living) {
          if (e.position.distanceToSquared(o.position) <= 36) count++;
        }
        if (count > bestScore) {
          bestScore = count;
          bestTarget = e;
        }
      }
      const cx = bestTarget.position.x;
      const cz = bestTarget.position.z;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const r = i === 0 ? 0 : 1.6 + Math.random() * 2.6;
        const bx = cx + Math.cos(a) * r;
        const bz = cz + Math.sin(a) * r;
        this.spawnExplosion(bx, 0.7, bz, 2.6, 0xff7a22, 0x241f1c, true);
        const dmg = Math.round(115 * eraMult);
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dSq = (e.position.x - bx) ** 2 + (e.position.z - bz) ** 2;
          if (dSq <= 4.4 * 4.4) {
            this.damageEnemy(e, dmg, null, { armorShred: 0.65, isFire: true });
            e.stunTimer = Math.max(e.stunTimer, 1.0);
          }
        }
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.65);
      this.showNotice('Royal Artillery Barrage unleashed!');
    } else if (this.armyId === 'aether_order') {
      // Tempest Convergence — azure sky-lightning hits up to 12 enemies & stuns 2.5s!
      const targets = [...living]
        .sort((a, b) => b.progressDist - a.progressDist)
        .slice(0, 12);
      const dmg = Math.round(165 * eraMult);
      for (const tgt of targets) {
        const sky = new THREE.Vector3(tgt.position.x, 18, tgt.position.z);
        const hitPos = new THREE.Vector3(
          tgt.position.x,
          tgt.position.y + (tgt.flying ? 3.2 : 1.0),
          tgt.position.z
        );
        this.spawnLightningArc(sky, hitPos, 0x62d4ff);
        this.spawnExplosion(hitPos.x, hitPos.y, hitPos.z, 1.75, 0x5cc8ff, 0x1c2838, false);
        this.damageEnemy(tgt, dmg, null, { armorShred: 0.9 });
        tgt.stunTimer = Math.max(tgt.stunTimer, tgt.type === 'dragon' ? 1.1 : 2.5);
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.48);
      this.showNotice(`Tempest Convergence stunned ${targets.length} foes!`);
    } else {
      // Crimson Ironclad Horde: Brimstone Cataclysm — volcanic detonation across ALL enemies!
      const dmg = Math.round(145 * eraMult);
      const burn = Math.round(45 * eraMult);
      for (const tgt of living) {
        const hitPos = new THREE.Vector3(
          tgt.position.x,
          tgt.position.y + (tgt.flying ? 3.1 : 0.8),
          tgt.position.z
        );
        this.spawnExplosion(hitPos.x, hitPos.y, hitPos.z, 2.0, 0xff4518, 0x261412, !tgt.flying);
        this.damageEnemy(tgt, dmg, null, { armorShred: 0.6, isFire: true });
        tgt.burnDps = Math.max(tgt.burnDps, burn);
        tgt.burnTimer = Math.max(tgt.burnTimer, 5.0);
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
      this.showNotice(`Brimstone Cataclysm engulfed ${living.length} enemies!`);
    }

    this.pushHudState(true);
  }

  public startGame(): void {
    this.resetWorldEntities();
    if (this.gameMode === 'multiplayer') {
      this.gameMode = 'campaign';
    }
    const diffDef = DIFFICULTY_DEFINITIONS[this.difficulty] || DIFFICULTY_DEFINITIONS.commander;
    this.phase = 'playing';
    this.techEra = 1;
    this.gold = diffDef.startGold;
    this.goldPerSec = 0;
    this.goldAccum = 0;
    this.abilityCooldown = 0;
    this.maxLives = diffDef.startLives;
    this.lives = diffDef.startLives;
    this.wave = 0;
    this.waveActive = false;
    this.autoStartCountdown = null;
    this.totalKills = 0;
    this.combatKillScore = 0;
    this.wavesCleared = 0;
    this.campaignTimeSec = 0;
    this.lastTimerWholeSec = -1;
    this.lastRunRecord = null;
    this.paused = false;
    this.gameSpeed = 1;
    this.buildMode = { kind: 'none' };
    this.selectedTowerId = null;
    this.activeWaveBanner = null;
    this.setCameraPreset('battle');
    this.audio.startSoundtrack();
    this.syncSoundtrackMood();
    this.audio.playWarHorn();
    if (!this.achievementStore.armiesPlayed.includes(this.armyId)) {
      this.achievementStore = {
        ...this.achievementStore,
        armiesPlayed: [...this.achievementStore.armiesPlayed, this.armyId],
      };
      saveAchievementStore(this.achievementStore);
    }
    if (this.achievementStore.armiesPlayed.length >= 3) {
      this.unlockAchievement('three_armies');
    }
    this.pushHudState(true);
  }

  public startMultiplayerMatch(params: {
    mapId: MapId;
    startGold: number;
    startLives: number;
  }): void {
    if (this.mapId !== params.mapId) {
      this.setMap(params.mapId);
    }
    this.resetWorldEntities();
    this.gameMode = 'multiplayer';
    this.phase = 'playing';
    this.techEra = 1;
    this.gold = params.startGold;
    this.goldPerSec = 0;
    this.goldAccum = 0;
    this.abilityCooldown = 0;
    this.maxLives = params.startLives;
    this.lives = params.startLives;
    this.wave = 1;
    this.waveActive = true;
    this.autoStartCountdown = null;
    this.totalKills = 0;
    this.combatKillScore = 0;
    this.wavesCleared = 0;
    this.campaignTimeSec = 0;
    this.lastTimerWholeSec = -1;
    this.lastRunRecord = null;
    this.paused = false;
    this.gameSpeed = 1;
    this.buildMode = { kind: 'none' };
    this.selectedTowerId = null;
    this.activeWaveBanner = {
      wave: 1,
      title: '1v1 Siege Duel',
      subtitle: 'Outlast your rival — send troops to boost Eco & overwhelm their keep!',
    };
    this.waveBannerTimer = 4.5;
    this.mpStatsSyncTimer = 0;
    this.setCameraPreset('battle');
    this.audio.startSoundtrack();
    this.syncSoundtrackMood();
    this.audio.playWarHorn();
    this.pushHudState(true);
  }

  public spawnMultiplayerRound(payload: MultiplayerRoundSpawnEvent): void {
    if (this.phase !== 'playing' || this.gameMode !== 'multiplayer') return;
    this.wave = payload.round;
    this.waveActive = true;

    for (const grp of payload.groups) {
      for (let i = 0; i < grp.count; i++) {
        this.spawnQueue.push({
          timeRemaining: grp.startDelay + i * grp.spacing,
          enemyType: grp.type,
          hpScale: grp.hpScale,
          speedScale: grp.speedScale,
          fromRival: false,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.timeRemaining - b.timeRemaining);

    this.activeWaveBanner = {
      wave: payload.round,
      title: payload.title,
      subtitle: 'Synchronized Siege Round · New troop sends unlocked',
    };
    this.waveBannerTimer = 3.2;

    const hasDragon = payload.groups.some((g) => g.type === 'dragon');
    const isBossRound =
      payload.round % 5 === 0 || payload.groups.some((g) => ENEMY_DEFINITIONS[g.type].isBoss);
    this.pushBattleLog(
      isBossRound ? 'boss' : 'wave',
      isBossRound
        ? `BOSS ROUND ${payload.round}: ${payload.title}`
        : `Round ${payload.round}: ${payload.title}`
    );
    this.syncSoundtrackMood();
    if (hasDragon || payload.round % 5 === 0) this.audio.playDragonRoar();
    else if (payload.round > 1) this.audio.playWarHorn();
    this.pushHudState(true);
  }

  public spawnIncomingRivalSquad(payload: IncomingTroopEvent): void {
    if (this.phase !== 'playing' || this.gameMode !== 'multiplayer') return;
    this.waveActive = true;

    for (let i = 0; i < payload.count; i++) {
      this.spawnQueue.push({
        timeRemaining: 0.12 + i * payload.spacing,
        enemyType: payload.enemyType,
        hpScale: payload.hpScale,
        speedScale: payload.speedScale,
        fromRival: true,
      });
    }
    this.spawnQueue.sort((a, b) => a.timeRemaining - b.timeRemaining);

    this.showNotice(
      `INCOMING! ${payload.fromHouseName} sent ${payload.count}× ${payload.label}!`
    );
    this.pushBattleLog(
      payload.isBoss ? 'boss' : 'wave',
      `${payload.fromHouseName} dispatched ${payload.count}× ${payload.label}`,
      payload.isBoss ? 'RIVAL BOSS' : 'RIVAL SEND'
    );
    if (payload.isBoss) {
      this.audio.playDragonRoar();
    } else {
      this.audio.playWarHorn();
    }
    this.pushHudState(true);
  }

  public applyMultiplayerEcoTick(ecoEarned: number): void {
    if (this.phase !== 'playing' || this.gameMode !== 'multiplayer') return;
    this.gold += ecoEarned;
    this.audio.playBuildOrUpgrade(false);
    this.pushHudState(true);
  }

  public spendGoldForMultiplayerSend(cost: number, label: string): boolean {
    if (this.phase !== 'playing' || this.gameMode !== 'multiplayer') return false;
    if (this.gold < cost) {
      this.showNotice(`Need ${cost}g to dispatch ${label}.`);
      return false;
    }
    this.gold -= cost;
    this.audio.playBuildOrUpgrade(true);
    this.pushHudState(true);
    return true;
  }

  public endMultiplayerMatch(victory: boolean): void {
    if (this.gameMode !== 'multiplayer') return;
    this.phase = victory ? 'victory' : 'defeat';
    this.waveActive = false;
    this.spawnQueue = [];
    this.paused = false;
    this.syncSoundtrackMood();
    if (victory) {
      this.audio.playVictoryFanfare();
      this.setCameraPreset('citadel');
      this.spawnBurst(30.5, 16.5, 4.0, 0xf2c96b, 26, 6.2, 1.35);
    } else {
      this.audio.playCastleHit();
    }
    this.pushHudState(true);
  }

  public startNextWave(): void {
    if (this.phase !== 'playing') return;
    if (this.gameMode === 'multiplayer') return;
    if (this.waveActive) return;
    if (this.gameMode === 'campaign' && this.wave >= TOTAL_WAVES) return;

    this.wave += 1;
    this.waveActive = true;
    this.autoStartCountdown = null;

    const waveDef = getWaveDefinition(this.wave);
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
    this.waveBannerTimer = 4.0;

    const hasDragon = waveDef.groups.some((g) => g.enemy === 'dragon');
    const isBossWave = this.wave % 5 === 0;
    this.pushBattleLog(
      isBossWave ? 'boss' : 'wave',
      isBossWave ? `BOSS BATTLE · Wave ${this.wave}: ${waveDef.title}` : `Wave ${this.wave}: ${waveDef.title}`
    );
    this.audio.startSoundtrack();
    this.syncSoundtrackMood();
    if (hasDragon || isBossWave) this.audio.playDragonRoar();
    else this.audio.playWarHorn();
    this.pushHudState(true);
  }

  public setAutoStartWave(enabled: boolean): void {
    if (this.gameMode === 'multiplayer') return;
    this.autoStartWave = enabled;
    if (!enabled) {
      this.autoStartCountdown = null;
    } else if (
      this.phase === 'playing' &&
      !this.waveActive &&
      this.wave > 0 &&
      (this.gameMode === 'endless' || this.wave < TOTAL_WAVES)
    ) {
      this.autoStartCountdown = 3.0;
    }
    this.pushHudState(true);
  }

  public setGameSpeed(speed: 1 | 2 | 3): void {
    if (this.gameMode === 'multiplayer') {
      this.gameSpeed = 1;
      this.pushHudState(true);
      return;
    }
    this.gameSpeed = speed;
    this.pushHudState(true);
  }

  public togglePause(): void {
    if (this.phase !== 'playing' || this.gameMode === 'multiplayer') return;
    this.paused = !this.paused;
    this.pushHudState(true);
  }

  public toggleMute(): void {
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHudState(true);
  }

  public toggleMusic(): void {
    const next = !this.audio.isMusicEnabled();
    this.audio.setMusicEnabled(next);
    if (next) {
      this.audio.startSoundtrack();
      this.syncSoundtrackMood();
    }
    this.pushHudState(true);
  }

  public clearAchievements(): void {
    clearAchievementStore();
    this.achievementStore = { unlocked: {}, armiesPlayed: [] };
    this.activeAchievementToast = null;
    this.achievementQueue = [];
    this.achievementToastTimer = 0;
    this.pushHudState(true);
  }

  private unlockAchievement(id: string): void {
    if (this.achievementStore.unlocked[id]) return;
    const def = ACHIEVEMENT_MAP[id];
    if (!def) return;
    this.achievementStore = {
      ...this.achievementStore,
      unlocked: {
        ...this.achievementStore.unlocked,
        [id]: Date.now(),
      },
    };
    saveAchievementStore(this.achievementStore);

    const toast: NonNullable<GameHUDState['activeAchievementToast']> = {
      id: def.id,
      title: def.title,
      description: def.description,
      tier: def.tier,
    };
    if (!this.activeAchievementToast) {
      this.activeAchievementToast = toast;
      this.achievementToastTimer = 4.6;
      this.audio.playAchievementUnlock();
    } else {
      this.achievementQueue.push(toast);
    }
    this.hudDirty = true;
  }

  private syncSoundtrackMood(): void {
    let mood: SoundtrackMood = 'ambient';
    if (this.phase === 'playing' && this.waveActive) {
      const hasDragon =
        this.enemies.some((e) => !e.dead && e.type === 'dragon') ||
        this.spawnQueue.some((s) => s.enemyType === 'dragon');
      mood = hasDragon ? 'boss' : 'battle';
    }
    this.audio.setMusicMood(mood);
  }

  public setMap(mapId: MapId): void {
    if (mapId === this.mapId) return;
    const nextMap = MAP_DEFINITIONS[mapId];
    if (!nextMap) return;

    this.mapId = mapId;
    saveMapId(mapId);

    this.resetWorldEntities();
    this.env.dispose();
    this.env = buildBattlefieldEnvironment(this.scene, this.textures, nextMap);
    this.applyBiomeAtmosphere(nextMap);
    this.applyHeraldryToWorld();
    this.foundationMat.color.setHex(nextMap.theme.stoneTint);

    if (this.phase !== 'title' && this.phase !== 'splash') {
      this.techEra = 1;
      this.gold = STARTING_GOLD;
      this.goldPerSec = 0;
      this.goldAccum = 0;
      this.abilityCooldown = 0;
      this.lives = STARTING_LIVES;
      this.wave = 0;
      this.waveActive = false;
      this.autoStartCountdown = null;
      this.totalKills = 0;
      this.combatKillScore = 0;
      this.wavesCleared = 0;
      this.campaignTimeSec = 0;
      this.lastTimerWholeSec = -1;
      this.lastRunRecord = null;
      this.paused = false;
      this.buildMode = { kind: 'none' };
      this.selectedTowerId = null;
      this.activeWaveBanner = null;
      this.setCameraPreset('battle');
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.pushHudState(true);
  }

  public returnToTitle(): void {
    this.resetWorldEntities();
    this.phase = 'title';
    this.techEra = 1;
    this.gold = STARTING_GOLD;
    this.goldPerSec = 0;
    this.goldAccum = 0;
    this.abilityCooldown = 0;
    this.lives = STARTING_LIVES;
    this.wave = 0;
    this.waveActive = false;
    this.autoStartCountdown = null;
    this.totalKills = 0;
    this.combatKillScore = 0;
    this.wavesCleared = 0;
    this.campaignTimeSec = 0;
    this.lastTimerWholeSec = -1;
    this.lastRunRecord = null;
    this.paused = false;
    this.buildMode = { kind: 'none' };
    this.selectedTowerId = null;
    this.activeWaveBanner = null;
    this.notice = null;
    this.pushHudState(true);
  }

  public setHeraldry(config: HeraldryConfig): void {
    this.heraldry = { ...config };
    saveHeraldry(this.heraldry);
    this.applyHeraldryToWorld();
    this.pushHudState(true);
  }

  private applyHeraldryToWorld(): void {
    const prev = this.heraldryBannerTex;
    const nextTex = createHeraldryBannerTexture(this.heraldry);
    this.heraldryBannerTex = nextTex;
    this.env.applyHeraldryTexture(nextTex);
    if (prev) prev.dispose();
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
    const mapDef = MAP_DEFINITIONS[this.mapId];
    const cfg =
      preset === 'gate'
        ? { pos: mapDef.gateCamPos, target: mapDef.gateCamTarget }
        : CAMERA_PRESETS[preset];
    // Dynamically adjust zoom slightly on narrow viewports so full map still fits!
    const aspect = this.camera.aspect || 1.6;
    const zoomFactor = preset === 'battle' && aspect < 1.55 ? 1.55 / Math.max(0.9, aspect) : 1.0;
    this.camTransition.targetPos.set(
      cfg.pos[0],
      cfg.pos[1] * zoomFactor,
      cfg.pos[2] * zoomFactor
    );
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
    this.placementDisc.visible = false;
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
    const effectiveCost = getEffectiveUpgradeCost(node.cost, node.tier, this.techEra, this.wave);

    if (this.gold < effectiveCost) {
      this.showNotice(`Need ${effectiveCost} gold for ${node.name}`);
      return;
    }

    this.gold -= effectiveCost;
    t.totalInvested += effectiveCost;
    if (path === 'A') t.tierA += 1;
    else t.tierB += 1;

    this.towersGroup.remove(t.rig.root);
    this.disposeObject3D(t.rig.root);

    const newRig = buildTowerModel(
      t.type,
      t.tierA,
      t.tierB,
      this.textures,
      this.techEra,
      this.armyId
    );
    newRig.root.position.copy(t.position);
    this.towersGroup.add(newRig.root);
    t.rig = newRig;

    // Grow foundation skirt slightly with higher stature!
    const totalTier = t.tierA + t.tierB;
    const baseScale = 1 + totalTier * 0.055;
    t.foundationMesh.scale.set(baseScale, 1, baseScale);

    this.recomputeAllTowerStatsAndBuffs();

    // Check Tier 4 Mastery & Grand Arsenal of Five achievements
    if (t.tierA >= 4 || t.tierB >= 4) {
      this.unlockAchievement('first_tier4');
      const armyTowers = ARMY_DEFINITIONS[this.armyId].towers;
      const allFiveMaxed = armyTowers.every((tType) =>
        this.towers.some((placed) => placed.type === tType && (placed.tierA >= 4 || placed.tierB >= 4))
      );
      if (allFiveMaxed) {
        this.unlockAchievement('max_all_five');
      }
    }

    this.spawnBurst(t.position.x, t.position.y + 1.8, t.position.z, 0xffd268, 20, 4.8, 0.8);
    this.spawnShockwave(t.position.x, t.position.y + 0.2, t.position.z, 3.0, 0xffd268, 0.48);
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
    this.towersGroup.remove(t.foundationMesh);
    this.towersGroup.remove(t.hitProxy);
    if (t.auraRingMesh) {
      this.towersGroup.remove(t.auraRingMesh);
      t.auraRingMesh.geometry.dispose();
      (t.auraRingMesh.material as THREE.Material).dispose();
    }
    this.disposeObject3D(t.rig.root);
    t.foundationMesh.geometry.dispose();
    t.hitProxy.geometry.dispose();
    (t.hitProxy.material as THREE.Material).dispose();
    this.towers.splice(idx, 1);

    this.recomputeAllTowerStatsAndBuffs();
    this.spawnBurst(t.position.x, t.position.y + 1.0, t.position.z, 0xcabca4, 14, 3.2, 0.55);
    this.selectedTowerId = null;
    this.audio.playCoin();
    this.updateSelectionVisuals();
    this.pushHudState(true);
  }

  /** Recomputes support beacon & mint buffs, passive gold/sec, and aura rings */
  private recomputeAllTowerStatsAndBuffs(): void {
    let totalGoldPerSec = 0;

    // Pass 1: Compute base stats for Support & Economy buildings first so their aura radii are exact
    for (const t of this.towers) {
      const def = TOWER_DEFINITIONS[t.type];
      if (def.category === 'support' || def.category === 'economy') {
        t.activeBuffs = { ...EMPTY_BUFFS };
        t.stats = computeTowerStats(t.type, t.tierA, t.tierB, this.techEra, this.armyId, EMPTY_BUFFS);
        if (t.stats.isEconomyBuilding) {
          totalGoldPerSec += t.stats.goldPerSec;
        }
        if (t.auraRingMesh) {
          t.auraRingMesh.scale.setScalar(t.stats.range);
        }
      }
    }

    // Pass 2: Accumulate buffs onto every combat tower from all War Beacons & Mint Vaults in range
    for (const t of this.towers) {
      const def = TOWER_DEFINITIONS[t.type];
      if (def.category !== 'combat') continue;

      const buffs: ActiveTowerBuffs = { ...EMPTY_BUFFS };
      for (const sup of this.towers) {
        if (sup.id === t.id) continue;
        const hasAura =
          sup.stats.supportRangePct > 0 ||
          sup.stats.supportDamagePct > 0 ||
          sup.stats.supportFireRatePct > 0 ||
          sup.stats.supportArmorShred > 0 ||
          sup.stats.supportCritBonus > 0 ||
          sup.stats.supportGoldOnHit > 0 ||
          sup.stats.supportGrantAntiAir;
        if (!hasAura) continue;

        const dSq = sup.position.distanceToSquared(t.position);
        if (dSq <= sup.stats.range * sup.stats.range) {
          buffs.rangeBonusPct = Math.max(buffs.rangeBonusPct, sup.stats.supportRangePct);
          buffs.damageBonusPct = Math.max(buffs.damageBonusPct, sup.stats.supportDamagePct);
          buffs.fireRateBonusPct = Math.max(buffs.fireRateBonusPct, sup.stats.supportFireRatePct);
          buffs.armorShredBonus = Math.max(buffs.armorShredBonus, sup.stats.supportArmorShred);
          buffs.critBonus = Math.max(buffs.critBonus, sup.stats.supportCritBonus);
          buffs.goldOnHitBonus = Math.max(buffs.goldOnHitBonus, sup.stats.supportGoldOnHit);
          if (sup.stats.supportGrantAntiAir) buffs.grantAntiAir = true;
          buffs.sourceCount += 1;
        }
      }

      t.activeBuffs = buffs;
      t.stats = computeTowerStats(t.type, t.tierA, t.tierB, this.techEra, this.armyId, buffs);
    }

    this.goldPerSec = Number(totalGoldPerSec.toFixed(1));

    // Check Economy & War Council support achievements
    if (this.phase === 'playing') {
      if (this.goldPerSec >= 12) {
        this.unlockAchievement('royal_mint');
      }
      let buffedCombatTowers = 0;
      for (const t of this.towers) {
        if (TOWER_DEFINITIONS[t.type].category === 'combat' && t.activeBuffs.sourceCount > 0) {
          buffedCombatTowers += 1;
        }
      }
      if (buffedCombatTowers >= 4) {
        this.unlockAchievement('war_council');
      }
    }

    this.rebuildBuffLinks();
  }

  private clearBuffLinks(): void {
    while (this.buffLinksGroup.children.length > 0) {
      const c = this.buffLinksGroup.children[0];
      this.buffLinksGroup.remove(c);
      this.disposeObject3D(c);
    }
  }

  private rebuildBuffLinks(): void {
    this.clearBuffLinks();
    const sel = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!sel) return;

    const addLink = (from: PlacedTower, to: PlacedTower, hex: number) => {
      const p1 = from.position.clone().add(new THREE.Vector3(0, 2.2, 0));
      const p2 = to.position.clone().add(new THREE.Vector3(0, 1.8, 0));
      const mid = p1.clone().lerp(p2, 0.5);
      mid.y += 1.25;
      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(16));
      const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: 0.72 });
      this.buffLinksGroup.add(new THREE.Line(geo, mat));
    };

    if (sel.stats.isSupportBuilding || sel.stats.supportGoldOnHit > 0) {
      for (const other of this.towers) {
        if (other.id === sel.id || TOWER_DEFINITIONS[other.type].category !== 'combat') continue;
        if (sel.position.distanceToSquared(other.position) <= sel.stats.range * sel.stats.range) {
          addLink(sel, other, sel.stats.isSupportBuilding ? 0x58f2c8 : 0xf5cc58);
        }
      }
    } else if (sel.activeBuffs.sourceCount > 0) {
      for (const sup of this.towers) {
        if (sup.id === sel.id) continue;
        if (!sup.stats.isSupportBuilding && sup.stats.supportGoldOnHit <= 0) continue;
        if (sup.position.distanceToSquared(sel.position) <= sup.stats.range * sup.stats.range) {
          addLink(sup, sel, sup.stats.isSupportBuilding ? 0x58f2c8 : 0xf5cc58);
        }
      }
    }
  }

  private showNotice(msg: string): void {
    this.notice = msg;
    this.noticeTimer = 2.4;
    this.pushHudState(true);
  }

  // =========================================================================
  // FREE ANYWHERE TOWER & ROAD TRAP PLACEMENT
  // =========================================================================
  private canPlaceTowerAt(x: number, z: number): { valid: boolean; reason?: string } {
    if (!isValidFreeBuildTerrain(x, z, MAP_DEFINITIONS[this.mapId])) {
      return { valid: false, reason: 'Cannot build on road, river, or outside battlefield' };
    }
    for (const t of this.towers) {
      const dist = Math.hypot(t.position.x - x, t.position.z - z);
      if (dist < MIN_TOWER_SPACING) {
        return { valid: false, reason: 'Too close to another tower' };
      }
    }
    return { valid: true };
  }

  private rebuildPlacementGhost(): void {
    while (this.ghostGroup.children.length > 0) {
      const c = this.ghostGroup.children[0];
      this.ghostGroup.remove(c);
      this.disposeObject3D(c);
    }

    if (this.buildMode.kind === 'tower') {
      const rig = buildTowerModel(
        this.buildMode.type,
        0,
        0,
        this.textures,
        this.techEra,
        this.armyId
      );
      rig.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = false;
          const cloneMat = (m.material as THREE.Material).clone() as THREE.MeshStandardMaterial;
          cloneMat.transparent = true;
          cloneMat.opacity = 0.62;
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
          cloneMat.opacity = 0.75;
          m.material = cloneMat;
        }
      });
      this.ghostGroup.add(trapMesh);
    }
    this.ghostGroup.visible = false;
    this.placementDisc.visible = false;
  }

  private getTowerCountOfType(type: TowerType): number {
    let count = 0;
    for (const t of this.towers) {
      if (t.type === type) count += 1;
    }
    return count;
  }

  private getCurrentTowerCost(type: TowerType): number {
    return getEffectiveTowerCost(type, this.getTowerCountOfType(type), this.techEra, this.wave);
  }

  private tryPlaceTowerAt(x: number, z: number, type: TowerType): void {
    const check = this.canPlaceTowerAt(x, z);
    if (!check.valid) {
      this.showNotice(check.reason || 'Invalid build spot');
      return;
    }
    const def = TOWER_DEFINITIONS[type];
    const effectiveCost = this.getCurrentTowerCost(type);
    if (this.gold < effectiveCost) {
      this.showNotice(`Need ${effectiveCost} gold to build ${def.name}`);
      return;
    }

    this.gold -= effectiveCost;
    const groundY = terrainHeightAt(x, z, MAP_DEFINITIONS[this.mapId].waypoints);
    const pos = new THREE.Vector3(x, groundY + 0.18, z);

    // Sculpted smooth rounded stone foundation plinth anchored into terrain so towers never float on slopes
    const foundationMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.26, 1.48, 0.85, 20),
      this.foundationMat
    );
    foundationMesh.position.set(x, groundY - 0.24, z);
    foundationMesh.castShadow = true;
    foundationMesh.receiveShadow = true;
    this.towersGroup.add(foundationMesh);

    const rig = buildTowerModel(type, 0, 0, this.textures, this.techEra, this.armyId);
    rig.root.position.copy(pos);
    this.towersGroup.add(rig.root);

    const id = `tower_${this.idCounter++}`;
    const hitProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.48, 5.2, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.position.set(pos.x, pos.y + 2.5, pos.z);
    hitProxy.userData = { towerId: id };
    this.towersGroup.add(hitProxy);

    let auraRingMesh: THREE.Mesh | undefined;
    if (type === 'war_beacon') {
      const rg = new THREE.RingGeometry(0.95, 1.0, 48);
      rg.rotateX(-Math.PI / 2);
      auraRingMesh = new THREE.Mesh(
        rg,
        new THREE.MeshBasicMaterial({
          color: 0x52f2c8,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      auraRingMesh.position.set(pos.x, pos.y + 0.1, pos.z);
      this.towersGroup.add(auraRingMesh);
    }

    const tower: PlacedTower = {
      id,
      type,
      position: pos,
      tierA: 0,
      tierB: 0,
      targeting: 'first',
      totalInvested: effectiveCost,
      kills: 0,
      damageDealt: 0,
      stats: computeTowerStats(type, 0, 0, this.techEra, this.armyId, EMPTY_BUFFS),
      activeBuffs: { ...EMPTY_BUFFS },
      cooldown: 0.15,
      recoil: 0,
      targetYaw: 0,
      rig,
      foundationMesh,
      hitProxy,
      auraRingMesh,
    };
    this.towers.push(tower);
    this.recomputeAllTowerStatsAndBuffs();

    this.spawnBurst(
      pos.x,
      pos.y + 0.7,
      pos.z,
      type === 'gold_mine' ? 0xffd24c : type === 'war_beacon' ? 0x52f2c8 : 0xd8b46c,
      16,
      3.4,
      0.55
    );
    this.audio.playBuildOrUpgrade(false);
    this.buildMode = { kind: 'none' };
    this.ghostGroup.visible = false;
    this.placementDisc.visible = false;
    this.selectedTowerId = id;
    this.updateSelectionVisuals();
    this.pushHudState(true);
  }

  private tryPlaceTrapAt(point: THREE.Vector3, type: TrapType): void {
    const def = TRAP_DEFINITIONS[type];
    const effectiveCost = getEffectiveTrapCost(type, this.wave);
    if (this.gold < effectiveCost) {
      this.showNotice(`Need ${effectiveCost} gold for ${def.name}`);
      return;
    }
    for (const tr of this.traps) {
      if (tr.position.distanceTo(point) < 1.8) {
        this.showNotice('Too close to an existing trap');
        return;
      }
    }

    this.gold -= effectiveCost;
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
    if (this.gold < effectiveCost) {
      this.buildMode = { kind: 'none' };
      this.ghostGroup.visible = false;
      this.placementDisc.visible = false;
      this.rangeCircle.visible = false;
    }
    this.pushHudState(true);
  }

  private updateSelectionVisuals(): void {
    const sel = this.towers.find((t) => t.id === this.selectedTowerId);
    if (sel && this.buildMode.kind === 'none') {
      this.rangeCircle.visible = true;
      this.rangeCircle.position.set(sel.position.x, sel.position.y + 0.14, sel.position.z);
      this.rangeCircle.scale.setScalar(sel.stats.range);
      (this.rangeCircle.material as THREE.MeshBasicMaterial).color.setHex(
        sel.stats.airOnly
          ? 0x5ec8ff
          : sel.stats.isSupportBuilding
          ? 0x52f2c8
          : sel.stats.isEconomyBuilding
          ? 0xffd24c
          : 0xe8c170
      );

      this.selectionRing.visible = true;
      this.selectionRing.position.set(sel.position.x, sel.position.y + 0.16, sel.position.z);
    } else if (this.buildMode.kind === 'none') {
      this.rangeCircle.visible = false;
      this.selectionRing.visible = false;
    }
    this.rebuildBuffLinks();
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
    if (now - this.lastRaycastMs < 28) return;
    this.lastRaycastMs = now;

    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    const waypoints = MAP_DEFINITIONS[this.mapId].waypoints;

    if (this.buildMode.kind === 'tower') {
      const hits = this.raycaster.intersectObject(this.env.terrainMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        const groundY = terrainHeightAt(pt.x, pt.z, waypoints);
        const check = this.canPlaceTowerAt(pt.x, pt.z);
        const towerCost = this.getCurrentTowerCost(this.buildMode.type);
        const ok = check.valid && this.gold >= towerCost;

        this.ghostGroup.position.set(pt.x, groundY + 0.18, pt.z);
        this.ghostGroup.visible = true;

        this.placementDisc.position.set(pt.x, groundY + 0.14, pt.z);
        this.placementDisc.visible = true;
        (this.placementDisc.material as THREE.MeshBasicMaterial).color.setHex(
          ok ? 0x4ee68a : 0xe84848
        );

        const previewStats = computeTowerStats(
          this.buildMode.type,
          0,
          0,
          this.techEra,
          this.armyId,
          EMPTY_BUFFS
        );
        this.rangeCircle.visible = true;
        this.rangeCircle.position.set(pt.x, groundY + 0.16, pt.z);
        this.rangeCircle.scale.setScalar(previewStats.range);
        (this.rangeCircle.material as THREE.MeshBasicMaterial).color.setHex(
          ok
            ? this.buildMode.type === 'skyhunter' || this.buildMode.type === 'flak_battery'
              ? 0x5ec8ff
              : this.buildMode.type === 'war_beacon'
              ? 0x52f2c8
              : this.buildMode.type === 'gold_mine'
              ? 0xffd24c
              : 0x62e698
            : 0xe84848
        );

        this.renderer.domElement.style.cursor = ok ? 'pointer' : 'not-allowed';
        return;
      }
      this.ghostGroup.visible = false;
      this.placementDisc.visible = false;
      this.rangeCircle.visible = false;
      this.renderer.domElement.style.cursor = 'crosshair';
    } else if (this.buildMode.kind === 'trap') {
      const hits = this.raycaster.intersectObjects(this.env.roadColliderMeshes, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        if (pt.x > -26.5 && pt.x < 22.8 && distanceToMazeRoad(pt.x, pt.z, waypoints) < 1.35) {
          this.ghostGroup.position.set(pt.x, pt.y, pt.z);
          this.ghostGroup.visible = true;

          const def = TRAP_DEFINITIONS[this.buildMode.type];
          const canAfford = this.gold >= getEffectiveTrapCost(this.buildMode.type, this.wave);
          this.rangeCircle.visible = true;
          this.rangeCircle.position.set(pt.x, pt.y + 0.14, pt.z);
          this.rangeCircle.scale.setScalar(def.radius);
          (this.rangeCircle.material as THREE.MeshBasicMaterial).color.setHex(
            canAfford ? 0x67d4e8 : 0xe84848
          );
          this.renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }
      this.ghostGroup.visible = false;
      this.placementDisc.visible = false;
      this.rangeCircle.visible = false;
      this.renderer.domElement.style.cursor = 'crosshair';
    } else {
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
    if (dist > 7) return;

    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    if (this.buildMode.kind === 'tower') {
      const hits = this.raycaster.intersectObject(this.env.terrainMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        this.tryPlaceTowerAt(pt.x, pt.z, this.buildMode.type);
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

    const proxies = this.towers.map((t) => t.hitProxy);
    const towerHits = this.raycaster.intersectObjects(proxies, false);
    if (towerHits.length > 0) {
      const towerId = towerHits[0].object.userData.towerId as string;
      this.selectedTowerId = towerId;
      this.updateSelectionVisuals();
      this.pushHudState(true);
    } else if (this.selectedTowerId) {
      this.selectedTowerId = null;
      this.updateSelectionVisuals();
      this.pushHudState(true);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.phase !== 'playing') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const armyTowers = ARMY_DEFINITIONS[this.armyId].towers;
    if (e.key === 'Escape') {
      this.cancelBuildMode();
      this.deselectTower();
    } else if (e.key === '1') {
      this.setBuildTowerMode(armyTowers[0]);
    } else if (e.key === '2') {
      this.setBuildTowerMode(armyTowers[1]);
    } else if (e.key === '3') {
      this.setBuildTowerMode(armyTowers[2]);
    } else if (e.key === '4') {
      this.setBuildTowerMode(armyTowers[3]);
    } else if (e.key === '5') {
      this.setBuildTowerMode(armyTowers[4]);
    } else if (e.key === '6') {
      this.setBuildTowerMode('skyhunter');
    } else if (e.key === '7') {
      this.setBuildTowerMode('flak_battery');
    } else if (e.key === '8') {
      this.setBuildTowerMode('gold_mine');
    } else if (e.key === '9') {
      this.setBuildTowerMode('war_beacon');
    } else if (e.key === 'z' || e.key === 'Z') {
      this.setBuildTrapMode('tar');
    } else if (e.key === 'x' || e.key === 'X') {
      this.setBuildTrapMode('caltrops');
    } else if (e.key === 'c' || e.key === 'C') {
      this.setBuildTrapMode('frost_snare');
    } else if (e.key === 'r' || e.key === 'R') {
      this.triggerArmyAbility();
    } else if ((e.key === 'q' || e.key === 'Q') && this.selectedTowerId) {
      this.upgradeSelectedTower('A');
    } else if ((e.key === 'e' || e.key === 'E') && this.selectedTowerId) {
      this.upgradeSelectedTower('B');
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectedTowerId) {
      e.preventDefault();
      this.sellSelectedTower();
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (!this.waveActive) this.startNextWave();
      else this.togglePause();
    }
  };

  // =========================================================================
  // COMBAT SIMULATION WITH BLOOD, HIT RECOIL & EXPLOSIONS
  // =========================================================================
  private pushBattleLog(category: BattleLogCategory, message: string, detail?: string): void {
    const entry: BattleLogEntry = {
      id: `log_${this.battleLogSeq++}`,
      timeSec: Math.max(0, Math.floor(this.campaignTimeSec)),
      wave: Math.max(1, this.wave),
      category,
      message,
      detail,
    };
    const next = this.battleLog.length >= 40 ? this.battleLog.slice(-39) : this.battleLog.slice();
    next.push(entry);
    this.battleLog = next;
    this.hudDirty = true;
  }

  private spawnEnemy(
    type: EnemyType,
    override?: { hpScale?: number; speedScale?: number; fromRival?: boolean }
  ): void {
    const def = ENEMY_DEFINITIONS[type];
    const diffDef = DIFFICULTY_DEFINITIONS[this.difficulty] || DIFFICULTY_DEFINITIONS.commander;
    const isMp = this.gameMode === 'multiplayer';
    const baseScale = isMp
      ? override?.hpScale ?? 1.0
      : 1 + Math.min(19, Math.max(0, this.wave - 1)) * 0.056;
    const endlessSteps = isMp ? 0 : Math.max(0, this.wave - TOTAL_WAVES);
    const endlessHpMult = endlessSteps > 0 ? Math.pow(1.135, endlessSteps) : 1.0;
    const maxHp = Math.round(
      def.maxHp * baseScale * endlessHpMult * (isMp ? 1.0 : diffDef.enemyHpMult)
    );
    const endlessSpeedMult = isMp
      ? override?.speedScale ?? 1.0
      : endlessSteps > 0
      ? Math.min(1.28, 1 + endlessSteps * 0.018)
      : 1.0;
    const endlessArmorBonus = endlessSteps > 0 ? Math.min(0.22, endlessSteps * 0.012) : 0;

    const rig = buildEnemyModel(type, this.textures);
    rig.root.scale.setScalar(def.scale);
    const waypoints = MAP_DEFINITIONS[this.mapId].waypoints;
    const [sx, sz] = waypoints[0];
    const [nx, nz] = waypoints[1] || [sx + 1, sz];
    const initialYaw = Math.atan2(nx - sx, nz - sz);
    const startPos = new THREE.Vector3(sx, 0.18, sz);
    rig.root.position.copy(startPos);
    rig.bodyGroup.rotation.y = initialYaw;
    this.enemiesGroup.add(rig.root);

    this.enemies.push({
      id: `enemy_${this.idCounter++}`,
      type,
      maxHp,
      hp: maxHp,
      baseSpeed: def.speed * endlessSpeedMult * (isMp ? 1.0 : diffDef.enemySpeedMult),
      baseArmor: Math.min(0.75, def.armor + endlessArmorBonus),
      reward: isMp
        ? Math.max(3, Math.round(def.reward * (override?.fromRival ? 0.42 : 0.72)))
        : Math.max(
            3,
            Math.round(
              (def.reward + Math.min(18, Math.floor(endlessSteps * 0.9))) *
                diffDef.bountyMult *
                (this.wave <= 5
                  ? 1.0
                  : this.wave <= 10
                  ? 0.8
                  : this.wave <= 15
                  ? 0.64
                  : 0.52)
            )
          ),
      livesCost: isMp ? Math.max(2, def.livesCost * 3) : def.livesCost,
      flying: def.flying,
      witchAura: Boolean(def.witchAura),
      waypointIndex: 1,
      progressDist: 0,
      position: startPos,
      facingYaw: initialYaw,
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
      hitRecoil: 0,
      fromRival: Boolean(override?.fromRival),
      dead: false,
    });

    if (def.isBoss) {
      this.pushBattleLog(
        'boss',
        override?.fromRival
          ? `Rival Boss entered: ${def.name}`
          : `Boss spawned: ${def.name}`,
        `${maxHp} HP`
      );
    }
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
      suppressBlood?: boolean;
    }
  ): void {
    if (enemy.dead) return;

    if (opts?.armorShred) {
      enemy.armorShred = Math.max(enemy.armorShred, opts.armorShred);
    }

    const def = ENEMY_DEFINITIONS[enemy.type];
    let specialtyMult = 1.0;
    if (sourceTower) {
      if (def.isBoss && (sourceTower.stats.bonusVsBoss ?? 1) > specialtyMult) {
        specialtyMult = sourceTower.stats.bonusVsBoss ?? 1;
      }
      if (enemy.baseArmor >= 0.3 && (sourceTower.stats.bonusVsArmored ?? 1) > specialtyMult) {
        specialtyMult = sourceTower.stats.bonusVsArmored ?? 1;
      }
      if (
        (enemy.type === 'harpy' || enemy.type === 'wyvern') &&
        (sourceTower.stats.bonusVsLightAir ?? 1) > specialtyMult
      ) {
        specialtyMult = sourceTower.stats.bonusVsLightAir ?? 1;
      }
    }

    const effectiveArmor = Math.max(0, enemy.baseArmor * (1 - enemy.armorShred));
    let dmg = rawDmg * specialtyMult * (1 - effectiveArmor);

    if (opts?.isFire && enemy.fireVulnTimer > 0) {
      dmg *= enemy.fireVulnMult;
    }
    let wasCrit = false;
    if (opts?.critChance && Math.random() < opts.critChance) {
      dmg *= opts.critMult || 1.8;
      wasCrit = true;
    }

    enemy.hp -= dmg;
    enemy.hitFlashTimer = 0.14;
    enemy.hitRecoil = Math.min(1.0, enemy.hitRecoil + (wasCrit ? 0.85 : 0.55));

    // Metallic armor clang vs visceral leather/flesh hit sound (throttled cleanly)
    const nowHit = performance.now();
    if (nowHit - this.lastArmorHitMs > 75) {
      this.lastArmorHitMs = nowHit;
      this.audio.playArmorHit(enemy.baseArmor >= 0.25);
    }

    const isConstruct =
      enemy.type === 'ram' || enemy.type === 'golem' || enemy.type === 'dreadship';
    const hitY = enemy.position.y + (enemy.flying ? (enemy.type === 'harpy' ? 2.65 : 3.45) : 1.05);

    if (!opts?.suppressBlood && !isConstruct) {
      this.spawnBloodSplash(enemy.position.x, hitY, enemy.position.z, wasCrit ? 11 : 7, 1.0);
      if (!enemy.flying && Math.random() < (wasCrit ? 0.85 : 0.45)) {
        this.spawnGroundDecal(
          enemy.position.x + (Math.random() - 0.5) * 0.65,
          enemy.position.z + (Math.random() - 0.5) * 0.65,
          'blood',
          0.95 + Math.random() * 0.65
        );
      }
    } else if (isConstruct) {
      // Metallic shrapnel & sparks off armored siege ram, obsidian golem, or ironclad sky-galleon
      this.spawnBurst(
        enemy.position.x,
        hitY,
        enemy.position.z,
        enemy.type === 'golem' ? 0xff7b28 : 0xffbe55,
        6,
        3.8,
        0.34
      );
    }

    if (sourceTower) {
      sourceTower.damageDealt += Math.round(dmg);
      if (sourceTower.stats.goldOnHit > 0 && Math.random() < 0.22) {
        this.gold += sourceTower.stats.goldOnHit;
      }
    }

    if (
      opts?.executeBelowPct &&
      enemy.hp > 0 &&
      enemy.hp / enemy.maxHp <= opts.executeBelowPct &&
      enemy.type !== 'dragon' &&
      enemy.type !== 'dreadship'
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
    const armyBonusGold = ARMY_DEFINITIONS[this.armyId].bonusKillGold;
    this.gold += enemy.reward + armyBonusGold;
    this.totalKills += 1;
    const bossBonus =
      enemy.type === 'dragon'
        ? 600
        : enemy.type === 'dreadship'
        ? 340
        : enemy.type === 'golem'
        ? 180
        : enemy.type === 'ram'
        ? 120
        : 0;
    this.combatKillScore += Math.round(enemy.reward * 12 + bossBonus);
    if (killer) killer.kills += 1;

    const hitY = enemy.position.y + (enemy.flying ? (enemy.type === 'harpy' ? 2.65 : 3.4) : 1.0);

    if (enemy.type === 'dragon') {
      this.spawnExplosion(enemy.position.x, hitY, enemy.position.z, 3.8, 0xff5518, 0x221818, true);
      this.spawnBloodSplash(enemy.position.x, hitY, enemy.position.z, 26, 1.8);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.8);
      this.audio.playExplosion(1.5);
    } else if (enemy.type === 'dreadship') {
      this.spawnExplosion(enemy.position.x, hitY, enemy.position.z, 3.4, 0xff7824, 0x282628, false);
      this.spawnFlakAirburst(enemy.position.x, hitY, enemy.position.z, 2.2);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.65);
      this.audio.playExplosion(1.35);
    } else if (enemy.type === 'golem' || enemy.type === 'ram') {
      this.spawnExplosion(enemy.position.x, hitY, enemy.position.z, 2.5, 0xff7422, 0x2a2524, true);
      this.audio.playExplosion(1.1);
    } else {
      // Dramatic crimson death blood spray + lasting blood pool on the cobblestones!
      this.spawnBloodSplash(enemy.position.x, hitY, enemy.position.z, 16, 1.3);
      this.spawnBurst(enemy.position.x, hitY, enemy.position.z, 0xd4a24c, 4, 3.2, 0.4);
      if (!enemy.flying) {
        this.spawnGroundDecal(
          enemy.position.x,
          enemy.position.z,
          'blood',
          1.45 + Math.random() * 0.75
        );
      }
      this.audio.playCoin();
    }

    const enemyDef = ENEMY_DEFINITIONS[enemy.type];
    const earnedGold = enemy.reward + armyBonusGold;
    const killerLabel = killer
      ? getTowerStatureTitle(killer.type, killer.tierA, killer.tierB, this.techEra)
      : 'Siege Hazard';
    const nowKillMs = performance.now();
    const isElite =
      enemy.type === 'knight' ||
      enemy.type === 'cavalier' ||
      enemy.type === 'witch' ||
      enemy.type === 'wyvern';
    if (enemyDef.isBoss) {
      this.pushBattleLog('boss', `${killerLabel} slew ${enemyDef.name}!`, `+${earnedGold}g`);
    } else if (isElite || nowKillMs - this.lastRegularKillLogMs >= 140) {
      this.lastRegularKillLogMs = nowKillMs;
      this.pushBattleLog('kill', `${killerLabel} slew ${enemyDef.name}`, `+${earnedGold}g`);
    }

    this.enemiesGroup.remove(enemy.rig.root);
    this.disposeObject3D(enemy.rig.root);

    if (this.totalKills >= 25) {
      this.unlockAchievement('first_blood');
    }
    if (enemy.type === 'dragon' && this.lives >= this.maxLives) {
      this.unlockAchievement('flawless_dragon');
    }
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
      const resist = enemy.type === 'dragon' || enemy.type === 'dreadship' ? 0.35 : 1.0;
      enemy.stunTimer = Math.max(enemy.stunTimer, stats.stunDuration * resist);
    }
  }

  private selectTargetsForTower(tower: PlacedTower): ActiveEnemy[] {
    const inRange: ActiveEnemy[] = [];
    const rangeSq = tower.stats.range * tower.stats.range;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (tower.stats.airOnly && !e.flying) continue;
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

  private createRealisticProjectile(
    kind: Projectile['kind'],
    fireColor: number,
    heavy: boolean,
    flaming: boolean
  ): THREE.Group {
    const group = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xc2cbd6,
      roughness: 0.28,
      metalness: 0.9,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x6b472b,
      roughness: 0.85,
      metalness: 0.04,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xdca444,
      roughness: 0.28,
      metalness: 0.88,
    });

    if (kind === 'arrow' || kind === 'harpoon') {
      const len = kind === 'harpoon' ? 1.55 : heavy ? 1.32 : 0.98;
      const r = kind === 'harpoon' ? 0.052 : heavy ? 0.046 : 0.032;
      const shaftMat = kind === 'harpoon' || heavy ? steelMat : woodMat;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, len, 6), shaftMat);
      shaft.rotation.x = Math.PI * 0.5;
      group.add(shaft);

      // Forged broadhead / barbed harpoon spearpoint along +Z
      const tipMat = flaming
        ? new THREE.MeshStandardMaterial({
            color: fireColor,
            emissive: fireColor,
            emissiveIntensity: 1.9,
            roughness: 0.25,
          })
        : steelMat;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(kind === 'harpoon' ? 0.12 : heavy ? 0.095 : 0.072, kind === 'harpoon' ? 0.36 : 0.26, 4),
        tipMat
      );
      tip.rotation.x = Math.PI * 0.5;
      tip.position.z = len * 0.5 + 0.1;
      group.add(tip);

      // Barbed side wings on heavy sky-harpoons
      if (kind === 'harpoon') {
        const barb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.18), brassMat);
        barb.position.z = len * 0.38;
        group.add(barb);
      }

      // Angled fletching vanes at tail (-Z)
      const fletchMat = new THREE.MeshBasicMaterial({
        color: kind === 'harpoon' ? 0x6cd8ff : flaming ? 0xff9238 : 0xe4dcd0,
        side: THREE.DoubleSide,
      });
      for (let f = 0; f < 2; f++) {
        const vane = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.24), fletchMat);
        vane.position.z = -len * 0.42;
        vane.rotation.y = Math.PI * 0.5;
        vane.rotation.x = f === 0 ? 0 : Math.PI * 0.5;
        group.add(vane);
      }
    } else if (kind === 'flak') {
      // Brass-banded heavy iron anti-air flak shell
      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.42, 8),
        new THREE.MeshStandardMaterial({ color: 0x2f333a, roughness: 0.4, metalness: 0.85 })
      );
      shell.rotation.x = Math.PI * 0.5;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 8), brassMat);
      nose.rotation.x = Math.PI * 0.5;
      nose.position.z = 0.3;
      const tracer = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffc66e })
      );
      tracer.position.z = -0.24;
      group.add(shell, nose, tracer);
    } else if (kind === 'boulder') {
      // Dark iron cannonball or fractured basalt boulder with smoldering ember cracks
      const radius = heavy ? 0.42 : 0.33;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(radius, 1),
        new THREE.MeshStandardMaterial({
          color: 0x2c2624,
          roughness: 0.78,
          metalness: 0.42,
          emissive: fireColor,
          emissiveIntensity: 0.45,
        })
      );
      const emberCore = new THREE.Mesh(
        new THREE.DodecahedronGeometry(radius * 0.86, 0),
        new THREE.MeshStandardMaterial({
          color: fireColor,
          emissive: fireColor,
          emissiveIntensity: 1.85,
          roughness: 0.3,
        })
      );
      group.add(rock, emberCore);
    } else {
      // Glass alchemical flask with corked neck and glowing liquid core
      const bottle = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshStandardMaterial({
          color: fireColor,
          emissive: fireColor,
          emissiveIntensity: 1.25,
          roughness: 0.18,
          metalness: 0.15,
        })
      );
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.085, 0.16, 7),
        new THREE.MeshStandardMaterial({ color: 0xb8d4dc, roughness: 0.2, metalness: 0.2 })
      );
      neck.position.y = 0.22;
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.08, 6), woodMat);
      cork.position.y = 0.31;
      group.add(bottle, neck, cork);
    }

    return group;
  }

  private fireTowerAt(tower: PlacedTower, targets: ActiveEnemy[]): void {
    const primary = targets[0];
    if (!primary) return;

    const angle = Math.atan2(
      primary.position.x - tower.position.x,
      primary.position.z - tower.position.z
    );
    tower.targetYaw = angle;
    tower.rig.turret.rotation.y = lerpAngle(tower.rig.turret.rotation.y, angle, 0.65);
    tower.recoil = 1.0;

    const muzzlePos = tower.position.clone().add(tower.rig.muzzleOffset);
    const aimDir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    muzzlePos.addScaledVector(aimDir, 0.55);

    // 1. ARCANE SPIRE & CHAIN LIGHTNING — Forked high-voltage lightning + plasma arc!
    if (tower.type === 'arcane') {
      const isCataclysm = tower.tierB > tower.tierA && tower.tierB >= 2;
      const beamColor = isCataclysm ? 0xf24b88 : 0x5cb3ff;
      this.audio.playArcaneZap();
      this.spawnMuzzleFlash(muzzlePos, beamColor, 0.85, false);

      for (const firstTarget of targets) {
        const hitSet = new Set<string>();
        let prevPos = muzzlePos.clone();
        let current: ActiveEnemy | null = firstTarget;
        const maxJumps = 1 + tower.stats.chainCount;

        for (let j = 0; j < maxJumps && current; j++) {
          hitSet.add(current.id);
          const curHitPos = current.position
            .clone()
            .add(_vA.set(0, current.flying ? (current.type === 'harpy' ? 2.65 : 3.25) : 1.1, 0));
          this.spawnLightningArc(prevPos, curHitPos, beamColor);
          this.spawnExplosion(
            curHitPos.x,
            curHitPos.y,
            curHitPos.z,
            j === 0 ? 1.4 : 0.88,
            beamColor,
            0x242838,
            j === 0 && !current.flying
          );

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

    // 2. SOLAR PRISM OBELISK — Focused Crystalline Starfire Beam!
    if (tower.type === 'prism') {
      this.audio.playArcaneZap();
      const beamColor = tower.tierA >= 3 ? 0xb5f8ff : 0x5ce6ff;
      this.spawnMuzzleFlash(muzzlePos, beamColor, 0.9, false);
      for (const tgt of targets) {
        const hitPos = tgt.position.clone().add(_vA.set(0, tgt.flying ? 3.1 : 1.1, 0));
        this.spawnLaserBeam(muzzlePos, hitPos, beamColor, tower.tierA >= 3 ? 0.13 : 0.085);
        this.spawnBurst(hitPos.x, hitPos.y, hitPos.z, beamColor, 6, 3.8, 0.24);
        this.damageEnemy(tgt, tower.stats.damage, tower, {
          armorShred: tower.stats.armorShred,
          isFire: true,
          critChance: tower.stats.critChance,
          critMult: tower.stats.critMult,
          executeBelowPct: tower.stats.executeBelowPct,
        });
        this.applyTowerStatusEffects(tgt, tower.stats);
        if (tower.stats.splashRadius > 0) {
          this.applySplashDamage(
            hitPos,
            tower.stats.splashRadius,
            tower.stats.damage * 0.55,
            tower,
            beamColor,
            true
          );
        }
      }
      return;
    }

    // 3. CHRONO ASTROLABE — Violet Temporal Stasis Pulse!
    if (tower.type === 'chrono') {
      this.audio.playFrostSplash();
      this.spawnMuzzleFlash(muzzlePos, 0xa882ff, 0.8, false);
      for (const tgt of targets) {
        const hitPos = tgt.position.clone().add(_vA.set(0, tgt.flying ? 3.0 : 0.5, 0));
        this.spawnLaserBeam(muzzlePos, hitPos, 0xb294ff, 0.075);
        this.spawnShockwave(hitPos.x, Math.max(0.28, hitPos.y), hitPos.z, tower.stats.splashRadius, 0xa882ff, 0.42);
        this.applySplashDamage(
          hitPos,
          tower.stats.splashRadius,
          tower.stats.damage,
          tower,
          0xa882ff,
          false
        );
      }
      return;
    }

    // 4. DRAGONFIRE FLAMETHROWER — Realistic Billowing Napalm Flame Jet Cone (no cartoon laser)!
    if (tower.type === 'flamethrower') {
      this.audio.playExplosion(0.42);
      for (const tgt of targets) {
        const hitPos = tgt.position.clone().add(_vA.set(0, tgt.flying ? 3.0 : 0.9, 0));
        this.spawnFlameJet(muzzlePos, hitPos);
        this.applySplashDamage(
          hitPos,
          tower.stats.splashRadius,
          tower.stats.damage,
          tower,
          0xff5518,
          true
        );
      }
      return;
    }

    // 5. KNIGHT'S BASTION & WARLORD KEEP — Radiant Golden / Crimson Sky-Pillar Smite!
    if (tower.type === 'bastion' || tower.type === 'warlord') {
      const isCrimson = tower.type === 'warlord';
      const isSolar = !isCrimson && tower.tierA >= tower.tierB;
      const beamColor = isCrimson ? 0xff4028 : isSolar ? 0xffc84a : 0xff5a36;
      this.audio.playHolySmite();
      this.audio.playExplosion(0.65);

      for (const tgt of targets) {
        const impactPos = tgt.position.clone().add(_vA.set(0, tgt.flying ? 3.0 : 0.4, 0));
        this.spawnHolyPillar(impactPos, beamColor);
        this.applySplashDamage(
          impactPos,
          tower.stats.splashRadius,
          tower.stats.damage,
          tower,
          beamColor,
          true
        );
      }
      return;
    }

    // 6. PROJECTILE TOWERS (Precision, Air-Only Harpoons & Flak, Artillery, Alchemist)
    const isSkyHarpoon = tower.type === 'skyhunter';
    const isFlak = tower.type === 'flak_battery';
    const isPrecision =
      tower.type === 'archer' || tower.type === 'reaper' || tower.type === 'sentinel';
    const isArtillery =
      tower.type === 'trebuchet' ||
      tower.type === 'mortar' ||
      tower.type === 'hellcannon' ||
      tower.type === 'runecaster';

    for (const tgt of targets) {
      const targetAlt = tgt.flying ? (tgt.type === 'harpy' ? 2.65 : 3.45) : 1.0;
      const targetPos = tgt.position.clone().add(new THREE.Vector3(0, targetAlt, 0));
      const dist = muzzlePos.distanceTo(targetPos);
      const dur = Math.max(0.11, dist / tower.stats.projectileSpeed);

      let arcH = 1.0;
      let kind: Projectile['kind'] = 'arrow';
      let fireColor = 0xffa638;
      let heavy = tower.tierA >= 3 || this.techEra >= 3;
      const isFlaming = tower.stats.burnDps > 0;

      if (isSkyHarpoon) {
        kind = 'harpoon';
        arcH = Math.min(1.1, dist * 0.05);
        fireColor = isFlaming ? 0xff7a28 : 0x62d4ff;
        heavy = true;
        this.audio.playBowShot(true);
        this.spawnMuzzleFlash(muzzlePos, fireColor, 1.0, this.techEra >= 3);
      } else if (isFlak) {
        kind = 'flak';
        arcH = Math.min(1.6, dist * 0.08);
        fireColor = 0xffa63b;
        heavy = true;
        this.audio.playExplosion(0.45);
        this.spawnMuzzleFlash(muzzlePos, 0xffbe52, 1.25, true);
      } else if (isPrecision) {
        kind = 'arrow';
        arcH = this.techEra >= 3 || tower.type === 'sentinel' ? 0.35 : Math.min(2.2, dist * 0.13);
        fireColor =
          tower.type === 'sentinel'
            ? 0x6ef7e2
            : tower.type === 'reaper'
            ? 0xff5242
            : isFlaming || this.techEra >= 3
            ? 0xff822e
            : 0xffc864;
        this.audio.playBowShot(heavy);
        if (this.techEra >= 3 || tower.type === 'sentinel' || isFlaming) {
          this.spawnMuzzleFlash(muzzlePos, fireColor, 0.72, this.techEra >= 3);
        }
      } else if (isArtillery) {
        kind = 'boulder';
        arcH = tower.type === 'mortar' ? Math.max(5.5, dist * 0.45) : Math.max(4.4, dist * 0.36);
        fireColor =
          tower.type === 'runecaster'
            ? 0xc46eff
            : tower.type === 'hellcannon'
            ? 0xff3b14
            : 0xff7020;
        if (this.techEra >= 3 || tower.type !== 'trebuchet') {
          this.spawnMuzzleFlash(muzzlePos, fireColor, 1.45, true);
        }
      } else {
        kind = 'flask';
        arcH = Math.max(2.4, dist * 0.22);
        const isToxic = tower.type === 'plague' || tower.tierB > tower.tierA;
        fireColor = isToxic ? 0x56f05e : 0x67e4ff;
        this.spawnMuzzleFlash(muzzlePos, fireColor, 0.65, false);
      }

      const mesh = this.createRealisticProjectile(kind, fireColor, heavy, isFlaming);
      mesh.position.copy(muzzlePos);
      mesh.lookAt(targetPos);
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
        trailTimer: 0,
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
      if (sourceTower.stats.airOnly && !e.flying) continue;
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

    if (sourceTower.type === 'flak_battery') {
      this.spawnFlakAirburst(center.x, Math.max(2.3, center.y), center.z, Math.max(1.3, radius * 0.48));
      return;
    }

    const smokeColor =
      sourceTower.type === 'plague'
        ? 0x266e2c
        : sourceTower.type === 'alchemist'
        ? sourceTower.tierB > sourceTower.tierA
          ? 0x2c6e38
          : 0x5ca4b8
        : sourceTower.type === 'chrono' || sourceTower.type === 'runecaster'
        ? 0x3b2c5c
        : 0x262322;
    this.spawnExplosion(
      center.x,
      Math.max(0.55, center.y),
      center.z,
      Math.max(1.6, radius * 0.78),
      vfxColor,
      smokeColor,
      sourceTower.type !== 'alchemist' && sourceTower.type !== 'chrono' && center.y < 2.2
    );
  }

  private updateSimulation(dt: number): void {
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

    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer -= dt;
      if (this.achievementToastTimer <= 0) {
        const nextToast = this.achievementQueue.shift() || null;
        this.activeAchievementToast = nextToast;
        if (nextToast) {
          this.achievementToastTimer = 4.6;
          this.audio.playAchievementUnlock();
        }
        this.hudDirty = true;
      }
    }

    this.syncSoundtrackMood();

    if (this.phase !== 'playing' || this.paused) return;

    const simDt = dt * this.gameSpeed;

    // Tick Army Active Ability Cooldown
    if (this.abilityCooldown > 0) {
      const prevCeil = Math.ceil(this.abilityCooldown);
      this.abilityCooldown = Math.max(0, this.abilityCooldown - simDt);
      if (Math.ceil(this.abilityCooldown) !== prevCeil) {
        this.hudDirty = true;
      }
    }

    // Tick Passive Gold Mine Economy Income ONLY while a wave is actively in combat (no idle farming)
    if (this.goldPerSec > 0 && this.waveActive) {
      this.goldAccum += this.goldPerSec * simDt;
      if (this.goldAccum >= 1) {
        const whole = Math.floor(this.goldAccum);
        this.gold += whole;
        this.goldAccum -= whole;
        this.hudDirty = true;
      }
      this.mineVfxTimer += simDt;
      if (this.mineVfxTimer >= 1.8) {
        this.mineVfxTimer = 0;
        for (const t of this.towers) {
          if (t.stats.isEconomyBuilding) {
            this.spawnBurst(t.position.x, t.position.y + 2.6, t.position.z, 0xffd54a, 4, 2.2, 0.55);
          }
        }
      }
    }

    // Advance fair in-battle campaign clock once Wave 1 has launched
    if (this.wave >= 1) {
      this.campaignTimeSec += simDt;
      const wholeSec = Math.floor(this.campaignTimeSec);
      if (wholeSec !== this.lastTimerWholeSec) {
        this.lastTimerWholeSec = wholeSec;
        this.hudDirty = true;
      }
    }

    // Periodic live stats broadcast to rival in Multiplayer 1v1 mode
    if (this.gameMode === 'multiplayer' && this.phase === 'playing') {
      this.mpStatsSyncTimer += dt;
      if (this.mpStatsSyncTimer >= 1.1) {
        this.mpStatsSyncTimer = 0;
        this.onMultiplayerStatsSync?.({
          gold: this.gold,
          kills: this.totalKills,
          towersBuilt: this.towers.length,
          techEra: this.techEra,
        });
      }
    }

    // 1. Auto-Start Countdown (ONLY active when Auto-Start checkbox is ticked!)
    if (
      this.gameMode !== 'multiplayer' &&
      this.autoStartWave &&
      !this.waveActive &&
      this.wave > 0 &&
      (this.gameMode === 'endless' || this.wave < TOTAL_WAVES) &&
      this.autoStartCountdown !== null
    ) {
      this.autoStartCountdown -= dt;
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
        this.spawnEnemy(next.enemyType, {
          hpScale: next.hpScale,
          speedScale: next.speedScale,
          fromRival: next.fromRival,
        });
        this.hudDirty = true;
      }
    }

    // 3. Update Enemies, Status Effects, Hit Flash, Recoil & Road Traps
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.enemies.splice(i, 1);
        continue;
      }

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

      if (e.witchAura) {
        for (const ally of this.enemies) {
          if (ally === e || ally.dead) continue;
          if (ally.position.distanceToSquared(e.position) < 25) {
            ally.witchHasteTimer = 0.6;
          }
        }
      }

      // Road traps affect ground enemies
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
                this.spawnExplosion(
                  tr.position.x,
                  tr.position.y + 0.45,
                  tr.position.z,
                  1.5,
                  0x6be8ff,
                  0x4c8ca8,
                  false
                );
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

              const foeDef = ENEMY_DEFINITIONS[e.type];
              const nowTrapMs = performance.now();
              if (foeDef.isBoss || nowTrapMs - this.lastTrapLogMs >= 180) {
                this.lastTrapLogMs = nowTrapMs;
                const verb =
                  tr.type === 'frost_snare'
                    ? 'froze'
                    : tr.type === 'caltrops'
                    ? 'shredded'
                    : 'tarred';
                this.pushBattleLog(
                  'trap',
                  `${trDef.name} ${verb} ${foeDef.name}`,
                  tr.chargesLeft > 0 ? `${tr.chargesLeft} left` : 'depleted'
                );
              }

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

      const def = ENEMY_DEFINITIONS[e.type];
      const enrageMult =
        def.enrageBelowPct && e.hp / e.maxHp <= def.enrageBelowPct ? 1.38 : 1.0;
      const hasteMult = (e.witchHasteTimer > 0 ? 1.25 : 1.0) * enrageMult;
      const slowMult = e.stunTimer > 0 ? 0 : Math.max(0.22, 1 - e.slowAmount);
      const speed = e.baseSpeed * hasteMult * slowMult;

      const waypoints = MAP_DEFINITIONS[this.mapId].waypoints;
      if (speed > 0 && e.waypointIndex < waypoints.length) {
        const [tx, tz] = waypoints[e.waypointIndex];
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
          const desiredYaw = Math.atan2(dx, dz);
          const turnRate = e.type === 'dreadship' || e.type === 'ram' || e.type === 'golem' ? 5.5 : 10.5;
          e.facingYaw = lerpAngle(e.facingYaw, desiredYaw, 1 - Math.exp(-turnRate * simDt));
          e.rig.bodyGroup.rotation.y = e.facingYaw;
        }
      }

      if (e.waypointIndex >= waypoints.length) {
        this.lives = Math.max(0, this.lives - e.livesCost);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
        this.audio.playCastleHit();
        this.spawnExplosion(25.2, 2.2, 4.0, 2.6, 0xff4c24, 0x241d1c, false);
        const enemyName = ENEMY_DEFINITIONS[e.type].name;
        this.pushBattleLog('breach', `${enemyName} breached the Citadel gate!`, `-${e.livesCost} HP`);
        this.enemiesGroup.remove(e.rig.root);
        this.disposeObject3D(e.rig.root);
        this.enemies.splice(i, 1);
        this.hudDirty = true;

        if (this.gameMode === 'multiplayer') {
          this.onMultiplayerLeak?.(e.livesCost, enemyName);
          continue;
        }

        if (this.lives <= 0) {
          this.phase = 'defeat';
          this.waveActive = false;
          this.finalizeCampaignRecord('defeat');
          this.pushHudState(true);
          return;
        }
        continue;
      }

      // Apply visceral hit-flash & stagger recoil decay
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
        e.rig.setHitFlash(e.hitFlashTimer / 0.14);
      } else {
        e.rig.setHitFlash(0);
      }
      e.hitRecoil = Math.max(0, e.hitRecoil - dt * 4.4);

      e.rig.root.position.set(e.position.x, e.position.y, e.position.z);
      e.rig.animateWalk(this.elapsedTime, speed, e.hitRecoil);

      // Subtle smoldering embers drifting from flying Ancient Dread Dragons & Sky-Galleon boilers
      if (e.type === 'dragon' && Math.random() < (this.isSoftwareGl ? 0.06 : 0.16)) {
        const heading = e.rig.bodyGroup.rotation.y;
        const ex = e.position.x + Math.sin(heading) * 1.9 + (Math.random() - 0.5) * 0.4;
        const ez = e.position.z + Math.cos(heading) * 1.9 + (Math.random() - 0.5) * 0.4;
        this.spawnBurst(ex, e.position.y + 4.1, ez, 0xff7b24, 1, 1.4, 0.45);
      } else if (e.type === 'dreadship' && Math.random() < (this.isSoftwareGl ? 0.05 : 0.14)) {
        this.spawnTrailPuff(e.position.x, e.position.y + 3.25, e.position.z, 0x383436, 0.45, 1.35, 0.52);
      }

      const hpRatio = Math.max(0.001, e.hp / e.maxHp);
      e.rig.hpBarFill.scale.x = hpRatio;
      e.rig.hpBarGroup.quaternion.copy(this.camera.quaternion);
      e.rig.hpBarGroup.visible =
        hpRatio < 0.999 || e.type === 'dragon' || e.type === 'dreadship' || e.type === 'golem';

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
      } else if (enrageMult > 1.0) {
        ringMat.color.setHex(0xff3824);
        ringMat.opacity = 0.62;
      } else if (e.witchHasteTimer > 0) {
        ringMat.color.setHex(0xb452ff);
        ringMat.opacity = 0.55;
      } else if (e.fromRival) {
        ringMat.color.setHex(0xe83b5c);
        ringMat.opacity = 0.52;
      } else {
        ringMat.opacity = 0;
      }
    }

    // 4. Update Towers & Support/Economy Buildings (with smooth continuous turret tracking!)
    for (const tower of this.towers) {
      tower.recoil = Math.max(0, tower.recoil - dt * 4.2);
      tower.rig.animateParts(this.elapsedTime, tower.recoil);

      if (tower.auraRingMesh) {
        const mat = tower.auraRingMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.18 + Math.sin(this.elapsedTime * 2.2) * 0.05;
      }

      // Skip combat targeting for non-combat Gold Mines & Command Beacons
      if (tower.stats.isEconomyBuilding || tower.stats.isSupportBuilding) {
        continue;
      }

      let auraBonus = 0;
      for (const other of this.towers) {
        if (other.stats.auraBuffRate > 0) {
          const distSq = other.position.distanceToSquared(tower.position);
          if (distSq <= other.stats.range * other.stats.range) {
            auraBonus = Math.max(auraBonus, other.stats.auraBuffRate);
          }
        }
      }

      const activeTargets = this.enemies.length > 0 ? this.selectTargetsForTower(tower) : [];
      if (activeTargets.length > 0) {
        const lead = activeTargets[0];
        tower.targetYaw = Math.atan2(
          lead.position.x - tower.position.x,
          lead.position.z - tower.position.z
        );
      }
      tower.rig.turret.rotation.y = lerpAngle(
        tower.rig.turret.rotation.y,
        tower.targetYaw,
        1 - Math.exp(-9.5 * dt)
      );

      tower.cooldown -= simDt * (1 + auraBonus);
      if (tower.cooldown <= 0 && activeTargets.length > 0) {
        this.fireTowerAt(tower, activeTargets);
        tower.cooldown = 1 / Math.max(0.1, tower.stats.fireRate);
      }
    }

    // 5. Update Projectiles with Realistic Ballistics, Flight Smoke/Spark Trails & Detonations!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.elapsed += simDt;
      const t = Math.min(1, p.elapsed / p.duration);

      if (p.targetEnemy && !p.targetEnemy.dead) {
        const targetAlt = p.targetEnemy.flying
          ? p.targetEnemy.type === 'harpy'
            ? 2.65
            : 3.45
          : 1.0;
        p.targetPos.set(
          p.targetEnemy.position.x,
          p.targetEnemy.position.y + targetAlt,
          p.targetEnemy.position.z
        );
      }

      _vB.lerpVectors(p.startPos, p.targetPos, t);
      const parabola = 4 * p.arcHeight * t * (1 - t);
      _vB.y += parabola;

      if (p.kind === 'arrow' || p.kind === 'harpoon' || p.kind === 'flak') {
        const nextT = Math.min(1, t + 0.04);
        _vC.lerpVectors(p.startPos, p.targetPos, nextT);
        _vC.y += 4 * p.arcHeight * nextT * (1 - nextT);
        p.mesh.position.copy(_vB);
        p.mesh.lookAt(_vC);
      } else {
        p.mesh.position.copy(_vB);
        p.mesh.rotation.x += simDt * 5.2;
        p.mesh.rotation.z += simDt * 3.4;
      }

      // Realistic in-flight projectile vapor/smoke/ember trails
      p.trailTimer -= simDt;
      if (p.trailTimer <= 0 && t < 0.95) {
        if (p.kind === 'boulder') {
          p.trailTimer = this.isSoftwareGl ? 0.09 : 0.04;
          this.spawnTrailPuff(_vB.x, _vB.y, _vB.z, 0x332d2b, 0.36, 1.15, 0.42);
          if (!this.isSoftwareGl && Math.random() < 0.6) {
            this.spawnBurst(_vB.x, _vB.y, _vB.z, p.fireColor, 1, 1.2, 0.22);
          }
        } else if (p.kind === 'flak') {
          p.trailTimer = this.isSoftwareGl ? 0.07 : 0.032;
          this.spawnTrailPuff(_vB.x, _vB.y, _vB.z, 0x7c7b7e, 0.22, 0.65, 0.32);
        } else if (p.kind === 'harpoon') {
          p.trailTimer = this.isSoftwareGl ? 0.065 : 0.028;
          this.spawnTrailPuff(
            _vB.x,
            _vB.y,
            _vB.z,
            p.stats.burnDps > 0 ? 0xff9238 : 0xb8e4ff,
            0.16,
            0.42,
            0.26
          );
        } else if (p.kind === 'arrow' && (p.stats.burnDps > 0 || p.sourceTower.type === 'sentinel')) {
          p.trailTimer = this.isSoftwareGl ? 0.08 : 0.038;
          this.spawnTrailPuff(_vB.x, _vB.y, _vB.z, p.fireColor, 0.14, 0.36, 0.24);
        } else if (p.kind === 'flask') {
          p.trailTimer = this.isSoftwareGl ? 0.09 : 0.045;
          this.spawnTrailPuff(_vB.x, _vB.y, _vB.z, p.fireColor, 0.18, 0.5, 0.28);
        } else {
          p.trailTimer = 0.12;
        }
      }

      if (t >= 1) {
        if (p.stats.splashRadius > 0) {
          if (p.kind === 'boulder') {
            this.audio.playExplosion(p.sourceTower.tierA >= 3 ? 1.3 : 1.0);
            this.shakeIntensity = Math.max(
              this.shakeIntensity,
              p.sourceTower.tierA >= 3 ? 0.34 : 0.18
            );
          } else if (p.kind === 'flak') {
            this.audio.playExplosion(0.62);
          } else if (p.kind === 'flask') {
            this.audio.playFrostSplash();
            this.audio.playExplosion(0.5);
          }
          this.applySplashDamage(
            p.targetPos,
            p.stats.splashRadius,
            p.stats.damage,
            p.sourceTower,
            p.fireColor,
            p.stats.burnDps > 0 || p.kind === 'boulder'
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

          if (p.kind === 'harpoon') {
            this.spawnBurst(p.targetPos.x, p.targetPos.y, p.targetPos.z, p.fireColor, 10, 5.4, 0.36);
            this.spawnShockwave(p.targetPos.x, p.targetPos.y, p.targetPos.z, 1.35, p.fireColor, 0.22);
            this.audio.playExplosion(0.45);
          } else {
            const isHeavyBolt = p.sourceTower.tierA >= 2 || p.stats.burnDps > 0;
            if (isHeavyBolt) {
              this.spawnExplosion(
                p.targetPos.x,
                p.targetPos.y,
                p.targetPos.z,
                1.15,
                0xff6b1f,
                0x2e2824,
                false
              );
              this.audio.playExplosion(0.45);
            } else {
              this.spawnBurst(p.targetPos.x, p.targetPos.y, p.targetPos.z, 0xffcc70, 5, 3.6, 0.25);
            }
          }
        }

        this.fxGroup.remove(p.mesh);
        this.disposeObject3D(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 6. Check Wave Completion (including Imperial Mint wave-end treasury interest & Endless Mode!)
    if (
      this.gameMode !== 'multiplayer' &&
      this.waveActive &&
      this.spawnQueue.length === 0 &&
      this.enemies.length === 0
    ) {
      this.waveActive = false;
      this.wavesCleared = Math.max(this.wavesCleared, this.wave);
      const waveDef = getWaveDefinition(this.wave);
      let interestPct = 0;
      for (const t of this.towers) {
        interestPct += t.stats.waveInterestPct;
      }
      const interestGold =
        interestPct > 0 ? Math.min(140, Math.round(this.gold * Math.min(0.18, interestPct))) : 0;
      const waveBonus = Math.round(waveDef.rewardBonus * 0.78);
      this.gold += waveBonus + interestGold;

      if (this.wave > this.bestWave) {
        this.bestWave = this.wave;
        try {
          localStorage.setItem(STORAGE_BEST_WAVE_KEY, String(this.bestWave));
        } catch {
          // ignore
        }
      }
      if (this.gameMode === 'endless' && this.wave > this.bestEndlessWave) {
        this.bestEndlessWave = this.wave;
        try {
          localStorage.setItem(STORAGE_BEST_ENDLESS_KEY, String(this.bestEndlessWave));
        } catch {
          // ignore
        }
      }

      if (this.gameMode === 'campaign' && this.wave >= TOTAL_WAVES) {
        this.phase = 'victory';
        this.finalizeCampaignRecord('victory');
        this.unlockAchievement('campaign_victor');
        if (this.lives >= this.maxLives) {
          this.unlockAchievement('flawless_campaign');
        }
        if (this.mapId === 'ashen_caldera') {
          this.unlockAchievement('caldera_victor');
        }
        this.syncSoundtrackMood();
        this.audio.playVictoryFanfare();
        this.setCameraPreset('citadel');
        this.spawnBurst(30.5, 16.5, 4.0, 0xf2c96b, 26, 6.2, 1.35);
        this.spawnBurst(26.2, 11.2, 1.5, 0xffd97d, 18, 5.2, 1.15);
        this.spawnBurst(26.2, 11.2, 6.5, 0xffd97d, 18, 5.2, 1.15);
        this.pushHudState(true);
      } else {
        if (this.gameMode === 'endless' && this.wave >= 25) {
          this.unlockAchievement('endless_20');
        }
        this.syncSoundtrackMood();
        if (this.gameMode === 'endless' && this.wave % 5 === 0) {
          this.audio.playVictoryFanfare();
          this.spawnBurst(30.5, 16.5, 4.0, 0xf2c96b, 22, 5.8, 1.15);
        } else {
          this.audio.playBuildOrUpgrade(false);
        }
        const interestNote = interestGold > 0 ? ` (+${interestGold}g mint interest)` : '';
        this.showNotice(
          `Wave ${this.wave} cleared! +${waveBonus}g bonus${interestNote}`
        );
        if (this.autoStartWave) {
          this.autoStartCountdown = 3.0;
        }
        this.pushHudState(true);
      }
    }
  }

  // =========================================================================
  // REALISTIC VOLUMETRIC EXPLOSIONS, DYNAMIC BLAST FLASH & BLOOD SPLATTERS
  // =========================================================================
  private spawnExplosion(
    x: number,
    y: number,
    z: number,
    scale: number,
    blastColorHex: number,
    smokeColorHex: number,
    leaveScorch: boolean
  ): void {
    // 1. Dynamic real-time explosion PointLight flash illuminating surrounding masonry & armor
    if (!this.isSoftwareGl && scale >= 0.85) {
      const peak = Math.min(34, 10 + scale * 8.5);
      if (peak >= this.blastLightPeak * 0.65 || this.blastLightTimer <= 0) {
        this.blastLight.position.set(x, y + 0.65, z);
        this.blastLight.color.setHex(blastColorHex);
        this.blastLight.intensity = peak;
        this.blastLightPeak = peak;
        this.blastLightDuration = Math.min(0.36, 0.18 + scale * 0.05);
        this.blastLightTimer = this.blastLightDuration;
      }
    }

    // 2. Volumetric incandescent fire-cloud sprites (AdditiveBlending, organic textured puffs)
    const firePuffs = this.isSoftwareGl
      ? Math.max(2, Math.min(3, Math.round(scale * 1.3)))
      : Math.max(3, Math.min(6, Math.round(scale * 2.1)));
    for (let i = 0; i < firePuffs; i++) {
      const isCore = i === 0;
      const mat = new THREE.SpriteMaterial({
        map: this.textures.fireCloud,
        color: isCore ? 0xfff4d2 : blastColorHex,
        transparent: true,
        opacity: isCore ? 0.96 : 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      mat.rotation = Math.random() * Math.PI * 2;
      const sprite = new THREE.Sprite(mat);
      const jitterR = isCore ? 0 : (0.18 + Math.random() * 0.34) * scale;
      const a = Math.random() * Math.PI * 2;
      sprite.position.set(
        x + Math.cos(a) * jitterR,
        y + (isCore ? 0.08 : Math.random() * 0.42 * scale),
        z + Math.sin(a) * jitterR
      );
      const sStart = (isCore ? 0.55 : 0.65 + Math.random() * 0.35) * scale;
      const sEnd = (isCore ? 2.45 : 2.9 + Math.random() * 0.9) * scale;
      sprite.scale.set(sStart, sStart, 1);
      this.fxGroup.add(sprite);

      const dur = isCore ? 0.24 : 0.34 + Math.random() * 0.18;
      this.explosionSprites.push({
        sprite,
        vel: new THREE.Vector3(
          Math.cos(a) * (0.4 + Math.random() * 1.1) * scale,
          (1.2 + Math.random() * 2.1) * Math.min(1.8, scale),
          Math.sin(a) * (0.4 + Math.random() * 1.1) * scale
        ),
        life: dur,
        maxLife: dur,
        startScale: sStart,
        endScale: sEnd,
        startOpacity: isCore ? 0.96 : 0.84,
        rotSpeed: (Math.random() - 0.5) * 2.6,
        startColor: new THREE.Color(isCore ? 0xfff5d6 : blastColorHex),
        endColor: new THREE.Color(isCore ? blastColorHex : 0x5c1106),
        buoyancy: 1.6,
        drag: 3.1,
      });
    }

    // 3. Volumetric billowing dark battlefield smoke plumes (NormalBlending, soft expanding clouds)
    const smokeCount = this.isSoftwareGl
      ? Math.max(2, Math.min(4, Math.round(scale * 1.6)))
      : Math.max(4, Math.min(9, Math.round(scale * 3.0)));
    const darkSmokeBase = new THREE.Color(smokeColorHex);
    const coolAshEnd = darkSmokeBase.clone().multiplyScalar(0.58);
    for (let i = 0; i < smokeCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.smokeCloud,
        color: darkSmokeBase,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      });
      mat.rotation = Math.random() * Math.PI * 2;
      const sprite = new THREE.Sprite(mat);
      const a = (i / smokeCount) * Math.PI * 2 + Math.random() * 0.5;
      const r = (0.12 + Math.random() * 0.45) * scale;
      sprite.position.set(
        x + Math.cos(a) * r,
        y + 0.15 + Math.random() * 0.45 * scale,
        z + Math.sin(a) * r
      );
      const sStart = (0.85 + Math.random() * 0.4) * scale;
      const sEnd = (3.4 + Math.random() * 1.4) * scale;
      sprite.scale.set(sStart, sStart, 1);
      this.fxGroup.add(sprite);

      const dur = 0.95 + Math.random() * 0.75;
      this.explosionSprites.push({
        sprite,
        vel: new THREE.Vector3(
          Math.cos(a) * (0.9 + Math.random() * 1.6) * scale,
          1.5 + Math.random() * 2.3,
          Math.sin(a) * (0.9 + Math.random() * 1.6) * scale
        ),
        life: dur,
        maxLife: dur,
        startScale: sStart,
        endScale: sEnd,
        startOpacity: 0.66,
        rotSpeed: (Math.random() - 0.5) * 1.1,
        startColor: darkSmokeBase.clone(),
        endColor: coolAshEnd.clone(),
        buoyancy: 0.85,
        drag: 2.1,
      });
    }

    // 4. Subtle grounded dust/heat blast wave ring
    this.spawnShockwave(x, Math.max(0.22, y * 0.18), z, 1.7 * scale, blastColorHex, 0.34);

    // 5. Incandescent glowing sparks + ballistic dark earth/stone debris chunks
    const sparkCount = this.isSoftwareGl
      ? Math.min(7, Math.round(scale * 3.5))
      : Math.min(18, Math.round(scale * 6.5));
    this.spawnBurst(x, y + 0.1, z, 0xffd278, Math.ceil(sparkCount * 0.6), 5.8 + scale * 1.3, 0.42);
    this.spawnBurst(x, y, z, blastColorHex, Math.ceil(sparkCount * 0.5), 4.6 + scale * 1.1, 0.56);

    // Ballistic dark earth/stone/charcoal shrapnel chunks
    const debrisCount = this.isSoftwareGl ? 3 : Math.min(10, Math.max(4, Math.round(scale * 3.4)));
    for (let i = 0; i < debrisCount; i++) {
      const dm = new THREE.Mesh(this.debrisGeo, this.debrisMat);
      dm.position.set(x, y + 0.12, z);
      dm.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const a = Math.random() * Math.PI * 2;
      const spd = (2.4 + Math.random() * 4.4) * Math.min(1.6, Math.max(0.7, scale * 0.7));
      this.fxGroup.add(dm);
      this.particles.push({
        mesh: dm,
        vel: new THREE.Vector3(Math.cos(a) * spd, 3.2 + Math.random() * 4.2, Math.sin(a) * spd),
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.85,
        gravity: 16.5,
        drag: 0.35,
        scaleStart: 0.55 + Math.random() * 0.65,
        scaleEnd: 0.18,
        fadeOpacity: false,
      });
    }

    // 6. Scorch crater decal on cobblestones
    if (leaveScorch) {
      this.spawnGroundDecal(x, z, 'scorch', 1.35 + scale * 0.72);
    }
  }

  private spawnBloodSplash(
    x: number,
    y: number,
    z: number,
    count: number,
    intensity: number
  ): void {
    const cap = this.isSoftwareGl ? Math.min(count, 7) : count;
    for (let i = 0; i < cap; i++) {
      const dark = i % 3 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: dark ? 0x6e060c : 0xb80d18,
      });
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const spd = (1.8 + Math.random() * 3.8) * intensity;
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.cos(a) * spd,
          1.4 + Math.random() * 3.2 * intensity,
          Math.sin(a) * spd
        ),
        life: 0.38 + Math.random() * 0.25,
        maxLife: 0.62,
        gravity: 14.5,
        drag: 0.6,
        scaleStart: (0.45 + Math.random() * 0.55) * intensity,
        scaleEnd: 0.12,
        fadeOpacity: false,
      });
    }
  }

  private spawnGroundDecal(
    x: number,
    z: number,
    kind: 'blood' | 'scorch',
    size: number
  ): void {
    while (this.groundDecals.length >= MAX_GROUND_DECALS) {
      const oldest = this.groundDecals.shift()!;
      this.decalsGroup.remove(oldest.mesh);
      (oldest.mesh.material as THREE.Material).dispose();
    }

    const baseOpacity = kind === 'blood' ? 0.88 : 0.72;
    const mat = new THREE.MeshBasicMaterial({
      map: kind === 'blood' ? this.textures.bloodSplatter : this.textures.scorchMark,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const m = new THREE.Mesh(this.decalGeo, mat);
    const waypoints = MAP_DEFINITIONS[this.mapId].waypoints;
    const isRoad = distanceToMazeRoad(x, z, waypoints) < 1.5;
    const y = isRoad ? 0.205 + Math.random() * 0.015 : terrainHeightAt(x, z, waypoints) + 0.08;
    m.position.set(x, y, z);
    m.rotation.y = Math.random() * Math.PI * 2;
    m.scale.setScalar(size);
    this.decalsGroup.add(m);

    const dur = kind === 'blood' ? 28 : 16;
    this.groundDecals.push({ mesh: m, life: dur, maxLife: dur, baseOpacity });
  }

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
      const s = speed * (0.4 + Math.random() * 0.85);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * s, 1.8 + Math.random() * s * 0.9, Math.sin(a) * s),
        life,
        maxLife: life,
        gravity: 11.2,
        drag: 0.4,
        scaleStart: 0.65 + Math.random() * 0.55,
        scaleEnd: 0.05,
        fadeOpacity: false,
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
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.shockwaveGeo, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(0.2);
    this.fxGroup.add(m);
    this.shockwaves.push({ mesh: m, life: duration, maxLife: duration, maxRadius });
  }

  private spawnMuzzleFlash(
    pos: THREE.Vector3,
    colorHex: number,
    scale: number,
    withSmoke: boolean
  ): void {
    const mat = new THREE.SpriteMaterial({
      map: this.textures.fireCloud,
      color: 0xfff3d1,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flash = new THREE.Sprite(mat);
    flash.position.copy(pos);
    flash.scale.set(0.65 * scale, 0.65 * scale, 1);
    this.fxGroup.add(flash);
    this.explosionSprites.push({
      sprite: flash,
      vel: new THREE.Vector3(0, 0.5, 0),
      life: 0.14,
      maxLife: 0.14,
      startScale: 0.55 * scale,
      endScale: 1.55 * scale,
      startOpacity: 0.92,
      rotSpeed: 4,
      startColor: new THREE.Color(0xfff5d8),
      endColor: new THREE.Color(colorHex),
      buoyancy: 0.4,
      drag: 4.5,
    });

    if (withSmoke) {
      this.spawnTrailPuff(pos.x, pos.y + 0.1, pos.z, 0x5c5856, 0.45 * scale, 1.85 * scale, 0.55);
    }
  }

  private spawnTrailPuff(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    dur: number
  ): void {
    if (this.explosionSprites.length > (this.isSoftwareGl ? 70 : 180)) return;
    const mat = new THREE.SpriteMaterial({
      map: this.textures.smokeCloud,
      color: colorHex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    mat.rotation = Math.random() * Math.PI * 2;
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(startScale, startScale, 1);
    this.fxGroup.add(sprite);
    this.explosionSprites.push({
      sprite,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.55, (Math.random() - 0.5) * 0.4),
      life: dur,
      maxLife: dur,
      startScale,
      endScale,
      startOpacity: 0.42,
      rotSpeed: (Math.random() - 0.5) * 1.4,
      startColor: new THREE.Color(colorHex),
      endColor: new THREE.Color(colorHex).multiplyScalar(0.65),
      buoyancy: 0.5,
      drag: 2.2,
    });
  }

  private spawnFlameJet(from: THREE.Vector3, to: THREE.Vector3): void {
    const dir = new THREE.Vector3().subVectors(to, from);
    const dist = Math.max(0.5, dir.length());
    const norm = dir.clone().divideScalar(dist);
    const puffCount = this.isSoftwareGl ? 5 : 9;
    for (let i = 0; i < puffCount; i++) {
      const frac = i / puffCount;
      const pos = from.clone().addScaledVector(norm, dist * (0.08 + frac * 0.85));
      const spread = 0.14 + frac * 0.65;
      pos.x += (Math.random() - 0.5) * spread;
      pos.y += (Math.random() - 0.5) * spread * 0.5;
      pos.z += (Math.random() - 0.5) * spread;

      const mat = new THREE.SpriteMaterial({
        map: this.textures.fireCloud,
        color: frac < 0.35 ? 0xffe69c : 0xff6218,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      mat.rotation = Math.random() * Math.PI * 2;
      const sprite = new THREE.Sprite(mat);
      const sStart = 0.42 + frac * 0.55;
      const sEnd = 1.25 + frac * 1.45;
      sprite.position.copy(pos);
      sprite.scale.set(sStart, sStart, 1);
      this.fxGroup.add(sprite);

      const dur = 0.24 + frac * 0.22;
      this.explosionSprites.push({
        sprite,
        vel: norm.clone().multiplyScalar(2.8 + frac * 2.2).add(new THREE.Vector3(0, 1.4, 0)),
        life: dur,
        maxLife: dur,
        startScale: sStart,
        endScale: sEnd,
        startOpacity: 0.85,
        rotSpeed: (Math.random() - 0.5) * 3.2,
        startColor: new THREE.Color(frac < 0.35 ? 0xfff0b2 : 0xff7020),
        endColor: new THREE.Color(0x6e1406),
        buoyancy: 2.2,
        drag: 3.0,
      });
    }
    this.spawnTrailPuff(to.x, to.y + 0.4, to.z, 0x262120, 0.85, 2.35, 0.72);
    this.spawnBurst(to.x, to.y, to.z, 0xffaa38, 6, 4.4, 0.38);
  }

  private spawnFlakAirburst(x: number, y: number, z: number, scale: number): void {
    // Crisp dark charcoal anti-air flak smoke cloud + hot white-orange shrapnel flash!
    const flashMat = new THREE.SpriteMaterial({
      map: this.textures.fireCloud,
      color: 0xffd584,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flash = new THREE.Sprite(flashMat);
    flash.position.set(x, y, z);
    flash.scale.set(0.8 * scale, 0.8 * scale, 1);
    this.fxGroup.add(flash);
    this.explosionSprites.push({
      sprite: flash,
      vel: new THREE.Vector3(0, 0.2, 0),
      life: 0.18,
      maxLife: 0.18,
      startScale: 0.75 * scale,
      endScale: 2.35 * scale,
      startOpacity: 0.96,
      rotSpeed: 2.4,
      startColor: new THREE.Color(0xfff6dc),
      endColor: new THREE.Color(0xff6b1c),
      buoyancy: 0.3,
      drag: 3.5,
    });

    const puffs = this.isSoftwareGl ? 3 : 6;
    for (let i = 0; i < puffs; i++) {
      const a = (i / puffs) * Math.PI * 2 + Math.random() * 0.5;
      const r = 0.28 * scale * Math.random();
      const mat = new THREE.SpriteMaterial({
        map: this.textures.smokeCloud,
        color: 0x222327,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      mat.rotation = Math.random() * Math.PI * 2;
      const s = new THREE.Sprite(mat);
      s.position.set(x + Math.cos(a) * r, y + (Math.random() - 0.5) * 0.35 * scale, z + Math.sin(a) * r);
      const sStart = 0.85 * scale;
      const sEnd = 2.9 * scale;
      s.scale.set(sStart, sStart, 1);
      this.fxGroup.add(s);
      const dur = 0.85 + Math.random() * 0.45;
      this.explosionSprites.push({
        sprite: s,
        vel: new THREE.Vector3(Math.cos(a) * 1.1, 0.35 + Math.random() * 0.6, Math.sin(a) * 1.1),
        life: dur,
        maxLife: dur,
        startScale: sStart,
        endScale: sEnd,
        startOpacity: 0.76,
        rotSpeed: (Math.random() - 0.5) * 0.9,
        startColor: new THREE.Color(0x26272c),
        endColor: new THREE.Color(0x4c4e56),
        buoyancy: 0.25,
        drag: 2.4,
      });
    }
    this.spawnBurst(x, y, z, 0xffd278, this.isSoftwareGl ? 5 : 10, 6.2, 0.32);
  }

  private spawnLightningArc(from: THREE.Vector3, to: THREE.Vector3, colorHex: number): void {
    const group = new THREE.Group();
    const segs = 8;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 0.68;
        p.y += (Math.random() - 0.5) * 0.52;
        p.z += (Math.random() - 0.5) * 0.68;
      }
      pts.push(p);
    }
    // Outer colored arc + white-hot inner core
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const outerMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const coreMat = new THREE.LineBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.95 });
    group.add(new THREE.Line(geo, outerMat));
    const corePts = pts.map((pt, idx) =>
      idx === 0 || idx === segs ? pt.clone() : pt.clone().add(new THREE.Vector3(0.05, 0.04, -0.04))
    );
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(corePts), coreMat));

    // Side crackling fork branches
    if (!this.isSoftwareGl) {
      for (let b = 0; b < 2; b++) {
        const startIdx = 2 + b * 3;
        const origin = pts[Math.min(segs - 1, startIdx)];
        const forkPts = [
          origin.clone(),
          origin.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.0, (Math.random() - 0.5) * 1.4)),
          origin.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2.2)),
        ];
        group.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(forkPts),
            new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72 })
          )
        );
      }
    }

    this.fxGroup.add(group);
    this.beams.push({ object: group, life: 0.2, maxLife: 0.2 });
  }

  private spawnLaserBeam(
    from: THREE.Vector3,
    to: THREE.Vector3,
    colorHex: number,
    radius = 0.1
  ): void {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = Math.max(0.1, dir.length());
    const normDir = dir.clone().divideScalar(len);
    const group = new THREE.Group();

    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.15, len, 6),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, len, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    group.add(outer, core);
    group.position.copy(from).addScaledVector(dir, 0.5);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normDir);
    this.fxGroup.add(group);
    this.beams.push({ object: group, life: 0.2, maxLife: 0.2 });
  }

  private spawnHolyPillar(at: THREE.Vector3, colorHex: number): void {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.85, 14, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pillar.position.set(at.x, at.y + 7, at.z);
    this.fxGroup.add(pillar);
    this.beams.push({ object: pillar, life: 0.3, maxLife: 0.3 });
  }

  private updateVfx(dt: number): void {
    // Decay dynamic blast flash light
    if (this.blastLightTimer > 0) {
      this.blastLightTimer = Math.max(0, this.blastLightTimer - dt);
      const ratio = this.blastLightTimer / Math.max(0.01, this.blastLightDuration);
      this.blastLight.intensity = this.blastLightPeak * ratio * ratio;
      if (this.blastLightTimer <= 0) {
        this.blastLightPeak = 0;
        this.blastLight.intensity = 0;
      }
    }

    // Volumetric fire-cloud & billowing smoke sprites
    for (let i = this.explosionSprites.length - 1; i >= 0; i--) {
      const es = this.explosionSprites[i];
      es.life -= dt;
      if (es.life <= 0) {
        this.fxGroup.remove(es.sprite);
        es.sprite.material.dispose();
        this.explosionSprites.splice(i, 1);
        continue;
      }
      es.vel.y += es.buoyancy * dt;
      if (es.drag > 0) {
        const damp = Math.exp(-es.drag * dt);
        es.vel.x *= damp;
        es.vel.z *= damp;
      }
      es.sprite.position.addScaledVector(es.vel, dt);

      const ratio = 1 - es.life / es.maxLife;
      const sc = THREE.MathUtils.lerp(es.startScale, es.endScale, Math.pow(ratio, 0.58));
      es.sprite.scale.set(sc, sc, 1);

      const mat = es.sprite.material;
      mat.rotation += es.rotSpeed * dt;
      mat.color.copy(es.startColor).lerp(es.endColor, Math.min(1, ratio * 1.15));
      // Smooth quick ramp-in and organic dissipation fade-out
      const fadeIn = Math.min(1, ratio * 6.5);
      const fadeOut = Math.pow(1 - ratio, 1.35);
      mat.opacity = es.startOpacity * fadeIn * fadeOut;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        if (p.fadeOpacity) (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * dt);
        p.vel.x *= damp;
        p.vel.z *= damp;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      const ratio = 1 - p.life / p.maxLife;
      const sc = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, ratio);
      p.mesh.scale.setScalar(sc);
      if (p.fadeOpacity) {
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - ratio) * 0.62;
      }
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
      sw.mesh.scale.setScalar(THREE.MathUtils.lerp(0.2, sw.maxRadius, Math.pow(ratio, 0.65)));
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - ratio) * 0.88;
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
        mat.opacity = (b.life / b.maxLife) * 0.88;
      }
    }

    for (let i = this.groundDecals.length - 1; i >= 0; i--) {
      const d = this.groundDecals[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.decalsGroup.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        this.groundDecals.splice(i, 1);
        continue;
      }
      if (d.life < 4.0) {
        (d.mesh.material as THREE.MeshBasicMaterial).opacity = (d.life / 4.0) * d.baseOpacity;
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

    if (this.phase === 'title' || this.phase === 'splash') {
      const orbitA = this.elapsedTime * 0.14;
      this.camera.position.set(
        8 + Math.cos(orbitA) * 34,
        24 + Math.sin(orbitA * 0.6) * 3.5,
        4 + Math.sin(orbitA) * 34
      );
      this.controls.target.set(14, 3.5, 2);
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

    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.6;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 10, dt);
    }

    this.env.update(this.elapsedTime, this.lives / STARTING_LIVES);

    if (this.selectionRing.visible) {
      this.selectionRing.rotation.z = this.elapsedTime * 0.8;
    }

    this.updateSimulation(dt);
    this.updateVfx(dt);

    if (this.hudDirty && now - this.lastHudPushMs > 120) {
      this.pushHudState(false);
    }

    if (this.isSoftwareGl || !this.composer) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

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
      plotId: -1,
      tierA: t.tierA,
      tierB: t.tierB,
      targeting: t.targeting,
      totalInvested: t.totalInvested,
      kills: t.kills,
      damageDealt: t.damageDealt,
      stats: t.stats,
      statureTitle: getTowerStatureTitle(t.type, t.tierA, t.tierB, this.techEra),
      activeBuffs: t.activeBuffs,
      techEra: this.techEra,
    };
  }

  private computeCurrentScore(outcome: 'victory' | 'defeat' | 'in_progress'): number {
    return calculateCampaignScore({
      mapId: this.mapId,
      mode: this.gameMode,
      difficulty: this.difficulty,
      outcome,
      combatKillScore: this.combatKillScore,
      wavesCleared: this.wavesCleared,
      goldRemaining: this.gold,
      livesRemaining: this.lives,
      durationSec: this.campaignTimeSec,
    });
  }

  private finalizeCampaignRecord(outcome: 'victory' | 'defeat'): void {
    const finalScore = this.computeCurrentScore(outcome);
    const saved = recordCampaignResult({
      houseName: this.heraldry.houseName.trim() || 'House Ironhold',
      heraldry: this.heraldry,
      mapId: this.mapId,
      armyId: this.armyId,
      techEra: this.techEra,
      mode: this.gameMode,
      difficulty: this.difficulty,
      outcome,
      score: finalScore,
      durationSec: Math.max(1, Math.round(this.campaignTimeSec)),
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      kills: this.totalKills,
      livesRemaining: this.lives,
      maxLives: this.maxLives,
      goldRemaining: this.gold,
    });
    this.lastRunRecord = {
      entryId: saved.entry.id,
      score: saved.entry.score,
      durationSec: saved.entry.durationSec,
      isNewHighScore: saved.isNewHighScore,
      isNewBestTime: saved.isNewBestTime,
      rank: saved.rank,
    };
  }

  private pushHudState(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushMs < 100) return;
    this.lastHudPushMs = now;
    this.hudDirty = false;

    const sel = this.towers.find((t) => t.id === this.selectedTowerId) || null;
    const liveScore =
      (this.phase === 'victory' || this.phase === 'defeat') && this.lastRunRecord
        ? this.lastRunRecord.score
        : this.phase === 'playing'
        ? this.computeCurrentScore('in_progress')
        : 0;

    const armyDef = ARMY_DEFINITIONS[this.armyId];

    const towerCounts: Partial<Record<TowerType, number>> = {};
    for (const t of this.towers) {
      towerCounts[t.type] = (towerCounts[t.type] || 0) + 1;
    }

    this.onHudChange({
      phase: this.phase,
      gameMode: this.gameMode,
      difficulty: this.difficulty,
      gold: this.gold,
      goldPerSec: this.goldPerSec,
      lives: this.lives,
      maxLives: this.maxLives,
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
      musicEnabled: this.audio.isMusicEnabled(),
      bestWave: this.bestWave,
      bestEndlessWave: this.bestEndlessWave,
      totalKills: this.totalKills,
      buildMode: this.buildMode,
      selectedTower: sel ? this.buildTowerSnapshot(sel) : null,
      activeWaveBanner: this.activeWaveBanner,
      activeAchievementToast: this.activeAchievementToast,
      unlockedAchievements: this.achievementStore.unlocked,
      activeTrapsCount: this.traps.length,
      towersBuiltCount: this.towers.length,
      cameraPreset: this.cameraPreset,
      notice: this.notice,
      heraldry: this.heraldry,
      mapId: this.mapId,
      armyId: this.armyId,
      techEra: this.techEra,
      abilityCooldown: Math.ceil(this.abilityCooldown),
      abilityMaxCooldown: armyDef.abilityCooldown,
      score: liveScore,
      campaignTimeSec: Math.floor(this.campaignTimeSec),
      lastRunRecord: this.lastRunRecord,
      battleLog: this.battleLog,
      towerCounts,
    });
  }

  private resetWorldEntities(): void {
    this.battleLog = [];
    this.lastRegularKillLogMs = 0;
    this.lastTrapLogMs = 0;
    for (const t of this.towers) {
      this.towersGroup.remove(t.rig.root);
      this.towersGroup.remove(t.foundationMesh);
      this.towersGroup.remove(t.hitProxy);
      if (t.auraRingMesh) {
        this.towersGroup.remove(t.auraRingMesh);
        t.auraRingMesh.geometry.dispose();
        (t.auraRingMesh.material as THREE.Material).dispose();
      }
      this.disposeObject3D(t.rig.root);
      t.foundationMesh.geometry.dispose();
      t.hitProxy.geometry.dispose();
      (t.hitProxy.material as THREE.Material).dispose();
    }
    this.towers = [];
    this.clearBuffLinks();
    this.goldPerSec = 0;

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
    for (const es of this.explosionSprites) {
      this.fxGroup.remove(es.sprite);
      es.sprite.material.dispose();
    }
    this.explosionSprites = [];
    this.blastLight.intensity = 0;
    this.blastLightTimer = 0;
    this.blastLightPeak = 0;
    for (const sw of this.shockwaves) this.fxGroup.remove(sw.mesh);
    this.shockwaves = [];
    for (const bm of this.beams) {
      this.fxGroup.remove(bm.object);
      this.disposeObject3D(bm.object);
    }
    this.beams = [];
    for (const d of this.groundDecals) {
      this.decalsGroup.remove(d.mesh);
      (d.mesh.material as THREE.Material).dispose();
    }
    this.groundDecals = [];
    this.spawnQueue = [];

    this.rangeCircle.visible = false;
    this.placementDisc.visible = false;
    this.selectionRing.visible = false;
    this.ghostGroup.visible = false;
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const m = child as THREE.Mesh;
      if (
        m.geometry &&
        m.geometry !== this.particleGeo &&
        m.geometry !== this.debrisGeo &&
        m.geometry !== this.decalGeo &&
        m.geometry !== this.shockwaveGeo
      ) {
        m.geometry.dispose();
      }
      if (m.material && m.material !== this.foundationMat && m.material !== this.debrisMat) {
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
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w / 2, h / 2);
    }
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
    this.env.dispose();
    this.disposeSkyDome();
    this.particleGeo.dispose();
    this.debrisGeo.dispose();
    this.debrisMat.dispose();
    this.decalGeo.dispose();
    this.shockwaveGeo.dispose();
    this.foundationMat.dispose();
    if (this.heraldryBannerTex) {
      this.heraldryBannerTex.dispose();
      this.heraldryBannerTex = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    this.textures.dispose();
    this.controls.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }
}
