import * as THREE from 'three';
import { SeededRng } from '../utils/rng';
import { TextureLibrary } from '../utils/textures';
import { MaterialPalette } from '../world/materials';

export interface AnimalEntity {
  id: string;
  kind: 'cow' | 'goat' | 'horse' | 'elephant';
  labelEn: string;
  labelBn: string;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  neckAnchor: THREE.Vector3;
  price: number;
  sellerName: string;
  state: 'market' | 'leading' | 'tied' | 'wild';
  legs: THREE.Group[];
  tail: THREE.Object3D;
  head: THREE.Group;
  basePos: THREE.Vector3;
  phase: number;
  owned: boolean;
  receiptIssued: boolean;
  ownerId?: string;
  update: (dt: number, time: number, speed: number) => void;
}

export interface BirdEntity {
  group: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  center: THREE.Vector3;
  radius: number;
  height: number;
  speed: number;
  phase: number;
}

function makeCurvedHorn(side: -1 | 1, curveAmt: number, length: number, mat: THREE.Material): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 0.14 * length, 0.14 * length, 0.04),
    new THREE.Vector3(side * (0.2 + curveAmt) * length, 0.34 * length, 0.12),
    new THREE.Vector3(side * (0.1 + curveAmt * 0.4) * length, 0.46 * length, 0.2),
  ]);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.032, 6, false), mat);
}

