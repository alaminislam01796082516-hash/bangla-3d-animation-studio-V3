import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraMode,
  DialogueState,
  EmoteType,
  HudSnapshot,
  InteractableKind,
  PromptHint,
  QUALITY_CONFIGS,
  QualityPreset,
  ReceiptData,
} from '../types';
import { CameraController } from '../cameras/cameraController';
import {
  AnimalEntity,
  createCattleHaatHerd,
  createElephant,
  createFlyingBirds,
  createGoatMarketHerd,
  createHorse,
} from '../entities/animals';
import { createFootballMatch } from '../entities/footballMatch';
import { createFishingScenes } from '../entities/fishingScenes';
import { createHumanRig } from '../entities/humanoids';
import { createNpcSystem } from '../entities/npcController';
import { StudioAudio } from '../utils/audio';
import { createTextureLibrary } from '../utils/textures';
import {
  VehicleEntity,
  createAirplane,
  createBicycle,
  createCityTraffic,
  createMotorcycle,
  createOffRoadCar,
  createPowerTiller,
} from '../vehicles/vehicles';
import { buildBikeShop } from '../world/buildBikeShop';
import { buildCity } from '../world/buildCity';
import { buildEnvironment } from '../world/buildEnvironment';
import { buildRailway } from '../world/buildRailway';
import { buildVillage } from '../world/buildVillage';
import { AabbCollider, buildWorldColliders, resolveCircleColliders } from '../world/colliders';
import { createMaterialPalette } from '../world/materials';
import {
  CATTLE_HAAT_BOUNDS,
  HOME_POST_POS,
  WORLD_HALF,
  getZoneAt,
  groundHeightAt,
  resolveRiverExclusion,
} from '../world/terrain';

const ALAMIN_GREET_EN = 'I am Alamin, how are you brother?';
const ALAMIN_GREET_BN = 'আমি আলামিন আপনি কেমন আছেন ভাই';

