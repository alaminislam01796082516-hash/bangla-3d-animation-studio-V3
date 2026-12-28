import * as THREE from 'three';
import { MaterialPalette } from '../world/materials';
import { TextureLibrary } from '../utils/textures';

export type VehicleKind = 'bicycle' | 'motorcycle' | 'car' | 'airplane' | 'tiller';

export interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  labelEn: string;
  labelBn: string;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  wheels: THREE.Object3D[];
  propeller?: THREE.Object3D;
  seatOffset: THREE.Vector3;
  maxSpeed: number;
  price: number;
  owned: boolean;
  isAi?: boolean;
  aiPlotMinX?: number;
  aiPlotMaxX?: number;
  aiDir?: number;
  yaw: number;
  speed: number;
  altitude: number;
  updateFx?: (dt: number, time: number, working: boolean) => void;
}

function makeSpokedWheel(radius: number, width: number, tireMat: THREE.Material, rimMat: THREE.Material, spokeCount = 10): THREE.Group {
  const wg = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, width, 8, 24), tireMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wg.add(tire);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - width * 0.72, width * 0.32, 6, 24), rimMat);
  rim.rotation.y = Math.PI / 2;
  wg.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 8), rimMat);
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);
  const spokeGeo = new THREE.CylinderGeometry(0.006, 0.006, radius * 1.88, 4);
  for (let i = 0; i < spokeCount; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i / spokeCount) * Math.PI;
    wg.add(spoke);
  }
  return wg;
}