export function createCow(
  id: string,
  coatTex: THREE.CanvasTexture | null,
  fallbackHex: number,
  mats: MaterialPalette,
  price: number,
  sellerName: string,
  x: number,
  z: number,
  scale = 1,
  variant = 0
): AnimalEntity {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);

  const coat = coatTex
    ? new THREE.MeshStandardMaterial({ map: coatTex, roughness: 0.84, metalness: 0.0 })
    : new THREE.MeshStandardMaterial({ color: fallbackHex, roughness: 0.86, metalness: 0.0 });
  const darkHoof = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.55, metalness: 0.1 });
  const hornMat = mats.plasterCream;
  const noseMat = new THREE.MeshStandardMaterial({ color: variant % 2 === 0 ? 0x3a2a24 : 0xd69d9d, roughness: 0.45 });

  // Ground contact shadow
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.55), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.025;
  g.add(sh);

  // Breathing ribcage/barrel group
  const ribGroup = new THREE.Group();
  ribGroup.position.set(0, 1.06, 0);
  g.add(ribGroup);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.49, 1.18, 8, 14), coat);
  body.rotation.x = Math.PI / 2;
  body.scale.set(0.95, 1.0, 1.09);
  body.castShadow = true;
  ribGroup.add(body);

  // Chest brisket fullness
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), coat);
  chest.scale.set(0.88, 0.96, 0.95);
  chest.position.set(0, -0.06, 0.58);
  ribGroup.add(chest);

  // Hindquarters muscular haunch
  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.44, 10, 10), coat);
  haunch.scale.set(0.92, 0.95, 0.9);
  haunch.position.set(0, 0.02, -0.58);
  ribGroup.add(haunch);

  // Zebu hump (varied height per cow)
  const humpScale = 0.72 + (variant % 3) * 0.25;
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), coat);
  hump.scale.set(0.76, humpScale * 1.15, 0.95);
  hump.position.set(0, 0.44, 0.46);
  ribGroup.add(hump);

  // Hanging dewlap folds beneath neck/chest
  const dewlap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.46), coat);
  dewlap.position.set(0, -0.28, 0.72);
  dewlap.rotation.x = -0.32;
  ribGroup.add(dewlap);

  // Udder
  const udder = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf4b6c2, roughness: 0.68 })
  );
  udder.position.set(0, -0.44, -0.38);
  ribGroup.add(udder);

  // Rope halter collar around neck
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 6, 14), mats.ropeMat);
  collar.position.set(0, 1.18, 0.84);
  collar.rotation.x = 0.35;
  g.add(collar);

  // Head & Neck
  const head = new THREE.Group();
  head.position.set(0, 1.24, 0.84);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.56, 10), coat);
  neck.rotation.x = Math.PI * 0.36;
  neck.position.set(0, 0.02, 0.14);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.54), coat);
  skull.position.set(0, 0.08, 0.38);
  skull.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.22, 0.24), noseMat);
  muzzle.position.set(0, -0.02, 0.68);
  // Nostrils & glossy eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 });
  const ears: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), eyeMat);
    eye.position.set(s * 0.19, 0.16, 0.48);
    head.add(eye);
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.07), coat);
    ear.position.set(s * 0.29, 0.17, 0.22);
    ear.rotation.z = s * -0.32;
    head.add(ear);
    ears.push(ear);
    const horn = makeCurvedHorn(s as -1 | 1, (variant % 3) * 0.1, 0.72 + (variant % 4) * 0.12, hornMat);
    horn.position.set(s * 0.12, 0.24, 0.24);
    head.add(horn);
  }
  head.add(neck, skull, muzzle);
  g.add(head);

  // 4 jointed legs with knees & dark hooves
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.29, 0.58], [0.29, 0.58], [-0.29, -0.58], [0.29, -0.58]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 0.9, lz);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.34, 5, 8), coat);
    upper.position.y = -0.22;
    upper.castShadow = true;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.088, 6, 6), coat);
    knee.position.y = -0.44;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.3, 4, 8), coat);
    lower.position.y = -0.62;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.11, 0.12, 8), darkHoof);
    hoof.position.y = -0.84;
    lg.add(upper, knee, lower, hoof);
    g.add(lg);
    legs.push(lg);
  }

  // Swishing tail with tuft
  const tail = new THREE.Group();
  tail.position.set(0, 1.18, -0.96);
  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.72, 5), coat);
  tShaft.position.y = -0.36;
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.22, 6), darkHoof);
  tuft.rotation.x = Math.PI;
  tuft.position.y = -0.74;
  tail.add(tShaft, tuft);
  g.add(tail);

  // Generous invisible raycast hitbox
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 2.1, 3.1),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.set(0, 1.05, 0.1);
  hitbox.userData = { interactKind: 'cow', id };
  g.add(hitbox);

  const phase = Math.random() * Math.PI * 2;
  let walkP = 0;

  return {
    id,
    kind: 'cow',
    labelEn: `Deshi Cow (৳${price.toLocaleString()})`,
    labelBn: `দেশি গরু (৳${price.toLocaleString()})`,
    group: g,
    hitbox,
    neckAnchor: new THREE.Vector3(0, 1.16, 0.94),
    price,
    sellerName,
    state: 'market',
    legs,
    tail,
    head,
    basePos: new THREE.Vector3(x, 0, z),
    phase,
    owned: false,
    receiptIssued: false,
    update: (dt, time, speed) => {
      // Gentle breathing expansion
      const breath = 1 + Math.sin(time * 2.2 + phase) * 0.028;
      ribGroup.scale.set(breath, 1 + (breath - 1) * 0.6, 1);

      // Swishing tail
      tail.rotation.z = Math.sin(time * 3.8 + phase) * 0.3;

      // Occasional ear flick
      const flick = Math.pow(Math.max(0, Math.sin(time * 1.1 + phase * 3)), 16) * 0.45;
      ears[0].rotation.z = 0.32 + flick;
      ears[1].rotation.z = -0.32 - flick * 0.6;

      // Head grazing/looking bob
      head.rotation.x = Math.sin(time * 0.85 + phase) * 0.08 + 0.06;
      head.rotation.y = Math.sin(time * 0.42 + phase * 1.7) * 0.12;

      if (speed > 0.2) {
        walkP += dt * speed * 2.2;
        legs[0].rotation.x = Math.sin(walkP) * 0.45;
        legs[3].rotation.x = Math.sin(walkP) * 0.45;
        legs[1].rotation.x = -Math.sin(walkP) * 0.45;
        legs[2].rotation.x = -Math.sin(walkP) * 0.45;
      } else {
        legs.forEach((l) => (l.rotation.x = THREE.MathUtils.lerp(l.rotation.x, 0, 0.14)));
      }
    },
  };
}

