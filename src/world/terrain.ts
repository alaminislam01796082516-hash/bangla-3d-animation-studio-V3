import { TeleportTarget, WorldSide, ZoneInfo } from '../types';
import { fbm2D } from '../utils/rng';

export const WATER_Y = -0.35;
export const WORLD_HALF = 175;
export const TERRAIN_EXTENT = 540;

export interface BridgeSpec {
  id: 'north' | 'south';
  nameEn: string;
  nameBn: string;
  z: number;
  width: number;
  deckY: number;
  westEdgeX: number;
  eastEdgeX: number;
  rampLen: number;
}

export function getRiverCenterX(z: number): number {
  return Math.sin(z * 0.022) * 14 + Math.cos(z * 0.011) * 5;
}

export function getRiverHalfWidth(z: number): number {
  return 12.5 + Math.sin(z * 0.036) * 2.2;
}

export function makeBridge(id: 'north' | 'south', z: number, nameEn: string, nameBn: string): BridgeSpec {
  const cx = getRiverCenterX(z);
  const hw = getRiverHalfWidth(z);
  return {
    id,
    nameEn,
    nameBn,
    z,
    width: 8.6,
    deckY: 2.55,
    westEdgeX: cx - hw - 3.5,
    eastEdgeX: cx + hw + 3.5,
    rampLen: 14,
  };
}

export const BRIDGES: BridgeSpec[] = [
  makeBridge('north', -44, 'North River Bridge', 'উত্তর নদীর সেতু'),
  makeBridge('south', 48, 'South River Bridge', 'দক্ষিণ নদীর সেতু'),
];

export function isOnBridgeXZ(x: number, z: number): BridgeSpec | null {
  for (const b of BRIDGES) {
    if (
      Math.abs(z - b.z) <= b.width * 0.5 + 0.6 &&
      x >= b.westEdgeX - b.rampLen &&
      x <= b.eastEdgeX + b.rampLen
    ) {
      return b;
    }
  }
  return null;
}

export function getBridgeSurfaceY(x: number, z: number): number | null {
  for (const b of BRIDGES) {
    if (Math.abs(z - b.z) <= b.width * 0.5 + 0.45) {
      if (x >= b.westEdgeX && x <= b.eastEdgeX) {
        // Gentle crown arch across span
        const t = (x - b.westEdgeX) / (b.eastEdgeX - b.westEdgeX);
        return b.deckY + Math.sin(t * Math.PI) * 0.48;
      }
      if (x >= b.westEdgeX - b.rampLen && x < b.westEdgeX) {
        const t = (x - (b.westEdgeX - b.rampLen)) / b.rampLen;
        const smooth = t * t * (3 - 2 * t);
        return smooth * b.deckY;
      }
      if (x > b.eastEdgeX && x <= b.eastEdgeX + b.rampLen) {
        const t = 1 - (x - b.eastEdgeX) / b.rampLen;
        const smooth = t * t * (3 - 2 * t);
        return smooth * b.deckY;
      }
    }
  }
  return null;
}

export function isInRiverWater(x: number, z: number, margin = 0.35): boolean {
  if (isOnBridgeXZ(x, z)) return false;
  const cx = getRiverCenterX(z);
  const hw = getRiverHalfWidth(z);
  return Math.abs(x - cx) < hw + margin;
}

/**
 * Slides an attempted XZ position cleanly onto the outer dry riverbank when
 * an entity tries to step or drive into the winding river (outside bridges).
 */
export function resolveRiverExclusion(
  nx: number,
  nz: number,
  prevX: number,
  prevZ: number,
  margin = 0.55
): { x: number; z: number; blocked: boolean } {
  if (!isInRiverWater(nx, nz, margin)) {
    return { x: nx, z: nz, blocked: false };
  }
  // Allow sliding along the bank at the safe X side matching the previous position
  const cx = getRiverCenterX(nz);
  const hw = getRiverHalfWidth(nz);
  const side = prevX < cx ? -1 : 1;
  const safeX = cx + side * (hw + margin + 0.08);
  if (!isInRiverWater(safeX, nz, margin * 0.8)) {
    return { x: safeX, z: nz, blocked: true };
  }
  return { x: prevX, z: prevZ, blocked: true };
}

/**
 * Pure ground height (excluding bridges).
 * Flat inside village/city building pads so structures sit flush with zero floating.
 */
export function terrainHeightAt(x: number, z: number): number {
  const cx = getRiverCenterX(z);
  const hw = getRiverHalfWidth(z);
  const distRiver = Math.abs(x - cx);

  if (distRiver < hw + 5.5) {
    if (distRiver < hw - 1.5) {
      const t = distRiver / (hw - 1.5);
      return -2.4 + t * t * 1.65;
    }
    const bankT = (distRiver - (hw - 1.5)) / 7.0;
    const smooth = Math.max(0, Math.min(1, bankT));
    return -0.75 + (smooth * smooth * (3 - 2 * smooth)) * 0.75;
  }

  // Keep playable village & city interior mostly flat and peaceful
  const distCenter = Math.hypot(x, z);
  const hillMask = Math.max(0, Math.min(1, (distCenter - 155) / 55));
  const rolling = (fbm2D(x * 0.014 + 3.1, z * 0.014 - 1.7, 3) - 0.35) * 14;
  return hillMask * hillMask * Math.max(0, rolling);
}