export class BanglaStudioEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private isSoftwareGl: boolean;
  private camCtrl = new CameraController();
  private audio = new StudioAudio();
  private tex;
  private mats;
  private env;
  private village;
  private city;
  private bikeShop;
  private fishingScenes;
  private colliders: AabbCollider[];
  private railway;
  private footballMatch;
  private npcSys;
  private traffic;
  private birdSys;
  private playerRig;
  private playerPos = new THREE.Vector3(-48, 0, 12);
  private playerYaw = 0.25;
  private playerVelY = 0;
  private isGrounded = true;
  private stamina = 100;
  private money = 250000;
  private hasDrivingLicense = false;
  private hasPostReceipt = false;
  private brokerFeeTaken = 0;
  private lastQueueWarnTime = -99;
  private quality: QualityPreset = 'balanced';
  private emote: EmoteType = 'none';
  private emoteTimer = 0;
  private timeOfDay: 'morning' | 'noon' | 'golden' | 'evening' = 'morning';
  private uiHidden = false;
  private showEnSubtitle = true;
  private lastFurrowTime = 0;
  private harvestedCount = 0;
  private carryingTote: THREE.Object3D | null = null;
  private tiedAnimals: AnimalEntity[] = [];
  private leadingAnimal: AnimalEntity | null = null;
  private ropeLine: THREE.Line;
  private ropePositions = new Float32Array(24);
  private postRopesGroup = new THREE.Group();

  private animals: AnimalEntity[] = [];
  private vehicles: VehicleEntity[] = [];
  private mountedVehicle: VehicleEntity | null = null;
  private mountedAnimal: AnimalEntity | null = null;
  private clickableMeshes: THREE.Object3D[] = [];

  private keys = new Set<string>();
  private joyVec = { x: 0, y: 0 };
  private isDragging = false;
  private dragStart = { x: 0, y: 0 };
  private lastDrag = { x: 0, y: 0 };
  private dragMoved = false;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private dialogue: DialogueState | null = null;
  private activeReceipt: ReceiptData | null = null;
  private toast: { textEn: string; textBn: string; tone: 'info' | 'warn' | 'success'; until: number } | null = null;
  private prompt: PromptHint | null = null;
  private lastSnapshotTime = 0;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private stepTimer = 0;
  private talkingTimer = 0;
  private activeTalkNpcId: string | null = null;
  private savedTimeScale = 0;

  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;

    // Detect software WebGL safely for cost tuning only (same scene objects & logic)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const qCfg = QUALITY_CONFIGS[this.quality];
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qCfg.pixelRatioCap)
    );
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && qCfg.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcde6f5);
    this.scene.fog = new THREE.FogExp2(0xd5e8f0, 0.0042);

    // Mandatory studio/outdoor environment reflections for glass skyscrapers & metals
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      56,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      qCfg.farClip
    );

    // Balanced warm/cool outdoor lighting rig (1 shadow-casting key light)
    this.hemiLight = new THREE.HemisphereLight(0xbbe1ff, 0x5c6e46, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.05);
    this.sunLight.position.set(68, 92, 54);
    this.sunLight.castShadow = !this.isSoftwareGl && qCfg.shadows;
    this.sunLight.shadow.mapSize.set(qCfg.shadowMapSize, qCfg.shadowMapSize);
    this.sunLight.shadow.camera.left = -95;
    this.sunLight.shadow.camera.right = 95;
    this.sunLight.shadow.camera.top = 95;
    this.sunLight.shadow.camera.bottom = -95;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.tex = createTextureLibrary(maxAniso);
    this.mats = createMaterialPalette(this.tex);

    this.env = buildEnvironment(this.tex, this.mats, qCfg);
    this.village = buildVillage(this.tex, this.mats);
    this.city = buildCity(this.tex, this.mats);
    this.bikeShop = buildBikeShop(this.tex, this.mats);
    this.fishingScenes = createFishingScenes(this.mats);
    this.colliders = buildWorldColliders();
    this.railway = buildRailway(this.tex, this.mats);
    this.footballMatch = createFootballMatch(this.mats, -114, 24);
    this.scene.add(
      this.env.group,
      this.village.group,
      this.city.group,
      this.bikeShop.group,
      this.fishingScenes.group,
      this.railway.group,
      this.footballMatch.group
    );

    // Player (Alamin) — NO neck gamcha, sculpted panjabi & tailored pants showing realistic contoured legs & natural gait!
    this.playerRig = createHumanRig(
      {
        outfit: 'panjabi_pant',
        shirtColor: 0x0f766e,
        hasGamcha: false,
        isPlayer: true,
        skinTone: 'warm',
      },
      this.mats
    );
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    // Animals: realistic textured cows (up to 48), goats, rideable horse & elephant
    const cows = createCattleHaatHerd(this.mats, this.tex, 48);
    const goats = createGoatMarketHerd(this.mats);
    const horse = createHorse('ride_horse', this.mats, -42, 22);
    const elephant = createElephant('ride_elephant', this.mats, -72, 20);
    this.animals.push(...cows, ...goats, horse, elephant);
    for (const a of this.animals) {
      this.scene.add(a.group);
      this.clickableMeshes.push(a.hitbox);
    }
    this.applyCowDensity(qCfg.cowCount);

    // Dense NPCs including Cow/Goat Owners holding ropes, মধ্যস্থকারী NPCs, queues, Madrasa/University/Hospital cast, and pedestrians
    this.npcSys = createNpcSystem(this.mats, this.animals);
    this.scene.add(this.npcSys.group);
    for (const n of this.npcSys.npcs) this.clickableMeshes.push(n.hitbox);
    // Universal talk-to-anyone: ALSO register dry-char fishermen & railway crossing linesmen!
    for (const f of this.fishingScenes.fishermanNpcs) this.clickableMeshes.push(f.hitbox);
    for (const lm of this.railway.linesmanNpcs) this.clickableMeshes.push(lm.hitbox);

    // Flying birds
    this.birdSys = createFlyingBirds(22);
    this.scene.add(this.birdSys.group);
    this.birdSys.birds.forEach((b, i) => (b.group.visible = i < qCfg.birdCount));

    // Vehicles: Bicycle market, Motorcycle bazaar, Off-road car, Airplane, AND 4 WORKING POWER TILLERS plowing separate plots!
    this.vehicles.push(
      createBicycle('bike_1', 0x2563eb, this.mats, -33.5, 43.2),
      createBicycle('bike_2', 0xdc2626, this.mats, -36.5, 43.2),
      createBicycle('bike_3', 0x16a34a, this.mats, -39.2, 43.2),
      createMotorcycle('moto_1', 0xb91c1c, this.mats, -46.8, 43.2),
      createMotorcycle('moto_2', 0x0f172a, this.mats, -50.0, 43.2),
      createMotorcycle('moto_3', 0x0369a1, this.mats, -53.2, 43.2),
      createOffRoadCar('suv_player', 0x14532d, this.mats, -36, 10),
      createAirplane('plane_player', this.mats, -124, -52),
      createPowerTiller('tiller_1', this.mats, this.tex, -118, 86, true, -124, -88, 0x15803d),
      createPowerTiller('tiller_2', this.mats, this.tex, -96, 91, true, -124, -88, 0xb45309),
      createPowerTiller('tiller_3', this.mats, this.tex, -114, 96, true, -124, -88, 0x0369a1),
      createPowerTiller('tiller_4', this.mats, this.tex, -92, 101, true, -124, -88, 0xb91c1c),
      ...this.bikeShop.bikes
    );
    for (const v of this.vehicles) {
      this.scene.add(v.group);
      this.clickableMeshes.push(v.hitbox);
    }

    // Moving city traffic
    this.traffic = createCityTraffic(this.mats);
    this.scene.add(this.traffic.group);

    // Tote bag click targets
    this.village.toteBagMeshes.forEach((m) => this.clickableMeshes.push(m));

    // Dynamic rope connecting player to led animal
    const ropeGeo = new THREE.BufferGeometry();
    ropeGeo.setAttribute('position', new THREE.BufferAttribute(this.ropePositions, 3));
    this.ropeLine = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0xcaa066, linewidth: 2 }));
    this.ropeLine.visible = false;
    this.ropeLine.frustumCulled = false;
    this.scene.add(this.ropeLine);
    this.scene.add(this.postRopesGroup);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.showToast('Welcome to Bangla 3D Animation Studio!', 'বাংলা ৩ডি অ্যানিমেশন স্টুডিওতে স্বাগতম!', 'info');
    this.emitSnapshot(true);
    this.tick();
  }

  private applyCowDensity(maxCows: number): void {
    let seen = 0;
    for (const a of this.animals) {
      if (a.kind === 'cow' && !a.owned) {
        a.group.visible = seen < maxCows;
        seen++;
      }
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    this.keys.add(e.code);
    if (e.code === 'KeyH') {
      this.toggleUiHidden();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'KeyV') {
      this.cycleCameraMode();
    } else if (e.code === 'KeyF') {
      if (this.mountedVehicle || this.mountedAnimal) this.dismount();
    } else if (e.code === 'Space' && this.isGrounded && !this.mountedVehicle && !this.mountedAnimal) {
      this.playerVelY = 6.2;
      this.isGrounded = false;
    } else if (e.code === 'Digit1') {
      this.triggerEmote('dance');
    } else if (e.code === 'Digit2') {
      this.triggerEmote('cry');
    } else if (e.code === 'Digit3') {
      this.triggerEmote('laugh');
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    this.isDragging = true;
    this.dragMoved = false;
    this.dragStart = { x: e.clientX, y: e.clientY };
    this.lastDrag = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastDrag.x;
    const dy = e.clientY - this.lastDrag.y;
    this.lastDrag = { x: e.clientX, y: e.clientY };
    if (Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) > 6) {
      this.dragMoved = true;
    }
    this.camCtrl.rotate(dx, dy);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (!this.dragMoved && e.target === this.renderer.domElement) {
      this.handleTapRaycast(e.clientX, e.clientY);
    }
  };

  private onWheel = (e: WheelEvent): void => {
    this.camCtrl.zoom(e.deltaY);
  };

  private handleTapRaycast(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, true);
    if (hits.length === 0) return;

    let obj: THREE.Object3D | null = hits[0].object;
    while (obj && !obj.userData.interactKind) {
      obj = obj.parent;
    }
    if (!obj) return;
    const kind = obj.userData.interactKind as InteractableKind;
    const id = String(obj.userData.id);
    this.interactById(kind, id);
  }

  private interactById(kind: InteractableKind, id: string): void {
    if (kind === 'cow' || kind === 'goat') {
      const a = this.animals.find((x) => x.id === id);
      if (!a) return;
      if (kind === 'cow') this.audio.playMoo();
      else this.audio.playBleat();
      if (a.owned && a.state === 'tied') {
        a.state = 'leading';
        this.tiedAnimals = this.tiedAnimals.filter((t) => t.id !== a.id);
        this.leadingAnimal = a;
        this.rebuildPostRopes();
        this.showToast(`Untied ${a.labelEn} from খুঁটি!`, 'খুঁটি থেকে খোলা হয়েছে!', 'info');
        return;
      }
      if (a.owned) {
        this.leadingAnimal = a;
        a.state = 'leading';
        this.showToast(`Leading ${a.labelEn}`, 'দড়ি ধরে নিয়ে যাচ্ছেন', 'info');
        return;
      }
      this.openDialogue({
        active: true,
        speakerName: a.sellerName,
        speakerRole: kind === 'cow' ? 'Cattle Seller' : 'Goat Seller',
        greetingEn: ALAMIN_GREET_EN,
        greetingBn: ALAMIN_GREET_BN,
        replyEn: `This fine ${kind} costs ৳${a.price.toLocaleString()}. Want to bargain or buy now?`,
        replyBn: `এই ${kind === 'cow' ? 'গরুটির' : 'ছাগলটির'} দাম ৳${a.price.toLocaleString()}। দরদাম করবেন?`,
        targetId: a.id,
        targetKind: kind,
        askingPrice: a.price,
        offerPrice: Math.round((a.price * 0.85) / 500) * 500,
        minPrice: Math.round((a.price * 0.8) / 500) * 500,
        bargainStatus: 'idle',
        canBargain: true,
        hasAgent: false,
      });
      return;
    }

    if (kind === 'clerk') {
      if (this.leadingAnimal && !this.leadingAnimal.receiptIssued) {
        this.openDialogue({
          active: true,
          speakerName: this.npcSys.clerkNpc.name,
          speakerRole: 'Receipt Clerk (রশিদ লেখক)',
          greetingEn: ALAMIN_GREET_EN,
          greetingBn: ALAMIN_GREET_BN,
          replyEn: 'Please pay the ৳200 Haat receipt fee so the exit gate can unlock!',
          replyBn: 'আগে ২০০ টাকার রশিদ কাটুন, তারপর গরু নিয়ে বের হতে পারবেন।',
          targetId: this.leadingAnimal.id,
          targetKind: 'clerk',
          askingPrice: 200,
          offerPrice: 200,
          minPrice: 200,
          bargainStatus: 'receipt_pending',
          canBargain: false,
          hasAgent: false,
        });
      } else {
        this.openDialogue({
          active: true,
          speakerName: this.npcSys.clerkNpc.name,
          speakerRole: 'Receipt Clerk (রশিদ লেখক)',
          greetingEn: ALAMIN_GREET_EN,
          greetingBn: ALAMIN_GREET_BN,
          replyEn: 'All receipts are ready! Buy a cow or goat inside the Haat and I will write your ৳200 slip.',
          replyBn: 'হাট থেকে গরু বা ছাগল কিনুন, আমি সাথে সাথে ২০০ টাকার রশিদ লিখে দেবো।',
          targetId: 'clerk',
          targetKind: 'clerk',
          askingPrice: 0,
          offerPrice: 0,
          minPrice: 0,
          bargainStatus: 'info',
          canBargain: false,
          hasAgent: false,
        });
      }
      return;
    }

    if (kind === 'escort') {
      const npc = this.npcSys.npcs.find((n) => n.id === id);
      if (!npc) return;
      this.openDialogue({
        active: true,
        speakerName: npc.name,
        speakerRole: npc.role,
        greetingEn: ALAMIN_GREET_EN,
        greetingBn: ALAMIN_GREET_BN,
        replyEn: npc.greetingReplyEn,
        replyBn: npc.greetingReplyBn,
        targetId: npc.id,
        targetKind: 'escort',
        askingPrice: 0,
        offerPrice: 0,
        minPrice: 0,
        bargainStatus: npc.id === 'scam_runner' ? 'scam_event' : 'escort_offer',
        canBargain: false,
        hasAgent: true,
      });
      if (npc.id === 'scam_runner') {
        this.npcSys.triggerScamChase();
        this.showToast('Oops! Comedic chase at the Civic Plaza!', 'মজার ধাওয়া শুরু হয়েছে!', 'warn');
      }
      return;
    }

    if (kind === 'broker') {
      const npc = this.npcSys.npcs.find((n) => n.id === id);
      if (!npc) return;
      this.openDialogue({
        active: true,
        speakerName: 'মধ্যস্থকারী',
        speakerRole: 'মধ্যস্থকারী',
        greetingEn: ALAMIN_GREET_EN,
        greetingBn: ALAMIN_GREET_BN,
        replyEn: npc.greetingReplyEn,
        replyBn: npc.greetingReplyBn,
        targetId: npc.id,
        targetKind: 'broker',
        askingPrice: 150,
        offerPrice: 150,
        minPrice: 150,
        bargainStatus: 'broker_offer',
        canBargain: false,
        hasAgent: true,
      });
      return;
    }

    if (kind === 'license_counter' || kind === 'post_counter') {
      const npc = this.npcSys.npcs.find((n) => n.id === id);
      if (!npc) return;
      const isLic = kind === 'license_counter';
      if ((isLic && !this.hasDrivingLicense) || (!isLic && !this.hasPostReceipt)) {
        this.openDialogue({
          active: true,
          speakerName: npc.name,
          speakerRole: npc.role,
          greetingEn: ALAMIN_GREET_EN,
          greetingBn: ALAMIN_GREET_BN,
          replyEn: 'Please do not break the queue! Stand in line or speak with a মধ্যস্থকারী outside.',
          replyBn: 'সিরিয়াল ভাঙবেন না, লাইনে দাঁড়ান! চাইলে বাইরের একজন মধ্যস্থকারীর সাথে কথা বলতে পারেন।',
          targetId: npc.id,
          targetKind: kind,
          askingPrice: 0,
          offerPrice: 0,
          minPrice: 0,
          bargainStatus: 'queue_blocked',
          canBargain: false,
          hasAgent: false,
        });
        this.audio.playWarn();
      } else {
        this.openDialogue({
          active: true,
          speakerName: npc.name,
          speakerRole: npc.role,
          greetingEn: ALAMIN_GREET_EN,
          greetingBn: ALAMIN_GREET_BN,
          replyEn: isLic ? 'Your Driving License is already approved and issued!' : 'Your Post Office parcel stamp is complete!',
          replyBn: isLic ? 'আপনার ড্রাইভিং লাইসেন্স অনুমোদিত হয়েছে!' : 'আপনার পোস্ট অফিসের ডাকটিকিট সম্পন্ন হয়েছে!',
          targetId: npc.id,
          targetKind: kind,
          askingPrice: 0,
          offerPrice: 0,
          minPrice: 0,
          bargainStatus: 'info',
          canBargain: false,
          hasAgent: false,
        });
      }
      return;
    }

    if (kind === 'npc' || kind === 'mechanic') {
      const npc = this.npcSys.npcs.find((n) => n.id === id);
      if (npc) {
        this.openDialogue({
          active: true,
          speakerName: npc.name,
          speakerRole: npc.role,
          greetingEn: ALAMIN_GREET_EN,
          greetingBn: ALAMIN_GREET_BN,
          replyEn: npc.greetingReplyEn,
          replyBn: npc.greetingReplyBn,
          targetId: npc.id,
          targetKind: kind,
          askingPrice: 0,
          offerPrice: 0,
          minPrice: 0,
          bargainStatus: 'info',
          canBargain: false,
          hasAgent: false,
        });
        return;
      }
      const fisher = this.fishingScenes.fishermanNpcs.find((f) => f.id === id);
      if (fisher) {
        this.openDialogue({
          active: true,
          speakerName: fisher.name,
          speakerRole: fisher.role,
          greetingEn: ALAMIN_GREET_EN,
          greetingBn: ALAMIN_GREET_BN,
          replyEn: fisher.replyEn,
          replyBn: fisher.replyBn,
          targetId: fisher.id,
          targetKind: 'npc',
          askingPrice: 0,
          offerPrice: 0,
          minPrice: 0,
          bargainStatus: 'info',
          canBargain: false,
          hasAgent: false,
        });
        return;
      }
      const lm = this.railway.linesmanNpcs.find((l) => l.id === id);
      if (lm) {
        this.openDialogue({
          active: true,
          speakerName: lm.name,
          speakerRole: lm.role,
          greetingEn: ALAMIN_GREET_EN,
          greetingBn: ALAMIN_GREET_BN,
          replyEn: lm.replyEn,
          replyBn: lm.replyBn,
          targetId: lm.id,
          targetKind: 'npc',
          askingPrice: 0,
          offerPrice: 0,
          minPrice: 0,
          bargainStatus: 'info',
          canBargain: false,
          hasAgent: false,
        });
        return;
      }
      return;
    }

    if (kind === 'horse' || kind === 'elephant') {
      const a = this.animals.find((x) => x.id === id);
      if (!a) return;
      this.mountedVehicle = null;
      this.mountedAnimal = a;
      this.playerRig.root.visible = true;
      this.showToast(`Riding ${a.labelEn} (Press F to dismount)`, `${a.labelBn} (নামতে F চাপুন)`, 'success');
      return;
    }

    if (kind === 'bicycle' || kind === 'motorcycle' || kind === 'car' || kind === 'airplane' || kind === 'tiller') {
      const v = this.vehicles.find((x) => x.id === id);
      if (!v) return;
      this.mountedAnimal = null;
      this.mountedVehicle = v;
      if (kind === 'bicycle') this.audio.playBell();
      this.showToast(`Boarded ${v.labelEn} (Press F to exit)`, `${v.labelBn} (নামতে F চাপুন)`, 'success');
      return;
    }

    if (kind === 'tote') {
      const bag = this.village.toteBagMeshes.find((m) => m.userData.id === id);
      if (!bag) return;
      if (this.carryingTote) {
        this.dropTote();
      }
      this.carryingTote = bag;
      this.playerRig.carryAnchor.add(bag);
      bag.position.set(0, -0.22, 0);
      bag.rotation.set(0, 0, 0);
      this.audio.playHarvest();
      this.showToast('Picked up Kacha Bazaar tote bag!', 'কাঁচা বাজারের ব্যাগ নিয়েছেন!', 'success');
    }
  }

  private openDialogue(state: DialogueState): void {
    // Clear previous talking flags without hiding/removing any NPC
    for (const n of this.npcSys.npcs) {
      if (n.talking) n.talking = false;
    }
    this.dialogue = state;
    this.activeTalkNpcId = state.targetId;
    const npc = this.npcSys.npcs.find((n) => n.id === state.targetId);
    if (npc) {
      npc.talking = true;
      npc.rig.root.visible = true;
    }
    // Strict 10-second conversation window — stops dialogue & lip-sync automatically, NPC stays visible & resumes activity!
    this.talkingTimer = 10.0;
    this.audio.speak(`${state.greetingEn} ${state.replyEn}`, 'en-US');
    this.emitSnapshot(true);
  }

  public closeDialogue(): void {
    for (const n of this.npcSys.npcs) {
      if (n.talking) {
        n.talking = false;
        n.rig.root.visible = true;
        n.rig.root.scale.set(1, 1, 1);
      }
    }
    this.activeTalkNpcId = null;
    this.dialogue = null;
    this.talkingTimer = 0;
    this.audio.stopSpeech();
    this.emitSnapshot(true);
  }

  public closeReceipt(): void {
    this.activeReceipt = null;
    this.emitSnapshot(true);
  }

  public setOfferPrice(price: number): void {
    if (!this.dialogue) return;
    this.dialogue = { ...this.dialogue, offerPrice: Math.max(1000, price) };
    this.emitSnapshot(true);
  }

  public submitBargainOffer(): void {
    if (!this.dialogue || !this.dialogue.canBargain) return;
    const d = this.dialogue;
    if (d.offerPrice >= d.minPrice) {
      this.completeAnimalPurchase(d.targetId, d.offerPrice);
    } else {
      const counter = Math.round(((d.offerPrice + d.askingPrice) * 0.52) / 500) * 500;
      this.dialogue = {
        ...d,
        askingPrice: Math.min(d.askingPrice, counter),
        offerPrice: counter,
        bargainStatus: 'counter',
        replyEn: `Too low brother! How about ৳${counter.toLocaleString()}?`,
        replyBn: `এত কমে হবে না ভাই! ৳${counter.toLocaleString()} দিন?`,
      };
      this.talkingTimer = 10.0;
      this.audio.playWarn();
      this.emitSnapshot(true);
    }
  }

  public buyDirectNow(): void {
    if (!this.dialogue || !this.dialogue.canBargain) return;
    this.completeAnimalPurchase(this.dialogue.targetId, this.dialogue.askingPrice);
  }

  public hireEscortForDeal(): void {
    if (!this.dialogue) return;
    if (this.dialogue.canBargain) {
      const discounted = Math.round(this.dialogue.minPrice / 500) * 500;
      this.dialogue = {
        ...this.dialogue,
        hasAgent: true,
        offerPrice: discounted,
        askingPrice: discounted,
        replyEn: `মধ্যস্থকারী says: "I have someone inside!" Best fair deal secured: ৳${discounted.toLocaleString()}.`,
        replyBn: `মধ্যস্থকারী: "আমার ভিতরে লোক আছে!" সেরা দাম নিশ্চিত: ৳${discounted.toLocaleString()}।`,
      };
      this.emitSnapshot(true);
    } else {
      const npc = this.npcSys.npcs.find((n) => n.id === this.dialogue!.targetId);
      if (npc?.brokerAlignment === 'scam') {
        this.npcSys.triggerScamChase();
        this.showToast('Wait — they tried to cut the line! Funny chase started!', 'মজার ধাওয়া দৃশ্য চলছে!', 'warn');
      } else {
        this.showToast('মধ্যস্থকারী helped guide you smoothly!', 'মধ্যস্থকারী আপনাকে সুন্দরভাবে পথ দেখিয়ে দিলেন!', 'success');
      }
      this.closeDialogue();
    }
  }

  public acceptBroker(): void {
    if (!this.dialogue || this.dialogue.targetKind !== 'broker') return;
    const npc = this.npcSys.npcs.find((n) => n.id === this.dialogue!.targetId);
    if (!npc) return;
    const isPost = npc.id.includes('post');
    const fee = this.dialogue.askingPrice;
    if (this.money < fee) {
      this.showToast(`Need ৳${fee}.`, `৳${fee} লাগবে।`, 'warn');
      return;
    }
    this.money -= fee;

    // Outcome revealed ONLY by gameplay using hidden alignment — never spoiled in UI labels!
    if (npc.brokerAlignment === 'scam') {
      this.brokerFeeTaken = fee;
      this.npcSys.startBrokerRun(npc);
      this.audio.playWarn();
      this.showToast(
        `Oh no! The মধ্যস্থকারী grabbed ৳${fee} and ran! Sprint (Shift) to catch them!`,
        `হায়! মধ্যস্থকারী ${fee} টাকা নিয়ে দৌড়েছে! Shift চেপে ধরে ফেলুন!`,
        'warn'
      );
    } else {
      if (isPost) {
        this.hasPostReceipt = true;
        this.showToast('Post Office stamp completed legitimately!', 'পোস্ট অফিসের কাজ বৈধভাবে দ্রুত শেষ হয়েছে!', 'success');
      } else {
        this.hasDrivingLicense = true;
        this.showToast('Driving License issued legitimately!', 'বৈধভাবে দ্রুত ড্রাইভিং লাইসেন্স পেয়েছেন!', 'success');
      }
      this.audio.playStamp();
    }
    this.closeDialogue();
  }

  private completeAnimalPurchase(animalId: string, price: number): void {
    const a = this.animals.find((x) => x.id === animalId);
    if (!a) return;
    if (this.money < price) {
      this.showToast('Not enough balance! Enjoy sightseeing or harvest crops.', 'পর্যাপ্ত টাকা নেই!', 'warn');
      return;
    }
    this.money -= price;
    a.owned = true;
    a.receiptIssued = false;
    a.state = 'leading';
    this.leadingAnimal = a;
    this.dialogue = {
      ...this.dialogue!,
      bargainStatus: 'accepted',
      canBargain: false,
      replyEn: `Sold for ৳${price.toLocaleString()}! The Receipt Clerk (রশিদ লেখক) is approaching to write your ৳200 receipt.`,
      replyBn: `বিক্রি হলো ৳${price.toLocaleString()}! রশিদ লেখক আসছেন। আগে রশিদ কাটুন, তারপর গরু নিয়ে বের হতে পারবেন।`,
    };
    this.audio.playStamp();
    this.showToast('Receipt Clerk is coming! Get your ৳200 receipt to unlock the exit gate.', 'রশিদ লেখক আসছেন! ২০০ টাকার রশিদ নিন।', 'info');
    this.emitSnapshot(true);
  }

  public issueReceipt(): void {
    if (!this.leadingAnimal) return;
    if (this.money < 200) {
      this.showToast('Need ৳200 for Haat receipt fee.', 'রশিদের জন্য ২০০ টাকা লাগবে।', 'warn');
      return;
    }
    this.money -= 200;
    this.leadingAnimal.receiptIssued = true;
    this.activeReceipt = {
      id: `R-${Math.floor(10000 + Math.random() * 89999)}`,
      itemLabel: this.leadingAnimal.labelEn,
      animalKind: this.leadingAnimal.kind === 'goat' ? 'goat' : 'cow',
      price: this.leadingAnimal.price,
      fee: 200,
      buyer: 'Alamin (আলামিন)',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      clerkName: 'রশিদ লেখক (Haat Clerk)',
    };
    this.dialogue = null;
    this.audio.playStamp();
    this.showToast('৳200 Receipt issued! Exit gate is now UNLOCKED — lead home to খুঁটি!', 'রশিদ সম্পন্ন! গেট খুলেছে — বাড়িতে খুঁটিতে বাঁধুন!', 'success');
    this.emitSnapshot(true);
  }

  public triggerEmote(em: EmoteType): void {
    this.emote = this.emote === em ? 'none' : em;
    this.emoteTimer = this.emote === 'none' ? 0 : 4.2;
    if (this.emote === 'laugh') this.audio.playLaugh();
    if (this.emote === 'cry') this.audio.playCry();
    if (this.emote === 'dance') this.audio.playDanceBeat();
    this.emitSnapshot(true);
  }

  public triggerInteract(): void {
    if (this.mountedVehicle || this.mountedAnimal) {
      this.dismount();
      return;
    }
    // Check tying post (খুঁটি)
    const distPost = Math.hypot(this.playerPos.x - HOME_POST_POS.x, this.playerPos.z - HOME_POST_POS.z);
    if (distPost < 4.2 && this.leadingAnimal) {
      const a = this.leadingAnimal;
      a.state = 'tied';
      const idx = this.tiedAnimals.length;
      const ang = idx * 1.1;
      a.group.position.set(HOME_POST_POS.x + Math.cos(ang) * 2.3, 0, HOME_POST_POS.z + Math.sin(ang) * 2.3);
      a.group.lookAt(HOME_POST_POS.x, 0, HOME_POST_POS.z);
      this.tiedAnimals.push(a);
      this.leadingAnimal = null;
      this.rebuildPostRopes();
      this.audio.playStamp();
      this.showToast(`Tied ${a.labelEn} safely at Alamin's home খুঁটি!`, 'গরু/ছাগল বাড়ির খুঁটিতে বাঁধা হয়েছে!', 'success');
      this.emitSnapshot(true);
      return;
    }
    if (distPost < 4.2 && this.tiedAnimals.length > 0) {
      const a = this.tiedAnimals.pop()!;
      a.state = 'leading';
      this.leadingAnimal = a;
      this.rebuildPostRopes();
      this.showToast(`Untied ${a.labelEn} from খুঁটি!`, 'খুঁটি থেকে খোলা হয়েছে!', 'info');
      this.emitSnapshot(true);
      return;
    }

    // Check crops
    for (const cp of this.village.cropPlots) {
      if (Math.hypot(this.playerPos.x - cp.position.x, this.playerPos.z - cp.position.z) < 6.5) {
        if (this.savedTimeScale - cp.harvestedAt > 12) {
          cp.harvestedAt = this.savedTimeScale;
          this.harvestedCount++;
          this.money += 500;
          this.audio.playHarvest();
          this.showToast(`Harvested ${cp.labelEn}! (+৳500)`, `${cp.labelBn} সংগ্রহ করা হয়েছে! (+৳৫০০)`, 'success');
          this.emitSnapshot(true);
          return;
        }
      }
    }

    // Check nearest clickable animal/vehicle/npc/tote
    let bestObj: { kind: InteractableKind; id: string; dist: number } | null = null;
    for (const a of this.animals) {
      if (!a.group.visible) continue;
      const d = Math.hypot(this.playerPos.x - a.group.position.x, this.playerPos.z - a.group.position.z);
      if (d < 4.2 && (!bestObj || d < bestObj.dist)) {
        bestObj = { kind: a.kind, id: a.id, dist: d };
      }
    }
    for (const v of this.vehicles) {
      const d = Math.hypot(this.playerPos.x - v.group.position.x, this.playerPos.z - v.group.position.z);
      if (d < 4.4 && (!bestObj || d < bestObj.dist)) {
        bestObj = { kind: v.kind, id: v.id, dist: d };
      }
    }
    for (const n of this.npcSys.npcs) {
      const d = Math.hypot(this.playerPos.x - n.rig.root.position.x, this.playerPos.z - n.rig.root.position.z);
      if (d < 4.4 && (!bestObj || d < bestObj.dist)) {
        bestObj = { kind: n.interactKind, id: n.id, dist: d };
      }
    }
    for (const f of this.fishingScenes.fishermanNpcs) {
      const d = Math.hypot(this.playerPos.x - f.rig.root.position.x, this.playerPos.z - f.rig.root.position.z);
      if (d < 4.6 && (!bestObj || d < bestObj.dist)) {
        bestObj = { kind: 'npc', id: f.id, dist: d };
      }
    }
    for (const lm of this.railway.linesmanNpcs) {
      const wp = new THREE.Vector3();
      lm.hitbox.getWorldPosition(wp);
      const d = Math.hypot(this.playerPos.x - wp.x, this.playerPos.z - wp.z);
      if (d < 4.8 && (!bestObj || d < bestObj.dist)) {
        bestObj = { kind: 'npc', id: lm.id, dist: d };
      }
    }
    for (const bag of this.village.toteBagMeshes) {
      if (bag === this.carryingTote) continue;
      const d = Math.hypot(this.playerPos.x - bag.position.x, this.playerPos.z - bag.position.z);
      if (d < 3.6 && (!bestObj || d < bestObj.dist)) {
        bestObj = { kind: 'tote', id: String(bag.userData.id), dist: d };
      }
    }
    if (bestObj) {
      this.interactById(bestObj.kind, bestObj.id);
    } else if (this.carryingTote) {
      this.dropTote();
    }
  }

  private dropTote(): void {
    if (!this.carryingTote) return;
    const bag = this.carryingTote;
    this.village.group.add(bag);
    bag.position.set(this.playerPos.x + 0.6, groundHeightAt(this.playerPos.x, this.playerPos.z), this.playerPos.z + 0.4);
    this.carryingTote = null;
    this.showToast('Set down tote bag.', 'বাজারের ব্যাগ রাখা হয়েছে।', 'info');
  }

  public dismount(): void {
    if (this.mountedVehicle) {
      const v = this.mountedVehicle;
      v.speed = 0;
      if (v.kind === 'airplane') {
        v.altitude = 0;
        v.group.position.y = groundHeightAt(v.group.position.x, v.group.position.z);
        v.group.rotation.x = 0;
        v.group.rotation.z = 0;
      }
      this.playerPos.set(v.group.position.x + 2.1, groundHeightAt(v.group.position.x + 2.1, v.group.position.z), v.group.position.z);
      this.mountedVehicle = null;
    }
    if (this.mountedAnimal) {
      const a = this.mountedAnimal;
      this.playerPos.set(a.group.position.x + 1.8, groundHeightAt(a.group.position.x + 1.8, a.group.position.z), a.group.position.z);
      this.mountedAnimal = null;
    }
    this.playerRig.root.visible = true;
    this.emitSnapshot(true);
  }

  private rebuildPostRopes(): void {
    while (this.postRopesGroup.children.length > 0) {
      const c = this.postRopesGroup.children.pop()!;
      if (c instanceof THREE.Line) c.geometry.dispose();
    }
    for (const a of this.tiedAnimals) {
      const pts: THREE.Vector3[] = [];
      const p0 = this.village.ropeRingPos;
      const p1 = a.neckAnchor.clone().applyMatrix4(a.group.matrixWorld);
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const p = new THREE.Vector3().lerpVectors(p0, p1, t);
        p.y -= Math.sin(t * Math.PI) * 0.35;
        pts.push(p);
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xb78b56 })
      );
      this.postRopesGroup.add(line);
    }
  }

  public setJoystick(x: number, y: number): void {
    this.joyVec.x = x;
    this.joyVec.y = y;
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['third', 'first', 'orbit'];
    const next = order[(order.indexOf(this.camCtrl.mode) + 1) % order.length];
    this.setCameraMode(next);
  }

  public setCameraMode(mode: CameraMode): void {
    this.camCtrl.setMode(mode);
    this.playerRig.root.visible = mode !== 'first' || Boolean(this.mountedAnimal);
    this.emitSnapshot(true);
  }

  public setQuality(q: QualityPreset): void {
    this.quality = q;
    const cfg = QUALITY_CONFIGS[q];
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, cfg.pixelRatioCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && cfg.shadows;
    this.sunLight.castShadow = !this.isSoftwareGl && cfg.shadows;
    this.camera.far = cfg.farClip;
    this.camera.updateProjectionMatrix();
    this.env.setTreeDensity(cfg.treeDensity);
    this.applyCowDensity(cfg.cowCount);
    this.birdSys.birds.forEach((b, i) => (b.group.visible = i < cfg.birdCount));
    this.showToast(`Quality: ${q.toUpperCase()}`, `কোয়ালিটি: ${q}`, 'info');
    this.emitSnapshot(true);
  }

  public setTimeOfDay(tod: 'morning' | 'noon' | 'golden' | 'evening'): void {
    this.timeOfDay = tod;
    if (tod === 'morning') {
      this.scene.background = new THREE.Color(0xcde6f5);
      (this.scene.fog as THREE.FogExp2).color.setHex(0xd5e8f0);
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 2.05;
      this.sunLight.position.set(68, 92, 54);
      this.hemiLight.intensity = 0.92;
    } else if (tod === 'noon') {
      this.scene.background = new THREE.Color(0xaad8f7);
      (this.scene.fog as THREE.FogExp2).color.setHex(0xc4e2f7);
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 2.3;
      this.sunLight.position.set(22, 128, 30);
      this.hemiLight.intensity = 1.05;
    } else if (tod === 'golden') {
      this.scene.background = new THREE.Color(0xf5cfa0);
      (this.scene.fog as THREE.FogExp2).color.setHex(0xf2cfa2);
      this.sunLight.color.setHex(0xffb56b);
      this.sunLight.intensity = 2.15;
      this.sunLight.position.set(-96, 38, 60);
      this.hemiLight.intensity = 0.72;
    } else {
      this.scene.background = new THREE.Color(0x283552);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x283552);
      this.sunLight.color.setHex(0x9fb8eb);
      this.sunLight.intensity = 0.95;
      this.sunLight.position.set(-50, 56, -40);
      this.hemiLight.intensity = 0.55;
    }
    this.emitSnapshot(true);
  }

  public toggleVoice(): void {
    const next = !this.audio.isVoiceEnabled();
    this.audio.setVoiceEnabled(next);
    this.showToast(next ? 'Voice speech ON' : 'Voice speech MUTED', next ? 'ভয়েস চালু' : 'ভয়েস বন্ধ', 'info');
    this.emitSnapshot(true);
  }

  public toggleUiHidden(): void {
    this.uiHidden = !this.uiHidden;
    this.emitSnapshot(true);
  }

  public toggleEnSubtitle(): void {
    this.showEnSubtitle = !this.showEnSubtitle;
    this.emitSnapshot(true);
  }

  public triggerScamEvent(): void {
    this.npcSys.triggerScamChase();
    this.teleportTo(94, 18);
    this.showToast('Comedic queue chase triggered!', 'সরকারি অফিসে মজার ধাওয়া চলছে!', 'warn');
  }

  public teleportTo(x: number, z: number): void {
    if (this.mountedVehicle && this.mountedVehicle.kind === 'airplane') {
      this.dismount();
    }
    const y = groundHeightAt(x, z);
    this.playerPos.set(x, y, z);
    if (this.mountedVehicle) {
      this.mountedVehicle.group.position.set(x, y, z);
    }
    if (this.mountedAnimal) {
      this.mountedAnimal.group.position.set(x, y, z);
    }
    this.emitSnapshot(true);
  }

  private showToast(textEn: string, textBn: string, tone: 'info' | 'warn' | 'success'): void {
    this.toast = { textEn, textBn, tone, until: performance.now() + 4200 };
    this.emitSnapshot(true);
  }

  private updatePrompt(): void {
    if (this.mountedVehicle || this.mountedAnimal) {
      this.prompt = {
        labelEn: 'Exit / Dismount',
        labelBn: 'নেমে পড়ুন',
        keyHint: 'F',
        kind: this.mountedVehicle?.kind ?? this.mountedAnimal!.kind,
      };
      return;
    }
    const dPost = Math.hypot(this.playerPos.x - HOME_POST_POS.x, this.playerPos.z - HOME_POST_POS.z);
    if (dPost < 4.2 && (this.leadingAnimal || this.tiedAnimals.length > 0)) {
      this.prompt = {
        labelEn: this.leadingAnimal ? 'Tie Animal to Post (খুঁটি)' : 'Untie Animal from Post',
        labelBn: this.leadingAnimal ? 'খুঁটিতে বাঁধুন' : 'খুঁটি থেকে খুলুন',
        keyHint: 'E',
        kind: 'post',
      };
      return;
    }
    for (const cp of this.village.cropPlots) {
      if (Math.hypot(this.playerPos.x - cp.position.x, this.playerPos.z - cp.position.z) < 6.0) {
        this.prompt = {
          labelEn: `Harvest ${cp.labelEn}`,
          labelBn: `${cp.labelBn} সংগ্রহ করুন`,
          keyHint: 'E',
          kind: 'crop',
        };
        return;
      }
    }
    for (const a of this.animals) {
      if (!a.group.visible) continue;
      if (Math.hypot(this.playerPos.x - a.group.position.x, this.playerPos.z - a.group.position.z) < 4.0) {
        this.prompt = {
          labelEn: a.owned ? `Lead / Ride ${a.labelEn}` : `Bargain ${a.labelEn}`,
          labelBn: a.owned ? a.labelBn : `দরদাম: ${a.labelBn}`,
          keyHint: 'E / Tap',
          kind: a.kind,
        };
        return;
      }
    }
    for (const v of this.vehicles) {
      if (Math.hypot(this.playerPos.x - v.group.position.x, this.playerPos.z - v.group.position.z) < 4.2) {
        this.prompt = { labelEn: v.labelEn, labelBn: v.labelBn, keyHint: 'E / Tap', kind: v.kind };
        return;
      }
    }
    for (const n of this.npcSys.npcs) {
      if (Math.hypot(this.playerPos.x - n.rig.root.position.x, this.playerPos.z - n.rig.root.position.z) < 3.8) {
        this.prompt = {
          labelEn: `Talk to ${n.name}`,
          labelBn: `কথা বলুন (${n.name})`,
          keyHint: 'E / Tap',
          kind: n.interactKind,
        };
        return;
      }
    }
    for (const f of this.fishingScenes.fishermanNpcs) {
      if (Math.hypot(this.playerPos.x - f.rig.root.position.x, this.playerPos.z - f.rig.root.position.z) < 4.6) {
        this.prompt = {
          labelEn: `Talk to ${f.name}`,
          labelBn: `কথা বলুন (${f.name})`,
          keyHint: 'E / Tap',
          kind: 'npc',
        };
        return;
      }
    }
    for (const lm of this.railway.linesmanNpcs) {
      const wp = new THREE.Vector3();
      lm.hitbox.getWorldPosition(wp);
      if (Math.hypot(this.playerPos.x - wp.x, this.playerPos.z - wp.z) < 4.8) {
        this.prompt = {
          labelEn: `Talk to ${lm.name}`,
          labelBn: `কথা বলুন (${lm.name})`,
          keyHint: 'E / Tap',
          kind: 'npc',
        };
        return;
      }
    }
    for (const bag of this.village.toteBagMeshes) {
      if (bag === this.carryingTote) continue;
      if (Math.hypot(this.playerPos.x - bag.position.x, this.playerPos.z - bag.position.z) < 3.4) {
        this.prompt = {
          labelEn: 'Carry Bazaar Tote Bag',
          labelBn: 'বাজারের ব্যাগ নিন',
          keyHint: 'E / Tap',
          kind: 'tote',
        };
        return;
      }
    }
    this.prompt = null;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(0.06, this.clock.getDelta());
    const time = this.clock.getElapsedTime();
    this.savedTimeScale = time;

    // Input axes
    let fwd = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    if (Math.hypot(this.joyVec.x, this.joyVec.y) > 0.08) {
      strafe += this.joyVec.x;
      fwd -= this.joyVec.y;
    }
    const inputLen = Math.hypot(fwd, strafe);
    if (inputLen > 1) {
      fwd /= inputLen;
      strafe /= inputLen;
    }

    const wantSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && inputLen > 0.1;
    let isSprinting = false;
    if (wantSprint && this.stamina > 2 && !this.mountedVehicle && !this.mountedAnimal) {
      isSprinting = true;
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 14 * dt);
    }

    if (this.emoteTimer > 0) {
      this.emoteTimer -= dt;
      if (this.emoteTimer <= 0 || inputLen > 0.25) {
        this.emote = 'none';
      }
    }
    if (this.talkingTimer > 0) {
      this.talkingTimer -= dt;
      if (this.talkingTimer <= 0) {
        this.talkingTimer = 0;
        if (this.dialogue || this.activeTalkNpcId) {
          this.closeDialogue();
        }
      }
    }

    let currentSpeed = 0;
    let mountedExtraDist = 0;
    let mountedExtraHeight = 0;
    let isFlying = false;

    if (this.mountedVehicle) {
      const v = this.mountedVehicle;
      if (v.kind === 'airplane') {
        isFlying = true;
        mountedExtraDist = 6.5;
        mountedExtraHeight = 1.6;
        if (v.propeller) v.propeller.rotation.z += dt * (18 + Math.abs(v.speed) * 1.1);
        const accel = fwd * 22;
        v.speed = THREE.MathUtils.clamp(v.speed + accel * dt, 0, v.maxSpeed);
        if (fwd === 0) v.speed = THREE.MathUtils.damp(v.speed, 12, 0.35, dt);
        v.yaw -= strafe * 1.15 * dt;
        const climb = (this.keys.has('Space') || this.keys.has('KeyQ') ? 1 : 0) - (this.keys.has('ControlLeft') || this.keys.has('ShiftLeft') ? 1 : 0);
        if (v.speed > 10 || v.altitude > 0.5) {
          v.altitude = THREE.MathUtils.clamp(v.altitude + climb * 11 * dt, 0, 95);
        }
        v.group.position.x += Math.sin(v.yaw) * v.speed * dt;
        v.group.position.z += Math.cos(v.yaw) * v.speed * dt;
        const gY = groundHeightAt(v.group.position.x, v.group.position.z);
        v.group.position.y = Math.max(gY, gY + v.altitude);
        v.group.rotation.y = v.yaw;
        v.group.rotation.z = THREE.MathUtils.lerp(v.group.rotation.z, strafe * 0.28, 0.12);
        v.group.rotation.x = THREE.MathUtils.lerp(v.group.rotation.x, -climb * 0.18, 0.12);
        this.playerPos.copy(v.group.position);
        this.playerYaw = v.yaw;
        currentSpeed = v.speed;
      } else {
        mountedExtraDist = v.kind === 'car' ? 3.5 : 1.5;
        mountedExtraHeight = v.kind === 'car' ? 1.1 : 0.6;
        const targetSpd = fwd * v.maxSpeed;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, 4.5, dt);
        if (Math.abs(v.speed) > 0.4) {
          v.yaw -= strafe * (v.speed > 0 ? 2.1 : -2.1) * dt;
        }
        const rawX = THREE.MathUtils.clamp(v.group.position.x + Math.sin(v.yaw) * v.speed * dt, -WORLD_HALF, WORLD_HALF);
        const rawZ = THREE.MathUtils.clamp(v.group.position.z + Math.cos(v.yaw) * v.speed * dt, -WORLD_HALF, WORLD_HALF);
        const colR = v.kind === 'car' ? 1.5 : v.kind === 'tiller' ? 1.1 : 0.78;
        const resolved = resolveCircleColliders(rawX, rawZ, colR, this.colliders);
        // STRICT RIVER EXCLUSION: vehicles (bicycles, motorcycles, cars, buses, trucks, tillers) cannot enter river water!
        const bank = resolveRiverExclusion(resolved.x, resolved.z, v.group.position.x, v.group.position.z, colR + 0.55);
        if (bank.blocked) v.speed *= 0.25;
        const nextY = groundHeightAt(bank.x, bank.z);
        v.group.position.set(bank.x, nextY, bank.z);
        v.group.rotation.y = v.yaw;
        v.wheels.forEach((w) => (w.rotation.x += v.speed * dt * 2.2));
        this.playerPos.copy(v.group.position);
        this.playerYaw = v.yaw;
        currentSpeed = Math.abs(v.speed);
      }
      this.playerRig.root.visible = this.camCtrl.mode !== 'first' && v.kind !== 'car' && v.kind !== 'airplane';
      if (this.playerRig.root.visible) {
        this._v1.copy(v.seatOffset).applyAxisAngle(THREE.Object3D.DEFAULT_UP, v.yaw);
        this.playerRig.root.position.copy(v.group.position).add(this._v1);
        this.playerRig.root.rotation.y = v.yaw;
      }
    } else if (this.mountedAnimal) {
      const a = this.mountedAnimal;
      mountedExtraDist = a.kind === 'elephant' ? 5.2 : 2.6;
      mountedExtraHeight = a.kind === 'elephant' ? 2.2 : 1.05;
      const moveSpeed = a.kind === 'horse' ? 14.5 : 8.5;
      const forwardX = -Math.sin(this.camCtrl.yaw);
      const forwardZ = -Math.cos(this.camCtrl.yaw);
      const rightX = Math.cos(this.camCtrl.yaw);
      const rightZ = -Math.sin(this.camCtrl.yaw);
      const mx = forwardX * fwd + rightX * strafe;
      const mz = forwardZ * fwd + rightZ * strafe;
      if (inputLen > 0.08) {
        const rawX = THREE.MathUtils.clamp(a.group.position.x + mx * moveSpeed * dt, -WORLD_HALF, WORLD_HALF);
        const rawZ = THREE.MathUtils.clamp(a.group.position.z + mz * moveSpeed * dt, -WORLD_HALF, WORLD_HALF);
        const resolved = resolveCircleColliders(rawX, rawZ, a.kind === 'elephant' ? 1.55 : 0.95, this.colliders);
        // STRICT RIVER EXCLUSION: ridden animals stay outside river water (cross ONLY via bridges)!
        const bank = resolveRiverExclusion(resolved.x, resolved.z, a.group.position.x, a.group.position.z, 0.95);
        const nextY = groundHeightAt(bank.x, bank.z);
        a.group.position.set(bank.x, nextY, bank.z);
        const targetYaw = Math.atan2(mx, mz);
        a.group.rotation.y = targetYaw;
        this.playerYaw = targetYaw;
        currentSpeed = moveSpeed * inputLen;
      }
      this.playerPos.copy(a.group.position);
      this.playerRig.root.visible = this.camCtrl.mode !== 'first';
      this.playerRig.root.position.set(a.group.position.x, a.group.position.y + (a.kind === 'elephant' ? 2.85 : 1.15), a.group.position.z);
      this.playerRig.root.rotation.y = a.group.rotation.y;
    } else {
      // On foot (Alamin)
      const moveSpeed = isSprinting ? 10.6 : 5.8;
      const forwardX = -Math.sin(this.camCtrl.yaw);
      const forwardZ = -Math.cos(this.camCtrl.yaw);
      const rightX = Math.cos(this.camCtrl.yaw);
      const rightZ = -Math.sin(this.camCtrl.yaw);
      const mx = forwardX * fwd + rightX * strafe;
      const mz = forwardZ * fwd + rightZ * strafe;

      if (inputLen > 0.08) {
        const rawX = THREE.MathUtils.clamp(this.playerPos.x + mx * moveSpeed * dt, -WORLD_HALF, WORLD_HALF);
        const rawZ = THREE.MathUtils.clamp(this.playerPos.z + mz * moveSpeed * dt, -WORLD_HALF, WORLD_HALF);
        const resolved = resolveCircleColliders(rawX, rawZ, 0.56, this.colliders);
        // STRICT RIVER EXCLUSION: player slides cleanly along riverbank outside the water (cross via bridges only!)
        const bank = resolveRiverExclusion(resolved.x, resolved.z, this.playerPos.x, this.playerPos.z, 0.6);
        const nx = bank.x;
        const nz = bank.z;

        // Driving License Office Queue Discipline: block cutting ahead of the 12 waiting citizens!
        const cuttingLicenseLine =
          !this.hasDrivingLicense &&
          Math.abs(nx - 86) < 1.8 &&
          nz < 52.8 &&
          nz > 49.0;

        // Cattle Haat Exit Gate Lock enforcement!
        const b = CATTLE_HAAT_BOUNDS;
        const crossingGateOut =
          this.playerPos.z >= b.gateZ &&
          nz < b.gateZ &&
          Math.abs(nx - b.gateX) < b.gateWidth * 0.6;

        if (cuttingLicenseLine) {
          if (time - this.lastQueueWarnTime > 2.2) {
            this.lastQueueWarnTime = time;
            this.showToast(
              'Please do not break the queue! Stand in line.',
              'সিরিয়াল ভাঙবেন না, লাইনে দাঁড়ান!',
              'warn'
            );
            this.audio.playWarn();
          }
        } else if (crossingGateOut && this.leadingAnimal && !this.leadingAnimal.receiptIssued) {
          this.showToast(
            'Gate Locked! Pay ৳200 receipt first to exit with your cow/goat.',
            'আগে রশিদ কাটুন, তারপর গরু নিয়ে বের হতে পারবেন।',
            'warn'
          );
          this.audio.playWarn();
        } else {
          this.playerPos.x = nx;
          this.playerPos.z = nz;
        }
        this.playerYaw = Math.atan2(mx, mz);
        currentSpeed = moveSpeed * inputLen;
        this.stepTimer -= dt;
        if (this.stepTimer <= 0 && this.isGrounded) {
          this.stepTimer = isSprinting ? 0.28 : 0.44;
          this.audio.playStep(isSprinting);
        }
      }

      const groundY = groundHeightAt(this.playerPos.x, this.playerPos.z);
      if (!this.isGrounded) {
        this.playerVelY -= 16.5 * dt;
        this.playerPos.y += this.playerVelY * dt;
        if (this.playerPos.y <= groundY) {
          this.playerPos.y = groundY;
          this.playerVelY = 0;
          this.isGrounded = true;
        }
      } else {
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, groundY, 16, dt);
      }

      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    // Animate player rig (including lip-sync jaw when dialogue active)
    this.playerRig.updateAnim(
      dt,
      time,
      this.mountedVehicle || this.mountedAnimal ? 0 : currentSpeed,
      this.emote,
      this.talkingTimer > 0,
      Boolean(this.mountedAnimal)
    );

    // Leading animal follows player smoothly with catenary rope tether
    if (this.leadingAnimal) {
      const a = this.leadingAnimal;
      const dx = this.playerPos.x - a.group.position.x;
      const dz = this.playerPos.z - a.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.8) {
        const mv = Math.min(dist - 2.6, 6.2 * dt);
        a.group.position.x += (dx / dist) * mv;
        a.group.position.z += (dz / dist) * mv;
        a.group.position.y = groundHeightAt(a.group.position.x, a.group.position.z);
        a.group.rotation.y = Math.atan2(dx, dz);
        a.update(dt, time, 4.5);
      } else {
        a.update(dt, time, 0);
      }
      // Update rope line
      this.ropeLine.visible = true;
      this._v1.set(this.playerPos.x, this.playerPos.y + 1.05, this.playerPos.z);
      a.group.updateMatrixWorld();
      this._v2.copy(a.neckAnchor).applyMatrix4(a.group.matrixWorld);
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const px = THREE.MathUtils.lerp(this._v1.x, this._v2.x, t);
        const py = THREE.MathUtils.lerp(this._v1.y, this._v2.y, t) - Math.sin(t * Math.PI) * 0.38;
        const pz = THREE.MathUtils.lerp(this._v1.z, this._v2.z, t);
        this.ropePositions[i * 3] = px;
        this.ropePositions[i * 3 + 1] = py;
        this.ropePositions[i * 3 + 2] = pz;
      }
      this.ropeLine.geometry.attributes.position.needsUpdate = true;
    } else {
      this.ropeLine.visible = false;
    }

    // Update all other animals
    for (const a of this.animals) {
      if (a === this.leadingAnimal) continue;
      const spd = a === this.mountedAnimal ? currentSpeed : 0;
      a.update(dt, time, spd);
    }

    // Working power tillers (4 active farm plot tillers emitting smoke & visibly churning dark wet mud furrows!)
    const stampFurrow = time - this.lastFurrowTime > 0.42;
    if (stampFurrow) this.lastFurrowTime = time;
    for (const v of this.vehicles) {
      if (v.kind === 'tiller') {
        const isWorking = v.isAi || Math.abs(v.speed) > 0.4;
        if (v.isAi && v !== this.mountedVehicle) {
          const minX = v.aiPlotMinX ?? -122;
          const maxX = v.aiPlotMaxX ?? -88;
          v.group.position.x += (v.aiDir ?? 1) * v.speed * dt;
          if (v.group.position.x > maxX) v.aiDir = -1;
          if (v.group.position.x < minX) v.aiDir = 1;
          v.group.rotation.y = (v.aiDir ?? 1) > 0 ? Math.PI / 2 : -Math.PI / 2;
          v.group.position.y = groundHeightAt(v.group.position.x, v.group.position.z);
          v.wheels.forEach((w) => (w.rotation.x += v.speed * dt * 2.2));
        }
        v.updateFx?.(dt, time, isWorking);
        if (stampFurrow && isWorking) {
          this.village.addTilledFurrow(v.group.position.x, v.group.position.z);
        }
      } else if (v.updateFx) {
        v.updateFx(dt, time, Math.abs(v.speed) > 0.5);
      }
    }

    // Receipt Clerk auto-approach when leading animal needs receipt
    const clerkTarget =
      this.leadingAnimal && !this.leadingAnimal.receiptIssued ? this.playerPos : null;
    this.npcSys.update(dt, time, clerkTarget);

    // Catching the fleeing মধ্যস্থকারী during comedic chase recovers your fee!
    const fleeing = this.npcSys.getFleeingBroker();
    if (fleeing) {
      const fPos = fleeing.rig.root.position;
      if (this.playerPos.distanceTo(fPos) < 2.8) {
        const refunded = this.brokerFeeTaken;
        this.npcSys.stopBrokerRun();
        this.money += refunded;
        this.brokerFeeTaken = 0;
        this.audio.playHarvest();
        this.showToast(
          `Caught the মধ্যস্থকারী! Recovered your ৳${refunded} safely!`,
          `মধ্যস্থকারীকে ধরে ফেলেছেন! ${refunded} টাকা ফেরত পেলেন!`,
          'success'
        );
      }
    }

    // Smooth face-to-player turn: whenever talking to ANY NPC, they smoothly rotate directly toward Alamin!
    if (this.activeTalkNpcId && this.dialogue) {
      let talkRoot: THREE.Object3D | null = null;
      const npc = this.npcSys.npcs.find((n) => n.id === this.activeTalkNpcId);
      if (npc) talkRoot = npc.rig.root;
      if (!talkRoot) {
        const fisher = this.fishingScenes.fishermanNpcs.find((f) => f.id === this.activeTalkNpcId);
        if (fisher) talkRoot = fisher.rig.root;
      }
      if (!talkRoot) {
        const lm = this.railway.linesmanNpcs.find((l) => l.id === this.activeTalkNpcId);
        if (lm && lm.hitbox.parent) talkRoot = lm.hitbox.parent;
      }
      if (talkRoot) {
        talkRoot.getWorldPosition(this._v2);
        const targetYaw = Math.atan2(this.playerPos.x - this._v2.x, this.playerPos.z - this._v2.z);
        const diff = Math.atan2(Math.sin(targetYaw - talkRoot.rotation.y), Math.cos(targetYaw - talkRoot.rotation.y));
        talkRoot.rotation.y += diff * Math.min(1, dt * 8.5);
      }
    }

    // Environment, Village, City, Bike Shop, Outer-Bank Life, Railway + Train, Football Match, Traffic & Birds updates
    const gateOpen = !this.leadingAnimal || this.leadingAnimal.receiptIssued;
    this.env.update(time);
    this.village.update(time, gateOpen);
    this.city.update(time);
    this.bikeShop.update(time);
    this.fishingScenes.update(dt, time, this.activeTalkNpcId);
    this.railway.update(dt, time, this.playerPos, () => this.audio.playTrainHorn(), this.activeTalkNpcId);
    this.footballMatch.update(dt, time);
    this.traffic.update(dt, time, (tx, tz) => this.railway.isCrossingClosedAt(tx, tz));
    this.birdSys.update(time);

    // Update camera smoothly
    this.camCtrl.update(this.camera, this.playerPos, this.playerYaw, dt, mountedExtraDist, mountedExtraHeight, isFlying);

    // Render frame
    this.renderer.render(this.scene, this.camera);

    // Throttled HUD snapshot
    const now = performance.now();
    if (now - this.lastSnapshotTime > 120) {
      this.updatePrompt();
      this.emitSnapshot(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private emitSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastSnapshotTime < 100) return;
    this.lastSnapshotTime = now;
    if (this.toast && now > this.toast.until) {
      this.toast = null;
    }
    const zone = getZoneAt(this.playerPos.x, this.playerPos.z);
    const speedKmh = this.mountedVehicle ? Math.round(Math.abs(this.mountedVehicle.speed) * 3.6) : 0;

    this.onSnapshot({
      zone,
      cameraMode: this.camCtrl.mode,
      quality: this.quality,
      emote: this.emote,
      stamina: this.stamina,
      isSprinting: (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && this.stamina > 2,
      money: this.money,
      voiceEnabled: this.audio.isVoiceEnabled(),
      uiHidden: this.uiHidden,
      showEnSubtitle: this.showEnSubtitle,
      timeOfDay: this.timeOfDay,
      playerX: this.playerPos.x,
      playerY: this.playerPos.y,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      mountedLabel: this.mountedVehicle?.labelEn ?? this.mountedAnimal?.labelEn ?? null,
      mountedKind:
        this.mountedVehicle?.kind ??
        (this.mountedAnimal?.kind === 'elephant'
          ? 'elephant'
          : this.mountedAnimal?.kind === 'horse'
          ? 'horse'
          : null),
      altitude: Math.round(this.mountedVehicle?.altitude ?? 0),
      speedKmh,
      leadingAnimalLabel: this.leadingAnimal?.labelEn ?? null,
      leadingNeedsReceipt: Boolean(this.leadingAnimal && !this.leadingAnimal.receiptIssued),
      receiptIssued: Boolean(this.leadingAnimal?.receiptIssued),
      tiedAnimalsCount: this.tiedAnimals.length,
      carryingTote: Boolean(this.carryingTote),
      harvestedCount: this.harvestedCount,
      prompt: this.prompt,
      dialogue: this.dialogue,
      activeReceipt: this.activeReceipt,
      toast: this.toast ? { textEn: this.toast.textEn, textBn: this.toast.textBn, tone: this.toast.tone } : null,
      scamActive: this.npcSys.isScamActive(),
      hasDrivingLicense: this.hasDrivingLicense,
      hasPostReceipt: this.hasPostReceipt,
      brokerChaseActive: this.npcSys.isBrokerChaseRunning(),
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    this.env.dispose();
    this.village.dispose();
    this.city.dispose();
    this.bikeShop.dispose();
    this.fishingScenes.dispose();
    this.railway.dispose();
    this.mats.dispose();
    this.tex.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
