import * as THREE from 'three';
import { MaterialPalette } from '../world/materials';
import { getRiverCenterX, getRiverHalfWidth, terrainHeightAt } from '../world/terrain';
import { AnimalEntity, createCow, createGoat } from './animals';
import { createHumanRig, HumanRig } from './humanoids';

export interface FishermanNpcRef {
  id: string;
  name: string;
  role: string;
  rig: HumanRig;
  hitbox: THREE.Mesh;
  replyEn: string;
  replyBn: string;
  baseZ: number;
  xOff: number;
  walkSpan: number;
  walkSpd: number;
  phase: number;
  walkTime: number;
  isPuller?: boolean;
  cart?: THREE.Group;
  wheels?: THREE.Object3D[];
  herdAnimal?: AnimalEntity;
}

export interface FishingScenesHandle {
  group: THREE.Group;
  fishermanNpcs: FishermanNpcRef[];
  update: (dt: number, time: number, talkingId?: string | null) => void;
  dispose: () => void;
}

/**
 * Living Dry Riverbed / Char Land Scenes (শুকনো চর জীবনযাত্রা):
 * ZERO water meshes, ZERO frozen fishing rods, and ZERO mid-air nets.
 * Instead features active walking villagers, wooden hand-cart pullers (ভ্যান/ঠেলাগাড়ি)
 * with rotating wheels, and herders walking beside grazing cows/goats along the dry char banks.
 * Every character remains fully clickable and talkable via generous raycast hitboxes.
 */
