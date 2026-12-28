export type CameraMode = 'third' | 'first' | 'orbit';

export type QualityPreset = 'low' | 'balanced' | 'high';

export type EmoteType = 'none' | 'dance' | 'cry' | 'laugh';

export type WorldSide = 'village' | 'city' | 'river';

export type ZoneId =
  | 'home'
  | 'village_square'
  | 'crops'
  | 'mosque'
  | 'madrasa'
  | 'football'
  | 'tea_stall'
  | 'kacha_bazaar'
  | 'parota_hotel'
  | 'cattle_haat'
  | 'goat_market'
  | 'bicycle_market'
  | 'motorcycle_bazaar'
  | 'river_north'
  | 'river_south'
  | 'city_avenue'
  | 'oxy_tower'
  | 'mall'
  | 'hospital'
  | 'stadium'
  | 'university'
  | 'govt_office'
  | 'village_station'
  | 'city_station'
  | 'bicycle_shop'
  | 'post_office'
  | 'license_office';

export interface ZoneInfo {
  id: ZoneId;
  nameEn: string;
  nameBn: string;
  side: WorldSide;
  x: number;
  z: number;
  radius: number;
}

export type InteractableKind =
  | 'cow'
  | 'goat'
  | 'bicycle'
  | 'motorcycle'
  | 'car'
  | 'airplane'
  | 'tiller'
  | 'horse'
  | 'elephant'
  | 'npc'
  | 'clerk'
  | 'escort'
  | 'crop'
  | 'tote'
  | 'post'
  | 'gate'
  | 'home_door'
  | 'broker'
  | 'license_counter'
  | 'post_counter'
  | 'mechanic';

export interface DialogueState {
  active: boolean;
  speakerName: string;
  speakerRole: string;
  greetingEn: string;
  greetingBn: string;
  replyEn: string;
  replyBn: string;
  targetId: string;
  targetKind: InteractableKind;
  askingPrice: number;
  offerPrice: number;
  minPrice: number;
  bargainStatus: 'idle' | 'counter' | 'accepted' | 'rejected' | 'escort_offer' | 'scam_event' | 'receipt_pending' | 'info' | 'broker_offer' | 'queue_blocked';
  canBargain: boolean;
  hasAgent: boolean;
}

export interface ReceiptData {
  id: string;
  itemLabel: string;
  animalKind: 'cow' | 'goat';
  price: number;
  fee: number;
  buyer: string;
  timestamp: string;
  clerkName: string;
}

export interface PromptHint {
  labelEn: string;
  labelBn: string;
  keyHint: string;
  kind: InteractableKind;
}

export interface TeleportTarget {
  id: ZoneId;
  nameEn: string;
  nameBn: string;
  x: number;
  z: number;
  side: WorldSide;
}

export interface HudSnapshot {
  zone: ZoneInfo;
  cameraMode: CameraMode;
  quality: QualityPreset;
  emote: EmoteType;
  stamina: number; // 0..100
  isSprinting: boolean;
  money: number;
  voiceEnabled: boolean;
  uiHidden: boolean;
  showEnSubtitle: boolean;
  timeOfDay: 'morning' | 'noon' | 'golden' | 'evening';
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  mountedLabel: string | null;
  mountedKind: 'car' | 'airplane' | 'tiller' | 'bicycle' | 'motorcycle' | 'horse' | 'elephant' | null;
  altitude: number;
  speedKmh: number;
  leadingAnimalLabel: string | null;
  leadingNeedsReceipt: boolean;
  receiptIssued: boolean;
  tiedAnimalsCount: number;
  carryingTote: boolean;
  harvestedCount: number;
  prompt: PromptHint | null;
  dialogue: DialogueState | null;
  activeReceipt: ReceiptData | null;
  toast: { textEn: string; textBn: string; tone: 'info' | 'warn' | 'success' } | null;
  scamActive: boolean;
  hasDrivingLicense: boolean;
  hasPostReceipt: boolean;
  brokerChaseActive: boolean;
}

export interface QualityConfig {
  pixelRatioCap: number;
  shadows: boolean;
  shadowMapSize: number;
  cowCount: number;
  birdCount: number;
  treeDensity: number;
  grassDensity: number;
  farClip: number;
}

export const QUALITY_CONFIGS: Record<QualityPreset, QualityConfig> = {
  low: {
    pixelRatioCap: 1.0,
    shadows: false,
    shadowMapSize: 512,
    cowCount: 28,
    birdCount: 10,
    treeDensity: 0.55,
    grassDensity: 0.4,
    farClip: 320,
  },
  balanced: {
    pixelRatioCap: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    cowCount: 42,
    birdCount: 16,
    treeDensity: 0.8,
    grassDensity: 0.75,
    farClip: 420,
  },
  high: {
    pixelRatioCap: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    cowCount: 50,
    birdCount: 22,
    treeDensity: 1.0,
    grassDensity: 1.0,
    farClip: 520,
  },
};
