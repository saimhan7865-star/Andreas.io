import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BuildItemId,
  CRAFTING_RECIPES,
  GameMode,
  GameSettings,
  HudSnapshot,
  InteractPrompt,
  InventoryState,
  ItemId,
  MinimapBlip,
  MissionState,
  NotificationItem,
  createInitialInventory,
  createInitialMissions,
} from './types';
import { seededRandom } from './noise';
import {
  LANDMARKS,
  PLAYABLE_RADIUS,
  WATER_LEVEL,
  WORLD_SIZE,
  getBiomeLabel,
  getLakeNormDist,
  getRiverDistance,
  getTerrainHeight,
  getTerrainSlope,
  getWaterDepth,
  isNearWater,
} from './terrain';
import { TextureBundle, createProceduralTextures } from './textures';
import {
  AnimalRig,
  CampfireVisual,
  PlayerRig,
  createAbandonedCabin,
  createAnimalRig,
  createCampfireVisual,
  createChoppablePine,
  createLakeDock,
  createPlayerRig,
  createPlayerShelter,
  createStoneRuin,
  createSupplyCrate,
  createWatchtower,
} from './models';
import { SurvivalAudio } from './audio';

// Module-scope reusable math objects (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _cDaySky = new THREE.Color(0x88b9dc);
const _cSunsetSky = new THREE.Color(0xe6925c);
const _cNightSky = new THREE.Color(0x0c1624);
const _cDawnSky = new THREE.Color(0xdc9f7e);
const _cSky = new THREE.Color();
const _cSunDay = new THREE.Color(0xfff1d6);
const _cSunLow = new THREE.Color(0xff9b52);
const _cMoon = new THREE.Color(0x7ca2cf);
const _cGrassLow = new THREE.Color(0x4f7136);
const _cGrassHigh = new THREE.Color(0x3f602d);
const _cSand = new THREE.Color(0xc5b282);
const _cRock = new THREE.Color(0x6b6f6c);
const _cSnow = new THREE.Color(0xe3eaf0);
const _cTmp = new THREE.Color();

interface CircleCollider {
  x: number;
  z: number;
  r: number;
  sourceId?: string;
}

interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface ResourceNode {
  id: string;
  type: 'tree' | 'stone' | 'log' | 'berry' | 'fiber' | 'crate';
  x: number;
  y: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Object3D;
  depleted: boolean;
  wobble: number;
  fallAngle: number;
  fallAxis: number;
  falling: boolean;
  respawnTimer: number;
}

interface AnimalEntity {
  id: string;
  type: 'deer' | 'wolf' | 'boar' | 'bear' | 'rabbit';
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  speed: number;
  state: 'idle' | 'wander' | 'flee' | 'chase' | 'windup' | 'attack' | 'dead';
  stateTimer: number;
  homeX: number;
  homeZ: number;
  targetYaw: number;
  walkPhase: number;
  hitFlash: number;
  attackCooldown: number;
  rig: AnimalRig;
  deathTimer: number;
}

interface PlacedStructure {
  id: string;
  type: 'campfire' | 'shelter';
  x: number;
  y: number;
  z: number;
  yaw: number;
  visual: THREE.Group;
  campfire?: CampfireVisual;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

const BEST_DAYS_KEY = 'wild_survival_3d_best_days';

export class WildSurvivalEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureBundle;
  private audio: SurvivalAudio;
  private isSoftwareGl: boolean;

  // Lighting & Sky
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private sunDisc: THREE.Mesh;
  private moonDisc: THREE.Mesh;
  private starPoints: THREE.Points;
  private clouds: THREE.Group;
  private waterMesh: THREE.Mesh;
  private waterGeoBaseY: Float32Array;

  // World entities
  private playerRig: PlayerRig;
  private circleColliders: CircleCollider[] = [];
  private boxColliders: BoxCollider[] = [];
  private resources: ResourceNode[] = [];
  private animals: AnimalEntity[] = [];
  private structures: PlacedStructure[] = [];
  private particles: Particle[] = [];
  private particleGroup: THREE.Group;
  private buildGhostGroup: THREE.Group;
  private campfireGhost: CampfireVisual;
  private shelterGhost: THREE.Group;
  private campfireLightsGroup: THREE.Group;
  private placedGroup: THREE.Group;
  private resourceGroup: THREE.Group;
  private animalGroup: THREE.Group;

  // Game state
  private mode: GameMode = 'menu';
  private settings: GameSettings;
  private inventory: InventoryState = createInitialInventory();
  private missions: MissionState[] = createInitialMissions();
  private hotbarIndex = 0;
  private buildMode: BuildItemId | null = null;
  private buildYaw = 0;
  private buildValid = true;
  private buildX = 0;
  private buildZ = 0;
  private endlessMode = false;
  private deathReason = '';

  // Player physics & vitals
  private px = LANDMARKS.spawn.x;
  private py = getTerrainHeight(LANDMARKS.spawn.x, LANDMARKS.spawn.z);
  private pz = LANDMARKS.spawn.z;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pYaw = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private squashY = 1;
  private walkPhase = 0;
  private stepTimer = 0;
  private attackSwing = 0;
  private attackCooldown = 0;

  private health = 100;
  private readonly maxHealth = 100;
  private stamina = 100;
  private readonly maxStamina = 100;
  private hunger = 88;
  private thirst = 86;
  private warmth = 85;
  private damageFlash = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private activePrompt: InteractPrompt | null = null;
  private nearestTarget:
    | { kind: 'resource'; node: ResourceNode }
    | { kind: 'animal'; animal: AnimalEntity }
    | { kind: 'water' }
    | { kind: 'campfire'; s: PlacedStructure }
    | { kind: 'shelter'; s: PlacedStructure }
    | null = null;

  // Day/Night
  private day = 1;
  private timeOfDay = 8.5; // crisp sunlit morning
  private elapsed = 0;
  private menuOrbitAngle = 0.6;

  // Camera
  private camYaw = 0.4;
  private camPitch = 0.34;
  private camDist = 7.4;
  private camPosCurrent = new THREE.Vector3(0, 14, 24);
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;

  // Input state
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;

  // Notifications & stats
  private notifications: NotificationItem[] = [];
  private nextNotifId = 1;
  private stats = {
    woodGathered: 0,
    stonesGathered: 0,
    foodEaten: 0,
    animalsHunted: 0,
    distanceTraveled: 0,
    daysSurvived: 1,
    sheltersBuilt: 0,
    bestDays: 1,
  };

  // Loop management
  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitTimer = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, settings: GameSettings, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.settings = { ...settings };
    this.onHudUpdate = onHudUpdate;
    this.audio = new SurvivalAudio();
    this.audio.setVolume(settings.masterVolume, settings.muted);

    try {
      const savedBest = parseInt(localStorage.getItem(BEST_DAYS_KEY) || '1', 10);
      if (!Number.isNaN(savedBest) && savedBest > 1) this.stats.bestDays = savedBest;
    } catch {
      // ignore storage errors
    }

