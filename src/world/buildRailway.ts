import * as THREE from 'three';
import { TextureLibrary } from '../utils/textures';
import { MaterialPalette } from './materials';
import { getRiverCenterX, getRiverHalfWidth } from './terrain';
import { createHumanRig } from '../entities/humanoids';

export interface LinesmanNpcRef {
  id: string;
  name: string;
  role: string;
  hitbox: THREE.Mesh;
  replyEn: string;
  replyBn: string;
}

export interface RailwayHandle {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  villageStationPos: THREE.Vector3;
  cityStationPos: THREE.Vector3;
  linesmanNpcs: LinesmanNpcRef[];
  isCrossingClosedAt: (x: number, z: number) => boolean;
  update: (dt: number, time: number, playerPos: THREE.Vector3, onHorn: () => void, talkingId?: string | null) => void;
  dispose: () => void;
}

export const VILLAGE_STATION_POS = new THREE.Vector3(-76, 0, -96);
export const CITY_STATION_POS = new THREE.Vector3(76, 0, -96);

export function buildRailway(tex: TextureLibrary, mats: MaterialPalette): RailwayHandle {
  const group = new THREE.Group();
  group.name = 'RailwayAndTrain';
  const disposables: { dispose: () => void }[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Closed railway loop connecting BOTH Village Station (west) and City Station (east)
  // Crosses the winding river on dedicated steel-truss railway bridge spans at z=-96 and z=110
  const railY = 0.25;
  const pts = [
    new THREE.Vector3(-126, railY, -96),
    new THREE.Vector3(-76, railY, -96), // Village Station (গ্রাম রেলস্টেশন)
    new THREE.Vector3(-22, railY, -96),
    new THREE.Vector3(24, railY, -96),
    new THREE.Vector3(76, railY, -96),  // City Station (শহর রেলস্টেশন)
    new THREE.Vector3(148, railY, -96),
    new THREE.Vector3(160, railY, -70),
    new THREE.Vector3(160, railY, 86),
    new THREE.Vector3(142, railY, 110),
    new THREE.Vector3(64, railY, 110),
    new THREE.Vector3(18, railY, 110),
    new THREE.Vector3(-34, railY, 110),
    new THREE.Vector3(-118, railY, 110),
    new THREE.Vector3(-148, railY, 88),
    new THREE.Vector3(-150, railY, -70),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.25);

  const railLen = curve.getLength();
  const sampleCount = 340;
  const up = new THREE.Vector3(0, 1, 0);

  // Crushed gravel ballast ribbon via instanced sleepers + twin rail bars
  const sleeperGeo = trackG(new THREE.BoxGeometry(2.8, 0.14, 0.28));
  const sleeperMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.94 }));
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sampleCount);
  sleeperInst.receiveShadow = true;

  const railSegGeo = trackG(new THREE.BoxGeometry(0.14, 0.16, railLen / sampleCount + 0.18));
  const railMat = trackM(new THREE.MeshStandardMaterial({ color: 0xbac4cf, roughness: 0.28, metalness: 0.88 }));
  const railL = new THREE.InstancedMesh(railSegGeo, railMat, sampleCount);
  const railR = new THREE.InstancedMesh(railSegGeo, railMat, sampleCount);

  const ballastGeo = trackG(new THREE.BoxGeometry(3.8, 0.18, railLen / sampleCount + 0.25));
  const ballastMat = trackM(new THREE.MeshStandardMaterial({ map: tex.ballast, roughness: 0.96 }));
  const ballastInst = new THREE.InstancedMesh(ballastGeo, ballastMat, sampleCount);

  const dummy = new THREE.Object3D();
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const p = new THREE.Vector3();

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    curve.getPointAt(t, p);
    curve.getTangentAt(t, tangent).normalize();
    right.crossVectors(tangent, up).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z);

    dummy.position.set(p.x, p.y - 0.14, p.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    ballastInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 0.02, p.z);
    dummy.updateMatrix();
    sleeperInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x - right.x * 0.82, p.y + 0.16, p.z - right.z * 0.82);
    dummy.updateMatrix();
    railL.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + right.x * 0.82, p.y + 0.16, p.z + right.z * 0.82);
    dummy.updateMatrix();
    railR.setMatrixAt(i, dummy.matrix);
  }
  [ballastInst, sleeperInst, railL, railR].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  // Dedicated steel-truss Railway River Bridge arches strictly over the river at z=-96 & z=110
  for (const rz of [-96, 110]) {
    const cx = getRiverCenterX(rz);
    const span = getRiverHalfWidth(rz) * 2 + 12;
    const deck = new THREE.Mesh(trackG(new THREE.BoxGeometry(span, 0.55, 4.8)), mats.darkSteel);
    deck.position.set(cx, 0.05, rz);
    group.add(deck);
    for (const side of [-2.2, 2.2]) {
      const girder = new THREE.Mesh(trackG(new THREE.BoxGeometry(span, 0.45, 0.28)), mats.redPaint);
      girder.position.set(cx, 4.2, rz + side);
      group.add(girder);
      const struts = 8;
      for (let i = 0; i <= struts; i++) {
        const sx = cx - span / 2 + (i / struts) * span;
        const post = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.24, 4.4, 0.24)), mats.darkSteel);
        post.position.set(sx, 2.2, rz + side);
        group.add(post);
      }
    }
  }

  // Trackside Signal Masts
  const sigGreenMats: THREE.MeshStandardMaterial[] = [];
  for (const [sx, sz] of [[-56, -93], [56, -93], [-56, 107], [56, 107]]) {
    const pole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 6)), mats.darkSteel);
    pole.position.set(sx, 2.3, sz);
    const head = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 1.0, 0.35)), mats.darkSteel);
    head.position.set(sx, 4.4, sz);
    const gMat = trackM(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.5 }));
    const gBulb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.14, 8, 8)), gMat);
    gBulb.position.set(sx, 4.2, sz + 0.2);
    sigGreenMats.push(gMat);
    group.add(pole, head, gBulb);
  }

  // --- AT-GRADE LEVEL RAILWAY CROSSINGS WITH BOOM GATES & LINESMAN (লাইনম্যান) TRAFFIC CONTROL ---
  interface CrossingRig {
    id: string;
    x: number;
    z: number;
    arms: THREE.Group[];
    warnMats: THREE.MeshStandardMaterial[];
    linesmanRig: ReturnType<typeof createHumanRig>;
    baseYaw: number;
    flagMat: THREE.MeshStandardMaterial;
    closed: boolean;
  }
  const crossings: CrossingRig[] = [];
  const linesmanNpcs: LinesmanNpcRef[] = [];
  const crossingCoords: [number, number, string][] = [
    [-46, -96, 'Village Road Crossing'],
    [42, -96, 'North Riverside Crossing'],
    [82, -96, 'North Avenue Crossing'],
    [42, 110, 'South Riverside Crossing'],
    [82, 110, 'South Avenue Crossing'],
  ];
  const yellowBarMat = trackM(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
  const stripeDarkMat = trackM(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 }));

  crossingCoords.forEach(([cx, cz, label], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    // Flush asphalt crossing road deck over ballast/sleepers
    const deck = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.6, 0.24, 6.2)), mats.asphalt);
    deck.position.y = 0.26;
    deck.receiveShadow = true;
    cg.add(deck);

    const arms: THREE.Group[] = [];
    const warnMats: THREE.MeshStandardMaterial[] = [];
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 1.5, 0.32)), mats.darkSteel);
      post.position.set(-4.9 * side, 0.75, side * 3.8);
      // Striped rotating boom gate arm
      const pivot = new THREE.Group();
      pivot.position.set(-4.9 * side, 1.25, side * 3.8);
      const armLen = 9.4;
      const bar = new THREE.Mesh(trackG(new THREE.BoxGeometry(armLen, 0.14, 0.12)), yellowBarMat);
      bar.position.x = side * (armLen * 0.5);
      pivot.add(bar);
      for (let s = 1; s < 5; s++) {
        const band = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.65, 0.155, 0.135)), stripeDarkMat);
        band.position.x = side * (s * 1.75);
        pivot.add(band);
      }
      cg.add(post, pivot);
      arms.push(pivot);

      // Flashing warning light beacon
      const bPole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 6)), mats.darkSteel);
      bPole.position.set(5.1 * side, 1.8, side * 4.0);
      const wMat = trackM(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.15 }));
      const bulb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.22, 8, 8)), wMat);
      bulb.position.set(5.1 * side, 3.65, side * 4.0);
      warnMats.push(wMat);
      cg.add(bPole, bulb);
    }

    // Linesman (লাইনম্যান) NPC in high-vis vest waving a red/green flag
    const lRig = createHumanRig(
      { outfit: 'shirt_pant', shirtColor: 0xea580c, hasCap: true, skinTone: 'warm' },
      mats
    );
    lRig.root.position.set(5.6, 0, 4.9);
    lRig.root.rotation.y = -Math.PI * 0.7;
    const flagMat = trackM(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7, side: THREE.DoubleSide }));
    const flagStick = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5)), mats.wood);
    flagStick.position.set(0, -0.35, 0.1);
    const flagCloth = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.5, 0.36)), flagMat);
    flagCloth.position.set(0.26, -0.6, 0.1);
    lRig.foreArmR.add(flagStick, flagCloth);

    const lHit = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.4, 2.2, 1.4)), trackM(new THREE.MeshBasicMaterial({ visible: false })));
    lHit.position.y = 1.0;
    const lid = `linesman_${idx}`;
    lHit.userData = { interactKind: 'npc', id: lid };
    lRig.root.add(lHit);
    cg.add(lRig.root);
    group.add(cg);

    linesmanNpcs.push({
      id: lid,
      name: `লাইনম্যান ${idx + 1}`,
      role: `Railway Linesman · ${label}`,
      hitbox: lHit,
      replyEn: 'When the train approaches, I lower the boom gates and wave the red flag so all buses and trucks stop safely!',
      replyBn: 'ট্রেন কাছাকাছি এলেই আমি গেট নামিয়ে লাল পতাকা নাড়াই, যাতে বাস-ট্রাক নিরাপদে থামে!',
    });

    crossings.push({
      id: lid,
      x: cx,
      z: cz,
      arms,
      warnMats,
      linesmanRig: lRig,
      baseYaw: -Math.PI * 0.7,
      flagMat,
      closed: false,
    });
  });

  // --- TWO DISTINCT STATIONS: Village Station & City Station ---
  const buildStation = (pos: THREE.Vector3, titleBn: string, titleEn: string, isCity: boolean) => {
    const st = new THREE.Group();
    st.position.set(pos.x, 0, pos.z + 5.2);
    const plat = new THREE.Mesh(trackG(new THREE.BoxGeometry(24, 0.95, 6.2)), mats.concrete);
    plat.position.y = 0.48;
    plat.receiveShadow = true;
    plat.castShadow = true;
    st.add(plat);
    // Yellow platform safety stripe
    const stripe = new THREE.Mesh(trackG(new THREE.BoxGeometry(24, 0.06, 0.32)), trackM(new THREE.MeshBasicMaterial({ color: 0xfacc15 })));
    stripe.position.set(0, 0.98, -2.75);
    st.add(stripe);
    // Canopy columns & roof
    for (const px of [-9, -3, 3, 9]) {
      const col = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.14, 0.16, 4.1, 8)), mats.darkSteel);
      col.position.set(px, 2.95, 0.4);
      st.add(col);
    }
    const roof = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(22.5, 0.26, 6.0)),
      isCity ? mats.glassTeal : mats.tinRoof
    );
    roof.position.set(0, 5.05, 0.4);
    roof.castShadow = true;
    st.add(roof);
    // Station signage
    const sTex = tex.makeSign(titleBn, titleEn, isCity ? '#0f172a' : '#14532d', isCity ? '#38bdf8' : '#fef08a');
    const sign = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(9.2, 1.85, 0.28)),
      trackM(new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.38 }))
    );
    sign.position.set(0, 5.95, 0.4);
    st.add(sign);
    // Platform benches
    for (const bx of [-6, 0, 6]) {
      const bench = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 0.16, 0.72)), mats.wood);
      bench.position.set(bx, 1.42, 1.4);
      st.add(bench);
    }
    // Waiting passengers on the platform
    const passengerColors = [0x3b82f6, 0xe11d48, 0xf59e0b, 0x059669, 0x7c3aed];
    for (let i = 0; i < 4; i++) {
      const rig = createHumanRig(
        {
          outfit: i % 2 === 0 ? (isCity ? 'shirt_pant' : 'panjabi_lungi') : 'saree',
          shirtColor: passengerColors[(i + (isCity ? 2 : 0)) % passengerColors.length],
          hasGamcha: !isCity && i === 0,
        },
        mats
      );
      rig.root.position.set(-7.5 + i * 5, 0.95, -0.5);
      rig.root.rotation.y = Math.PI;
      st.add(rig.root);
    }
    group.add(st);
  };

  buildStation(VILLAGE_STATION_POS, 'গ্রাম রেলস্টেশন', 'Village Railway Station', false);
  buildStation(CITY_STATION_POS, 'শহর রেলস্টেশন', 'City Railway Station', true);

  // --- DETAILED MOVING REALISTIC TRAIN (Locomotive + 4 Coaches) ---
  const carCount = 5;
  const cars: { mesh: THREE.Group; wheels: THREE.Object3D[] }[] = [];
  const locoPaint = trackM(new THREE.MeshPhysicalMaterial({ color: 0x006a4e, roughness: 0.28, metalness: 0.45, clearcoat: 0.85 }));
  const coachPaint = trackM(new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.3, metalness: 0.35, clearcoat: 0.75 }));
  const stripeMat = trackM(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
  const winMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.7 }));

  for (let i = 0; i < carCount; i++) {
    const cg = new THREE.Group();
    const isLoco = i === 0;
    const len = isLoco ? 11.4 : 10.6;
    const body = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(2.85, isLoco ? 3.2 : 2.95, len)),
      isLoco ? locoPaint : coachPaint
    );
    body.position.y = 2.25;
    body.castShadow = true;
    cg.add(body);
    // Yellow Bangladesh Railway accent stripe
    const stripe = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.92, 0.32, len + 0.04)), stripeMat);
    stripe.position.y = 1.65;
    cg.add(stripe);
    // Windows strip
    const wins = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.9, 0.85, len - 1.4)), winMat);
    wins.position.y = 2.8;
    cg.add(wins);

    if (isLoco) {
      // Slanted nose cab + headlight beam cone
      const nose = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.5, 1.5, 1.6)), locoPaint);
      nose.position.set(0, 1.6, len * 0.5 + 0.6);
      const beam = new THREE.Mesh(
        trackG(new THREE.ConeGeometry(2.6, 11, 14, 1, true)),
        trackM(new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }))
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(0, 2.2, len * 0.5 + 6.4);
      const lamp = new THREE.Mesh(
        trackG(new THREE.SphereGeometry(0.28, 8, 8)),
        trackM(new THREE.MeshBasicMaterial({ color: 0xfff8dc }))
      );
      lamp.position.set(0, 2.2, len * 0.5 + 1.42);
      cg.add(nose, lamp, beam);
    }

    // Rotating bogie wheels
    const wheels: THREE.Object3D[] = [];
    const wGeo = trackG(new THREE.CylinderGeometry(0.48, 0.48, 0.18, 12));
    wGeo.rotateZ(Math.PI / 2);
    for (const wz of [-3.6, -2.2, 2.2, 3.6]) {
      for (const wx of [-1.05, 1.05]) {
        const w = new THREE.Mesh(wGeo, mats.darkSteel);
        w.position.set(wx, 0.55, wz);
        cg.add(w);
        wheels.push(w);
      }
    }
    group.add(cg);
    cars.push({ mesh: cg, wheels });
  }

  let trainProgress = 0.08;
  let lastHornAt = -999;
  const _cp = new THREE.Vector3();
  const _ct = new THREE.Vector3();

  return {
    group,
    curve,
    villageStationPos: VILLAGE_STATION_POS.clone(),
    cityStationPos: CITY_STATION_POS.clone(),
    linesmanNpcs,
    isCrossingClosedAt: (x: number, z: number) => {
      for (const cr of crossings) {
        if (Math.abs(x - cr.x) < 6.5 && Math.abs(z - cr.z) < 16.5 && cr.closed) return true;
      }
      return false;
    },
    update: (dt, time, playerPos, onHorn, talkingId) => {
      const speed = 15.5;
      trainProgress = (trainProgress + (speed / railLen) * dt) % 1;
      const carSpacingT = 11.8 / railLen;

      for (let i = 0; i < cars.length; i++) {
        const t = (trainProgress - i * carSpacingT + 1) % 1;
        curve.getPointAt(t, _cp);
        curve.getTangentAt(t, _ct).normalize();
        const car = cars[i];
        car.mesh.position.set(_cp.x, _cp.y, _cp.z);
        car.mesh.rotation.y = Math.atan2(_ct.x, _ct.z);
        car.wheels.forEach((w) => (w.rotation.x += speed * dt * 1.9));
      }

      // Trigger crossing boom gates, warning beacons & Linesman flag waving when train approaches any crossing!
      const locoPos = cars[0].mesh.position;
      const tailPos = cars[cars.length - 1].mesh.position;
      for (const cr of crossings) {
        const distLoco = Math.hypot(locoPos.x - cr.x, locoPos.z - cr.z);
        const distTail = Math.hypot(tailPos.x - cr.x, tailPos.z - cr.z);
        cr.closed = distLoco < 42 || distTail < 30;
        const targetRot = cr.closed ? 0 : Math.PI * 0.44;
        cr.arms.forEach((arm, ai) => {
          const sign = ai === 0 ? 1 : -1;
          arm.rotation.z = THREE.MathUtils.lerp(arm.rotation.z, sign * targetRot, 0.08);
        });
        const flash = cr.closed ? (Math.sin(time * 12) > 0 ? 2.4 : 0.25) : 0.08;
        cr.warnMats.forEach((wm) => (wm.emissiveIntensity = flash));
        cr.flagMat.color.setHex(cr.closed ? 0xef4444 : 0x22c55e);
        const isTalking = talkingId === cr.id;
        if (!cr.linesmanRig.root.visible) cr.linesmanRig.root.visible = true;
        if (!isTalking) {
          const diff = Math.atan2(
            Math.sin(cr.baseYaw - cr.linesmanRig.root.rotation.y),
            Math.cos(cr.baseYaw - cr.linesmanRig.root.rotation.y)
          );
          if (Math.abs(diff) > 0.01) {
            cr.linesmanRig.root.rotation.y += diff * Math.min(1, dt * 5.0);
          }
        }
        cr.linesmanRig.updateAnim(dt, time, 0, 'none', isTalking, false);
        cr.linesmanRig.armR.rotation.x = cr.closed ? -2.2 + Math.sin(time * 8) * 0.35 : -0.4;
        cr.linesmanRig.armR.rotation.z = cr.closed ? 0.45 : 0.12;
      }

      // Gentle horn cue when locomotive passes near player
      if (locoPos.distanceTo(playerPos) < 42 && time - lastHornAt > 18) {
        lastHornAt = time;
        onHorn();
      }

      // Signal light glow alternation
      const glow = 1.0 + Math.sin(time * 2.2) * 0.5;
      sigGreenMats.forEach((m) => (m.emissiveIntensity = glow));
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