export function createBicycle(id: string, colorHex: number, mats: MaterialPalette, x: number, z: number, price = 8500): VehicleEntity {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const paint = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.25, metalness: 0.65, clearcoat: 0.85 });
  const rubber = mats.darkSteel;

  // Realistic spoked wheels with chrome rims & hubs
  const wFront = makeSpokedWheel(0.36, 0.034, rubber, mats.chrome, 10);
  wFront.position.set(0, 0.39, 0.60);
  const wBack = makeSpokedWheel(0.36, 0.034, rubber, mats.chrome, 10);
  wBack.position.set(0, 0.39, -0.58);
  g.add(wFront, wBack);

  // Curved mudguards (fenders)
  const fenderGeo = new THREE.TorusGeometry(0.415, 0.024, 6, 16, Math.PI * 0.72);
  const fFront = new THREE.Mesh(fenderGeo, paint);
  fFront.rotation.y = Math.PI / 2;
  fFront.rotation.z = -Math.PI * 0.15;
  fFront.position.set(0, 0.39, 0.60);
  const fBack = new THREE.Mesh(fenderGeo, paint);
  fBack.rotation.y = Math.PI / 2;
  fBack.rotation.z = Math.PI * 0.08;
  fBack.position.set(0, 0.39, -0.58);
  g.add(fFront, fBack);

  // Full tubular diamond frame
  const tube = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    g.add(m);
  };
  const bb = new THREE.Vector3(0, 0.36, -0.10);       // bottom bracket
  const seatCluster = new THREE.Vector3(0, 0.86, -0.25);
  const headTop = new THREE.Vector3(0, 0.90, 0.45);
  const headBot = new THREE.Vector3(0, 0.74, 0.49);
  const rearL = new THREE.Vector3(-0.06, 0.39, -0.58);
  const rearR = new THREE.Vector3(0.06, 0.39, -0.58);
  const frontL = new THREE.Vector3(-0.055, 0.39, 0.60);
  const frontR = new THREE.Vector3(0.055, 0.39, 0.60);

  tube(seatCluster, headTop, 0.021, paint);  // top tube
  tube(bb, headBot, 0.024, paint);           // down tube
  tube(bb, seatCluster, 0.022, paint);       // seat tube
  tube(headBot, headTop, 0.026, paint);      // head tube
  tube(seatCluster, rearL, 0.013, paint);    // seatstays
  tube(seatCluster, rearR, 0.013, paint);
  tube(bb, rearL, 0.014, paint);             // chainstays
  tube(bb, rearR, 0.014, paint);
  tube(headBot, frontL, 0.016, paint);       // front fork blades
  tube(headBot, frontR, 0.016, paint);

  // Chainring & chain guard
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.018, 12), mats.chrome);
  ring.rotation.z = Math.PI / 2;
  ring.position.set(0.075, 0.36, -0.10);
  const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.12, 0.56), paint);
  chainGuard.position.set(0.088, 0.38, -0.34);
  g.add(ring, chainGuard);

  // Crank arms & pedals
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.026), mats.chrome);
  crank.position.set(0.09, 0.36, -0.10);
  const pedalR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.08), rubber);
  pedalR.position.set(0.14, 0.23, -0.10);
  const pedalL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.08), rubber);
  pedalL.position.set(-0.14, 0.49, -0.10);
  g.add(crank, pedalR, pedalL);

  // Stem, swept handlebars, rubber grips & brake levers
  tube(headTop, new THREE.Vector3(0, 1.07, 0.42), 0.018, mats.chrome);
  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 6), mats.chrome);
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, 1.07, 0.42);
  g.add(handleBar);
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.13, 6), rubber);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx * 0.27, 1.07, 0.42);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.028), mats.darkSteel);
    lever.position.set(sx * 0.20, 1.055, 0.465);
    lever.rotation.y = sx * -0.25;
    g.add(grip, lever);
  }

  // Seatpost & contoured saddle
  tube(seatCluster, new THREE.Vector3(0, 1.01, -0.28), 0.016, mats.chrome);
  const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 4, 8), rubber);
  saddle.rotation.x = Math.PI / 2;
  saddle.scale.set(1.15, 1.0, 0.52);
  saddle.position.set(0, 1.03, -0.28);
  g.add(saddle);

  // Small brass headlamp + rear luggage carrier
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mats.chrome);
  lamp.position.set(0, 0.90, 0.55);
  const carrier = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.44), mats.darkSteel);
  carrier.position.set(0, 0.82, -0.60);
  g.add(lamp, carrier);

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.5, 2.2), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 0.75;
  hitbox.userData = { interactKind: 'bicycle', id };
  g.add(hitbox);

  return {
    id,
    kind: 'bicycle',
    labelEn: 'Bicycle (Ride)',
    labelBn: 'সাইকেল',
    group: g,
    hitbox,
    wheels: [wFront, wBack],
    seatOffset: new THREE.Vector3(0, 0.62, -0.2),
    maxSpeed: 13.5,
    price,
    owned: true,
    yaw: 0,
    speed: 0,
    altitude: 0,
  };
}

export function createMotorcycle(id: string, colorHex: number, mats: MaterialPalette, x: number, z: number, price = 145000): VehicleEntity {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const tankMat = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.2, metalness: 0.6, clearcoat: 1 });
  const wFront = makeSpokedWheel(0.35, 0.075, mats.darkSteel, mats.chrome);
  wFront.position.set(0, 0.42, 0.78);
  const wBack = makeSpokedWheel(0.35, 0.085, mats.darkSteel, mats.chrome);
  wBack.position.set(0, 0.42, -0.72);
  g.add(wFront, wBack);

  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.56), mats.darkSteel);
  engine.position.set(0, 0.52, -0.02);
  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.36, 6, 10), tankMat);
  tank.rotation.x = Math.PI / 2;
  tank.position.set(0, 0.94, 0.16);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.68), mats.darkSteel);
  seat.position.set(0, 0.86, -0.34);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 8), mats.chrome);
  exhaust.rotation.x = Math.PI / 2 - 0.12;
  exhaust.position.set(0.22, 0.48, -0.45);
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe49e, emissiveIntensity: 1.2 }));
  headlight.position.set(0, 0.96, 0.78);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 6), mats.chrome);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 1.12, 0.56);
  g.add(engine, tank, seat, exhaust, headlight, handle);

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 2.4), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 0.8;
  hitbox.userData = { interactKind: 'motorcycle', id };
  g.add(hitbox);

  return {
    id,
    kind: 'motorcycle',
    labelEn: 'Motorcycle (Ride)',
    labelBn: 'মোটরসাইকেল',
    group: g,
    hitbox,
    wheels: [wFront, wBack],
    seatOffset: new THREE.Vector3(0, 0.55, -0.25),
    maxSpeed: 24,
    price,
    owned: true,
    yaw: 0,
    speed: 0,
    altitude: 0,
  };
}