export function createGoat(
  id: string,
  colorHex: number,
  mats: MaterialPalette,
  price: number,
  sellerName: string,
  x: number,
  z: number
): AnimalEntity {
  const goat = createCow(id, null, colorHex, mats, price, sellerName, x, z, 0.54, 1);
  goat.kind = 'goat';
  goat.labelEn = `Black Bengal Goat (৳${price.toLocaleString()})`;
  goat.labelBn = `খাসি ছাগল (৳${price.toLocaleString()})`;
  goat.hitbox.userData = { interactKind: 'goat', id };
  goat.hitbox.scale.set(1.4, 1.4, 1.4);
  return goat;
}

export function createHorse(id: string, mats: MaterialPalette, x: number, z: number): AnimalEntity {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const coat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.78 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.92 });
  const saddleMat = mats.redPaint;

  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.025;
  g.add(sh);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.25, 6, 12), coat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 1.26, 0);
  body.castShadow = true;
  g.add(body);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.65), saddleMat);
  saddle.position.set(0, 1.66, 0);
  g.add(saddle);

  const head = new THREE.Group();
  head.position.set(0, 1.55, 0.78);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.95, 8), coat);
  neck.rotation.x = 0.55;
  neck.position.set(0, 0.28, 0.24);
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.18), maneMat);
  mane.rotation.x = 0.55;
  mane.position.set(0, 0.34, 0.14);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.62), coat);
  skull.rotation.x = 0.35;
  skull.position.set(0, 0.66, 0.62);
  head.add(neck, mane, skull);
  g.add(head);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.24, 0.62], [0.24, 0.62], [-0.24, -0.62], [0.24, -0.62]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 1.15, lz);
    const lMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.88, 4, 8), coat);
    lMesh.position.y = -0.52;
    lMesh.castShadow = true;
    lg.add(lMesh);
    g.add(lg);
    legs.push(lg);
  }

  // Lush multi-strand flowing 3D horse tail anchored at the croup
  const tailGrp = new THREE.Group();
  tailGrp.position.set(0, 1.48, -0.92);
  const strandOffsets: [number, number, number][] = [
    [0.0, 0.0, 0.0],
    [-0.055, -0.02, -0.03],
    [0.055, -0.02, -0.03],
    [-0.03, 0.02, -0.05],
    [0.03, 0.02, -0.05],
  ];
  strandOffsets.forEach(([ox, oy, oz], i) => {
    const spread = ox * 2.4;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ox, oy, oz),
      new THREE.Vector3(ox + spread * 0.4, oy - 0.22, oz - 0.19),
      new THREE.Vector3(ox + spread * 0.7, oy - 0.56, oz - 0.27 - (i % 2) * 0.05),
      new THREE.Vector3(ox + spread * 0.9, oy - 0.88, oz - 0.21),
    ]);
    const strand = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 10, i === 0 ? 0.068 : 0.044, 6, false),
      maneMat
    );
    strand.castShadow = true;
    tailGrp.add(strand);
  });
  // Dock tuft cap for seamless transition from croup
  const tailDock = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), maneMat);
  tailDock.scale.set(0.95, 1.15, 1.1);
  tailGrp.add(tailDock);
  g.add(tailGrp);

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.3, 3.0), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 1.15;
  hitbox.userData = { interactKind: 'horse', id };
  g.add(hitbox);

  let walkP = 0;
  return {
    id,
    kind: 'horse',
    labelEn: 'Rideable Horse',
    labelBn: 'ঘোড়া (চড়ুন)',
    group: g,
    hitbox,
    neckAnchor: new THREE.Vector3(0, 1.5, 0.7),
    price: 0,
    sellerName: 'Stable',
    state: 'wild',
    legs,
    tail: tailGrp,
    head,
    basePos: new THREE.Vector3(x, 0, z),
    phase: 0,
    owned: true,
    receiptIssued: true,
    update: (dt, time, speed) => {
      // Natural flowing swish & slight lift when trotting/galloping
      const moveLift = Math.min(0.42, speed * 0.032);
      tailGrp.rotation.x = 0.14 + moveLift + Math.sin(time * 2.2) * 0.05;
      tailGrp.rotation.z = Math.sin(time * (speed > 0.5 ? 5.2 : 2.6)) * (speed > 0.5 ? 0.24 : 0.16);
      if (speed > 0.25) {
        walkP += dt * speed * 1.9;
        legs[0].rotation.x = Math.sin(walkP) * 0.62;
        legs[3].rotation.x = Math.sin(walkP) * 0.62;
        legs[1].rotation.x = -Math.sin(walkP) * 0.62;
        legs[2].rotation.x = -Math.sin(walkP) * 0.62;
        head.rotation.x = Math.sin(walkP * 2) * 0.08;
      } else {
        legs.forEach((l) => (l.rotation.x = THREE.MathUtils.lerp(l.rotation.x, 0, 0.15)));
      }
    },
  };
}