/**
 * Ground height including bridge deck & ramps for walkable surfaces.
 */
export function groundHeightAt(x: number, z: number): number {
  const bridgeY = getBridgeSurfaceY(x, z);
  if (bridgeY !== null) return bridgeY;
  return terrainHeightAt(x, z);
}

export function getSideAt(x: number, z: number): WorldSide {
  const cx = getRiverCenterX(z);
  const hw = getRiverHalfWidth(z);
  if (Math.abs(x - cx) < hw) return 'river';
  return x < cx ? 'village' : 'city';
}

export const ZONES: ZoneInfo[] = [
  { id: 'home', nameEn: "Alamin's Home", nameBn: 'আলামিনের বাড়ি', side: 'village', x: -56, z: 14, radius: 18 },
  { id: 'tea_stall', nameEn: 'Tea Stall & Crossroads', nameBn: 'চায়ের দোকান ও বটতলা', side: 'village', x: -40, z: -10, radius: 16 },
  { id: 'parota_hotel', nameEn: 'Parota Hotel', nameBn: 'পরোটা হোটেল', side: 'village', x: -52, z: -28, radius: 14 },
  { id: 'kacha_bazaar', nameEn: 'Kacha Bazaar', nameBn: 'কাঁচা বাজার', side: 'village', x: -66, z: -16, radius: 16 },
  { id: 'mosque', nameEn: 'Village Mosque', nameBn: 'জামে মসজিদ', side: 'village', x: -96, z: -12, radius: 18 },
  { id: 'madrasa', nameEn: 'Madrasa', nameBn: 'মাদ্রাসা', side: 'village', x: -92, z: -42, radius: 18 },
  { id: 'football', nameEn: 'Football Field', nameBn: 'খেলার মাঠ', side: 'village', x: -114, z: 24, radius: 24 },
  { id: 'crops', nameEn: 'Crop Plots & Farm', nameBn: 'ফসলি জমি', side: 'village', x: -98, z: 62, radius: 24 },
  { id: 'cattle_haat', nameEn: 'Cattle Haat', nameBn: 'গরুর হাট', side: 'village', x: -64, z: 74, radius: 24 },
  { id: 'goat_market', nameEn: 'Goat Market', nameBn: 'ছাগলের হাট', side: 'village', x: -38, z: 78, radius: 15 },
  { id: 'bicycle_market', nameEn: 'Bicycle Market', nameBn: 'সাইকেল মার্কেট', side: 'village', x: -36, z: 44, radius: 13 },
  { id: 'motorcycle_bazaar', nameEn: 'Motorcycle Bazaar', nameBn: 'মোটরসাইকেল বাজার', side: 'village', x: -50, z: 44, radius: 14 },
  { id: 'village_square', nameEn: 'Bangla Village', nameBn: 'সবুজ গ্রাম', side: 'village', x: -75, z: 10, radius: 999 },
  { id: 'river_north', nameEn: 'North River Bridge', nameBn: 'উত্তর নদীর সেতু', side: 'river', x: getRiverCenterX(-44), z: -44, radius: 18 },
  { id: 'river_south', nameEn: 'South River Bridge', nameBn: 'দক্ষিণ নদীর সেতু', side: 'river', x: getRiverCenterX(48), z: 48, radius: 18 },
  { id: 'oxy_tower', nameEn: 'Oxy Office Tower', nameBn: 'অক্সি অফিস ব্লক', side: 'city', x: 58, z: -12, radius: 18 },
  { id: 'mall', nameEn: 'City Shopping Mall', nameBn: 'শপিং মল', side: 'city', x: 64, z: -52, radius: 18 },
  { id: 'hospital', nameEn: 'Metro Hospital', nameBn: 'মেট্রো হাসপাতাল', side: 'city', x: 62, z: 44, radius: 20 },
  { id: 'govt_office', nameEn: 'Civic Govt Office', nameBn: 'সরকারি অফিস', side: 'city', x: 104, z: -8, radius: 20 },
  { id: 'university', nameEn: 'City University', nameBn: 'বিশ্ববিদ্যালয়', side: 'city', x: 102, z: -62, radius: 22 },
  { id: 'stadium', nameEn: 'City Stadium', nameBn: 'স্টেডিয়াম', side: 'city', x: 114, z: 68, radius: 28 },
  { id: 'bicycle_shop', nameEn: 'Bicycle Repair Shop', nameBn: 'সাইকেল মেরামতের দোকান', side: 'village', x: -36, z: 31, radius: 11 },
  { id: 'post_office', nameEn: 'Post Office', nameBn: 'পোস্ট অফিস', side: 'city', x: 104, z: 38, radius: 14 },
  { id: 'license_office', nameEn: 'Driving License Office', nameBn: 'ড্রাইভিং লাইসেন্স অফিস', side: 'city', x: 86, z: 46, radius: 14 },
  { id: 'village_station', nameEn: 'Village Station', nameBn: 'গ্রাম রেলস্টেশন', side: 'village', x: -76, z: -90, radius: 18 },
  { id: 'city_station', nameEn: 'City Station', nameBn: 'শহর রেলস্টেশন', side: 'city', x: 76, z: -90, radius: 18 },
  { id: 'city_avenue', nameEn: 'Modern Real-Estate City', nameBn: 'আধুনিক শহর', side: 'city', x: 85, z: 10, radius: 999 },
];