export function createFishingScenes(mats: MaterialPalette): FishingScenesHandle {
  const group = new THREE.Group();
  group.name = 'ActiveDryCharLife';
  const disposables: { dispose: () => void }[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const fishermanNpcs: FishermanNpcRef[] = [];

  const sackMat = trackM(new THREE.MeshStandardMaterial({ color: 0xc8ad7f, roughness: 0.96 }));
  const tireMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 }));
  const kashBundleMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf1ece1, roughness: 0.95 }));

  const wheelGeo = trackG(new THREE.TorusGeometry(0.36, 0.045, 6, 14));
  const spokeGeo = trackG(new THREE.CylinderGeometry(0.014, 0.014, 0.7, 4));
  const cartBedGeo = trackG(new THREE.BoxGeometry(1.18, 0.12, 1.9));
  const shaftGeo = trackG(new THREE.CylinderGeometry(0.03, 0.03, 1.45, 6));
  const sackGeo = trackG(new THREE.BoxGeometry(0.46, 0.34, 0.7));

  const buildHandCart = (withKash: boolean): { cart: THREE.Group; wheels: THREE.Object3D[] } => {
    const cart = new THREE.Group();
    const bed = new THREE.Mesh(cartBedGeo, mats.wood);
    bed.position.set(0, 0.44, 0);
    bed.castShadow = true;
    bed.receiveShadow = true;
    cart.add(bed);

    // Side rails
    for (const sx of [-0.55, 0.55]) {
      const rail = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.06, 0.28, 1.9)), mats.bamboo);
      rail.position.set(sx, 0.62, 0);
      cart.add(rail);
    }
    // Pull shafts extending forward (+Z toward puller)
    for (const sx of [-0.4, 0.4]) {
      const shaft = new THREE.Mesh(shaftGeo, mats.wood);
      shaft.rotation.x = Math.PI / 2 - 0.16;
      shaft.position.set(sx, 0.62, 1.55);
      cart.add(shaft);
    }
    const handleBar = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6)), mats.bamboo);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 0.75, 2.2);
    cart.add(handleBar);

    // Cargo: grain sacks or harvested kashphool bundles
    if (withKash) {
      const bundle = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.32, 0.36, 1.55, 8)), kashBundleMat);
      bundle.rotation.x = Math.PI / 2;
      bundle.position.set(0, 0.74, -0.05);
      bundle.castShadow = true;
      cart.add(bundle);
    } else {
      const s1 = new THREE.Mesh(sackGeo, sackMat);
      s1.position.set(-0.24, 0.67, -0.2);
      s1.castShadow = true;
      const s2 = new THREE.Mesh(sackGeo, sackMat);
      s2.position.set(0.24, 0.67, -0.15);
      s2.castShadow = true;
      const s3 = new THREE.Mesh(sackGeo, sackMat);
      s3.position.set(0, 0.98, -0.18);
      s3.rotation.y = 0.25;
      cart.add(s1, s2, s3);
    }

    // Two rotating spoked wheels
    const wheels: THREE.Object3D[] = [];
    for (const sx of [-0.66, 0.66]) {
      const wg = new THREE.Group();
      wg.position.set(sx, 0.38, 0);
      const rim = new THREE.Mesh(wheelGeo, tireMat);
      rim.rotation.y = Math.PI / 2;
      wg.add(rim);
      for (let k = 0; k < 4; k++) {
        const sp = new THREE.Mesh(spokeGeo, mats.wood);
        sp.rotation.x = (k / 4) * Math.PI;
        wg.add(sp);
      }
      cart.add(wg);
      wheels.push(wg);
    }

    return { cart, wheels };
  };

  // Scenic wooden nouka boats floating gently on the river water surface (no frozen people/nets/rods)
  const floatingBoats: { mesh: THREE.Group; phase: number }[] = [];
  const addFloatingBoat = (z: number, xOff: number, phase: number) => {
    const cx = getRiverCenterX(z);
    const bx = cx + xOff;
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.35, 0.48, 4.8)), mats.wood);
    hull.position.y = 0.22;
    hull.castShadow = true;
    const prow = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.75, 1.35, 4)), mats.wood);
    prow.rotation.x = Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    prow.position.set(0, 0.28, 2.8);
    const stern = prow.clone();
    stern.rotation.x = -Math.PI / 2;
    stern.position.set(0, 0.28, -2.8);
    boat.add(hull, prow, stern);
    boat.position.set(bx, -0.31, z);
    boat.rotation.y = phase * 0.2;
    group.add(boat);
    floatingBoats.push({ mesh: boat, phase });
  };
  addFloatingBoat(-4, -3.8, 0.5);
  addFloatingBoat(24, 3.6, 1.8);
  addFloatingBoat(64, -2.8, 3.1);

  const addCharNpc = (
    idx: number,
    baseZ: number,
    xOff: number,
    walkSpan: number,
    walkSpd: number,
    shirtColor: number,
    role: string,
    nameBn: string,
    replyEn: string,
    replyBn: string,
    opts?: { isPuller?: boolean; withKash?: boolean; herdKind?: 'cow' | 'goat'; hasGamcha?: boolean }
  ) => {
    const cx = getRiverCenterX(baseZ);
    const hw = getRiverHalfWidth(baseZ);
    // STRICT RIVER EXCLUSION: always stay on the OUTER dry green/sandy bank!
    const sideSign = xOff >= 0 ? 1 : -1;
    const bankOff = sideSign * (hw + 4.4 + (idx % 2) * 1.4);
    const fx = cx + bankOff;
    const fy = terrainHeightAt(fx, baseZ);

    const rig = createHumanRig(
      {
        outfit: opts?.isPuller ? 'shirt_lungi' : idx % 2 === 0 ? 'panjabi_lungi' : 'shirt_lungi',
        shirtColor,
        hasGamcha: opts?.hasGamcha ?? true,
        skinTone: idx % 2 === 0 ? 'dark' : 'warm',
        lungiVariant: idx % 2 === 0 ? 'a' : 'b',
      },
      mats
    );
    rig.root.position.set(fx, fy, baseZ);
    group.add(rig.root);

    let cart: THREE.Group | undefined;
    let wheels: THREE.Object3D[] | undefined;
    if (opts?.isPuller) {
      const built = buildHandCart(Boolean(opts.withKash));
      cart = built.cart;
      wheels = built.wheels;
      cart.position.set(fx, fy, baseZ - 2.5);
      group.add(cart);
    }

    let herdAnimal: AnimalEntity | undefined;
    if (opts?.herdKind === 'cow') {
      const cow = createCow(`char_cow_${idx}`, null, idx % 2 === 0 ? 0x78350f : 0xf5f5f4, mats, 0, nameBn, fx + 2.0, baseZ, 0.96, idx % 2);
      cow.group.position.set(fx + 2.0, fy, baseZ);
      group.add(cow.group);
      herdAnimal = cow;
    } else if (opts?.herdKind === 'goat') {
      const goat = createGoat(`char_goat_${idx}`, idx % 2 === 0 ? 0xf3f4f6 : 0x57534e, mats, 0, nameBn, fx - 1.6, baseZ);
      goat.group.position.set(fx - 1.6, fy, baseZ);
      group.add(goat.group);
      herdAnimal = goat;
    }

    const id = `char_npc_${idx}`;
    const hitbox = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(1.6, 2.4, 1.6)),
      trackM(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitbox.position.y = 1.15;
    hitbox.userData = { interactKind: 'npc', id };
    rig.root.add(hitbox);

    fishermanNpcs.push({
      id,
      name: nameBn,
      role,
      rig,
      hitbox,
      replyEn,
      replyBn,
      baseZ,
      xOff: bankOff,
      walkSpan,
      walkSpd,
      phase: idx * 0.9,
      walkTime: 0,
      isPuller: opts?.isPuller,
      cart,
      wheels,
      herdAnimal,
    });
  };

  // 3 active hand-cart pullers along the outer riverbanks (strictly outside water!)
  addCharNpc(
    0, -18, -3.5, 11, 1.55, 0x0284c7, 'ভ্যানচালক • Cart Puller', 'মালেক ভাই',
    'Hauling grain sacks along the peaceful riverbank road beside the teal water!',
    'নদীর পাড়ের শান্ত রাস্তা দিয়ে ঠেলাগাড়িতে বস্তা নিয়ে গ্রামের দিকে যাচ্ছি ভাই!',
    { isPuller: true, withKash: false }
  );
  addCharNpc(
    1, 14, 3.2, 12, 1.45, 0x16a34a, 'ভ্যানচালক • Cart Puller', 'করিম ভাই',
    'Collected fresh kashphool bundles from the riverbank reeds for the village weavers.',
    'নদীর পাড় থেকে কাশফুলের বোঝা নিয়ে যাচ্ছি ভাই।',
    { isPuller: true, withKash: true }
  );
  addCharNpc(
    2, -62, 1.5, 10, 1.6, 0xb45309, 'ভ্যানচালক • Cart Puller', 'নাসির ভাই',
    'Look at the rail bridge across the deep blue river! Such a calm view.',
    'নদীর ওপর রেল সেতুটা দারুণ লাগছে ভাই!',
    { isPuller: true, withKash: false }
  );

  // 3 active strolling villagers / travelers along the outer green riverbanks
  addCharNpc(
    3, -30, -7.8, 9, 1.85, 0x7c3aed, 'নদীর পাড়ের পথিক • Traveler', 'জব্বার ভাই',
    'Taking a peaceful walk among the swaying kashphool reeds along the outer riverbank!',
    'নদীর পাড়ে কাশফুলের মাঝে হাঁটতে খুব ভালো লাগছে ভাই!'
  );
  addCharNpc(
    4, 32, -7.5, 10, 1.75, 0xca8a04, 'নদীর পাড়ের পথিক • Traveler', 'রহমত চাচা',
    'The cool river breeze feels wonderful right here — cross safely over the bridges!',
    'নদীর শীতল বাতাসটা দারুণ লাগছে ভাই — ওপারে যেতে সেতু দিয়ে যান!'
  );
  addCharNpc(
    5, 58, 6.2, 9, 1.9, 0x1d4ed8, 'নদীর পাড়ের পথিক • Traveler', 'বশির ভাই',
    'Watching the wooden boats float peacefully on the deep teal river.',
    'নদীর বুকে শান্তভাবে ভেসে থাকা নৌকাগুলো দেখতে দারুণ লাগছে ভাই।'
  );

  // 2 active herders walking with grazing cow & goat along the outer grassy bank edges
  addCharNpc(
    6, -6, 6.8, 8, 1.15, 0xdc2626, 'রাখাল • Bank Herder', 'হালিম ভাই',
    'Bringing my cow to graze on the tender grass safely along the outer riverbank!',
    'নদীর পাড়ের কচি ঘাস খাওয়াতে গরুটা নিয়ে বের হয়েছি ভাই!',
    { herdKind: 'cow' }
  );
  addCharNpc(
    7, 26, -4.2, 8, 1.25, 0x0f766e, 'রাখাল • Bank Herder', 'সাত্তার ভাই',
    'My goat loves grazing on the green riverbank beneath the coconut palms.',
    'নারকেলগাছের ছায়ায় নদীর পাড়ের ঘাস আমার ছাগলের খুব প্রিয় ভাই!',
    { herdKind: 'goat' }
  );

  return {
    group,
    fishermanNpcs,
    update: (dt: number, time: number, talkingId?: string | null) => {
      // Gentle calm bobbing for floating boats
      for (let i = 0; i < floatingBoats.length; i++) {
        const b = floatingBoats[i];
        b.mesh.position.y = -0.31 + Math.sin(time * 1.45 + b.phase) * 0.05;
        b.mesh.rotation.z = Math.sin(time * 1.1 + b.phase) * 0.032;
      }

      for (let i = 0; i < fishermanNpcs.length; i++) {
        const f = fishermanNpcs[i];
        const isTalking = talkingId === f.id;
        if (!f.rig.root.visible) f.rig.root.visible = true;
        if (!isTalking) {
          f.walkTime += dt;
        }
        const cycle = f.walkTime * (f.walkSpd / Math.max(2, f.walkSpan)) + f.phase;
        const z = f.baseZ + Math.sin(cycle) * f.walkSpan;
        const dir = Math.cos(cycle) >= 0 ? 1 : -1;
        const x = getRiverCenterX(z) + f.xOff;
        const y = terrainHeightAt(x, z);
        const speedNow = isTalking ? 0 : Math.abs(Math.cos(cycle)) * f.walkSpd;

        // Compute tangent facing direction along outer riverbank curve
        const zAhead = z + dir * 0.6;
        const xAhead = getRiverCenterX(zAhead) + f.xOff;
        const yaw = Math.atan2(xAhead - x, zAhead - z);

        if (!isTalking) {
          f.rig.root.position.set(x, y, z);
          const diff = Math.atan2(
            Math.sin(yaw - f.rig.root.rotation.y),
            Math.cos(yaw - f.rig.root.rotation.y)
          );
          f.rig.root.rotation.y += diff * Math.min(1, dt * 7.5);
        }
        f.rig.updateAnim(dt, time + i * 0.6, speedNow, 'none', isTalking, false);

        if (f.isPuller && f.cart) {
          // Pull arms naturally back toward the cart handlebar
          f.rig.armR.rotation.x = 0.55;
          f.rig.armL.rotation.x = 0.55;
          const cz = z - dir * 2.35;
          const cx = getRiverCenterX(cz) + f.xOff;
          const cy = terrainHeightAt(cx, cz);
          f.cart.position.set(cx, cy, cz);
          f.cart.rotation.y = yaw;
          if (f.wheels) {
            const rotDelta = dt * speedNow * 2.4;
            for (const w of f.wheels) w.rotation.x += rotDelta;
          }
        }

        if (f.herdAnimal) {
          const sideSign = i % 2 === 0 ? 1.85 : -1.55;
          const hx = x + Math.cos(yaw) * sideSign;
          const hz = z - Math.sin(yaw) * sideSign;
          f.herdAnimal.group.position.set(hx, terrainHeightAt(hx, hz), hz);
          f.herdAnimal.group.rotation.y = yaw;
          if (f.herdAnimal.tail) f.herdAnimal.tail.rotation.z = Math.sin(time * 2.8 + i) * 0.28;
          if (f.herdAnimal.head) f.herdAnimal.head.rotation.x = Math.sin(time * 1.1 + i) * 0.14;
          f.herdAnimal.legs.forEach((leg, li) => {
            leg.rotation.x = Math.sin(time * 4.5 + li * Math.PI * 0.5 + i) * 0.28 * Math.min(1, speedNow);
          });
        }
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