    // Detect software WebGL strictly for rendering cost / pacing
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const targetPR = this.isSoftwareGl
      ? 1
      : settings.quality === 'high'
        ? Math.min(window.devicePixelRatio, 2)
        : settings.quality === 'medium'
          ? Math.min(window.devicePixelRatio, 1.5)
          : 1;
    this.renderer.setPixelRatio(targetPR);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88b9dc);
    this.scene.fog = new THREE.FogExp2(0x88b9dc, 0.0046);

    // Zero-dependency procedural environment map for realistic PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / Math.max(1, h), 0.25, 580);

    this.textures = createProceduralTextures(this.renderer);

    // Balanced lighting rig (1 shadow-casting directional sun/moon + sky/ground hemisphere)
    this.hemiLight = new THREE.HemisphereLight(0xaad2f2, 0x4b5336, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.1);
    this.sunLight.position.set(60, 95, 45);
    this.sunLight.castShadow = this.renderer.shadowMap.enabled;
    const shadowSize = settings.quality === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 52;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sky elements: Sun, Moon, Stars, drifting puffy clouds
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(9, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3c8, fog: false })
    );
    this.scene.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xd8e6ff, fog: false })
    );
    this.scene.add(this.moonDisc);

    this.starPoints = this.buildStarfield();
    this.scene.add(this.starPoints);

    this.clouds = this.buildClouds();
    this.scene.add(this.clouds);

    // Build open-world terrain & animated water
    this.buildTerrain();
    const { mesh: waterMesh, baseY } = this.buildWater();
    this.waterMesh = waterMesh;
    this.waterGeoBaseY = baseY;
    this.scene.add(this.waterMesh);

    // Container groups
    this.resourceGroup = new THREE.Group();
    this.animalGroup = new THREE.Group();
    this.placedGroup = new THREE.Group();
    this.campfireLightsGroup = new THREE.Group();
    this.particleGroup = new THREE.Group();
    this.scene.add(this.resourceGroup, this.animalGroup, this.placedGroup, this.campfireLightsGroup, this.particleGroup);

    // Landmarks, instanced forests/grass/rocks, collectible resources, wildlife
    this.buildLandmarks();
    this.buildInstancedFoliage();
    this.populateResources();
    this.populateAnimals();

    // Build ghosts for shelter & campfire placement
    this.buildGhostGroup = new THREE.Group();
    this.buildGhostGroup.visible = false;
    this.campfireGhost = createCampfireVisual(true);
    this.shelterGhost = createPlayerShelter(this.textures, true);
    this.buildGhostGroup.add(this.campfireGhost.root, this.shelterGhost);
    this.scene.add(this.buildGhostGroup);

    // Player rig
    this.playerRig = createPlayerRig();
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.scene.add(this.playerRig.root);

    // Particle pool (wood chips, stone sparks, leaves, hit bursts, smoke)
    this.initParticles();

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.updateSkyAndLights(0);
    this.emitHud();

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private buildStarfield(): THREE.Points {
    const count = 650;
    const pos = new Float32Array(count * 3);
    const rng = seededRandom(77);
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(0.12 + rng() * 0.88);
      const r = 270;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xeef4ff,
      size: 1.5,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  private buildClouds(): THREE.Group {
    const group = new THREE.Group();
    const rng = seededRandom(303);
    const mat = new THREE.SpriteMaterial({
      map: this.textures.cloudPuff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    });
    for (let i = 0; i < 28; i++) {
      const cluster = new THREE.Group();
      const angle = rng() * Math.PI * 2;
      const dist = 50 + rng() * 190;
      cluster.position.set(Math.cos(angle) * dist, 64 + rng() * 26, Math.sin(angle) * dist);
      cluster.userData.speed = 1.6 + rng() * 2.2;
      const puffs = 3 + Math.floor(rng() * 3);
      for (let p = 0; p < puffs; p++) {
        const s = new THREE.Sprite(mat);
        s.scale.set(22 + rng() * 18, 9 + rng() * 7, 1);
        s.position.set((rng() - 0.5) * 18, (rng() - 0.5) * 3.5, (rng() - 0.5) * 10);
        cluster.add(s);
      }
      group.add(cluster);
    }
    return group;
  }

  private buildTerrain(): void {
    const segs = this.settings.quality === 'low' ? 110 : 150;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);
    }
    geo.computeVertexNormals();
    const norm = geo.attributes.normal as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = norm.getY(i); // 1 = flat, lower = steeper
      const slope = 1 - Math.max(0, ny);
      const rDist = getRiverDistance(x, z);
      const lDist = getLakeNormDist(x, z);

      if (y < WATER_LEVEL + 0.85 || rDist < 1.8 || lDist < 1.06) {
        // Sandy pebble shore & riverbed
        _cTmp.copy(_cSand).multiplyScalar(y < WATER_LEVEL - 0.6 ? 0.68 : 0.96);
      } else if (y > 26 && slope < 0.34) {
        // Snow-capped alpine peaks
        _cTmp.copy(_cSnow);
      } else if (slope > 0.22 || y > 20) {
        // Rocky cliffs & mountain ridges
        const t = THREE.MathUtils.clamp((slope - 0.18) / 0.25, 0, 1);
        _cTmp.copy(_cGrassHigh).lerp(_cRock, Math.max(t, y > 20 ? 0.72 : 0));
      } else {
        // Lush meadow grass to darker pine forest floor
        const elevT = THREE.MathUtils.clamp((y - 2) / 14, 0, 1);
        _cTmp.copy(_cGrassLow).lerp(_cGrassHigh, elevT);
        // Subtle organic variation
        const tint = 0.91 + 0.18 * (0.5 + 0.5 * Math.sin(x * 0.08) * Math.cos(z * 0.07));
        _cTmp.multiplyScalar(tint);
      }

      colors[i * 3] = _cTmp.r;
      colors[i * 3 + 1] = _cTmp.g;
      colors[i * 3 + 2] = _cTmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.terrainDetail,
      roughness: 0.95,
      metalness: 0.02,
    });

    const terrainMesh = new THREE.Mesh(geo, mat);
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);
  }

  private buildWater(): { mesh: THREE.Mesh; baseY: Float32Array } {
    const geo = new THREE.PlaneGeometry(WORLD_SIZE - 40, WORLD_SIZE - 40, 48, 48);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const baseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) baseY[i] = pos.getY(i);

    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x267591,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      transparent: true,
      opacity: 0.82,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = WATER_LEVEL;
    mesh.receiveShadow = true;
    return { mesh, baseY };
  }

  private buildLandmarks(): void {
    // 1. Abandoned Homestead Cabin (walkable interior!)
    const { group: cabin, colliders: cabinCols } = createAbandonedCabin(this.textures);
    const cy = getTerrainHeight(LANDMARKS.cabin.x, LANDMARKS.cabin.z);
    cabin.position.set(LANDMARKS.cabin.x, cy, LANDMARKS.cabin.z);
    cabin.rotation.y = 0.25;
    this.scene.add(cabin);

    // Transform local cabin wall AABBs to world space
    const cos = Math.cos(cabin.rotation.y);
    const sin = Math.sin(cabin.rotation.y);
    const toWorldBox = (b: BoxCollider) => {
      const pts = [
        [b.minX, b.minZ],
        [b.maxX, b.minZ],
        [b.minX, b.maxZ],
        [b.maxX, b.maxZ],
      ].map(([lx, lz]) => [
        LANDMARKS.cabin.x + lx * cos + lz * sin,
        LANDMARKS.cabin.z - lx * sin + lz * cos,
      ]);
      this.boxColliders.push({
        minX: Math.min(...pts.map((p) => p[0])),
        maxX: Math.max(...pts.map((p) => p[0])),
        minZ: Math.min(...pts.map((p) => p[1])),
        maxZ: Math.max(...pts.map((p) => p[1])),
      });
    };
    cabinCols.forEach(toWorldBox);

    // Cabin interior & porch supply crates
    this.addResourceNode('crate', LANDMARKS.cabin.x - 1.6, LANDMARKS.cabin.z - 1.5);
    this.addResourceNode('crate', LANDMARKS.cabin.x + 2.2, LANDMARKS.cabin.z + 4.4);

    // 2. Ranger Watchtower on eastern ridge
    const tower = createWatchtower(this.textures);
    const ty = getTerrainHeight(LANDMARKS.watchtower.x, LANDMARKS.watchtower.z);
    tower.position.set(LANDMARKS.watchtower.x, ty, LANDMARKS.watchtower.z);
    this.scene.add(tower);
    this.circleColliders.push({ x: LANDMARKS.watchtower.x - 2.1, z: LANDMARKS.watchtower.z - 2.1, r: 0.45 });
    this.circleColliders.push({ x: LANDMARKS.watchtower.x + 2.1, z: LANDMARKS.watchtower.z - 2.1, r: 0.45 });
    this.circleColliders.push({ x: LANDMARKS.watchtower.x - 2.1, z: LANDMARKS.watchtower.z + 2.1, r: 0.45 });
    this.circleColliders.push({ x: LANDMARKS.watchtower.x + 2.1, z: LANDMARKS.watchtower.z + 2.1, r: 0.45 });
    this.addResourceNode('crate', LANDMARKS.watchtower.x + 0.5, LANDMARKS.watchtower.z + 3.6);

    // 3. Stone Ruins on south-west plateau
    const ruin = createStoneRuin(this.textures);
    const ry = getTerrainHeight(LANDMARKS.stoneRuin.x, LANDMARKS.stoneRuin.z);
    ruin.position.set(LANDMARKS.stoneRuin.x, ry, LANDMARKS.stoneRuin.z);
    ruin.rotation.y = -0.35;
    this.scene.add(ruin);
    this.circleColliders.push({ x: LANDMARKS.stoneRuin.x, z: LANDMARKS.stoneRuin.z - 2.5, r: 2.2 });
    this.addResourceNode('crate', LANDMARKS.stoneRuin.x + 1.2, LANDMARKS.stoneRuin.z + 0.6);

    // 4. Lake Wooden Dock
    const dock = createLakeDock(this.textures);
    dock.position.set(LANDMARKS.oldDock.x, WATER_LEVEL + 0.02, LANDMARKS.oldDock.z);
    dock.rotation.y = -1.08;
    this.scene.add(dock);
  }

  private buildInstancedFoliage(): void {
    const rng = seededRandom(404);
    const isNearLandmark = (x: number, z: number, extra = 0) => {
      if (Math.hypot(x - LANDMARKS.spawn.x, z - LANDMARKS.spawn.z) < 11 + extra) return true;
      if (Math.hypot(x - LANDMARKS.cabin.x, z - LANDMARKS.cabin.z) < LANDMARKS.cabin.radius + extra) return true;
      if (Math.hypot(x - LANDMARKS.watchtower.x, z - LANDMARKS.watchtower.z) < LANDMARKS.watchtower.radius + extra) return true;
      if (Math.hypot(x - LANDMARKS.stoneRuin.x, z - LANDMARKS.stoneRuin.z) < LANDMARKS.stoneRuin.radius + extra) return true;
      if (Math.hypot(x - LANDMARKS.oldDock.x, z - LANDMARKS.oldDock.z) < LANDMARKS.oldDock.radius + extra) return true;
      return false;
    };

    // Distant & scenic instanced forest pines (high visual density, low draw calls)
    const maxBgPines = this.settings.quality === 'low' ? 190 : 320;
    const pinePositions: { x: number; y: number; z: number; s: number; r: number }[] = [];
    for (let i = 0; i < maxBgPines * 3 && pinePositions.length < maxBgPines; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 26 + Math.pow(rng(), 0.72) * (PLAYABLE_RADIUS - 12);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.9 || y > 24) continue;
      if (getRiverDistance(x, z) < 3.6 || getLakeNormDist(x, z) < 1.15) continue;
      if (getTerrainSlope(x, z) > 0.48) continue;
      if (isNearLandmark(x, z, 2)) continue;
      pinePositions.push({ x, y, z, s: 0.78 + rng() * 0.72, r: rng() * Math.PI * 2 });
    }

    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.38, 4.2, 6);
    trunkGeo.translate(0, 2.1, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      map: this.textures.barkColor,
      roughness: 0.92,
    });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pinePositions.length);
    trunks.castShadow = !this.isSoftwareGl && this.settings.quality === 'high';
    trunks.receiveShadow = true;

    const crown1Geo = new THREE.ConeGeometry(2.3, 3.3, 6);
    crown1Geo.translate(0, 4.4, 0);
    const crown2Geo = new THREE.ConeGeometry(1.65, 2.9, 6);
    crown2Geo.translate(0, 6.4, 0);
    const crown3Geo = new THREE.ConeGeometry(0.95, 2.2, 6);
    crown3Geo.translate(0, 8.1, 0);

    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const crowns1 = new THREE.InstancedMesh(crown1Geo, crownMat, pinePositions.length);
    const crowns2 = new THREE.InstancedMesh(crown2Geo, crownMat, pinePositions.length);
    const crowns3 = new THREE.InstancedMesh(crown3Geo, crownMat, pinePositions.length);
    crowns1.castShadow = !this.isSoftwareGl && this.settings.quality !== 'low';
    crowns2.castShadow = crowns1.castShadow;
    crowns1.receiveShadow = true;
    crowns2.receiveShadow = true;

    pinePositions.forEach((p, idx) => {
      _dummy.position.set(p.x, p.y - 0.15, p.z);
      _dummy.rotation.set(0, p.r, 0);
      _dummy.scale.setScalar(p.s);
      _dummy.updateMatrix();
      trunks.setMatrixAt(idx, _dummy.matrix);
      crowns1.setMatrixAt(idx, _dummy.matrix);
      crowns2.setMatrixAt(idx, _dummy.matrix);
      crowns3.setMatrixAt(idx, _dummy.matrix);

      // Subtle forest green variation
      _cTmp.setHSL(0.32 + (rng() - 0.5) * 0.05, 0.34 + rng() * 0.12, 0.21 + rng() * 0.11);
      crowns1.setColorAt(idx, _cTmp);
      crowns2.setColorAt(idx, _cTmp);
      crowns3.setColorAt(idx, _cTmp);

      this.circleColliders.push({ x: p.x, z: p.z, r: 0.45 * p.s });
    });

    [trunks, crowns1, crowns2, crowns3].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    });

    // Instanced Meadow Grass Tufts & Wildflowers
    const grassCount = this.settings.quality === 'low' ? 650 : 1200;
    const bladeGeo = new THREE.ConeGeometry(0.16, 0.65, 3);
    bladeGeo.translate(0, 0.3, 0);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
    let gIdx = 0;
    for (let i = 0; i < grassCount * 3 && gIdx < grassCount; i++) {
      const a = rng() * Math.PI * 2;
      const dist = 4 + rng() * 115;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.5 || y > 13 || getRiverDistance(x, z) < 2.2 || getLakeNormDist(x, z) < 1.08) continue;
      if (Math.hypot(x - LANDMARKS.cabin.x, z - LANDMARKS.cabin.z) < 6) continue;
      _dummy.position.set(x, y - 0.05, z);
      _dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
      _dummy.scale.set(0.75 + rng() * 1.1, 0.6 + rng() * 1.15, 0.75 + rng() * 1.1);
      _dummy.updateMatrix();
      grassMesh.setMatrixAt(gIdx, _dummy.matrix);
      _cTmp.setHSL(0.24 + (rng() - 0.5) * 0.06, 0.42, 0.31 + rng() * 0.14);
      grassMesh.setColorAt(gIdx, _cTmp);
      gIdx++;
    }
    grassMesh.count = gIdx;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    grassMesh.computeBoundingSphere();
    this.scene.add(grassMesh);

    // Instanced Decorative Boulders along hills & shores
    const rockCount = 90;
    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.04 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = !this.isSoftwareGl;
    rocks.receiveShadow = true;
    let rIdx = 0;
    for (let i = 0; i < rockCount * 4 && rIdx < rockCount; i++) {
      const a = rng() * Math.PI * 2;
      const dist = 16 + rng() * 145;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL - 0.3 || isNearLandmark(x, z, 2)) continue;
      const sc = 0.7 + rng() * 1.8;
      _dummy.position.set(x, y - 0.15, z);
      _dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      _dummy.scale.set(sc * (0.9 + rng() * 0.5), sc * (0.55 + rng() * 0.4), sc * (0.9 + rng() * 0.5));
      _dummy.updateMatrix();
      rocks.setMatrixAt(rIdx, _dummy.matrix);
      _cTmp.setScalar(0.45 + rng() * 0.25);
      rocks.setColorAt(rIdx, _cTmp);
      this.circleColliders.push({ x, z, r: sc * 0.85 });
      rIdx++;
    }
    rocks.count = rIdx;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.scene.add(rocks);
  }

  private addResourceNode(type: ResourceNode['type'], x: number, z: number): ResourceNode {
    const y = getTerrainHeight(x, z);
    const id = `${type}_${this.resources.length}`;
    let mesh: THREE.Object3D;
    let hp = 1;
    let radius = 0.9;

    if (type === 'tree') {
      const sc = 0.82 + Math.random() * 0.38;
      mesh = createChoppablePine(this.textures, sc);
      hp = 3;
      radius = 0.6;
      this.circleColliders.push({ x, z, r: 0.45 * sc, sourceId: id });
    } else if (type === 'stone') {
      const g = new THREE.Group();
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7a7f80, roughness: 0.88, metalness: 0.08 });
      const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), stoneMat);
      main.position.y = 0.42;
      main.scale.set(1.25, 0.72, 1.0);
      main.castShadow = true;
      main.receiveShadow = true;
      g.add(main);
      const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), stoneMat);
      chip.position.set(0.65, 0.24, 0.35);
      chip.castShadow = true;
      g.add(chip);
      mesh = g;
      hp = 2;
      radius = 0.95;
      this.circleColliders.push({ x, z, r: 0.75, sourceId: id });
    } else if (type === 'log') {
      const g = new THREE.Group();
      const logMat = new THREE.MeshStandardMaterial({ map: this.textures.barkColor, roughness: 0.92 });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 1.65, 7), logMat);
      m.rotation.z = Math.PI / 2;
      m.rotation.y = Math.random() * Math.PI;
      m.position.y = 0.15;
      m.castShadow = true;
      g.add(m);
      mesh = g;
      hp = 1;
      radius = 0.9;
    } else if (type === 'berry') {
      const g = new THREE.Group();
      const bushMat = new THREE.MeshStandardMaterial({ color: 0x2f5d2f, roughness: 0.88 });
      const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), bushMat);
      b1.position.y = 0.42;
      b1.scale.set(1.2, 0.82, 1.1);
      b1.castShadow = true;
      g.add(b1);
      const berryMat = new THREE.MeshStandardMaterial({
        color: 0xd93848,
        emissive: 0x6b0e17,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), berryMat);
        berry.position.set(Math.cos(a) * 0.46, 0.42 + (i % 2) * 0.18, Math.sin(a) * 0.44);
        g.add(berry);
      }
      mesh = g;
      hp = 1;
      radius = 0.75;
    } else if (type === 'fiber') {
      const g = new THREE.Group();
      const reedMat = new THREE.MeshStandardMaterial({ color: 0x7b9849, roughness: 0.85 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const stalk = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.95, 4), reedMat);
        stalk.position.set(Math.cos(a) * 0.18, 0.42, Math.sin(a) * 0.18);
        stalk.rotation.z = Math.cos(a) * 0.25;
        stalk.rotation.x = Math.sin(a) * 0.25;
        g.add(stalk);
      }
      mesh = g;
      hp = 1;
      radius = 0.7;
    } else {
      mesh = createSupplyCrate(this.textures);
      hp = 1;
      radius = 1.0;
      this.circleColliders.push({ x, z, r: 0.65, sourceId: id });
    }

    mesh.position.set(x, y, z);
    this.resourceGroup.add(mesh);

    const node: ResourceNode = {
      id,
      type,
      x,
      y,
      z,
      radius,
      hp,
      maxHp: hp,
      mesh,
      depleted: false,
      wobble: 0,
      fallAngle: 0,
      fallAxis: Math.random() * Math.PI * 2,
      falling: false,
      respawnTimer: 0,
    };
    this.resources.push(node);
    return node;
  }

  private populateResources(): void {
    const rng = seededRandom(555);
    const validSpot = (x: number, z: number, minClear = 4) => {
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.65 || y > 18) return false;
      if (getRiverDistance(x, z) < 2.2 || getLakeNormDist(x, z) < 1.1) return false;
      if (getTerrainSlope(x, z) > 0.36) return false;
      if (Math.hypot(x - LANDMARKS.cabin.x, z - LANDMARKS.cabin.z) < 7.5) return false;
      if (Math.hypot(x - LANDMARKS.watchtower.x, z - LANDMARKS.watchtower.z) < 6) return false;
      if (Math.hypot(x - LANDMARKS.spawn.x, z - LANDMARKS.spawn.z) < minClear) return false;
      return true;
    };

    // Scatter friendly starter resources right around spawn for immediate playability
    this.addResourceNode('log', LANDMARKS.spawn.x + 5.2, LANDMARKS.spawn.z - 2.6);
    this.addResourceNode('log', LANDMARKS.spawn.x - 5.5, LANDMARKS.spawn.z - 3.4);
    this.addResourceNode('stone', LANDMARKS.spawn.x - 3.8, LANDMARKS.spawn.z + 5.5);
    this.addResourceNode('berry', LANDMARKS.spawn.x + 4.4, LANDMARKS.spawn.z + 4.2);
    this.addResourceNode('fiber', LANDMARKS.spawn.x - 1.5, LANDMARKS.spawn.z - 5.2);
    this.addResourceNode('tree', LANDMARKS.spawn.x - 9.5, LANDMARKS.spawn.z - 6.5);
    this.addResourceNode('tree', LANDMARKS.spawn.x + 9.2, LANDMARKS.spawn.z - 8.2);

    const scatter = (type: ResourceNode['type'], count: number, minR: number, maxR: number) => {
      let placed = 0;
      for (let tries = 0; tries < count * 10 && placed < count; tries++) {
        const a = rng() * Math.PI * 2;
        const dist = minR + rng() * (maxR - minR);
        const x = Math.cos(a) * dist;
        const z = Math.sin(a) * dist;
        if (!validSpot(x, z, 5.5)) continue;
        this.addResourceNode(type, x, z);
        placed++;
      }
    };

    scatter('tree', 46, 14, 118);
    scatter('stone', 32, 10, 120);
    scatter('log', 28, 8, 105);
    scatter('berry', 24, 9, 100);
    scatter('fiber', 26, 8, 105);
  }

  private populateAnimals(): void {
    const rng = seededRandom(888);
    const spawnAnimal = (type: AnimalEntity['type'], x: number, z: number) => {
      const y = getTerrainHeight(x, z);
      const rig = createAnimalRig(type);
      rig.root.position.set(x, y, z);
      this.animalGroup.add(rig.root);

      const specs = {
        deer: { hp: 35, speed: 6.2 },
        rabbit: { hp: 14, speed: 7.4 },
        boar: { hp: 50, speed: 5.8 },
        wolf: { hp: 62, speed: 7.1 },
        bear: { hp: 115, speed: 5.4 },
      }[type];

      this.animals.push({
        id: `${type}_${this.animals.length}`,
        type,
        x,
        y,
        z,
        yaw: rng() * Math.PI * 2,
        vx: 0,
        vz: 0,
        hp: specs.hp,
        maxHp: specs.hp,
        speed: specs.speed,
        state: 'wander',
        stateTimer: 2 + rng() * 4,
        homeX: x,
        homeZ: z,
        targetYaw: rng() * Math.PI * 2,
        walkPhase: rng() * Math.PI * 2,
        hitFlash: 0,
        attackCooldown: 0,
        rig,
        deathTimer: 0,
      });
    };

    const scatter = (type: AnimalEntity['type'], count: number, minR: number, maxR: number) => {
      let placed = 0;
      for (let i = 0; i < count * 8 && placed < count; i++) {
        const a = rng() * Math.PI * 2;
        const dist = minR + rng() * (maxR - minR);
        const x = Math.cos(a) * dist;
        const z = Math.sin(a) * dist;
        const y = getTerrainHeight(x, z);
        if (y < WATER_LEVEL + 0.8 || y > 17 || getLakeNormDist(x, z) < 1.15) continue;
        spawnAnimal(type, x, z);
        placed++;
      }
    };

    // Scenic deer near spawn valley view
    spawnAnimal('deer', 6, -12);
    spawnAnimal('rabbit', -14, 4);
    scatter('deer', 8, 22, 110);
    scatter('rabbit', 6, 14, 85);
    scatter('boar', 4, 34, 115);
    scatter('wolf', 4, 46, 125);
    // Territorial bear near stone ruins / highlands
    spawnAnimal('bear', LANDMARKS.stoneRuin.x - 16, LANDMARKS.stoneRuin.z + 10);
    spawnAnimal('bear', 52, -74);
  }

  private initParticles(): void {
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.particleGroup.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6, scale: 1 });
    }
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count = 8, power = 4.2): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life > 0) continue;
      p.life = 0.35 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * power;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.0 + Math.random() * power;
      p.vz = Math.sin(a) * spd;
      p.scale = 0.6 + Math.random() * 0.9;
      p.mesh.scale.setScalar(p.scale);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      if (this.mode === 'menu' && (code === 'Enter' || code === 'Space')) {
        this.startGame();
        return;
      }
      if (code === 'Escape' || code === 'KeyP') {
        if (this.buildMode) {
          this.cancelBuildMode();
        } else if (this.mode === 'playing') {
          this.setMode('paused');
        } else if (this.mode === 'paused' || this.mode === 'inventory') {
          this.setMode('playing');
        }
        return;
      }
      if (code === 'KeyI' || code === 'Tab') {
        if (this.mode === 'playing') this.setMode('inventory');
        else if (this.mode === 'inventory') this.setMode('playing');
        return;
      }
      if (code === 'KeyM') {
        this.updateSettings({ muted: !this.settings.muted });
        return;
      }

      if (this.mode !== 'playing') return;

      if (!this.keys.has(code)) {
        // Edge-triggered actions
        if (code === 'Space') this.jumpBufferTimer = 0.14;
        if (code === 'KeyE') this.triggerInteract();
        if (code === 'KeyF') this.consumeFood();
        if (code === 'KeyQ') this.drinkFromFlask();
        if (code === 'KeyH') this.useBandage();
        if (code === 'KeyR' && this.buildMode) this.buildYaw += Math.PI / 6;
        if (code === 'KeyX') this.triggerAttack();
        if (code === 'KeyB') {
          if (this.inventory.shelterKit > 0) this.startBuildMode('shelterKit');
          else if (this.inventory.campfireKit > 0) this.startBuildMode('campfireKit');
          else this.setMode('inventory');
        }
        if (code.startsWith('Digit')) {
          const idx = parseInt(code.slice(5), 10) - 1;
          if (idx >= 0 && idx < 6) this.selectHotbar(idx);
        }
      }
      this.keys.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onBlur = () => {
      this.keys.clear();
      this.isDraggingLook = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.mode !== 'playing') return;
      const sens = 0.0028 * this.settings.sensitivity;
      const inv = this.settings.invertY ? -1 : 1;
      if (this.pointerLocked) {
        this.camYaw -= e.movementX * sens;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * sens * inv, 0.08, 1.05);
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.camYaw -= dx * sens * 1.4;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * 1.4 * inv, 0.08, 1.05);
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      this.audio.unlock();
      if (this.mode !== 'playing') return;
      if (e.button === 0) {
        if (this.buildMode) {
          this.placeCurrentBuild();
          return;
        }
        if (this.pointerLocked) {
          this.triggerAttack();
        } else {
          this.isDraggingLook = true;
          this.lastDragX = e.clientX;
          this.lastDragY = e.clientY;
          // Try pointer lock softly (fails harmlessly in sandboxed iframes)
          try {
            canvas.requestPointerLock?.();
          } catch {
            // fallback drag-to-look handles rotation automatically
          }
        }
      } else if (e.button === 2) {
        this.isDraggingLook = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      }
    };

    const onMouseUp = () => {
      this.isDraggingLook = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (this.mode === 'playing') e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      if (this.mode !== 'playing') return;
      this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.006, 3.8, 14.5);
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      this.emitHud();
    };

    const onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('resize', onResize);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', onContextLost);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    this.resizeObserver = new ResizeObserver(onResize);
    this.resizeObserver.observe(this.container);

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      this.resizeObserver?.disconnect();
    };
  }

  private cleanupListeners: () => void = () => {};

  // ---- Public API called from React UI ----

  public startGame(): void {
    this.audio.unlock();
    this.resetWorldState();
    this.setMode('playing');
    this.notify('Welcome to Wild Survival 3D. Gather wood & stone to begin!', 'info');
  }

  public restartGame(): void {
    this.audio.unlock();
    this.resetWorldState();
    this.setMode('playing');
    this.notify('New expedition started.', 'info');
  }

  public continueEndless(): void {
    this.endlessMode = true;
    this.setMode('playing');
    this.notify('Endless survival mode active.', 'info');
  }

  public setMode(newMode: GameMode): void {
    this.mode = newMode;
    this.keys.clear();
    this.isDraggingLook = false;
    if (newMode !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.audio.setVolume(this.settings.masterVolume, this.settings.muted);
    if (patch.quality !== undefined && !this.isSoftwareGl) {
      const pr =
        this.settings.quality === 'high'
          ? Math.min(window.devicePixelRatio, 2)
          : this.settings.quality === 'medium'
            ? Math.min(window.devicePixelRatio, 1.5)
            : 1;
      this.renderer.setPixelRatio(pr);
      this.renderer.shadowMap.enabled = this.settings.quality !== 'low';
      this.sunLight.castShadow = this.renderer.shadowMap.enabled;
    }
    this.emitHud();
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public applyTouchLook(dx: number, dy: number): void {
    if (this.mode !== 'playing') return;
    const sens = 0.005 * this.settings.sensitivity;
    const inv = this.settings.invertY ? -1 : 1;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * inv, 0.08, 1.05);
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public triggerTouchJump(): void {
    this.audio.unlock();
    if (this.mode === 'playing') this.jumpBufferTimer = 0.16;
  }

  public triggerInteract(): void {
    this.audio.unlock();
    if (this.mode !== 'playing') return;
    if (this.buildMode) {
      this.placeCurrentBuild();
      return;
    }
    if (!this.nearestTarget) {
      this.triggerAttack();
      return;
    }

    if (this.nearestTarget.kind === 'water') {
      this.thirst = 100;
      this.inventory.waterFlask = 3;
      this.audio.playDrink();
      this.spawnBurst(this.px, this.py + 0.5, this.pz, 0x62b9e8, 8, 2.5);
      this.notify('Drank fresh water & refilled Water Flask (3/3)', 'gain');
      this.progressFoodWaterMission(true);
      this.emitHud();
    } else if (this.nearestTarget.kind === 'resource') {
      this.harvestResource(this.nearestTarget.node);
    } else if (this.nearestTarget.kind === 'animal') {
      this.triggerAttack();
    } else if (this.nearestTarget.kind === 'campfire') {
      if (this.inventory.rawMeat > 0) {
        this.inventory.rawMeat--;
        this.inventory.cookedMeat++;
        this.audio.playCraft();
        this.spawnBurst(this.nearestTarget.s.x, this.nearestTarget.s.y + 0.7, this.nearestTarget.s.z, 0xffaa33, 10, 2.8);
        this.notify('Cooked 1 Raw Meat into Cooked Meat', 'craft');
      } else {
        this.warmth = Math.min(100, this.warmth + 20);
        this.notify('Warming up by the campfire', 'info');
      }
      this.emitHud();
    } else if (this.nearestTarget.kind === 'shelter') {
      // Rest & heal! If night/dusk, skip cleanly to crisp dawn
      this.health = Math.min(this.maxHealth, this.health + 45);
      this.stamina = this.maxStamina;
      this.warmth = 100;
      this.audio.playMissionComplete();
      if (this.timeOfDay >= 18 || this.timeOfDay < 6) {
        this.day += 1;
        this.timeOfDay = 6.8;
        this.stats.daysSurvived = this.day;
        this.saveBestDays();
        this.notify(`Rested safely until Day ${this.day} dawn! +45 Health`, 'mission');
        this.checkSurviveNightMission();
      } else {
        this.notify('Rested inside shelter. +45 Health & full Warmth', 'gain');
      }
      this.emitHud();
    }
  }

  public triggerAttack(): void {
    this.audio.unlock();
    if (this.mode !== 'playing' || this.attackCooldown > 0) return;
    this.attackCooldown = 0.36;
    this.attackSwing = 1.0;

    // Check animals in front range first
    const hitRange = 3.2;
    const dmg = this.inventory.stoneAxe > 0 ? 34 : 18;
    let hitSomething = false;

    for (const a of this.animals) {
      if (a.state === 'dead') continue;
      const dist = Math.hypot(a.x - this.px, a.z - this.pz);
      if (dist < hitRange) {
        a.hp -= dmg;
        a.hitFlash = 0.16;
        hitSomething = true;
        this.hitstopTimer = 0.04;
        this.shakeIntensity = 0.22;
        this.audio.playChop();
        this.spawnBurst(a.x, a.y + 0.7, a.z, 0xd9483b, 9, 4.2);

        if (a.hp <= 0) {
          a.state = 'dead';
          a.deathTimer = 6.0;
          this.stats.animalsHunted++;
          const meatGain = a.type === 'bear' ? 3 : a.type === 'deer' || a.type === 'boar' ? 2 : 1;
          this.inventory.rawMeat += meatGain;
          this.notify(`Hunted ${a.type}! +${meatGain} Raw Meat`, 'gain');
        } else {
          // Provoke predators or spook prey
          if (a.type === 'wolf' || a.type === 'bear' || a.type === 'boar') {
            a.state = 'chase';
          } else {
            a.state = 'flee';
            a.stateTimer = 4.5;
          }
          this.notify(`Hit ${a.type} (-${dmg} HP)`, 'info');
        }
        break;
      }
    }

    if (!hitSomething && this.nearestTarget?.kind === 'resource') {
      this.harvestResource(this.nearestTarget.node);
    } else if (!hitSomething) {
      this.audio.playChop();
    }
    this.emitHud();
  }

  public selectHotbar(idx: number): void {
    this.hotbarIndex = idx;
    if (idx === 1) this.consumeFood();
    else if (idx === 2) this.drinkFromFlask();
    else if (idx === 3) this.useBandage();
    else if (idx === 4 && this.inventory.campfireKit > 0) this.startBuildMode('campfireKit');
    else if (idx === 5 && this.inventory.shelterKit > 0) this.startBuildMode('shelterKit');
    this.emitHud();
  }

  public consumeFood(): void {
    if (this.inventory.cookedMeat > 0) {
      this.inventory.cookedMeat--;
      this.hunger = Math.min(100, this.hunger + 48);
      this.health = Math.min(this.maxHealth, this.health + 18);
      this.audio.playEat();
      this.stats.foodEaten++;
      this.notify('Ate Cooked Meat (+48 Hunger, +18 Health)', 'gain');
      this.progressFoodWaterMission(false);
    } else if (this.inventory.cannedFood > 0) {
      this.inventory.cannedFood--;
      this.hunger = Math.min(100, this.hunger + 42);
      this.health = Math.min(this.maxHealth, this.health + 10);
      this.audio.playEat();
      this.stats.foodEaten++;
      this.notify('Ate Ration Can (+42 Hunger)', 'gain');
      this.progressFoodWaterMission(false);
    } else if (this.inventory.berries > 0) {
      this.inventory.berries--;
      this.hunger = Math.min(100, this.hunger + 18);
      this.thirst = Math.min(100, this.thirst + 6);
      this.audio.playEat();
      this.stats.foodEaten++;
      this.notify('Ate Wild Berries (+18 Hunger)', 'gain');
      this.progressFoodWaterMission(false);
    } else {
      this.notify('No food in inventory. Forage berries or hunt!', 'warn');
    }
    this.emitHud();
  }

  public drinkFromFlask(): void {
    if (this.inventory.waterFlask > 0) {
      this.inventory.waterFlask--;
      this.thirst = Math.min(100, this.thirst + 48);
      this.audio.playDrink();
      this.notify(`Drank Water Flask (${this.inventory.waterFlask}/3 left)`, 'gain');
      this.progressFoodWaterMission(true);
    } else {
      this.notify('Water Flask empty! Press E at the river or lake to refill.', 'warn');
    }
    this.emitHud();
  }

  public useBandage(): void {
    if (this.inventory.bandage > 0) {
      this.inventory.bandage--;
      this.health = Math.min(this.maxHealth, this.health + 38);
      this.audio.playCraft();
      this.notify('Applied Field Bandage (+38 Health)', 'gain');
    } else {
      this.notify('No bandages. Craft one from 2 Plant Fiber.', 'warn');
    }
    this.emitHud();
  }

  public craftRecipe(recipeId: string): void {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    if (recipe.outputItem === 'stoneAxe' && this.inventory.stoneAxe > 0) {
      this.notify('Stone Axe already crafted!', 'info');
      return;
    }
    if (recipe.requiresCampfire && !this.isPlayerNearCampfire()) {
      this.notify('Stand near a lit Campfire to cook meat!', 'warn');
      return;
    }
    for (const [k, cost] of Object.entries(recipe.costs)) {
      if ((this.inventory[k as ItemId] || 0) < (cost || 0)) {
        this.notify(`Not enough ${k} to craft ${recipe.name}`, 'warn');
        return;
      }
    }
    for (const [k, cost] of Object.entries(recipe.costs)) {
      this.inventory[k as ItemId] -= cost || 0;
    }
    this.inventory[recipe.outputItem] += recipe.outputQty;
    if (recipe.outputItem === 'stoneAxe') {
      this.playerRig.flintAxeBlade.visible = false;
      this.playerRig.stoneAxeBlade.visible = true;
    }
    this.audio.playCraft();
    this.notify(`Crafted ${recipe.name}!`, 'craft');

    // Auto-enter placement mode when crafting campfire or shelter kits
    if (recipe.outputItem === 'campfireKit' || recipe.outputItem === 'shelterKit') {
      this.setMode('playing');
      this.startBuildMode(recipe.outputItem);
    } else {
      this.emitHud();
    }
  }

  public startBuildMode(item: BuildItemId): void {
    if (this.inventory[item] <= 0) {
      this.notify('Craft one first in the Crafting menu (I).', 'warn');
      return;
    }
    this.buildMode = item;
    this.buildYaw = this.camYaw + Math.PI;
    this.campfireGhost.root.visible = item === 'campfireKit';
    this.shelterGhost.visible = item === 'shelterKit';
    this.buildGhostGroup.visible = true;
    this.notify(`Placing ${item === 'campfireKit' ? 'Campfire' : 'Shelter'} — Click or E to build, R to rotate`, 'info');
    this.emitHud();
  }

  public cancelBuildMode(): void {
    this.buildMode = null;
    this.buildGhostGroup.visible = false;
    this.emitHud();
  }

  public rotateBuildMode(): void {
    if (this.buildMode) {
      this.buildYaw += Math.PI / 6;
    }
  }

  public placeCurrentBuild(): void {
    if (!this.buildMode || !this.buildValid) {
      this.notify('Cannot build here — move to dry, level ground.', 'warn');
      return;
    }
    const item = this.buildMode;
    this.inventory[item]--;
    const y = getTerrainHeight(this.buildX, this.buildZ);

    if (item === 'campfireKit') {
      const cf = createCampfireVisual(false);
      cf.root.position.set(this.buildX, y, this.buildZ);
      cf.root.rotation.y = this.buildYaw;
      this.placedGroup.add(cf.root);
      this.structures.push({
        id: `cf_${Date.now()}`,
        type: 'campfire',
        x: this.buildX,
        y,
        z: this.buildZ,
        yaw: this.buildYaw,
        visual: cf.root,
        campfire: cf,
      });
      this.spawnBurst(this.buildX, y + 0.5, this.buildZ, 0xffaa33, 14, 3.8);
      this.completeMission('build_campfire');
      this.notify('Campfire built! Stay warm & press E to cook raw meat.', 'craft');
    } else {
      const sh = createPlayerShelter(this.textures, false);
      sh.position.set(this.buildX, y, this.buildZ);
      sh.rotation.y = this.buildYaw;
      this.placedGroup.add(sh);
      this.structures.push({
        id: `sh_${Date.now()}`,
        type: 'shelter',
        x: this.buildX,
        y,
        z: this.buildZ,
        yaw: this.buildYaw,
        visual: sh,
      });
      this.circleColliders.push({ x: this.buildX, z: this.buildZ, r: 1.8, sourceId: `placed_${Date.now()}` });
      this.stats.sheltersBuilt++;
      this.spawnBurst(this.buildX, y + 1.2, this.buildZ, 0xc7a069, 18, 4.5);
      this.completeMission('build_shelter');
      this.notify('Wooden Shelter built! Press E near it to rest & heal.', 'craft');
    }

    this.audio.playCraft();
    this.buildMode = null;
    this.buildGhostGroup.visible = false;
    this.emitHud();
  }

  // ---- Internal helpers ----

  private resetWorldState(): void {
    this.inventory = createInitialInventory();
    this.missions = createInitialMissions();
    this.endlessMode = false;
    this.deathReason = '';
    this.fwAte = false;
    this.fwDrank = false;
    this.hotbarIndex = 0;
    this.buildMode = null;
    this.buildGhostGroup.visible = false;

    this.px = LANDMARKS.spawn.x;
    this.pz = LANDMARKS.spawn.z;
    this.py = getTerrainHeight(this.px, this.pz);
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pYaw = 0;
    this.camYaw = 0.3;
    this.camPitch = 0.34;
    this.camDist = 7.4;

    this.health = 100;
    this.stamina = 100;
    this.hunger = 88;
    this.thirst = 86;
    this.warmth = 85;
    this.day = 1;
    this.timeOfDay = 8.5;
    this.damageFlash = 0;
    this.notifications = [];

    this.playerRig.flintAxeBlade.visible = true;
    this.playerRig.stoneAxeBlade.visible = false;
    this.playerRig.root.position.set(this.px, this.py, this.pz);

    // Clear placed structures and their colliders
    this.placedGroup.clear();
    this.structures = [];
    this.circleColliders = this.circleColliders.filter((c) => !c.sourceId?.startsWith('placed_'));

    // Restore depleted resources and ensure colliders exist
    for (const r of this.resources) {
      const wasDepleted = r.depleted;
      r.depleted = false;
      r.falling = false;
      r.fallAngle = 0;
      r.hp = r.maxHp;
      r.mesh.visible = true;
      r.mesh.rotation.set(0, 0, 0);
      r.mesh.position.set(r.x, r.y, r.z);
      if (wasDepleted && (r.type === 'tree' || r.type === 'stone' || r.type === 'crate')) {
        if (!this.circleColliders.some((c) => c.sourceId === r.id)) {
          this.circleColliders.push({
            x: r.x,
            z: r.z,
            r: r.type === 'tree' ? 0.48 : r.type === 'stone' ? 0.75 : 0.65,
            sourceId: r.id,
          });
        }
      }
    }

    // Reset animals
    for (const a of this.animals) {
      a.x = a.homeX;
      a.z = a.homeZ;
      a.y = getTerrainHeight(a.x, a.z);
      a.hp = a.maxHp;
      a.state = 'wander';
      a.rig.root.visible = true;
      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.set(0, a.yaw, 0);
    }

    this.stats = {
      woodGathered: 0,
      stonesGathered: 0,
      foodEaten: 0,
      animalsHunted: 0,
      distanceTraveled: 0,
      daysSurvived: 1,
      sheltersBuilt: 0,
      bestDays: this.stats.bestDays,
    };
  }

  private harvestResource(node: ResourceNode): void {
    if (node.depleted) return;
    const isAxe = this.inventory.stoneAxe > 0;
    const hitPower = isAxe ? 2 : 1;
    this.attackSwing = 0.85;

    if (node.type === 'tree') {
      node.hp -= hitPower;
      node.wobble = 1.0;
      this.shakeIntensity = 0.14;
      this.hitstopTimer = 0.035;
      this.audio.playChop();
      this.spawnBurst(node.x, node.y + 1.4, node.z, 0x8f6239, 8, 3.8);
      if (node.hp <= 0) {
        node.depleted = true;
        node.falling = true;
        node.fallAxis = this.camYaw + Math.PI / 2;
        node.respawnTimer = 110;
        this.inventory.wood += 3;
        this.stats.woodGathered += 3;
        this.removeColliderBySource(node.id);
        this.notify('+3 Wood felled!', 'gain');
        this.updateGatherMission();
      }
    } else if (node.type === 'stone') {
      node.hp -= hitPower;
      this.shakeIntensity = 0.12;
      this.audio.playMine();
      this.spawnBurst(node.x, node.y + 0.55, node.z, 0xb6bec4, 8, 4.0);
      if (node.hp <= 0) {
        node.depleted = true;
        node.mesh.visible = false;
        node.respawnTimer = 120;
        this.inventory.stone += 2;
        this.stats.stonesGathered += 2;
        this.removeColliderBySource(node.id);
        this.notify('+2 Stone mined!', 'gain');
        this.updateGatherMission();
      }
    } else if (node.type === 'log') {
      node.depleted = true;
      node.mesh.visible = false;
      node.respawnTimer = 85;
      this.inventory.wood += 2;
      this.stats.woodGathered += 2;
      this.audio.playPickup();
      this.spawnBurst(node.x, node.y + 0.3, node.z, 0x8a5f37, 6, 2.8);
      this.notify('+2 Wood collected', 'gain');
      this.updateGatherMission();
    } else if (node.type === 'berry') {
      node.depleted = true;
      node.mesh.visible = false;
      node.respawnTimer = 70;
      this.inventory.berries += 2;
      this.inventory.fiber += 1;
      this.audio.playPickup();
      this.spawnBurst(node.x, node.y + 0.5, node.z, 0xd93848, 7, 2.8);
      this.notify('+2 Wild Berries · +1 Fiber', 'gain');
    } else if (node.type === 'fiber') {
      node.depleted = true;
      node.mesh.visible = false;
      node.respawnTimer = 60;
      this.inventory.fiber += 2;
      this.audio.playPickup();
      this.spawnBurst(node.x, node.y + 0.4, node.z, 0x8ab350, 6, 2.5);
      this.notify('+2 Plant Fiber collected', 'gain');
    } else if (node.type === 'crate') {
      node.depleted = true;
      node.mesh.visible = false;
      this.removeColliderBySource(node.id);
      this.inventory.cannedFood += 1;
      this.inventory.wood += 2;
      this.inventory.stone += 1;
      this.inventory.bandage += 1;
      this.stats.woodGathered += 2;
      this.stats.stonesGathered += 1;
      this.audio.playMissionComplete();
      this.spawnBurst(node.x, node.y + 0.6, node.z, 0xf2b544, 14, 4.2);
      this.notify('Crate looted! +1 Ration Can, +1 Bandage, +2 Wood, +1 Stone', 'mission');
      this.updateGatherMission();
      if (Math.hypot(node.x - LANDMARKS.cabin.x, node.z - LANDMARKS.cabin.z) < 15) {
        this.completeMission('explore_cabin');
      }
    }
    this.emitHud();
  }

  private removeColliderBySource(sourceId: string): void {
    this.circleColliders = this.circleColliders.filter((c) => c.sourceId !== sourceId);
  }

  private updateGatherMission(): void {
    const m = this.missions.find((ms) => ms.id === 'gather_materials');
    if (!m || m.completed) return;
    const progress = Math.min(6, this.stats.woodGathered) + Math.min(4, this.stats.stonesGathered);
    m.current = Math.min(m.target, progress);
    if (m.current >= m.target) {
      this.completeMission('gather_materials');
    }
  }

  private fwAte = false;
  private fwDrank = false;
  private progressFoodWaterMission(drank: boolean): void {
    if (drank) this.fwDrank = true;
    else this.fwAte = true;
    const m = this.missions.find((ms) => ms.id === 'food_and_water');
    if (!m || m.completed) return;
    m.current = (this.fwAte ? 1 : 0) + (this.fwDrank ? 1 : 0);
    if (m.current >= m.target) {
      this.completeMission('food_and_water');
    }
  }

  private checkSurviveNightMission(): void {
    if (this.day >= 2) {
      this.completeMission('survive_night');
    }
  }

  private completeMission(id: string): void {
    const m = this.missions.find((ms) => ms.id === id);
    if (!m || m.completed) return;
    m.completed = true;
    m.current = m.target;
    this.audio.playMissionComplete();
    this.notify(`Objective Complete: ${m.title}`, 'mission');

    const allDone = this.missions.every((ms) => ms.completed);
    if (allDone && !this.endlessMode) {
      this.saveBestDays();
      this.setMode('victory');
    }
  }

  private saveBestDays(): void {
    if (this.day > this.stats.bestDays) {
      this.stats.bestDays = this.day;
      try {
        localStorage.setItem(BEST_DAYS_KEY, String(this.stats.bestDays));
      } catch {
        // ignore
      }
    }
  }

  private notify(text: string, kind: NotificationItem['kind']): void {
    const id = this.nextNotifId++;
    this.notifications = [...this.notifications.slice(-3), { id, text, kind }];
    window.setTimeout(() => {
      if (this.disposed) return;
      this.notifications = this.notifications.filter((n) => n.id !== id);
    }, 3800);
  }

  private isPlayerNearCampfire(): boolean {
    for (const s of this.structures) {
      if (s.type === 'campfire' && Math.hypot(s.x - this.px, s.z - this.pz) < 6.8) return true;
    }
    return false;
  }

  private isPlayerNearShelter(): boolean {
    for (const s of this.structures) {
      if (s.type === 'shelter' && Math.hypot(s.x - this.px, s.z - this.pz) < 5.2) return true;
    }
    return false;
  }

  // ---- Main Simulation Tick ----

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 6);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.elapsed += dt;

    if (this.mode === 'menu') {
      this.menuOrbitAngle += dt * 0.11;
      this.updateSkyAndLights(dt * 0.15);
      this.animateWorld(dt);
      const tx = LANDMARKS.cabin.x * 0.35 + 6;
      const tz = LANDMARKS.cabin.z * 0.2 + 8;
      const r = 42;
      this.camera.position.set(
        tx + Math.cos(this.menuOrbitAngle) * r,
        15 + Math.sin(this.menuOrbitAngle * 0.5) * 3.5,
        tz + Math.sin(this.menuOrbitAngle) * r
      );
      this.camera.lookAt(tx, 4.5, tz - 4);
      this.audio.updateAmbience(dt, this.elapsed, 0.3, false, false);
    } else if (this.mode === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updateDayCycle(dt);
        this.updatePlayer(dt);
        this.updateAnimals(dt);
        this.updateVitals(dt);
        this.updateBuildPreview();
        this.updateNearestPrompt();
      }
      this.updateSkyAndLights(dt);
      this.animateWorld(dt);
      this.updateCamera(dt);
      const waterDist = Math.min(getRiverDistance(this.px, this.pz), (getLakeNormDist(this.px, this.pz) - 0.9) * 24);
      const waterProx = THREE.MathUtils.clamp(1 - waterDist / 26, 0, 1);
      this.audio.updateAmbience(dt, this.elapsed, waterProx, this.timeOfDay < 6 || this.timeOfDay >= 19.5, true);
    } else {
      // paused / inventory / victory / gameover — gentle ambient world render
      this.animateWorld(dt * 0.25);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private updateDayCycle(dt: number): void {
    // 1 full day = ~240s at 1.0x speed
    const hoursPerSec = (24 / 240) * this.settings.daySpeed;
    this.timeOfDay += dt * hoursPerSec;
    if (this.timeOfDay >= 24) {
      this.timeOfDay -= 24;
      this.day += 1;
      this.stats.daysSurvived = this.day;
      this.saveBestDays();
      this.notify(`Dawn of Day ${this.day}!`, 'mission');
      this.checkSurviveNightMission();
    }
  }

  private updateSkyAndLights(_dt: number): void {
    // Sun elevation angle (-1 midnight to +1 noon)
    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunHoriz = Math.cos(sunAngle);

    // Position sun/moon discs relative to player so horizon feels endless
    const skyR = 235;
    this.sunDisc.position.set(this.px + sunHoriz * skyR, sunElev * skyR, this.pz + 65);
    this.sunDisc.visible = sunElev > -0.12;
    this.moonDisc.position.set(this.px - sunHoriz * skyR, -sunElev * skyR, this.pz - 65);
    this.moonDisc.visible = sunElev < 0.18;

    // Smooth atmospheric sky gradient
    if (sunElev > 0.22) {
      _cSky.copy(_cDaySky);
    } else if (sunElev > -0.05) {
      const t = (sunElev + 0.05) / 0.27;
      _cSky.copy(this.timeOfDay < 12 ? _cDawnSky : _cSunsetSky).lerp(_cDaySky, t);
    } else if (sunElev > -0.22) {
      const t = (sunElev + 0.22) / 0.17;
      _cSky.copy(_cNightSky).lerp(this.timeOfDay < 12 ? _cDawnSky : _cSunsetSky, t);
    } else {
      _cSky.copy(_cNightSky);
    }

    (this.scene.background as THREE.Color).copy(_cSky);
    (this.scene.fog as THREE.FogExp2).color.copy(_cSky);
    (this.scene.fog as THREE.FogExp2).density = sunElev < -0.1 ? 0.0068 : 0.0044;

    // Stars fade in softly at dusk
    const starMat = this.starPoints.material as THREE.PointsMaterial;
    starMat.opacity = THREE.MathUtils.clamp((-sunElev - 0.04) * 3.8, 0, 0.92);
    this.starPoints.position.set(this.px, 0, this.pz);

    // Directional key light follows active sun or moon around player
    const isDay = sunElev > -0.06;
    if (isDay) {
      const tLow = THREE.MathUtils.clamp(sunElev / 0.35, 0, 1);
      this.sunLight.color.copy(_cSunLow).lerp(_cSunDay, tLow);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.65, 2.25, tLow);
      this.sunLight.position.set(this.px + sunHoriz * 75, Math.max(18, sunElev * 105), this.pz + 42);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.42, 0.95, tLow);
    } else {
      this.sunLight.color.copy(_cMoon);
      this.sunLight.intensity = 0.52;
      this.sunLight.position.set(this.px - sunHoriz * 65, 58, this.pz - 38);
      this.hemiLight.intensity = 0.34;
    }
    this.sunLight.target.position.set(this.px, this.py, this.pz);
  }

  private animateWorld(dt: number): void {
    // Gentle drifting clouds
    for (const c of this.clouds.children) {
      c.position.x += (c.userData.speed || 2) * dt;
      if (c.position.x > 260) c.position.x = -260;
    }

    // Subtle water ripples
    const pos = this.waterMesh.geometry.attributes.position as THREE.BufferAttribute;
    const t = this.elapsed * 1.4;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, this.waterGeoBaseY[i] + Math.sin(x * 0.08 + t) * 0.08 + Math.cos(z * 0.09 + t * 0.8) * 0.06);
    }
    pos.needsUpdate = true;

    // Flickering campfires
    for (const s of this.structures) {
      if (s.campfire) {
        s.campfire.flames.forEach((f, idx) => {
          const fl = 0.86 + Math.sin(this.elapsed * (11 + idx * 3.1) + idx) * 0.16;
          f.scale.set(fl, 0.88 + Math.cos(this.elapsed * 14 + idx * 2) * 0.22, fl);
        });
        s.campfire.light.intensity = 10.5 + Math.sin(this.elapsed * 12) * 2.2;
      }
    }

    // Resource wobble, tree falling, and respawning
    for (const r of this.resources) {
      if (r.wobble > 0) {
        r.wobble = Math.max(0, r.wobble - dt * 3.8);
        r.mesh.rotation.z = Math.sin(r.wobble * 22) * r.wobble * 0.07;
      }
      if (r.falling) {
        r.fallAngle = Math.min(Math.PI * 0.48, r.fallAngle + dt * 1.9);
        r.mesh.rotation.x = Math.cos(r.fallAxis) * r.fallAngle;
        r.mesh.rotation.z = Math.sin(r.fallAxis) * r.fallAngle;
        if (r.fallAngle >= Math.PI * 0.48) {
          r.falling = false;
          r.mesh.visible = false;
          this.spawnBurst(r.x, r.y + 1.2, r.z, 0x3b6e35, 16, 4.5);
        }
      }
      if (r.depleted && !r.falling && r.respawnTimer > 0) {
        r.respawnTimer -= dt;
        if (r.respawnTimer <= 0 && r.type !== 'crate') {
          r.depleted = false;
          r.hp = r.maxHp;
          r.fallAngle = 0;
          r.mesh.rotation.set(0, 0, 0);
          r.mesh.visible = true;
          if (r.type === 'tree') this.circleColliders.push({ x: r.x, z: r.z, r: 0.48, sourceId: r.id });
          if (r.type === 'stone') this.circleColliders.push({ x: r.x, z: r.z, r: 0.75, sourceId: r.id });
        }
      }
    }

    // Pooled particles
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale * ratio);
    }
  }

  private updatePlayer(dt: number): void {
    // Combine keyboard + touch joystick movement
    let inputX = 0;
    let inputZ = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;

    inputX += this.touchMoveX;
    inputZ += this.touchMoveY;
    const mag = Math.hypot(inputX, inputZ);
    if (mag > 1) {
      inputX /= mag;
      inputZ /= mag;
    }

    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const moving = mag > 0.08;
    const isSprinting = moving && wantsSprint && this.stamina > 6;

    const waterDepth = getWaterDepth(this.px, this.pz);
    const inWater = waterDepth > 0.25;

    const baseSpeed = inWater ? 3.8 : isSprinting ? 10.6 : 6.4;
    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + (moving ? 11 : 22) * dt);
    }

    // Transform input relative to camera yaw
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const wishX = inputX * cosY + inputZ * sinY;
    const wishZ = -inputX * sinY + inputZ * cosY;

    const accel = this.grounded ? 14 : 6;
    this.pvx = THREE.MathUtils.damp(this.pvx, wishX * baseSpeed, accel, dt);
    this.pvz = THREE.MathUtils.damp(this.pvz, wishZ * baseSpeed, accel, dt);

    const oldX = this.px;
    const oldZ = this.pz;
    this.px += this.pvx * dt;
    this.pz += this.pvz * dt;

    // Resolve natural alpine boundary
    const distOrigin = Math.hypot(this.px, this.pz);
    if (distOrigin > PLAYABLE_RADIUS - 2) {
      const s = (PLAYABLE_RADIUS - 2) / distOrigin;
      this.px *= s;
      this.pz *= s;
    }

    // Resolve circle colliders (trees, stones, shelter, crates)
    const playerR = 0.55;
    for (const c of this.circleColliders) {
      const dx = this.px - c.x;
      const dz = this.pz - c.z;
      const d = Math.hypot(dx, dz);
      const minD = playerR + c.r;
      if (d < minD && d > 0.0001) {
        const push = minD - d;
        this.px += (dx / d) * push;
        this.pz += (dz / d) * push;
      }
    }

    // Resolve building wall AABBs (walkable cabin doorway!)
    for (const b of this.boxColliders) {
      const closestX = THREE.MathUtils.clamp(this.px, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(this.pz, b.minZ, b.maxZ);
      const dx = this.px - closestX;
      const dz = this.pz - closestZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < playerR * playerR) {
        const d = Math.sqrt(d2);
        if (d > 0.0001) {
          this.px += (dx / d) * (playerR - d);
          this.pz += (dz / d) * (playerR - d);
        } else {
          this.pz += playerR;
        }
      }
    }

    this.stats.distanceTraveled += Math.hypot(this.px - oldX, this.pz - oldZ);

    // Coyote time & jump buffer
    if (this.grounded) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && this.stamina >= 10) {
      this.pvy = 9.2;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.stamina = Math.max(0, this.stamina - 10);
      this.squashY = 1.18;
      this.audio.playJump();
    }

    // Vertical physics + smooth wading/swimming floor
    const groundY = Math.max(getTerrainHeight(this.px, this.pz), WATER_LEVEL - 1.15);
    this.pvy -= 23.5 * dt;
    this.py += this.pvy * dt;

    if (this.py <= groundY) {
      if (!this.grounded && this.pvy < -4.5) {
        this.squashY = 0.84;
        this.audio.playFootstep(inWater ? 'water' : 'grass', false);
      }
      this.py = groundY;
      this.pvy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // Smooth character facing toward movement vector
    const hSpeed = Math.hypot(this.pvx, this.pvz);
    if (hSpeed > 0.4) {
      const targetYaw = Math.atan2(-this.pvx, -this.pvz);
      let diff = targetYaw - this.pYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pYaw += diff * Math.min(1, dt * 12);
    }

    // Procedural walk/run/jump/chop animations
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw;
    const invXZ = 1 / Math.sqrt(this.squashY);
    this.playerRig.root.scale.set(invXZ, this.squashY, invXZ);

    if (hSpeed > 0.35 && this.grounded) {
      const freq = isSprinting ? 14 : 9;
      this.walkPhase += dt * freq;
      const amp = Math.min(1, hSpeed / 6.5) * (isSprinting ? 0.78 : 0.52);
      this.playerRig.leftLeg.rotation.x = Math.sin(this.walkPhase) * amp;
      this.playerRig.rightLeg.rotation.x = -Math.sin(this.walkPhase) * amp;
      this.playerRig.leftArm.rotation.x = -Math.sin(this.walkPhase) * amp * 0.8;
      this.playerRig.rightArm.rotation.x = Math.sin(this.walkPhase) * amp * 0.55;
      this.playerRig.body.position.y = 0.88 + Math.abs(Math.sin(this.walkPhase)) * 0.055;

      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = isSprinting ? 0.28 : 0.44;
        const surface = inWater ? 'water' : this.py > 10 ? 'stone' : 'grass';
        this.audio.playFootstep(surface, isSprinting);
      }
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 12, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 12, dt);
      this.playerRig.body.position.y = 0.88 + Math.sin(this.elapsed * 2.1) * 0.02;
    }

    // Attack/chop swing animation overlay
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackSwing > 0) {
      this.attackSwing = Math.max(0, this.attackSwing - dt * 4.2);
      this.playerRig.rightArm.rotation.x = -Math.sin(this.attackSwing * Math.PI) * 1.95;
    }

    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
  }

  private updateAnimals(dt: number): void {
    const isNight = this.timeOfDay < 6 || this.timeOfDay >= 19.5;
    for (const a of this.animals) {
      if (a.state === 'dead') {
        a.deathTimer -= dt;
        a.rig.root.rotation.z = Math.min(Math.PI / 2, a.rig.root.rotation.z + dt * 4.2);
        if (a.deathTimer <= 0) {
          a.rig.root.visible = false;
          // Respawn far away later so ecosystem stays alive
          if (a.deathTimer < -45) {
            a.x = a.homeX;
            a.z = a.homeZ;
            a.y = getTerrainHeight(a.x, a.z);
            a.hp = a.maxHp;
            a.state = 'wander';
            a.rig.root.rotation.set(0, a.yaw, 0);
            a.rig.root.visible = true;
          }
        }
        continue;
      }

      if (a.hitFlash > 0) {
        a.hitFlash -= dt;
        for (const m of a.rig.flashMaterials) m.emissive.setHex(a.hitFlash > 0 ? 0xcc3322 : 0x000000);
      }
      if (a.attackCooldown > 0) a.attackCooldown -= dt;

      const distToPlayer = Math.hypot(this.px - a.x, this.pz - a.z);
      const nearSafeFire = this.isPlayerNearCampfire() && distToPlayer < 8;

      if (a.type === 'deer' || a.type === 'rabbit') {
        if (distToPlayer < (a.type === 'rabbit' ? 8.5 : 11.5)) {
          a.state = 'flee';
          a.stateTimer = 2.8;
        }
      } else if (a.type === 'wolf') {
        const aggroDist = isNight ? 28 : 16;
        if (distToPlayer < aggroDist && !nearSafeFire && a.state !== 'windup' && a.state !== 'attack') {
          if (distToPlayer < 2.5 && a.attackCooldown <= 0) {
            a.state = 'windup';
            a.stateTimer = 0.48;
            this.audio.playGrowl();
          } else {
            a.state = 'chase';
          }
        } else if (nearSafeFire && distToPlayer < 11) {
          a.state = 'flee';
          a.stateTimer = 2.2;
        } else if (distToPlayer > aggroDist + 8 && a.state === 'chase') {
          a.state = 'wander';
        }
      } else if (a.type === 'bear' || a.type === 'boar') {
        const aggroDist = a.type === 'bear' ? 18 : 12;
        if (distToPlayer < aggroDist && a.state !== 'windup' && a.state !== 'attack') {
          if (distToPlayer < 2.9 && a.attackCooldown <= 0) {
            a.state = 'windup';
            a.stateTimer = 0.58;
            this.audio.playGrowl();
          } else {
            a.state = 'chase';
          }
        } else if (distToPlayer > aggroDist + 10 && a.state === 'chase') {
          a.state = 'wander';
        }
      }

      let moveSpd = 0;
      if (a.state === 'wander') {
        a.stateTimer -= dt;
        if (a.stateTimer <= 0) {
          a.stateTimer = 2.5 + Math.random() * 4.0;
          if (Math.random() < 0.35) {
            a.state = 'idle';
          } else {
            const backDist = Math.hypot(a.homeX - a.x, a.homeZ - a.z);
            a.targetYaw =
              backDist > 28
                ? Math.atan2(-(a.homeX - a.x), -(a.homeZ - a.z))
                : Math.random() * Math.PI * 2;
          }
        }
        moveSpd = a.speed * 0.36;
      } else if (a.state === 'idle') {
        a.stateTimer -= dt;
        if (a.stateTimer <= 0) {
          a.state = 'wander';
          a.stateTimer = 3.0;
        }
      } else if (a.state === 'flee') {
        a.stateTimer -= dt;
        a.targetYaw = Math.atan2(a.x - this.px, a.z - this.pz);
        // Invert so -Z forward faces away from player
        a.targetYaw = Math.atan2(-(a.x - this.px), -(a.z - this.pz));
        moveSpd = a.speed;
        if (a.stateTimer <= 0 && distToPlayer > 18) a.state = 'wander';
      } else if (a.state === 'chase') {
        a.targetYaw = Math.atan2(-(this.px - a.x), -(this.pz - a.z));
        moveSpd = a.speed * (isNight && a.type === 'wolf' ? 1.05 : 0.85);
      } else if (a.state === 'windup') {
        a.targetYaw = Math.atan2(-(this.px - a.x), -(this.pz - a.z));
        a.stateTimer -= dt;
        // Telegraph crouch/rear before lunging
        a.rig.bodyGroup.rotation.x = Math.sin((0.55 - a.stateTimer) * 5) * 0.28;
        if (a.stateTimer <= 0) {
          a.rig.bodyGroup.rotation.x = 0;
          a.state = 'chase';
          a.attackCooldown = 1.45;
          if (distToPlayer < 3.5) {
            const dmg = a.type === 'bear' ? 22 : a.type === 'wolf' ? 14 : 11;
            this.applyPlayerDamage(dmg, a.type);
          }
        }
      }

      // Smooth yaw turning
      let diff = a.targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 6);

      if (moveSpd > 0.1) {
        const nx = a.x - Math.sin(a.yaw) * moveSpd * dt;
        const nz = a.z - Math.cos(a.yaw) * moveSpd * dt;
        const ny = getTerrainHeight(nx, nz);
        if (ny > WATER_LEVEL + 0.15 && Math.hypot(nx, nz) < PLAYABLE_RADIUS - 8) {
          a.x = nx;
          a.z = nz;
          a.y = ny;
        } else {
          a.targetYaw += Math.PI * 0.7;
        }
        a.walkPhase += dt * (moveSpd * 2.1);
        const legSwing = Math.sin(a.walkPhase) * 0.48;
        a.rig.legs[0].rotation.x = legSwing;
        a.rig.legs[3].rotation.x = legSwing;
        a.rig.legs[1].rotation.x = -legSwing;
        a.rig.legs[2].rotation.x = -legSwing;
      } else {
        a.rig.legs.forEach((l) => (l.rotation.x = THREE.MathUtils.damp(l.rotation.x, 0, 8, dt)));
      }

      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.y = a.yaw;
    }
  }

  private applyPlayerDamage(amount: number, source: string): void {
    if (this.mode !== 'playing') return;
    this.health = Math.max(0, this.health - amount);
    this.damageFlash = 0.9;
    this.shakeIntensity = 0.35;
    this.audio.playHurt();
    this.notify(`Attacked by ${source}! (-${amount} HP)`, 'warn');
    if (this.health <= 0) {
      this.deathReason = `Defeated by a wild ${source}`;
      this.saveBestDays();
      this.setMode('gameover');
    }
    this.emitHud();
  }

  private updateVitals(dt: number): void {
    const isNight = this.timeOfDay < 6 || this.timeOfDay >= 19.5;
    const nearFire = this.isPlayerNearCampfire();
    const nearShelter = this.isPlayerNearShelter();

    this.hunger = Math.max(0, this.hunger - 0.34 * dt);
    this.thirst = Math.max(0, this.thirst - 0.44 * dt);

    if (nearFire || nearShelter) {
      this.warmth = Math.min(100, this.warmth + 11 * dt);
    } else if (isNight) {
      this.warmth = Math.max(0, this.warmth - 2.1 * dt);
    } else {
      this.warmth = Math.min(100, this.warmth + 1.4 * dt);
    }

    // Gradual health drain if starving, dehydrated, or freezing
    let drain = 0;
    let reason = '';
    if (this.hunger <= 0) {
      drain += 2.2;
      reason = 'Starvation';
    }
    if (this.thirst <= 0) {
      drain += 2.6;
      reason = 'Dehydration';
    }
    if (this.warmth <= 0) {
      drain += 1.8;
      reason = 'Hypothermia during the freezing night';
    }

    if (drain > 0) {
      this.health = Math.max(0, this.health - drain * dt);
      if (this.health <= 0) {
        this.deathReason = reason;
        this.saveBestDays();
        this.setMode('gameover');
      }
    } else if (this.hunger > 70 && this.thirst > 70 && this.warmth > 50 && this.health < this.maxHealth) {
      // Slow natural recovery when well-fed & warm
      this.health = Math.min(this.maxHealth, this.health + 0.8 * dt);
    }
  }

  private updateBuildPreview(): void {
    if (!this.buildMode) return;
    const dist = this.buildMode === 'shelterKit' ? 5.6 : 3.6;
    this.buildX = this.px - Math.sin(this.camYaw) * dist;
    this.buildZ = this.pz - Math.cos(this.camYaw) * dist;
    const y = getTerrainHeight(this.buildX, this.buildZ);
    const slope = getTerrainSlope(this.buildX, this.buildZ);
    this.buildValid = y > WATER_LEVEL + 0.45 && slope < 0.4 && Math.hypot(this.buildX, this.buildZ) < PLAYABLE_RADIUS - 6;

    this.buildGhostGroup.position.set(this.buildX, y, this.buildZ);
    this.buildGhostGroup.rotation.y = this.buildYaw;

    const tint = this.buildValid ? 0x5ee083 : 0xe05248;
    this.buildGhostGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat && mat.transparent && mat.color) mat.color.setHex(tint);
      }
    });
  }

  private updateNearestPrompt(): void {
    this.activePrompt = null;
    this.nearestTarget = null;
    if (this.buildMode) {
      this.activePrompt = {
        key: 'E / Click',
        label: this.buildValid ? 'Place Structure' : 'Find Level Dry Ground',
        sublabel: 'R to Rotate · Esc Cancel',
      };
      return;
    }

    let bestDist = 4.2;

    // 1. Placed Campfire / Shelter
    for (const s of this.structures) {
      const d = Math.hypot(s.x - this.px, s.z - this.pz);
      if (d < 4.5 && d < bestDist) {
        bestDist = d;
        if (s.type === 'campfire') {
          this.nearestTarget = { kind: 'campfire', s };
          this.activePrompt = {
            key: 'E',
            label: this.inventory.rawMeat > 0 ? 'Cook Raw Meat' : 'Warm by Campfire',
          };
        } else {
          this.nearestTarget = { kind: 'shelter', s };
          this.activePrompt = {
            key: 'E',
            label: this.timeOfDay >= 18 || this.timeOfDay < 6 ? 'Sleep Until Dawn' : 'Rest Inside Shelter',
            sublabel: '+45 Health & Full Warmth',
          };
        }
      }
    }

    // 2. Resource nodes
    for (const r of this.resources) {
      if (r.depleted || r.falling) continue;
      const d = Math.hypot(r.x - this.px, r.z - this.pz);
      const reach = r.type === 'tree' || r.type === 'stone' ? 3.9 : 3.2;
      if (d < reach && d < bestDist) {
        bestDist = d;
        this.nearestTarget = { kind: 'resource', node: r };
        const labels: Record<ResourceNode['type'], string> = {
          tree: `Chop Pine (${r.hp}/${r.maxHp})`,
          stone: `Mine Stone (${r.hp}/${r.maxHp})`,
          log: 'Pick up Wood Log',
          berry: 'Forage Wild Berries',
          fiber: 'Gather Plant Fiber',
          crate: 'Loot Supply Crate',
        };
        this.activePrompt = { key: 'E', label: labels[r.type] };
      }
    }

    // 3. Living animals in melee reach
    if (!this.nearestTarget) {
      for (const a of this.animals) {
        if (a.state === 'dead') continue;
        const d = Math.hypot(a.x - this.px, a.z - this.pz);
        if (d < 3.4) {
          this.nearestTarget = { kind: 'animal', animal: a };
          this.activePrompt = { key: 'Click / X', label: `Hunt ${a.type}`, sublabel: `${Math.ceil(a.hp)} HP` };
          break;
        }
      }
    }

    // 4. River / Lake drinking & flask refill
    if (!this.nearestTarget && isNearWater(this.px, this.pz, 3.0)) {
      this.nearestTarget = { kind: 'water' };
      this.activePrompt = {
        key: 'E',
        label: 'Drink Water & Refill Flask',
      };
    }
  }

  private updateCamera(dt: number): void {
    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist;
    _v1.set(this.px + Math.sin(this.camYaw) * horiz, this.py + 1.55 + vert, this.pz + Math.cos(this.camYaw) * horiz);

    // Prevent camera from clipping under terrain
    const camGround = getTerrainHeight(_v1.x, _v1.z) + 0.85;
    if (_v1.y < camGround) _v1.y = camGround;

    _camGoal.copy(_v1);
    this.camPosCurrent.lerp(_camGoal, 1 - Math.exp(-12 * dt));

    // Apply decaying hit/chop camera shake
    if (this.shakeIntensity > 0.005) {
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);
      _v2.set(
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity,
        0
      );
      this.camera.position.copy(this.camPosCurrent).add(_v2);
    } else {
      this.camera.position.copy(this.camPosCurrent);
    }

    _lookTarget.set(this.px, this.py + 1.45, this.pz);
    this.camera.lookAt(_lookTarget);
  }

  private emitHud(): void {
    const blips: MinimapBlip[] = [
      { x: LANDMARKS.cabin.x, z: LANDMARKS.cabin.z, type: 'cabin' },
      { x: LANDMARKS.watchtower.x, z: LANDMARKS.watchtower.z, type: 'tower' },
      { x: LANDMARKS.stoneRuin.x, z: LANDMARKS.stoneRuin.z, type: 'ruin' },
      { x: LANDMARKS.lakeCenter.x, z: LANDMARKS.lakeCenter.z, type: 'lake' },
    ];
    for (const s of this.structures) {
      blips.push({ x: s.x, z: s.z, type: s.type });
    }
    for (const a of this.animals) {
      if (a.state !== 'dead' && Math.hypot(a.x - this.px, a.z - this.pz) < 62) {
        blips.push({ x: a.x, z: a.z, type: a.type === 'rabbit' ? 'deer' : a.type });
      }
    }

    const activeIdx = this.missions.findIndex((m) => !m.completed);
    const activeMission = activeIdx >= 0 ? this.missions[activeIdx] : null;
    if (activeMission?.id === 'explore_cabin') {
      blips.push({ x: LANDMARKS.cabin.x, z: LANDMARKS.cabin.z, type: 'objective' });
    } else if (activeMission?.id === 'food_and_water') {
      blips.push({ x: LANDMARKS.lakeCenter.x, z: LANDMARKS.lakeCenter.z, type: 'objective' });
    }

    const isNight = this.timeOfDay < 6 || this.timeOfDay >= 19.5;
    const weatherLabel = isNight ? 'Clear Night' : this.timeOfDay < 8 ? 'Morning Mist' : this.timeOfDay > 17.5 ? 'Golden Dusk' : 'Clear Skies';

    this.onHudUpdate({
      mode: this.mode,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      hunger: Math.round(this.hunger),
      thirst: Math.round(this.thirst),
      warmth: Math.round(this.warmth),
      day: this.day,
      timeOfDay: this.timeOfDay,
      isNight,
      weatherLabel,
      biomeLabel: getBiomeLabel(this.px, this.pz),
      inventory: { ...this.inventory },
      hotbarIndex: this.hotbarIndex,
      missions: this.missions.map((m) => ({ ...m })),
      activeMissionIndex: activeIdx >= 0 ? activeIdx : this.missions.length - 1,
      prompt: this.activePrompt,
      buildMode: this.buildMode,
      buildValid: this.buildValid,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.pYaw,
      cameraYaw: this.camYaw,
      blips,
      notifications: this.notifications,
      pointerLocked: this.pointerLocked,
      nearCampfire: this.isPlayerNearCampfire(),
      nearShelter: this.isPlayerNearShelter(),
      nearWater: isNearWater(this.px, this.pz, 3.0),
      damageFlash: this.damageFlash,
      stats: { ...this.stats },
      deathReason: this.deathReason,
      endlessMode: this.endlessMode,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