export function createOffRoadCar(id: string, colorHex: number, mats: MaterialPalette, x: number, z: number): VehicleEntity {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const paint = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.22, metalness: 0.5, clearcoat: 1 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x162436, roughness: 0.06, metalness: 0.65, clearcoat: 1 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.1 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffd27a, emissiveIntensity: 1.6 });

  const bodyGrp = new THREE.Group();
  g.add(bodyGrp);

  // Sculpted lower chassis + sloped hood
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.72, 4.35), paint);
  chassis.position.y = 0.88;
  chassis.castShadow = true;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.26, 1.38), paint);
  hood.position.set(0, 1.3, 1.35);
  hood.rotation.x = 0.08;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.78, 2.25), glass);
  cabin.position.set(0, 1.64, -0.25);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 2.22), paint);
  roof.position.set(0, 2.06, -0.28);
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.26, 0.3), mats.darkSteel);
  bumperF.position.set(0, 0.58, 2.2);
  const bumperR = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.24, 0.26), mats.darkSteel);
  bumperR.position.set(0, 0.58, -2.18);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.38, 0.08), mats.chrome);
  grille.position.set(0, 0.94, 2.18);
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 1.55), mats.darkSteel);
  rack.position.set(0, 2.2, -0.28);
  bodyGrp.add(chassis, hood, cabin, roof, bumperF, bumperR, grille, rack);

  // Side mirrors & headlights/taillights
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.16), paint);
    mirror.position.set(sx * 1.08, 1.48, 0.62);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.09), hlMat);
    hl.position.set(sx * 0.74, 0.98, 2.18);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), tailMat);
    tl.position.set(sx * 0.76, 0.98, -2.18);
    bodyGrp.add(mirror, hl, tl);
  }

  // Wheel arches & rotating alloy wheels
  const wheels: THREE.Object3D[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.36, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.38, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const archGeo = new THREE.TorusGeometry(0.54, 0.09, 6, 14, Math.PI);
  for (const [wx, wz] of [[-1.06, 1.34], [1.06, 1.34], [-1.06, -1.34], [1.06, -1.34]]) {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, 0.46, wz);
    const tire = new THREE.Mesh(wheelGeo, mats.darkSteel);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, mats.chrome);
    wGrp.add(tire, rim);
    g.add(wGrp);
    wheels.push(wGrp);

    const arch = new THREE.Mesh(archGeo, mats.darkSteel);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(wx > 0 ? wx - 0.02 : wx + 0.02, 0.56, wz);
    bodyGrp.add(arch);
  }

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.4, 4.7), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 1.2;
  hitbox.userData = { interactKind: 'car', id };
  g.add(hitbox);

  return {
    id,
    kind: 'car',
    labelEn: 'Off-Road SUV (Drive)',
    labelBn: 'অফ-রোড গাড়ি',
    group: g,
    hitbox,
    wheels,
    seatOffset: new THREE.Vector3(0, 0.95, 0),
    maxSpeed: 28,
    price: 0,
    owned: true,
    yaw: 0,
    speed: 0,
    altitude: 0,
    updateFx: (_dt, time, moving) => {
      bodyGrp.position.y = moving ? Math.sin(time * 16) * 0.032 : Math.sin(time * 3) * 0.008;
    },
  };
}