export function createElephant(id: string, mats: MaterialPalette, x: number, z: number): AnimalEntity {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const skin = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9 });
  const tuskMat = mats.plasterCream;

  const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.8), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.03;
  g.add(sh);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.12, 1.8, 8, 12), skin);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 2.25, 0);
  body.castShadow = true;
  g.add(body);

  const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 1.9), mats.redPaint);
  cloth.position.set(0, 3.32, 0);
  g.add(cloth);

  const head = new THREE.Group();
  head.position.set(0, 2.65, 1.55);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.86, 12, 10), skin);
  skull.castShadow = true;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.12, 1.9, 8), skin);
  trunk.position.set(0, -0.78, 0.68);
  trunk.rotation.x = -0.22;
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 10), skin);
    ear.rotation.x = Math.PI / 2;
    ear.scale.set(0.85, 1, 1.1);
    ear.position.set(s * 0.92, 0.1, -0.15);
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.95, 8), tuskMat);
    tusk.rotation.x = Math.PI * 0.62;
    tusk.position.set(s * 0.36, -0.35, 0.78);
    head.add(ear, tusk);
  }
  head.add(skull, trunk);
  g.add(head);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.68, 0.92], [0.68, 0.92], [-0.68, -0.92], [0.68, -0.92]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 1.85, lz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.85, 10), skin);
    leg.position.y = -0.92;
    leg.castShadow = true;
    lg.add(leg);
    g.add(lg);
    legs.push(lg);
  }

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 1.1, 6), skin);
  tail.position.set(0, 1.95, -1.9);
  tail.rotation.x = -0.2;
  g.add(tail);

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.0, 5.2), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 2.0;
  hitbox.userData = { interactKind: 'elephant', id };
  g.add(hitbox);

  let walkP = 0;
  return {
    id,
    kind: 'elephant',
    labelEn: 'Royal Elephant (Ride)',
    labelBn: 'হাতি (চড়ুন)',
    group: g,
    hitbox,
    neckAnchor: new THREE.Vector3(0, 3.0, 1.1),
    price: 0,
    sellerName: 'Royal Courtyard',
    state: 'wild',
    legs,
    tail,
    head,
    basePos: new THREE.Vector3(x, 0, z),
    phase: 0,
    owned: true,
    receiptIssued: true,
    update: (dt, time, speed) => {
      head.rotation.y = Math.sin(time * 0.7) * 0.08;
      if (speed > 0.15) {
        walkP += dt * speed * 1.15;
        legs[0].rotation.x = Math.sin(walkP) * 0.3;
        legs[3].rotation.x = Math.sin(walkP) * 0.3;
        legs[1].rotation.x = -Math.sin(walkP) * 0.3;
        legs[2].rotation.x = -Math.sin(walkP) * 0.3;
      } else {
        legs.forEach((l) => (l.rotation.x = THREE.MathUtils.lerp(l.rotation.x, 0, 0.12)));
      }
    },
  };
}

