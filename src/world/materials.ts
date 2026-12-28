import * as THREE from 'three';
import { TextureLibrary } from '../utils/textures';

export interface MaterialPalette {
  skinWarm: THREE.MeshStandardMaterial;
  skinDark: THREE.MeshStandardMaterial;
  skinLight: THREE.MeshStandardMaterial;
  hairCard: THREE.MeshStandardMaterial;
  lungiA: THREE.MeshStandardMaterial;
  lungiB: THREE.MeshStandardMaterial;
  saree: THREE.MeshStandardMaterial;
  gamcha: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  mudWall: THREE.MeshStandardMaterial;
  plasterCream: THREE.MeshStandardMaterial;
  plasterWhite: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  tinRoof: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  mudRoad: THREE.MeshStandardMaterial;
  crosswalk: THREE.MeshStandardMaterial;
  mosqueGreen: THREE.MeshPhysicalMaterial;
  brassGold: THREE.MeshStandardMaterial;
  glassBlue: THREE.MeshPhysicalMaterial;
  glassTeal: THREE.MeshPhysicalMaterial;
  glassWarm: THREE.MeshPhysicalMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  redPaint: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  leafGreen: THREE.MeshStandardMaterial;
  leafDark: THREE.MeshStandardMaterial;
  trunkBrown: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialPalette(tex: TextureLibrary): MaterialPalette {
  const mats: THREE.Material[] = [];
  const t = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  return {
    skinWarm: t(new THREE.MeshStandardMaterial({ color: 0xb97d56, roughness: 0.72, metalness: 0.02 })),
    skinDark: t(new THREE.MeshStandardMaterial({ color: 0x8e5938, roughness: 0.75, metalness: 0.02 })),
    skinLight: t(new THREE.MeshStandardMaterial({ color: 0xd19b74, roughness: 0.7, metalness: 0.02 })),
    hairCard: t(
      new THREE.MeshStandardMaterial({
        map: tex.hairCard,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.85,
        metalness: 0.04,
      })
    ),
    lungiA: t(new THREE.MeshStandardMaterial({ map: tex.lungiCheckA, roughness: 0.9, metalness: 0.0 })),
    lungiB: t(new THREE.MeshStandardMaterial({ map: tex.lungiCheckB, roughness: 0.9, metalness: 0.0 })),
    saree: t(new THREE.MeshStandardMaterial({ map: tex.sareePattern, roughness: 0.8, metalness: 0.05 })),
    gamcha: t(new THREE.MeshStandardMaterial({ map: tex.gamchaPattern, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide })),
    bamboo: t(new THREE.MeshStandardMaterial({ color: 0xb59150, roughness: 0.78, metalness: 0.0 })),
    wood: t(new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.84, metalness: 0.02 })),
    mudWall: t(new THREE.MeshStandardMaterial({ color: 0xc29f74, roughness: 0.95, metalness: 0.0 })),
    plasterCream: t(new THREE.MeshStandardMaterial({ color: 0xe6dac3, roughness: 0.88, metalness: 0.0 })),
    plasterWhite: t(new THREE.MeshStandardMaterial({ color: 0xf1f3f0, roughness: 0.82, metalness: 0.02 })),
    brick: t(new THREE.MeshStandardMaterial({ map: tex.brickWall, roughness: 0.88, metalness: 0.0 })),
    tinRoof: t(new THREE.MeshStandardMaterial({ map: tex.corrugatedTin, roughness: 0.42, metalness: 0.65 })),
    concrete: t(new THREE.MeshStandardMaterial({ color: 0xadb2b5, roughness: 0.86, metalness: 0.04 })),
    asphalt: t(new THREE.MeshStandardMaterial({ map: tex.asphaltRoad, roughness: 0.88, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1 })),
    mudRoad: t(new THREE.MeshStandardMaterial({ map: tex.mudRoad, roughness: 0.9, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1 })),
    crosswalk: t(new THREE.MeshStandardMaterial({ map: tex.crosswalk, roughness: 0.84, polygonOffset: true, polygonOffsetFactor: -2 })),
    mosqueGreen: t(new THREE.MeshPhysicalMaterial({ color: 0x168049, roughness: 0.34, metalness: 0.15, clearcoat: 0.55 })),
    brassGold: t(new THREE.MeshStandardMaterial({ color: 0xd9a738, roughness: 0.22, metalness: 0.92 })),
    glassBlue: t(new THREE.MeshPhysicalMaterial({ map: tex.glassFacadeBlue, roughness: 0.16, metalness: 0.62, clearcoat: 0.9, clearcoatRoughness: 0.12 })),
    glassTeal: t(new THREE.MeshPhysicalMaterial({ map: tex.glassFacadeTeal, roughness: 0.16, metalness: 0.58, clearcoat: 0.9, clearcoatRoughness: 0.12 })),
    glassWarm: t(new THREE.MeshPhysicalMaterial({ map: tex.glassFacadeWarm, roughness: 0.18, metalness: 0.55, clearcoat: 0.85 })),
    darkSteel: t(new THREE.MeshStandardMaterial({ color: 0x262d35, roughness: 0.38, metalness: 0.78 })),
    chrome: t(new THREE.MeshStandardMaterial({ color: 0xdbe2e8, roughness: 0.14, metalness: 0.95 })),
    redPaint: t(new THREE.MeshStandardMaterial({ color: 0xc22f2a, roughness: 0.36, metalness: 0.28 })),
    contactShadow: t(new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, depthWrite: false, opacity: 0.42 })),
    ropeMat: t(new THREE.MeshStandardMaterial({ color: 0xb78b56, roughness: 0.94, metalness: 0.0 })),
    leafGreen: t(new THREE.MeshStandardMaterial({ color: 0x3b7a2f, roughness: 0.78, metalness: 0.0 })),
    leafDark: t(new THREE.MeshStandardMaterial({ color: 0x285a24, roughness: 0.82, metalness: 0.0 })),
    trunkBrown: t(new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.94, metalness: 0.0 })),
    dispose: () => {
      mats.forEach((m) => m.dispose());
    },
  };
}