export function createAirplane(id: string, mats: MaterialPalette, x: number, z: number): VehicleEntity {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.24, metalness: 0.35, clearcoat: 0.85 });
  const accent = mats.redPaint;

  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 4.6, 8, 14), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(0, 1.45, 0);
  fuselage.castShadow = true;
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 12, 10),
    new THREE.MeshPhysicalMaterial({ color: 0x1e3a5f, roughness: 0.1, metalness: 0.6, clearcoat: 1 })
  );
  canopy.scale.set(0.95, 0.72, 1.65);
  canopy.position.set(0, 1.92, 0.55);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 1.48), bodyMat);
  wing.position.set(0, 1.55, 0.45);
  wing.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(9.65, 0.18, 0.28), accent);
  stripe.position.set(0, 1.55, 0.45);
  const tailH = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.82), accent);
  tailH.position.set(0, 1.55, -2.55);
  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 1.05), accent);
  tailV.position.set(0, 2.25, -2.55);

  const propeller = new THREE.Group();
  propeller.position.set(0, 1.45, 3.05);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.06), mats.darkSteel);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 0.06), mats.darkSteel);
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), accent);
  hub.rotation.x = Math.PI / 2;
  propeller.add(blade1, blade2, hub);

  const wheels: THREE.Object3D[] = [];
  const wg = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10);
  wg.rotateZ(Math.PI / 2);
  for (const sx of [-1.25, 1.25]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 6), mats.darkSteel);
    strut.position.set(sx * 0.8, 0.82, 0.65);
    strut.rotation.z = sx * 0.3;
    const w = new THREE.Mesh(wg, mats.darkSteel);
    w.position.set(sx, 0.28, 0.65);
    g.add(strut, w);
    wheels.push(w);
  }
  g.add(fuselage, canopy, wing, stripe, tailH, tailV, propeller);

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.8, 6.4), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 1.4;
  hitbox.userData = { interactKind: 'airplane', id };
  g.add(hitbox);

  return {
    id,
    kind: 'airplane',
    labelEn: 'Propeller Airplane (Fly)',
    labelBn: 'উড়োজাহাজ (উড়ুন)',
    group: g,
    hitbox,
    wheels,
    propeller,
    seatOffset: new THREE.Vector3(0, 1.5, 0),
    maxSpeed: 38,
    price: 0,
    owned: true,
    yaw: 0,
    speed: 0,
    altitude: 0,
  };
}

/**
 * Realistic Bangladeshi Power Tiller (Hand-Tractor) with exhaust pipe emitting rising smoke
 * and rear rotary blades churning wet mud/dust particles!
 */