export function getZoneAt(x: number, z: number): ZoneInfo {
  const bridge = isOnBridgeXZ(x, z);
  if (bridge) {
    return ZONES.find((zn) => zn.id === (bridge.id === 'north' ? 'river_north' : 'river_south'))!;
  }
  let best: ZoneInfo | null = null;
  let bestDist = Infinity;
  for (const zn of ZONES) {
    if (zn.radius > 100) continue;
    const d = Math.hypot(x - zn.x, z - zn.z);
    if (d <= zn.radius && d < bestDist) {
      best = zn;
      bestDist = d;
    }
  }
  if (best) return best;
  const side = getSideAt(x, z);
  if (side === 'city') return ZONES.find((zn) => zn.id === 'city_avenue')!;
  return ZONES.find((zn) => zn.id === 'village_square')!;
}

export const TELEPORT_TARGETS: TeleportTarget[] = [
  { id: 'home', nameEn: 'Home', nameBn: 'বাড়ি', x: -50, z: 22, side: 'village' },
  { id: 'tea_stall', nameEn: 'Tea Stall', nameBn: 'চায়ের দোকান', x: -42, z: -6, side: 'village' },
  { id: 'cattle_haat', nameEn: 'Cattle Haat', nameBn: 'গরুর হাট', x: -64, z: 58, side: 'village' },
  { id: 'kacha_bazaar', nameEn: 'Kacha Bazaar', nameBn: 'কাঁচা বাজার', x: -60, z: -12, side: 'village' },
  { id: 'bicycle_shop', nameEn: 'Bike Repair', nameBn: 'সাইকেল দোকান', x: -36, z: 37, side: 'village' },
  { id: 'crops', nameEn: 'Crop Plots', nameBn: 'ফসলি জমি', x: -92, z: 54, side: 'village' },
  { id: 'mosque', nameEn: 'Mosque', nameBn: 'মসজিদ', x: -84, z: -12, side: 'village' },
  { id: 'madrasa', nameEn: 'Madrasa', nameBn: 'মাদ্রাসা', x: -92, z: -31, side: 'village' },
  { id: 'river_north', nameEn: 'North Bridge', nameBn: 'উত্তর সেতু', x: getRiverCenterX(-44), z: -44, side: 'river' },
  { id: 'oxy_tower', nameEn: 'Oxy Tower', nameBn: 'অক্সি টাওয়ার', x: 46, z: -12, side: 'city' },
  { id: 'hospital', nameEn: 'Hospital', nameBn: 'হাসপাতাল', x: 50, z: 44, side: 'city' },
  { id: 'govt_office', nameEn: 'Govt Office', nameBn: 'সরকারি অফিস', x: 88, z: -8, side: 'city' },
  { id: 'license_office', nameEn: 'License Office', nameBn: 'লাইসেন্স অফিস', x: 86, z: 56, side: 'city' },
  { id: 'post_office', nameEn: 'Post Office', nameBn: 'পোস্ট অফিস', x: 104, z: 46, side: 'city' },
  { id: 'stadium', nameEn: 'Stadium', nameBn: 'স্টেডিয়াম', x: 90, z: 68, side: 'city' },
  { id: 'university', nameEn: 'University', nameBn: 'বিশ্ববিদ্যালয়', x: 88, z: -56, side: 'city' },
  { id: 'village_station', nameEn: 'Village Rail', nameBn: 'গ্রাম রেলস্টেশন', x: -76, z: -88, side: 'village' },
  { id: 'city_station', nameEn: 'City Rail', nameBn: 'শহর রেলস্টেশন', x: 76, z: -88, side: 'city' },
];

export const CATTLE_HAAT_BOUNDS = {
  minX: -82,
  maxX: -46,
  minZ: 56,
  maxZ: 92,
  gateX: -64,
  gateZ: 56,
  gateWidth: 7.5,
  clerkX: -56,
  clerkZ: 59,
};

export const HOME_POST_POS = { x: -48.5, z: 20.5 };
export const HOME_DOOR_POS = { x: -56, z: 18.2 };
