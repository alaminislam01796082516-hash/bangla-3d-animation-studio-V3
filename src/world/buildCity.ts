import * as THREE from 'three';
import { TextureLibrary } from '../utils/textures';
import { MaterialPalette } from './materials';
import { BRIDGES } from './terrain';

export interface CityHandle {
  group: THREE.Group;
  update: (time: number) => void;
  dispose: () => void;
}

export function buildCity(tex: TextureLibrary, mats: MaterialPalette): CityHandle {
  const group = new THREE.Group();
  group.name = 'ModernRealEstateCity';
  const disposables: { dispose: () => void }[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const addRoad = (x1: number, z1: number, x2: number, z2: number, width: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const geo = trackG(new THREE.PlaneGeometry(width, len));
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mats.asphalt);
    m.position.set((x1 + x2) * 0.5, 0.05, (z1 + z2) * 0.5);
    m.rotation.y = angle;
    m.receiveShadow = true;
    group.add(m);
  };

  const addCrosswalk = (x: number, z: number, rotY: number) => {
    const cw = new THREE.Mesh(trackG(new THREE.PlaneGeometry(7.2, 3.0)), mats.crosswalk);
    cw.rotation.x = -Math.PI / 2;
    cw.rotation.z = rotY;
    cw.position.set(x, 0.07, z);
    group.add(cw);
  };

  // --- Asphalt Avenues Grid connected ONLY to East Bridge Ramps ---
  for (const br of BRIDGES) {
    addRoad(br.eastEdgeX + br.rampLen - 0.5, br.z, 141.5, br.z, 9.0);
  }
  addRoad(42, -114, 42, 124, 9.2); // Riverside boulevard across level crossings
  addRoad(82, -114, 82, 124, 9.2); // Central real-estate avenue across level crossings
  addRoad(138, -88, 138, 88, 8.2); // East ring avenue (clear of stadium & towers)
  addRoad(42, -26, 138, -26, 8.2);
  addRoad(42, 22, 138, 22, 8.2);

  // Zebra crosswalks at key intersections
  addCrosswalk(42, -31, 0);
  addCrosswalk(42, 17, 0);
  addCrosswalk(82, -21, 0);
  addCrosswalk(82, 17, 0);
  addCrosswalk(82, -31, 0);

  // Helper: sculpted glass-curtain high-rise with podium, setback tower, mullions & rooftop HVAC
  const addSkyscraper = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    glassMat: THREE.Material,
    accentHex: number,
    withHelipad = false
  ) => {
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);
    // Ground-level podium base
    const podium = new THREE.Mesh(trackG(new THREE.BoxGeometry(w + 3.6, 5.2, d + 3.6)), mats.concrete);
    podium.position.y = 2.6;
    podium.castShadow = true;
    podium.receiveShadow = true;
    tg.add(podium);
    // Glass entrance canopy
    const canopy = new THREE.Mesh(trackG(new THREE.BoxGeometry(w * 0.55, 0.3, 3.2)), glassMat);
    canopy.position.set(0, 4.4, d * 0.5 + 2.4);
    tg.add(canopy);
    // Main sculpted glass curtain shaft
    const towerH = h * 0.72;
    const shaft = new THREE.Mesh(trackG(new THREE.BoxGeometry(w, towerH, d)), glassMat);
    shaft.position.y = 5.2 + towerH * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    tg.add(shaft);
    // Setback upper tier
    const upperH = h * 0.28;
    const upper = new THREE.Mesh(trackG(new THREE.BoxGeometry(w * 0.8, upperH, d * 0.8)), glassMat);
    upper.position.y = 5.2 + towerH + upperH * 0.5;
    upper.castShadow = true;
    tg.add(upper);
    // Accent cornice & vertical facade fins
    const accentMat = trackM(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.65 }));
    const crown = new THREE.Mesh(trackG(new THREE.BoxGeometry(w * 0.84, 1.1, d * 0.84)), accentMat);
    crown.position.y = 5.2 + h + 0.55;
    tg.add(crown);
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, h, 0.5)), accentMat);
      fin.position.set(sx * (w * 0.5), 5.2 + h * 0.5, d * 0.5);
      tg.add(fin);
    }
    // Rooftop HVAC & Helipad
    const hvac = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.8, 1.4, 2.2)), mats.darkSteel);
    hvac.position.set(-w * 0.16, 5.2 + h + 1.6, -d * 0.16);
    tg.add(hvac);
    if (withHelipad) {
      const pad = new THREE.Mesh(trackG(new THREE.CylinderGeometry(3.2, 3.2, 0.25, 20)), mats.asphalt);
      pad.position.set(0, 5.2 + h + 1.25, 0);
      const ring = new THREE.Mesh(trackG(new THREE.RingGeometry(2.2, 2.6, 20)), trackM(new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 5.2 + h + 1.4, 0);
      tg.add(pad, ring);
    }
    group.add(tg);
  };

  // --- "OXY" OFFICE BLOCK (Landmark Signature Tower) ---
  addSkyscraper(58, -12, 13, 12, 34, mats.glassTeal, 0x0d9488, true);
  const oxySign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(8.5, 2.4, 0.35)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('OXY TOWER', 'Corporate Office Block', '#0f172a', '#2dd4bf', '#38bdf8'), emissive: 0x0d9488, emissiveIntensity: 0.35, roughness: 0.3 }))
  );
  oxySign.position.set(58, 38.5, -5.8);
  group.add(oxySign);
  const oxyDoorSign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(6.8, 1.5, 0.25)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('OXY', 'অক্সি অফিস ব্লক', '#115e59', '#f0fdfa'), roughness: 0.35 }))
  );
  oxyDoorSign.position.set(58, 5.2, -3.5);
  group.add(oxyDoorSign);

  // Additional real-estate glass-curtain skyline towers (clear setbacks from ALL roads!)
  addSkyscraper(58, 10, 11, 10, 22, mats.glassBlue, 0x3b82f6);
  addSkyscraper(118, -40, 12, 12, 30, mats.glassWarm, 0xd97706, true);
  addSkyscraper(122, 8, 11, 11, 26, mats.glassBlue, 0x0ea5e9);
  addSkyscraper(152, -8, 13, 12, 38, mats.glassTeal, 0x14b8a6);
  addSkyscraper(152, -46, 12, 10, 24, mats.glassBlue, 0x64748b);
  addSkyscraper(152, 42, 12, 11, 28, mats.glassWarm, 0xeab308);

  // --- SHOPPING MALL ---
  const mall = new THREE.Group();
  mall.position.set(62, 0, -54);
  const mBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(22, 10, 16)), mats.plasterWhite);
  mBase.position.y = 5;
  mBase.castShadow = true;
  mBase.receiveShadow = true;
  const mGlass = new THREE.Mesh(trackG(new THREE.BoxGeometry(18, 7.6, 16.3)), mats.glassBlue);
  mGlass.position.y = 4.6;
  const mBand = new THREE.Mesh(trackG(new THREE.BoxGeometry(23, 1.4, 17)), mats.redPaint);
  mBand.position.y = 10.2;
  const mSign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(9.6, 2.2, 0.3)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('CITY MALL', 'শপিং মল ও ফুড কোর্ট', '#1e293b', '#fef08a'), roughness: 0.35 }))
  );
  mSign.position.set(0, 11.9, 8.2);
  mall.add(mBase, mGlass, mBand, mSign);
  group.add(mall);

  // --- ENTERABLE MEDICAL CLINIC / HOSPITAL (Open Front Doorway, Reception & Patient Beds!) ---
  const hosp = new THREE.Group();
  hosp.position.set(62, 0, 44);
  const hFloor = new THREE.Mesh(trackG(new THREE.BoxGeometry(18.2, 0.3, 13.2)), mats.concrete);
  hFloor.position.y = 0.15;
  hFloor.receiveShadow = true;
  const hBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(18, 10.5, 0.45)), mats.plasterWhite);
  hBack.position.set(0, 5.4, -6.3);
  const hLeft = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 10.5, 13)), mats.plasterWhite);
  hLeft.position.set(-8.8, 5.4, 0);
  const hRight = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 10.5, 13)), mats.plasterWhite);
  hRight.position.set(8.8, 5.4, 0);
  // Split front walls leaving wide 3.8m open doorway facing +Z
  const hFrontL = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.1, 10.5, 0.45)), mats.plasterWhite);
  hFrontL.position.set(-5.45, 5.4, 6.3);
  const hFrontR = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.1, 10.5, 0.45)), mats.plasterWhite);
  hFrontR.position.set(5.45, 5.4, 6.3);
  const hLintel = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.0, 6.8, 0.48)), mats.plasterWhite);
  hLintel.position.set(0, 7.25, 6.3);
  const hRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(18.6, 1.0, 13.6)), mats.glassTeal);
  hRoof.position.y = 11.1;
  hRoof.castShadow = true;
  const hCanopy = new THREE.Mesh(trackG(new THREE.BoxGeometry(8, 0.45, 4.0)), mats.concrete);
  hCanopy.position.set(0, 3.9, 8.2);
  // Interior reception desk + 3 ward beds with blankets
  const hRec = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.0, 1.05, 1.2)), mats.wood);
  hRec.position.set(0, 0.65, 2.2);
  const blanketMat = trackM(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.85 }));
  for (const bx of [-5.8, -1.8, 5.8]) {
    const bedFrame = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.5, 0.55, 2.7)), mats.plasterWhite);
    bedFrame.position.set(bx, 0.45, -3.5);
    const bl = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.42, 0.14, 1.85)), blanketMat);
    bl.position.set(bx, 0.78, -3.9);
    hosp.add(bedFrame, bl);
  }
  // Red medical cross emblem
  const crossV = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 3.2, 0.3)), mats.redPaint);
  crossV.position.set(0, 8.6, 6.65);
  const crossH = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.2, 1.1, 0.3)), mats.redPaint);
  crossH.position.set(0, 8.6, 6.65);
  const hSign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(7.8, 1.65, 0.3)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('মেট্রো হাসপাতাল', 'Enterable Clinic · Wards & Doctors', '#991b1b', '#ffffff'), roughness: 0.38 }))
  );
  hSign.position.set(0, 4.95, 10.0);
  hosp.add(hFloor, hBack, hLeft, hRight, hFrontL, hFrontR, hLintel, hRoof, hCanopy, hRec, crossV, crossH, hSign);
  group.add(hosp);

  // --- GOVERNMENT CIVIC OFFICE (with 10-15 NPC Queue Plaza) ---
  const govt = new THREE.Group();
  govt.position.set(104, 0, -8);
  const gBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(20, 11.5, 14)), mats.plasterCream);
  gBase.position.y = 5.75;
  gBase.castShadow = true;
  const gPediment = new THREE.Mesh(trackG(new THREE.BoxGeometry(14, 1.6, 4.2)), mats.concrete);
  gPediment.position.set(0, 9.6, 8.2);
  for (let i = -2; i <= 2; i++) {
    const col = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.45, 0.55, 9.2, 10)), mats.plasterWhite);
    col.position.set(i * 2.8, 4.6, 9.2);
    col.castShadow = true;
    govt.add(col);
  }
  const gSign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(10, 2.0, 0.35)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('সরকারি অফিস', 'Civic Service Counter', '#14532d', '#fef9c3'), roughness: 0.42 }))
  );
  gSign.position.set(0, 10.9, 10.2);
  // Queue counter desk outside portico
  const qDesk = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 1.0, 1.4)), mats.wood);
  qDesk.position.set(0, 0.5, 11.4);
  govt.add(gBase, gPediment, gSign, qDesk);
  group.add(govt);

  // --- POST OFFICE (পোস্ট অফিস) with Red Mailbox, Counter & Signage ---
  const postOff = new THREE.Group();
  postOff.position.set(104, 0, 36);
  const poBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(13.2, 6.4, 9.4)), mats.plasterCream);
  poBody.position.y = 3.2;
  poBody.castShadow = true;
  poBody.receiveShadow = true;
  const poBand = new THREE.Mesh(trackG(new THREE.BoxGeometry(13.6, 1.0, 9.8)), mats.redPaint);
  poBand.position.y = 6.2;
  const poCanopy = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.2, 0.35, 3.2)), mats.redPaint);
  poCanopy.position.set(0, 3.7, 5.6);
  const poSign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(8.4, 1.75, 0.3)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('পোস্ট অফিস', 'Bangladesh Post Office', '#991b1b', '#fef08a'), roughness: 0.36 }))
  );
  poSign.position.set(0, 7.6, 4.9);
  // Iconic red cylindrical pillar mailbox outside
  const mbBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.36, 0.42, 1.55, 12)), mats.redPaint);
  mbBase.position.set(-4.8, 0.78, 6.2);
  mbBase.castShadow = true;
  const mbCap = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), mats.redPaint);
  mbCap.position.set(-4.8, 1.55, 6.2);
  const mbSlot = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 0.1, 0.1)), mats.darkSteel);
  mbSlot.position.set(-4.8, 1.25, 6.56);
  // Outdoor parcel counter desk
  const poCounter = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.4, 1.02, 1.15)), mats.wood);
  poCounter.position.set(0, 0.51, 5.8);
  postOff.add(poBody, poBand, poCanopy, poSign, mbBase, mbCap, mbSlot, poCounter);
  group.add(postOff);

  // --- DRIVING LICENSE OFFICE (ড্রাইভিং লাইসেন্স অফিস) with Counter & Queue Lane ---
  const licOff = new THREE.Group();
  licOff.position.set(86, 0, 44);
  const loBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(13.6, 7.4, 10.0)), mats.plasterWhite);
  loBody.position.y = 3.7;
  loBody.castShadow = true;
  loBody.receiveShadow = true;
  const loTrim = new THREE.Mesh(trackG(new THREE.BoxGeometry(14.0, 0.9, 10.4)), mats.glassTeal);
  loTrim.position.y = 7.4;
  const loAwning = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.6, 0.35, 3.0)), mats.glassBlue);
  loAwning.position.set(0, 3.8, 5.8);
  const loSign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(9.6, 1.8, 0.3)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('ড্রাইভিং লাইসেন্স অফিস', 'BRTA Driving License · Queue', '#0f172a', '#38bdf8', '#facc15'), roughness: 0.36 }))
  );
  loSign.position.set(0, 8.7, 5.2);
  const loDesk = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.4, 1.02, 1.15)), mats.wood);
  loDesk.position.set(0, 0.51, 6.2);
  // Queue stanchions & guide belt lane in front of Driving License counter
  for (let i = 0; i < 4; i++) {
    const pz = 8.0 + i * 3.8;
    const post = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.08, 1.0, 8)), mats.chrome);
    post.position.set(1.25, 0.5, pz);
    licOff.add(post);
    if (i < 3) {
      const belt = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.06, 0.09, 3.8)), mats.redPaint);
      belt.position.set(1.25, 0.92, pz + 1.9);
      licOff.add(belt);
    }
  }
  licOff.add(loBody, loTrim, loAwning, loSign, loDesk);
  group.add(licOff);

  // --- ENTERABLE UNIVERSITY CAMPUS (Open Doorway, Lobby, Blackboard & Desks!) ---
  const uni = new THREE.Group();
  uni.position.set(102, 0, -64);
  const uFloor = new THREE.Mesh(trackG(new THREE.BoxGeometry(24.2, 0.3, 12.4)), mats.concrete);
  uFloor.position.y = 0.15;
  uFloor.receiveShadow = true;
  const uBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(24, 8.4, 0.45)), mats.brick);
  uBack.position.set(0, 4.35, -5.8);
  const uLeft = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 8.4, 12)), mats.brick);
  uLeft.position.set(-11.8, 4.35, 0);
  const uRight = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 8.4, 12)), mats.brick);
  uRight.position.set(11.8, 4.35, 0);
  // Split front walls leaving wide 3.8m open doorway facing +Z
  const uFrontL = new THREE.Mesh(trackG(new THREE.BoxGeometry(10.1, 8.4, 0.45)), mats.brick);
  uFrontL.position.set(-6.95, 4.35, 5.8);
  const uFrontR = new THREE.Mesh(trackG(new THREE.BoxGeometry(10.1, 8.4, 0.45)), mats.brick);
  uFrontR.position.set(6.95, 4.35, 5.8);
  const uLintel = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.0, 4.8, 0.48)), mats.brick);
  uLintel.position.set(0, 6.2, 5.8);
  const uRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(24.8, 0.7, 12.8)), mats.plasterCream);
  uRoof.position.y = 8.9;
  uRoof.castShadow = true;
  const uTower = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 9.2, 4.2)), mats.plasterCream);
  uTower.position.set(0, 13.8, 0);
  uTower.castShadow = true;
  const uClock = new THREE.Mesh(trackG(new THREE.CircleGeometry(1.15, 16)), mats.plasterWhite);
  uClock.position.set(0, 15.6, 2.15);
  // Interior blackboard, Principal podium & student desks
  const board = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.8, 2.2, 0.14)), trackM(new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.9 })));
  board.position.set(0, 2.5, -5.4);
  const lectern = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.5, 1.05, 0.85)), mats.wood);
  lectern.position.set(0, 0.68, -3.4);
  for (const dx of [-5.8, 5.8]) {
    const desk = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.4, 0.75, 1.0)), mats.wood);
    desk.position.set(dx, 0.55, -1.0);
    uni.add(desk);
  }
  const uSign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(9.6, 1.9, 0.3)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('বিশ্ববিদ্যালয়', 'Enterable Campus · Principal & Students', '#1e3a8a', '#fef08a'), roughness: 0.4 }))
  );
  uSign.position.set(0, 9.8, 6.2);
  uni.add(uFloor, uBack, uLeft, uRight, uFrontL, uFrontR, uLintel, uRoof, uTower, uClock, board, lectern, uSign);
  group.add(uni);

  // --- STADIUM ---
  const stad = new THREE.Group();
  stad.position.set(111, 0, 74);
  const bowl = new THREE.Mesh(trackG(new THREE.CylinderGeometry(20, 17, 7.5, 28, 1, true)), mats.concrete);
  bowl.position.y = 3.75;
  bowl.material.side = THREE.DoubleSide;
  const rim = new THREE.Mesh(trackG(new THREE.TorusGeometry(20, 0.9, 10, 28)), mats.redPaint);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 7.5;
  const sPitch = new THREE.Mesh(trackG(new THREE.CircleGeometry(15.2, 24)), trackM(new THREE.MeshStandardMaterial({ map: tex.footballPitch, roughness: 0.9 })));
  sPitch.rotation.x = -Math.PI / 2;
  sPitch.position.y = 0.14;
  stad.add(bowl, rim, sPitch);
  // 4 Floodlight pylons
  const lightBulbMat = trackM(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8dc, emissiveIntensity: 1.4 }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pylon = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.28, 0.45, 19, 8)), mats.darkSteel);
    pylon.position.set(Math.cos(a) * 20.5, 9.5, Math.sin(a) * 20.5);
    const panel = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.2, 1.4, 0.4)), lightBulbMat);
    panel.position.set(Math.cos(a) * 20.2, 19.2, Math.sin(a) * 20.2);
    panel.lookAt(111, 0, 74);
    stad.add(pylon, panel);
  }
  group.add(stad);

  // --- Streetlights, Traffic Lights & Billboards ---
  const streetPoleGeo = trackG(new THREE.CylinderGeometry(0.09, 0.12, 6.2, 6));
  const streetArmGeo = trackG(new THREE.BoxGeometry(1.6, 0.12, 0.12));
  const streetBulbMat = trackM(new THREE.MeshStandardMaterial({ color: 0xfff2c2, emissive: 0xffd066, emissiveIntensity: 1.2 }));
  const lampCoords: [number, number][] = [
    [47, -20], [47, 4], [47, 28], [47, -40],
    [77, -20], [77, 4], [77, 28], [77, -40],
    [87, -14], [87, 12],
  ];
  for (const [lx, lz] of lampCoords) {
    const p = new THREE.Mesh(streetPoleGeo, mats.darkSteel);
    p.position.set(lx, 3.1, lz);
    const arm = new THREE.Mesh(streetArmGeo, mats.darkSteel);
    arm.position.set(lx - 0.65, 6.1, lz);
    const bulb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.24, 8, 8)), streetBulbMat);
    bulb.position.set(lx - 1.25, 5.95, lz);
    group.add(p, arm, bulb);
  }

  // Animated traffic lights at central intersections
  const trafficBulbs: { red: THREE.MeshStandardMaterial; green: THREE.MeshStandardMaterial; phase: number }[] = [];
  for (const [tx, tz, ph] of [[86.5, -21.5, 0], [46.5, 26.5, 3.1]]) {
    const tlPole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 6)), mats.darkSteel);
    tlPole.position.set(tx, 2.6, tz);
    const box = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.55, 1.5, 0.45)), mats.darkSteel);
    box.position.set(tx, 5.0, tz);
    const rMat = trackM(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 }));
    const gMat = trackM(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.1 }));
    const rBulb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.16, 8, 8)), rMat);
    rBulb.position.set(tx, 5.4, tz + 0.25);
    const gBulb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.16, 8, 8)), gMat);
    gBulb.position.set(tx, 4.6, tz + 0.25);
    group.add(tlPole, box, rBulb, gBulb);
    trafficBulbs.push({ red: rMat, green: gMat, phase: ph });
  }

  // City rooftop/roadside billboards
  const bbTex = tex.makeSign('BANGLA 3D STUDIO', 'Peaceful Village & Real-Estate City', '#0f172a', '#facc15', '#38bdf8');
  const bbBoard = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(9.6, 3.4, 0.28)),
    trackM(new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.32 }))
  );
  bbBoard.position.set(76, 8.8, -28);
  bbBoard.rotation.y = -0.35;
  const bbPole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.28, 0.34, 7.2, 8)), mats.darkSteel);
  bbPole.position.set(76, 3.6, -28);
  group.add(bbPole, bbBoard);

  return {
    group,
    update: (time: number) => {
      for (const tb of trafficBulbs) {
        const isGreen = Math.sin(time * 0.45 + tb.phase) > 0;
        tb.green.emissiveIntensity = isGreen ? 1.8 : 0.1;
        tb.red.emissiveIntensity = isGreen ? 0.1 : 1.8;
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