export function createPowerTiller(
  id: string,
  mats: MaterialPalette,
  tex: TextureLibrary,
  x: number,
  z: number,
  isAi = false,
  plotMinX?: number,
  plotMaxX?: number,
  paintHex = 0x15803d
): VehicleEntity {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const bodyMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.44, metalness: 0.42 });
  const mudMat = new THREE.MeshBasicMaterial({ color: 0x3b2618, transparent: true, opacity: 0.85 });

  // Iron cage spoked wheels (classic Bangladesh mud-plowing wheels)
  const wL = makeSpokedWheel(0.46, 0.11, mats.darkSteel, mats.chrome);
  wL.position.set(-0.68, 0.48, 0.4);
  const wR = makeSpokedWheel(0.46, 0.11, mats.darkSteel, mats.chrome);
  wR.position.set(0.68, 0.48, 0.4);

  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 1.2), bodyMat);
  engine.position.set(0, 0.78, 0.52);
  engine.castShadow = true;
  const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.12), mats.darkSteel);
  radiator.position.set(0, 0.82, 1.14);
  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffd27a, emissiveIntensity: 1.0 })
  );
  headlight.position.set(0, 1.05, 1.12);

  // Vertical Exhaust Pipe (ধোঁয়া নির্গমনের পাইপ)
  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.85, 8), mats.darkSteel);
  exhaustPipe.position.set(0.32, 1.48, 0.65);
  const exhaustCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.09, 8), mats.chrome);
  exhaustCap.position.set(0.32, 1.92, 0.65);
  g.add(exhaustPipe, exhaustCap);

  // Steering handles & operator seat
  for (const sx of [-0.34, 0.34]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 1.65, 6), mats.darkSteel);
    h.rotation.x = Math.PI * 0.42;
    h.position.set(sx, 0.96, -0.58);
    g.add(h);
  }
  // Rear rotary tiller blade hood (কাদামাটি চাষের ব্লেড)
  const tillerHood = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.38, 0.72), bodyMat);
  tillerHood.position.set(0, 0.34, -0.82);
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.32, 8), mats.darkSteel);
  rotor.rotation.z = Math.PI / 2;
  rotor.position.set(0, 0.24, -0.82);

  g.add(wL, wR, engine, radiator, headlight, tillerHood, rotor);

  // Rising diesel exhaust smoke sprites
  const smokeMat = new THREE.SpriteMaterial({ map: tex.smokePuff, color: 0x6b7280, transparent: true, opacity: 0.55, depthWrite: false });
  const smokeSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(smokeMat);
    sp.position.set(0.32, 1.98, 0.65);
    sp.scale.setScalar(0.35);
    g.add(sp);
    smokeSprites.push(sp);
  }

  // Mud/soil churn splash particles behind rotary blades
  const mudParticles: THREE.Mesh[] = [];
  const clodGeo = new THREE.BoxGeometry(0.11, 0.09, 0.11);
  for (let i = 0; i < 8; i++) {
    const clod = new THREE.Mesh(clodGeo, mudMat);
    g.add(clod);
    mudParticles.push(clod);
  }

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, 3.2), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.set(0, 1.0, 0.1);
  hitbox.userData = { interactKind: 'tiller', id };
  g.add(hitbox);

  return {
    id,
    kind: 'tiller',
    labelEn: 'Power Tiller (Drive)',
    labelBn: 'পাওয়ার টিলার (চাষ করুন)',
    group: g,
    hitbox,
    wheels: [wL, wR, rotor],
    seatOffset: new THREE.Vector3(0, 0.92, -0.85),
    maxSpeed: 11,
    price: 0,
    owned: true,
    isAi,
    aiPlotMinX: plotMinX,
    aiPlotMaxX: plotMaxX,
    aiDir: 1,
    yaw: Math.PI / 2,
    speed: isAi ? 3.2 : 0,
    altitude: 0,
    updateFx: (_dt, time, working) => {
      // Engine rumble bounce
      engine.position.y = 0.78 + (working ? Math.sin(time * 28) * 0.018 : 0);
      // Rising exhaust smoke puffs
      for (let i = 0; i < smokeSprites.length; i++) {
        const sp = smokeSprites[i];
        sp.visible = working;
        if (!working) continue;
        const cyc = (time * 0.95 + i / smokeSprites.length) % 1;
        sp.position.set(
          0.32 + Math.sin(time * 3 + i) * 0.18 * cyc,
          1.98 + cyc * 2.2,
          0.65 - cyc * 0.95
        );
        const sc = 0.25 + cyc * 1.15;
        sp.scale.set(sc, sc, 1);
      }
      // Flying wet mud clods behind rotary tiller blades
      for (let i = 0; i < mudParticles.length; i++) {
        const mp = mudParticles[i];
        mp.visible = working;
        if (!working) continue;
        const cyc = (time * 2.8 + i * 0.125) % 1;
        const side = ((i % 4) - 1.5) * 0.34;
        mp.position.set(
          side,
          0.18 + Math.sin(cyc * Math.PI) * 0.65,
          -0.95 - cyc * 1.05
        );
        mp.rotation.x = time * 6 + i;
      }
    },
  };
}