export function createCattleHaatHerd(mats: MaterialPalette, tex: TextureLibrary, count: number): AnimalEntity[] {
  const rng = new SeededRng(5001);
  const cows: AnimalEntity[] = [];
  const sellers = [
    'রহিম ব্যাপারী', 'করিম চাচা', 'সালমান খামার', 'জসিম ভাই', 'হাবিব গরু',
    'মিজান ব্যাপারী', 'আলী আকবর', 'নাসির ভাই', 'রফিক চাচা', 'শহিদুল খামারি',
  ];
  const actual = Math.min(48, Math.max(12, count));
  for (let i = 0; i < actual; i++) {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const x = -79 + col * 4.2 + rng.range(-0.4, 0.4);
    const z = 63.5 + row * 5.0 + rng.range(-0.4, 0.4);
    const coatTex = tex.cowCoats[i % tex.cowCoats.length];
    const price = 65000 + rng.int(0, 14) * 5000;
    const cow = createCow(
      `cow_${i}`,
      coatTex,
      0x8b4513,
      mats,
      price,
      sellers[i % sellers.length],
      x,
      z,
      rng.range(0.9, 1.12),
      i
    );
    cow.group.rotation.y = Math.PI + rng.range(-0.45, 0.45);
    cow.ownerId = `haat_owner_${Math.floor(i / 2)}`;
    cows.push(cow);
  }
  return cows;
}

export function createGoatMarketHerd(mats: MaterialPalette): AnimalEntity[] {
  const colors = [0x1c1917, 0x78716c, 0xf5f5f4, 0x78350f, 0x292524, 0xa8a29e, 0x57534e, 0xd6d3d1];
  const goats: AnimalEntity[] = [];
  for (let i = 0; i < 10; i++) {
    const x = -42 + (i % 5) * 2.5;
    const z = 73.5 + Math.floor(i / 5) * 5.2;
    const price = 14000 + (i % 5) * 2200;
    const goat = createGoat(`goat_${i}`, colors[i % colors.length], mats, price, 'মফিজ চাচা (ছাগলের মালিক)', x, z);
    goat.ownerId = `goat_owner_${i % 3}`;
    goats.push(goat);
  }
  return goats;
}

export function createFlyingBirds(count: number): { group: THREE.Group; birds: BirdEntity[]; update: (time: number) => void } {
  const group = new THREE.Group();
  const birds: BirdEntity[] = [];
  const rng = new SeededRng(8842);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });

  for (let i = 0; i < count; i++) {
    const b = new THREE.Group();
    const mat = i % 3 === 0 ? darkMat : bodyMat;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.36, 4, 8), mat);
    body.rotation.x = Math.PI / 2;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.z = 0.34;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.32), mat);
    tail.position.z = -0.34;
    b.add(body, beak, tail);

    const wingGeo = new THREE.BoxGeometry(0.68, 0.035, 0.28);
    wingGeo.translate(0.34, 0, 0);
    const wingR = new THREE.Group();
    wingR.add(new THREE.Mesh(wingGeo, mat));
    const wingL = new THREE.Group();
    const wl = new THREE.Mesh(wingGeo, mat);
    wl.scale.x = -1;
    wingL.add(wl);
    b.add(wingL, wingR);
    group.add(b);

    birds.push({
      group: b,
      wingL,
      wingR,
      center: new THREE.Vector3(rng.range(-90, 90), 0, rng.range(-70, 70)),
      radius: rng.range(18, 52),
      height: rng.range(16, 44),
      speed: rng.range(0.24, 0.52),
      phase: rng.range(0, Math.PI * 2),
    });
  }

  return {
    group,
    birds,
    update: (time: number) => {
      for (const bird of birds) {
        const a = time * bird.speed + bird.phase;
        const x = bird.center.x + Math.cos(a) * bird.radius;
        const z = bird.center.z + Math.sin(a) * bird.radius * 0.78;
        const y = bird.height + Math.sin(time * 0.9 + bird.phase) * 2.2;
        bird.group.position.set(x, y, z);
        const nx = bird.center.x + Math.cos(a + 0.05) * bird.radius;
        const nz = bird.center.z + Math.sin(a + 0.05) * bird.radius * 0.78;
        bird.group.lookAt(nx, y, nz);
        const glideCycle = Math.sin(time * 0.7 + bird.phase);
        const flap = glideCycle > -0.25 ? Math.sin(time * 10.5 + bird.phase * 2) * 0.65 : 0.1;
        bird.wingL.rotation.z = -flap;
        bird.wingR.rotation.z = flap;
      }
    },
  };
}