export interface TrafficCar {
  mesh: THREE.Group;
  bodyGrp: THREE.Group;
  wheels: THREE.Object3D[];
  axis: 'z' | 'x';
  lanePos: number;
  dir: number;
  pos: number;
  speed: number;
  min: number;
  max: number;
  phase: number;
}

export function createCityTraffic(mats: MaterialPalette): {
  group: THREE.Group;
  cars: TrafficCar[];
  update: (dt: number, time: number, shouldStopAt?: (x: number, z: number) => boolean) => void;
} {
  const group = new THREE.Group();
  const cars: TrafficCar[] = [];
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe49e, emissiveIntensity: 1.5 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.2 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x162436, roughness: 0.08, metalness: 0.65, clearcoat: 1 });

  const makeRealisticVehicle = (col: number, kind: 'car' | 'bus' | 'truck') => {
    const root = new THREE.Group();
    const bodyGrp = new THREE.Group();
    root.add(bodyGrp);
    const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, metalness: 0.48, clearcoat: 0.9 });
    const wheels: THREE.Object3D[] = [];
    const wGeo = new THREE.CylinderGeometry(kind === 'car' ? 0.36 : 0.46, kind === 'car' ? 0.36 : 0.46, 0.28, 12);
    wGeo.rotateZ(Math.PI / 2);

    const addWheel = (wx: number, wy: number, wz: number) => {
      const w = new THREE.Mesh(wGeo, mats.darkSteel);
      w.position.set(wx, wy, wz);
      w.castShadow = true;
      root.add(w);
      wheels.push(w);
    };

    if (kind === 'bus') {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.35, 7.6), paint);
      lower.position.y = 1.15;
      lower.castShadow = true;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(2.32, 1.18, 7.5), glassMat);
      upper.position.y = 2.32;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.22, 7.6), mats.plasterWhite);
      roof.position.y = 2.98;
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 0.1), mats.chrome);
      grille.position.set(0, 0.85, 3.82);
      bodyGrp.add(lower, upper, roof, grille);
      for (const sx of [-0.88, 0.88]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), hlMat);
        hl.position.set(sx, 0.78, 3.82);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), tlMat);
        tl.position.set(sx, 0.85, -3.82);
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.14), mats.darkSteel);
        mir.position.set(sx * 1.42, 2.05, 3.45);
        bodyGrp.add(hl, tl, mir);
      }
      addWheel(-1.14, 0.46, 2.4);
      addWheel(1.14, 0.46, 2.4);
      addWheel(-1.14, 0.46, -2.4);
      addWheel(1.14, 0.46, -2.4);
    } else if (kind === 'truck') {
      // Colorful Bangladeshi Cargo Truck
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.1), paint);
      cab.position.set(0, 1.55, 2.15);
      cab.castShadow = true;
      const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 0.12), glassMat);
      cabGlass.position.set(0, 1.92, 3.18);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.65, 4.4), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 }));
      bed.position.set(0, 1.52, -1.25);
      bed.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.26, 4.42), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      stripe.position.set(0, 1.25, -1.25);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.1), mats.chrome);
      grille.position.set(0, 0.96, 3.22);
      bodyGrp.add(cab, cabGlass, bed, stripe, grille);
      for (const sx of [-0.82, 0.82]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.08), hlMat);
        hl.position.set(sx, 0.88, 3.22);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), tlMat);
        tl.position.set(sx, 0.9, -3.48);
        bodyGrp.add(hl, tl);
      }
      addWheel(-1.12, 0.46, 2.0);
      addWheel(1.12, 0.46, 2.0);
      addWheel(-1.12, 0.46, -1.9);
      addWheel(1.12, 0.46, -1.9);
    } else {
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.56, 4.15), paint);
      chassis.position.y = 0.64;
      chassis.castShadow = true;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.18, 1.15), paint);
      hood.position.set(0, 0.96, 1.38);
      hood.rotation.x = 0.08;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.58, 1.98), glassMat);
      cabin.position.set(0, 1.22, -0.2);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 1.72), paint);
      roof.position.set(0, 1.54, -0.24);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.26, 0.08), mats.chrome);
      grille.position.set(0, 0.64, 2.1);
      bodyGrp.add(chassis, hood, cabin, roof, grille);
      for (const sx of [-0.68, 0.68]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), hlMat);
        hl.position.set(sx, 0.7, 2.08);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.08), tlMat);
        tl.position.set(sx, 0.72, -2.08);
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.14), paint);
        mir.position.set(sx * 1.48, 1.06, 0.45);
        bodyGrp.add(hl, tl, mir);
      }
      addWheel(-0.96, 0.36, 1.26);
      addWheel(0.96, 0.36, 1.26);
      addWheel(-0.96, 0.36, -1.26);
      addWheel(0.96, 0.36, -1.26);
    }
    return { root, bodyGrp, wheels };
  };

  const lanes: { axis: 'z' | 'x'; lane: number; dir: number; start: number; spd: number; col: number; kind: 'car' | 'bus' | 'truck' }[] = [
    { axis: 'z', lane: 40.2, dir: 1, start: -70, spd: 11, col: 0xe11d48, kind: 'car' },
    { axis: 'z', lane: 43.8, dir: -1, start: 60, spd: 10.5, col: 0x047857, kind: 'bus' },
    { axis: 'z', lane: 80.2, dir: 1, start: -20, spd: 12.5, col: 0x2563eb, kind: 'car' },
    { axis: 'z', lane: 83.8, dir: -1, start: 35, spd: 9.2, col: 0xd97706, kind: 'truck' },
    { axis: 'x', lane: -24.2, dir: 1, start: 50, spd: 11.5, col: 0xf8fafc, kind: 'car' },
    { axis: 'x', lane: 20.2, dir: -1, start: 120, spd: 10, col: 0xb91c1c, kind: 'bus' },
    { axis: 'x', lane: -27.5, dir: -1, start: 112, spd: 9.5, col: 0x0284c7, kind: 'truck' },
  ];

  lanes.forEach((l, i) => {
    const v = makeRealisticVehicle(l.col, l.kind);
    if (l.axis === 'z') {
      v.root.position.set(l.lane, 0, l.start);
      v.root.rotation.y = l.dir > 0 ? 0 : Math.PI;
    } else {
      v.root.position.set(l.start, 0, l.lane);
      v.root.rotation.y = l.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    group.add(v.root);
    cars.push({
      mesh: v.root,
      bodyGrp: v.bodyGrp,
      wheels: v.wheels,
      axis: l.axis,
      lanePos: l.lane,
      dir: l.dir,
      pos: l.start,
      speed: l.spd,
      min: l.axis === 'z' ? -118 : 44,
      max: l.axis === 'z' ? 124 : 138,
      phase: i * 1.4,
    });
  });

  return {
    group,
    cars,
    update: (dt: number, time: number, shouldStopAt?: (x: number, z: number) => boolean) => {
      for (const c of cars) {
        const nextPos = c.pos + c.dir * c.speed * dt;
        const lookX = c.axis === 'z' ? c.lanePos : nextPos + c.dir * 8;
        const lookZ = c.axis === 'z' ? nextPos + c.dir * 8 : c.lanePos;
        const stopped = shouldStopAt ? shouldStopAt(lookX, lookZ) : false;

        if (!stopped) {
          c.pos = nextPos;
          if (c.pos > c.max) c.pos = c.min;
          if (c.pos < c.min) c.pos = c.max;
          if (c.axis === 'z') c.mesh.position.z = c.pos;
          else c.mesh.position.x = c.pos;
          c.wheels.forEach((w) => (w.rotation.x += c.speed * dt * 2.4));
        }
        // Subtle suspension bounce (idling gently when stopped at crossing)
        c.bodyGrp.position.y = Math.sin(time * (stopped ? 4 : 9) + c.phase) * (stopped ? 0.008 : 0.02);
      }
    },
  };
}
