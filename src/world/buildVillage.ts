import * as THREE from 'three';
import { SeededRng } from '../utils/rng';
import { TextureLibrary } from '../utils/textures';
import { MaterialPalette } from './materials';
import {
  BRIDGES,
  CATTLE_HAAT_BOUNDS,
  HOME_DOOR_POS,
  HOME_POST_POS,
  getRiverCenterX,
  getRiverHalfWidth,
} from './terrain';

export interface CropPlotRef {
  id: string;
  labelEn: string;
  labelBn: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  harvestedAt: number;
}

export interface SmokePuff {
  sprite: THREE.Sprite;
  origin: THREE.Vector3;
  phase: number;
  speed: number;
}

export interface VillageHandle {
  group: THREE.Group;
  cropPlots: CropPlotRef[];
  toteBagMeshes: THREE.Object3D[];
  gateBar: THREE.Mesh;
  gateStatusLight: THREE.Mesh;
  tyingPostPos: THREE.Vector3;
  homeDoorPos: THREE.Vector3;
  ropeRingPos: THREE.Vector3;
  addTilledFurrow: (x: number, z: number) => void;
  update: (time: number, gateOpen: boolean) => void;
  dispose: () => void;
}

export function buildVillage(tex: TextureLibrary, mats: MaterialPalette): VillageHandle {
  const group = new THREE.Group();
  group.name = 'BanglaVillage';
  const disposables: { dispose: () => void }[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const cropPlots: CropPlotRef[] = [];
  const toteBagMeshes: THREE.Object3D[] = [];
  const smokePuffs: SmokePuff[] = [];

  // Helper: add a grounded signboard on poles
  const addSignboard = (
    x: number,
    z: number,
    title: string,
    sub: string,
    bg: string,
    fg: string,
    rotY = 0,
    w = 4.6,
    h = 1.45,
    y = 3.2
  ) => {
    const sg = new THREE.Group();
    const sTex = tex.makeSign(title, sub, bg, fg);
    const sMat = trackM(new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.48, metalness: 0.08 }));
    const board = new THREE.Mesh(trackG(new THREE.BoxGeometry(w, h, 0.14)), sMat);
    board.position.y = y;
    board.castShadow = true;
    sg.add(board);
    const pGeo = trackG(new THREE.CylinderGeometry(0.08, 0.1, y - h * 0.5 + 0.1, 6));
    const leftP = new THREE.Mesh(pGeo, mats.bamboo);
    leftP.position.set(-w * 0.4, (y - h * 0.5) * 0.5, 0);
    const rightP = new THREE.Mesh(pGeo, mats.bamboo);
    rightP.position.set(w * 0.4, (y - h * 0.5) * 0.5, 0);
    sg.add(leftP, rightP);
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;
    group.add(sg);
  };

  // Helper: add cooking smoke puffs rising from a homestead
  const addSmoke = (x: number, y: number, z: number, seed: number) => {
    const sMat = trackM(
      new THREE.SpriteMaterial({ map: tex.smokePuff, transparent: true, opacity: 0.42, depthWrite: false })
    );
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(sMat);
      sp.scale.setScalar(1.2);
      sp.position.set(x, y + i * 1.1, z);
      group.add(sp);
      smokePuffs.push({ sprite: sp, origin: new THREE.Vector3(x, y, z), phase: seed + i * 0.25, speed: 0.22 + i * 0.02 });
    }
  };

  // Helper: road ribbon segment between two points
  const addRoadSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width: number,
    mat: THREE.Material,
    y = 0.04
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const geo = trackG(new THREE.PlaneGeometry(width, len));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5);
    mesh.rotation.y = angle;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // --- Winding Mud/Dirt Village Roads + Paved Rural Link Road to Bridges ---
  const mudPts: [number, number][] = [
    [-112, 24],
    [-90, 12],
    [-68, 8],
    [-46, -2],
    [-44, -22],
    [-68, -26],
    [-94, -36],
  ];
  for (let i = 0; i < mudPts.length - 1; i++) {
    addRoadSegment(mudPts[i][0], mudPts[i][1], mudPts[i + 1][0], mudPts[i + 1][1], 5.6, mats.mudRoad, 0.04);
  }
  // Vertical mud road to Haat & Crops
  addRoadSegment(-46, -2, -52, 28, 5.2, mats.mudRoad, 0.04);
  addRoadSegment(-52, 28, -64, 56, 5.4, mats.mudRoad, 0.04);
  addRoadSegment(-64, 48, -94, 56, 4.4, mats.mudRoad, 0.04);
  // Subtle puddles along mud road
  const puddleMat = trackM(
    new THREE.MeshPhysicalMaterial({ color: 0x4c7c92, roughness: 0.08, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.72 })
  );
  [
    [-58, 5],
    [-49, 14],
    [-47, -14],
    [-78, 10],
  ].forEach(([px, pz], idx) => {
    const p = new THREE.Mesh(trackG(new THREE.CircleGeometry(1.3 + (idx % 2) * 0.45, 14)), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.scale.set(1.3, 0.75, 1);
    p.position.set(px, 0.06, pz);
    group.add(p);
  });

  // Paved rural link roads to the two River Bridges ONLY
  for (const br of BRIDGES) {
    const westRampStart = br.westEdgeX - br.rampLen;
    addRoadSegment(-52, br.z, westRampStart + 0.5, br.z, 6.4, mats.asphalt, 0.05);
  }
  // Rural link connecting north-south village east edge
  addRoadSegment(-46, -44, -46, -2, 5.8, mats.asphalt, 0.05);
  addRoadSegment(-46, 28, -46, 48, 5.8, mats.asphalt, 0.05);

  // --- PLAYER HOME (Alamin's Homestead: Courtyard, Enterable Interior & Tying Post খুঁটি) ---
  const home = new THREE.Group();
  home.position.set(-56, 0, 14);
  // Courtyard packed-earth plinth
  const yard = new THREE.Mesh(trackG(new THREE.BoxGeometry(19, 0.14, 15)), mats.mudWall);
  yard.position.set(1.5, 0.07, 1.5);
  yard.receiveShadow = true;
  home.add(yard);
  // House floor plinth
  const floor = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.6, 0.4, 7.6)), mats.concrete);
  floor.position.y = 0.2;
  floor.receiveShadow = true;
  home.add(floor);
  // Enterable walls with wide front doorway opening facing +Z
  const backW = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.2, 3.3, 0.35)), mats.plasterCream);
  backW.position.set(0, 2.05, -3.5);
  backW.castShadow = true;
  home.add(backW);
  const leftW = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.35, 3.3, 7.2)), mats.plasterCream);
  leftW.position.set(-4.42, 2.05, 0);
  leftW.castShadow = true;
  home.add(leftW);
  const rightW = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.35, 3.3, 7.2)), mats.plasterCream);
  rightW.position.set(4.42, 2.05, 0);
  rightW.castShadow = true;
  home.add(rightW);
  // Front split walls leaving 2.4m enterable doorway
  const frontL = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.4, 3.3, 0.35)), mats.plasterCream);
  frontL.position.set(-2.9, 2.05, 3.5);
  frontL.castShadow = true;
  const frontR = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.4, 3.3, 0.35)), mats.plasterCream);
  frontR.position.set(2.9, 2.05, 3.5);
  frontR.castShadow = true;
  const lintel = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 0.85, 0.38)), mats.plasterCream);
  lintel.position.set(0, 3.28, 3.5);
  home.add(frontL, frontR, lintel);
  // Corrugated tin sloped dochala roof
  const roofL = new THREE.Mesh(trackG(new THREE.BoxGeometry(10.8, 0.16, 4.9)), mats.tinRoof);
  roofL.position.set(0, 4.35, -2.0);
  roofL.rotation.x = -0.34;
  roofL.castShadow = true;
  const roofR = new THREE.Mesh(trackG(new THREE.BoxGeometry(10.8, 0.16, 4.9)), mats.tinRoof);
  roofR.position.set(0, 4.35, 2.0);
  roofR.rotation.x = 0.34;
  roofR.castShadow = true;
  home.add(roofL, roofR);
  // Interior furniture (bed, wooden table, woven mat)
  const bed = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.1, 0.52, 2.9)), mats.wood);
  bed.position.set(-2.4, 0.66, -1.6);
  const quiltMat = trackM(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.9 }));
  const quilt = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.95, 0.16, 2.1)), quiltMat);
  quilt.position.set(-2.4, 0.98, -1.8);
  const hTable = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.4, 0.72, 0.9)), mats.wood);
  hTable.position.set(2.5, 0.76, -1.5);
  home.add(bed, quilt, hTable);
  // Veranda posts
  for (const px of [-4.2, -1.8, 1.8, 4.2]) {
    const vp = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.11, 0.12, 3.2, 8)), mats.wood);
    vp.position.set(px, 1.8, 4.7);
    home.add(vp);
  }
  const vRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.6, 0.12, 1.8)), mats.tinRoof);
  vRoof.position.set(0, 3.35, 4.4);
  vRoof.rotation.x = 0.18;
  home.add(vRoof);
  // Small courtyard cooking chula + smoke
  const chula = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.45, 0.55, 0.55, 8)), mats.mudWall);
  chula.position.set(-5.8, 0.4, 2.8);
  home.add(chula);
  addSmoke(-61.8, 1.3, 16.8, 0.1);
  // Concrete/Wooden Tying Post (খুঁটি) with iron rope ring!
  const postWorldX = HOME_POST_POS.x;
  const postWorldZ = HOME_POST_POS.z;
  const postGroup = new THREE.Group();
  postGroup.position.set(postWorldX, 0, postWorldZ);
  const postBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.42, 0.52, 0.25, 10)), mats.concrete);
  postBase.position.y = 0.12;
  const postShaft = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.18, 0.22, 1.65, 10)), mats.wood);
  postShaft.position.y = 0.92;
  postShaft.castShadow = true;
  const postCap = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.24, 0.2, 0.16, 10)), mats.concrete);
  postCap.position.y = 1.76;
  const ropeRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.24, 0.045, 8, 18)), mats.brassGold);
  ropeRing.position.set(0, 1.15, 0.22);
  ropeRing.rotation.x = Math.PI / 2;
  postGroup.add(postBase, postShaft, postCap, ropeRing);
  group.add(postGroup);
  addSignboard(-52.5, 22.8, 'আলামিনের বাড়ি', "Alamin's Home & খুঁটি", '#14532d', '#fef9c3', 0, 3.8, 1.2, 2.4);
  group.add(home);

  // Additional rural homesteads with cooking smoke
  const buildHut = (x: number, z: number, rotY: number, roofTint = 0, withSmoke = false) => {
    const h = new THREE.Group();
    const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.8, 2.7, 5.2)), roofTint === 1 ? mats.mudWall : mats.plasterCream);
    body.position.y = 1.35;
    body.castShadow = true;
    body.receiveShadow = true;
    h.add(body);
    const door = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 1.9, 0.12)), mats.wood);
    door.position.set(0, 0.95, 2.62);
    h.add(door);
    const rMat = roofTint === 1 ? mats.bamboo : mats.tinRoof;
    const rl = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.8, 0.14, 3.6)), rMat);
    rl.position.set(0, 3.35, -1.35);
    rl.rotation.x = -0.4;
    rl.castShadow = true;
    const rr = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.8, 0.14, 3.6)), rMat);
    rr.position.set(0, 3.35, 1.35);
    rr.rotation.x = 0.4;
    rr.castShadow = true;
    h.add(rl, rr);
    h.position.set(x, 0, z);
    h.rotation.y = rotY;
    group.add(h);
    if (withSmoke) addSmoke(x + 2.6, 1.8, z + 2.8, Math.random());
  };
  buildHut(-82, 28, 0.4, 0, true);
  buildHut(-76, -34, -0.5, 1, true);
  buildHut(-118, -18, 0.8, 0, true);
  buildHut(-108, 4, -0.2, 1, false);
  buildHut(-134, 48, 0.6, 0, true);

  // --- TRUE 3D BANYAN TREE CROSSROADS (বটগাছ — buttress roots, spreading limbs, aerial prop roots, alpha-cutout leafy canopy) ---
  const banyan = new THREE.Group();
  banyan.position.set(-48, 0, -3);
  const plinth = new THREE.Mesh(trackG(new THREE.CylinderGeometry(3.8, 4.2, 0.55, 16)), mats.brick);
  plinth.position.y = 0.27;
  plinth.receiveShadow = true;
  banyan.add(plinth);

  const barkMat = trackM(new THREE.MeshStandardMaterial({ map: tex.barkTex, roughness: 0.94, metalness: 0.0 }));
  const banyanLeafMat = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.leafCluster,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0,
    })
  );

  // Thick gnarled central trunk
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.3, 0),
    new THREE.Vector3(0.18, 1.9, -0.1),
    new THREE.Vector3(-0.12, 3.6, 0.14),
    new THREE.Vector3(0, 5.1, 0),
  ]);
  const mainTrunk = new THREE.Mesh(trackG(new THREE.TubeGeometry(mainCurve, 12, 1.05, 10, false)), barkMat);
  mainTrunk.castShadow = true;
  mainTrunk.receiveShadow = true;
  banyan.add(mainTrunk);

  // 7 Massive flared root buttresses gripping the plinth & soil
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.18;
    const buttressCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.72, 2.35, Math.sin(a) * 0.72),
      new THREE.Vector3(Math.cos(a) * 1.45, 1.12, Math.sin(a) * 1.45),
      new THREE.Vector3(Math.cos(a) * 2.35, 0.35, Math.sin(a) * 2.35),
      new THREE.Vector3(Math.cos(a) * 2.95, 0.05, Math.sin(a) * 2.95),
    ]);
    const buttress = new THREE.Mesh(trackG(new THREE.TubeGeometry(buttressCurve, 8, 0.36, 7, false)), barkMat);
    buttress.castShadow = true;
    banyan.add(buttress);
  }

  // 6 Spreading primary branches + 12 forked secondary limbs + hanging aerial prop roots
  const bCardGeo = trackG(new THREE.PlaneGeometry(3.4, 3.1));
  const branchTips: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.14;
    const reach = 4.6 + (i % 2) * 1.15;
    const lift = 6.2 + (i % 3) * 0.65;
    const midPt = new THREE.Vector3(Math.cos(a) * reach * 0.52, 5.4 + (i % 2) * 0.4, Math.sin(a) * reach * 0.52);
    const tipPt = new THREE.Vector3(Math.cos(a) * reach, lift, Math.sin(a) * reach);
    const pCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.35, 4.45, Math.sin(a) * 0.35),
      midPt,
      tipPt,
    ]);
    const pBranch = new THREE.Mesh(trackG(new THREE.TubeGeometry(pCurve, 10, 0.34, 7, false)), barkMat);
    pBranch.castShadow = true;
    banyan.add(pBranch);
    branchTips.push(tipPt);

    // 2 forked secondary limbs off each primary branch
    for (const sSign of [-1, 1]) {
      const sa = a + sSign * 0.52;
      const sTip = new THREE.Vector3(
        midPt.x + Math.cos(sa) * 3.1,
        lift + 1.0 + (sSign > 0 ? 0.5 : -0.2),
        midPt.z + Math.sin(sa) * 3.1
      );
      const sCurve = new THREE.CatmullRomCurve3([
        midPt,
        new THREE.Vector3((midPt.x + sTip.x) * 0.5, midPt.y + 0.85, (midPt.z + sTip.z) * 0.5),
        sTip,
      ]);
      const sBranch = new THREE.Mesh(trackG(new THREE.TubeGeometry(sCurve, 7, 0.16, 6, false)), barkMat);
      banyan.add(sBranch);
      branchTips.push(sTip);
    }

    // 3 hanging aerial prop roots per primary branch reaching down to earth/plinth
    for (let r = 0; r < 3; r++) {
      const frac = 0.42 + r * 0.25;
      const rp = pCurve.getPoint(frac);
      const radOut = Math.hypot(rp.x, rp.z);
      const floorY = radOut < 3.7 ? 0.48 : 0.0;
      const rootLen = Math.max(2.0, rp.y - floorY);
      const aerialCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(rp.x, rp.y - 0.05, rp.z),
        new THREE.Vector3(rp.x + Math.sin(i + r) * 0.18, rp.y - rootLen * 0.5, rp.z + Math.cos(i + r) * 0.16),
        new THREE.Vector3(rp.x + Math.sin(i + r) * 0.08, floorY, rp.z + Math.cos(i + r) * 0.08),
      ]);
      const aRoot = new THREE.Mesh(trackG(new THREE.TubeGeometry(aerialCurve, 7, 0.055 + (r === 1 ? 0.03 : 0), 5, false)), barkMat);
      banyan.add(aRoot);
    }
  }

  // Wide layered alpha-cutout leafy canopy clusters around branch tips + crown center (sunlight gaps!)
  branchTips.push(
    new THREE.Vector3(0, 7.7, 0),
    new THREE.Vector3(1.5, 8.2, -1.2),
    new THREE.Vector3(-1.4, 8.0, 1.3),
    new THREE.Vector3(0.4, 8.6, 0.5)
  );
  branchTips.forEach((pt, idx) => {
    for (let c = 0; c < 3; c++) {
      const card = new THREE.Mesh(bCardGeo, banyanLeafMat);
      card.position.set(
        pt.x + Math.sin(idx * 2.3 + c * 2.1) * 0.9,
        pt.y + 0.35 + (c === 2 ? 0.6 : -0.2),
        pt.z + Math.cos(idx * 1.9 + c * 2.4) * 0.9
      );
      card.rotation.set((c === 2 ? -0.95 : -0.25) + (idx % 3) * 0.12, idx * 0.8 + c * 1.15, (c - 1) * 0.25);
      const cs = 0.88 + ((idx + c) % 3) * 0.18;
      card.scale.set(cs, cs, 1);
      card.castShadow = true;
      banyan.add(card);
    }
  });
  group.add(banyan);

  // --- TEA STALL (চায়ের দোকান) + Fuchka & Chanachur Stalls ---
  const teaStall = new THREE.Group();
  teaStall.position.set(-37, 0, -12);
  const teaCounter = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.8, 1.0, 1.1)), mats.wood);
  teaCounter.position.y = 0.5;
  teaCounter.castShadow = true;
  teaStall.add(teaCounter);
  // Roof posts & tin awning
  for (const [px, pz] of [[-1.9, -1.2], [1.9, -1.2], [-1.9, 1.2], [1.9, 1.2]]) {
    const p = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.07, 0.08, 2.6, 6)), mats.bamboo);
    p.position.set(px, 1.3, pz);
    teaStall.add(p);
  }
  const teaRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.8, 0.12, 3.6)), mats.tinRoof);
  teaRoof.position.set(0, 2.65, 0);
  teaRoof.rotation.x = 0.14;
  teaRoof.castShadow = true;
  teaStall.add(teaRoof);
  // Tea kettle on counter
  const kettle = new THREE.Mesh(trackG(new THREE.LatheGeometry([new THREE.Vector2(0,0), new THREE.Vector2(0.22,0.02), new THREE.Vector2(0.24,0.2), new THREE.Vector2(0.14,0.34), new THREE.Vector2(0.08,0.38)], 10)), mats.chrome);
  kettle.position.set(-0.9, 1.0, 0);
  teaStall.add(kettle);
  // Murubbi benches
  for (const bz of [2.1, 3.4]) {
    const bench = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.2, 0.12, 0.5)), mats.wood);
    bench.position.set(0, 0.48, bz);
    teaStall.add(bench);
  }
  group.add(teaStall);
  addSignboard(-37, -12, 'চায়ের দোকান', 'Tea Stall · Murubbi Adda', '#7c2d12', '#fef3c7', 0, 4.0, 1.1, 3.3);
  addSmoke(-37.9, 1.5, -12, 0.4);

  // Fuchka & Chanachur carts
  const makeFoodCart = (x: number, z: number, title: string, bg: string) => {
    const cart = new THREE.Group();
    const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.1, 0.9, 1.15)), mats.wood);
    body.position.y = 0.95;
    cart.add(body);
    const wheelGeo = trackG(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12));
    wheelGeo.rotateX(Math.PI / 2);
    for (const sx of [-0.75, 0.75]) {
      const w = new THREE.Mesh(wheelGeo, mats.darkSteel);
      w.position.set(sx, 0.42, 0.6);
      cart.add(w);
    }
    const umbrella = new THREE.Mesh(trackG(new THREE.ConeGeometry(1.5, 0.55, 8)), trackM(new THREE.MeshStandardMaterial({ color: bg, roughness: 0.7 })));
    umbrella.position.y = 2.4;
    const pole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.04, 0.05, 1.4, 6)), mats.bamboo);
    pole.position.y = 1.65;
    cart.add(pole, umbrella);
    cart.position.set(x, 0, z);
    group.add(cart);
    addSignboard(x, z - 1.1, title, '', bg, '#ffffff', 0, 2.5, 0.75, 2.9);
  };
  makeFoodCart(-32, -5, 'ফুচকা', '#b91c1c');
  makeFoodCart(-32, -16, 'চানাচুর', '#0369a1');

  // --- KACHA BAZAAR (কাঁচা বাজার) with Carryable Tote Bags ---
  const bazaar = new THREE.Group();
  bazaar.position.set(-66, 0, -16);
  const veggieColors = [0x16a34a, 0xd97706, 0xb91c1c, 0x65a30d, 0x7e22ce];
  for (let i = 0; i < 4; i++) {
    const sx = (i - 1.5) * 4.2;
    const stall = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.2, 0.9, 1.8)), mats.wood);
    stall.position.set(sx, 0.45, 0);
    stall.castShadow = true;
    bazaar.add(stall);
    const roof = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.6, 0.1, 2.6)), mats.bamboo);
    roof.position.set(sx, 2.5, 0);
    bazaar.add(roof);
    for (const px of [-1.5, 1.5]) {
      const post = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.07, 2.5, 5)), mats.bamboo);
      post.position.set(sx + px, 1.25, -0.9);
      bazaar.add(post);
    }
    // Produce mounds
    for (let j = 0; j < 3; j++) {
      const m = new THREE.Mesh(
        trackG(new THREE.SphereGeometry(0.35, 8, 6)),
        trackM(new THREE.MeshStandardMaterial({ color: veggieColors[(i + j) % veggieColors.length], roughness: 0.78 }))
      );
      m.scale.set(1.2, 0.65, 1.0);
      m.position.set(sx + (j - 1) * 0.85, 0.95, -0.2);
      bazaar.add(m);
    }
  }
  // Carryable woven tote bags on front edge
  const toteMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.88 }));
  const toteCoords = [
    [-64, -14.2],
    [-68, -14.2],
    [-60, -14.2],
  ];
  toteCoords.forEach(([tx, tz], idx) => {
    const bag = new THREE.Group();
    const bBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.5, 0.56, 0.28)), toteMat);
    bBody.position.y = 0.28;
    const handle = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.16, 0.03, 6, 12, Math.PI)), mats.ropeMat);
    handle.position.y = 0.56;
    bag.add(bBody, handle);
    bag.position.set(tx, 0.9, tz);
    bag.userData = { interactKind: 'tote', id: `tote_${idx}` };
    group.add(bag);
    toteBagMeshes.push(bag);
  });
  group.add(bazaar);
  addSignboard(-66, -19.2, 'কাঁচা বাজার', 'Fresh Produce & Tote Bags', '#15803d', '#fef9c3', 0, 5.2, 1.3, 3.6);

  // --- PAROTA HOTEL (পরোটা হোটেল) with Outdoor Caller & Indoor Seating ---
  const hotel = new THREE.Group();
  hotel.position.set(-56, 0, -29);
  const hFloor = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.2, 0.25, 6.4)), mats.concrete);
  hFloor.position.y = 0.12;
  hotel.add(hFloor);
  const hBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.0, 3.2, 0.3)), mats.plasterWhite);
  hBack.position.set(0, 1.85, -3.0);
  const hSideL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.3, 3.2, 6.2)), mats.plasterWhite);
  hSideL.position.set(-4.35, 1.85, 0);
  const hSideR = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.3, 3.2, 6.2)), mats.plasterWhite);
  hSideR.position.set(4.35, 1.85, 0);
  const hRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.8, 0.22, 7.2)), mats.tinRoof);
  hRoof.position.set(0, 3.55, 0.2);
  hRoof.castShadow = true;
  hotel.add(hBack, hSideL, hSideR, hRoof);
  // Indoor seating tables
  for (const tx of [-2.2, 2.2]) {
    const tTop = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.0, 0.1, 1.1)), mats.wood);
    tTop.position.set(tx, 0.9, -0.5);
    const tLeg = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 0.78, 0.8)), mats.darkSteel);
    tLeg.position.set(tx, 0.45, -0.5);
    hotel.add(tTop, tLeg);
  }
  // Outdoor tawa griddle
  const tawa = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 14)), mats.darkSteel);
  tawa.position.set(0, 1.05, 3.0);
  const stove = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.5, 0.92, 1.1)), mats.brick);
  stove.position.set(0, 0.5, 3.0);
  hotel.add(stove, tawa);
  group.add(hotel);
  addSignboard(-56, -25.2, 'পরোটা হোটেল', 'Parota · Bhaji · Cha', '#9a3412', '#fef08a', 0, 5.2, 1.35, 4.2);

  // --- GREEN-DOMED MOSQUE (জামে মসজিদ) ---
  const mosque = new THREE.Group();
  mosque.position.set(-96, 0, -12);
  const mYard = new THREE.Mesh(trackG(new THREE.BoxGeometry(18, 0.2, 16)), mats.plasterWhite);
  mYard.position.y = 0.1;
  mYard.receiveShadow = true;
  mosque.add(mYard);
  const mHall = new THREE.Mesh(trackG(new THREE.BoxGeometry(11.5, 5.2, 9.5)), mats.plasterWhite);
  mHall.position.set(-1.5, 2.8, 0);
  mHall.castShadow = true;
  mosque.add(mHall);
  const mParapet = new THREE.Mesh(trackG(new THREE.BoxGeometry(12.2, 0.65, 10.2)), mats.mosqueGreen);
  mParapet.position.set(-1.5, 5.65, 0);
  mosque.add(mParapet);
  // Central green dome + brass crescent finial
  const dome = new THREE.Mesh(trackG(new THREE.SphereGeometry(3.2, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2)), mats.mosqueGreen);
  dome.position.set(-1.5, 5.85, 0);
  dome.castShadow = true;
  const finial = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.1, 1.4, 8)), mats.brassGold);
  finial.position.set(-1.5, 9.45, 0);
  const crescent = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.32, 0.06, 6, 12, Math.PI * 1.4)), mats.brassGold);
  crescent.position.set(-1.5, 10.25, 0);
  crescent.rotation.z = 0.4;
  mosque.add(dome, finial, crescent);
  // Tall Minaret
  const minaret = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.85, 1.15, 13.5, 12)), mats.plasterWhite);
  minaret.position.set(5.8, 6.8, -2.5);
  minaret.castShadow = true;
  const mDome = new THREE.Mesh(trackG(new THREE.SphereGeometry(1.05, 12, 10)), mats.mosqueGreen);
  mDome.position.set(5.8, 13.7, -2.5);
  const mFinial = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.08, 1.2, 6)), mats.brassGold);
  mFinial.position.set(5.8, 15.1, -2.5);
  mosque.add(minaret, mDome, mFinial);
  group.add(mosque);
  addSignboard(-87.5, -6, 'জামে মসজিদ', 'Village Mosque', '#065f46', '#fef9c3', Math.PI / 2, 3.8, 1.1, 2.8);

  // --- ENTERABLE MADRASA (মাদ্রাসা) at (-92, -44) with courtyard & classrooms ---
  const madrasa = new THREE.Group();
  madrasa.position.set(-92, 0, -44);

  // Paved brick-bordered courtyard extending south (+Z)
  const madYard = new THREE.Mesh(trackG(new THREE.BoxGeometry(20, 0.12, 11.4)), mats.concrete);
  madYard.position.set(0, 0.06, 9.7);
  madYard.receiveShadow = true;
  madrasa.add(madYard);
  // Low courtyard side & front walls leaving a wide 6m open center gate
  const mGreenTrim = trackM(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.7 }));
  for (const sx of [-1, 1]) {
    const sideWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 1.05, 11.4)), mats.plasterCream);
    sideWall.position.set(sx * 9.8, 0.52, 9.7);
    sideWall.castShadow = true;
    const frontWing = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.8, 1.05, 0.45)), mats.plasterCream);
    frontWing.position.set(sx * 6.4, 0.52, 15.2);
    frontWing.castShadow = true;
    const gatePillar = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.7, 2.35, 0.7)), mGreenTrim);
    gatePillar.position.set(sx * 3.1, 1.18, 15.2);
    madrasa.add(sideWall, frontWing, gatePillar);
  }
  // Courtyard gate arch beam
  const gateArch = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.9, 0.55, 0.6)), mGreenTrim);
  gateArch.position.set(0, 2.55, 15.2);
  madrasa.add(gateArch);

  // Main Madrasa hall floor
  const mFloor = new THREE.Mesh(trackG(new THREE.BoxGeometry(18.0, 0.16, 8.6)), mats.concrete);
  mFloor.position.set(0, 0.08, 0);
  mFloor.receiveShadow = true;
  madrasa.add(mFloor);

  // Hollow enterable walls (split front wall with wide 3.8m open doorway!)
  const mBackWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(18.0, 4.5, 0.45)), mats.plasterCream);
  mBackWall.position.set(0, 2.25, -4.1);
  mBackWall.castShadow = true;
  const mLeftWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 4.5, 8.6)), mats.plasterCream);
  mLeftWall.position.set(-8.8, 2.25, 0);
  mLeftWall.castShadow = true;
  const mRightWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 4.5, 8.6)), mats.plasterCream);
  mRightWall.position.set(8.8, 2.25, 0);
  mRightWall.castShadow = true;
  const mFrontL = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.1, 4.5, 0.45)), mats.plasterCream);
  mFrontL.position.set(-5.45, 2.25, 4.1);
  mFrontL.castShadow = true;
  const mFrontR = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.1, 4.5, 0.45)), mats.plasterCream);
  mFrontR.position.set(5.45, 2.25, 4.1);
  mFrontR.castShadow = true;
  // Doorway header above open entrance
  const mDoorHeader = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.0, 1.35, 0.48)), mGreenTrim);
  mDoorHeader.position.set(0, 3.82, 4.1);
  madrasa.add(mBackWall, mLeftWall, mRightWall, mFrontL, mFrontR, mDoorHeader);

  // Emerald roofline parapet + graceful decorative Madrasa dome & crescent finial
  const mRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(19.0, 0.42, 9.6)), mGreenTrim);
  mRoof.position.y = 4.65;
  mRoof.castShadow = true;
  const madDome = new THREE.Mesh(trackG(new THREE.SphereGeometry(2.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)), mats.mosqueGreen);
  madDome.position.set(0, 4.85, 0);
  const madFinial = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.08, 1.25, 6)), mats.brassGold);
  madFinial.position.set(0, 7.55, 0);
  madrasa.add(mRoof, madDome, madFinial);

  // Veranda colonnade pillars along front courtyard porch
  for (const px of [-7.5, -5.0, -2.5, 2.5, 5.0, 7.5]) {
    const p = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 4.3, 0.32)), mats.plasterWhite);
    p.position.set(px, 2.15, 5.4);
    madrasa.add(p);
  }
  const mPorchRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(18.6, 0.25, 1.9)), mGreenTrim);
  mPorchRoof.position.set(0, 4.35, 4.9);
  madrasa.add(mPorchRoof);

  // Interior Classroom Furnishings: woven floor mats, low wooden study desks (rehal), books, chalkboard & ustad desk
  const matMat = trackM(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.92 }));
  const boardMat = trackM(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }));
  const bookMat = trackM(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 }));
  for (const wingX of [-4.9, 4.9]) {
    const floorMat = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.2, 0.05, 5.2)), matMat);
    floorMat.position.set(wingX, 0.18, -0.3);
    madrasa.add(floorMat);
    for (const rz of [-1.2, 0.9]) {
      const bench = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.4, 0.34, 0.55)), mats.wood);
      bench.position.set(wingX, 0.36, rz);
      madrasa.add(bench);
      for (const bx of [-1.3, 0, 1.3]) {
        const book = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.36, 0.06, 0.28)), bookMat);
        book.position.set(wingX + bx, 0.56, rz);
        madrasa.add(book);
      }
    }
  }
  // Chalkboard & Ustad (teacher) desk at center back wall
  const board = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 1.7, 0.08)), boardMat);
  board.position.set(0, 2.35, -3.78);
  const ustadDesk = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.0, 0.78, 0.9)), mats.wood);
  ustadDesk.position.set(0, 0.55, -2.6);
  ustadDesk.castShadow = true;
  madrasa.add(board, ustadDesk);

  // Courtyard flagpole (Bangladesh flag)
  const fPole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.08, 6.5, 8)), mats.chrome);
  fPole.position.set(-7.6, 3.25, 11.2);
  const flag = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.7, 1.05, 0.04)), trackM(new THREE.MeshStandardMaterial({ color: 0x006a4e, roughness: 0.7 })));
  flag.position.set(-6.72, 5.8, 11.2);
  const sunDisc = new THREE.Mesh(trackG(new THREE.CircleGeometry(0.28, 14)), trackM(new THREE.MeshBasicMaterial({ color: 0xf42a41, side: THREE.DoubleSide })));
  sunDisc.position.set(-6.84, 5.8, 11.23);
  madrasa.add(fPole, flag, sunDisc);

  group.add(madrasa);
  addSignboard(-92, -39.4, 'মাদ্রাসা', 'Islamic Madrasa', '#065f46', '#fef08a', 0, 5.3, 1.25, 4.0);
  addSignboard(-92, -28.7, 'মাদ্রাসা', 'Enterable Courtyard', '#065f46', '#fef9c3', 0, 2.7, 0.85, 3.4);

  // --- FOOTBALL FIELD (খেলার মাঠ) ---
  const pitch = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(34, 20)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.footballPitch, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 }))
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(-114, 0.05, 24);
  pitch.receiveShadow = true;
  group.add(pitch);
  const postMat = mats.plasterWhite;
  for (const side of [-1, 1]) {
    const gx = -114 + side * 15.6;
    const gl = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6)), postMat);
    gl.position.set(gx, 1.3, 21.4);
    const gr = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6)), postMat);
    gr.position.set(gx, 1.3, 26.6);
    const gBar = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 6)), postMat);
    gBar.rotation.x = Math.PI / 2;
    gBar.position.set(gx, 2.6, 24);
    group.add(gl, gr, gBar);
  }

  // --- 6 LUSH CROP PLOTS (Dense Swaying Paddy with Water Sheen, Corn, Potato, Shaak, Mula, Gajor) ---
  const cropSpecs = [
    { id: 'paddy', en: 'Paddy (Dhan)', bn: 'ধান', x: -108, z: 54, soil: 0x4f3c26, plant: 0x84cc16, h: 1.05, style: 'paddy' },
    { id: 'corn', en: 'Corn (Bhutta)', bn: 'ভুট্টা', x: -94, z: 54, soil: 0x523c28, plant: 0x3f8f29, h: 1.65, style: 'stalk' },
    { id: 'potato', en: 'Potato (Alu)', bn: 'আলু', x: -108, z: 66, soil: 0x6b4d32, plant: 0x4d7c0f, h: 0.45, style: 'mound' },
    { id: 'shaak', en: 'Leafy Shaak', bn: 'শাক', x: -94, z: 66, soil: 0x4f3b26, plant: 0x16a34a, h: 0.35, style: 'leaf' },
    { id: 'mula', en: 'Radish (Mula)', bn: 'মূলা', x: -108, z: 78, soil: 0x5b422a, plant: 0x22c55e, h: 0.38, style: 'root' },
    { id: 'gajor', en: 'Carrot (Gajor)', bn: 'গাজর', x: -94, z: 78, soil: 0x5d442b, plant: 0xea580c, h: 0.42, style: 'root' },
  ];
  const paddyWaterMat = trackM(
    new THREE.MeshPhysicalMaterial({ color: 0x3f6e5c, roughness: 0.08, metalness: 0.15, clearcoat: 1, transparent: true, opacity: 0.55 })
  );
  const swayingPaddyGroups: THREE.Object3D[] = [];
  const rngCrop = new SeededRng(331);
  for (const cs of cropSpecs) {
    const plot = new THREE.Group();
    plot.position.set(cs.x, 0, cs.z);
    // Raised earthen bund frame around each plot
    const bedMesh = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(11.4, 0.22, 9.0)),
      trackM(new THREE.MeshStandardMaterial({ color: cs.soil, roughness: 0.96 }))
    );
    bedMesh.position.y = 0.11;
    bedMesh.receiveShadow = true;
    plot.add(bedMesh);
    for (const sz of [-4.5, 4.5]) {
      const bund = new THREE.Mesh(trackG(new THREE.BoxGeometry(11.6, 0.36, 0.48)), mats.mudWall);
      bund.position.set(0, 0.18, sz);
      plot.add(bund);
    }

    const plantGroup = new THREE.Group();
    if (cs.style === 'paddy') {
      // Shimmering irrigated paddy water sheet reflecting sky along muddy bunds
      const wSheet = new THREE.Mesh(trackG(new THREE.PlaneGeometry(10.8, 8.4)), paddyWaterMat);
      wSheet.rotation.x = -Math.PI / 2;
      wSheet.position.y = 0.24;
      plot.add(wSheet);

      // Dense multi-blade arching rice clumps (crossed alpha-cutout stalks with nodes & golden-green grain panicles!)
      const clumpGeo = trackG(new THREE.PlaneGeometry(1.18, 1.38));
      clumpGeo.translate(0, 0.64, 0);
      const clumpMat = trackM(
        new THREE.MeshStandardMaterial({
          map: tex.paddyClump,
          alphaTest: 0.36,
          side: THREE.DoubleSide,
          roughness: 0.8,
          metalness: 0.0,
        })
      );
      const clumpCount = 110;
      const inst = new THREE.InstancedMesh(clumpGeo, clumpMat, clumpCount * 2);
      const d = new THREE.Object3D();
      const col = new THREE.Color();
      let placedP = 0;
      for (let i = 0; i < clumpCount; i++) {
        const px = rngCrop.range(-4.85, 4.85);
        const pz = rngCrop.range(-3.7, 3.7);
        const baseYaw = rngCrop.range(0, Math.PI);
        const sc = rngCrop.range(0.84, 1.24);
        const golden = Math.sin(px * 0.45 + pz * 0.25) > 0.15;
        col.setHex(golden ? 0xffe89e : 0xd8f0b8).offsetHSL(rngCrop.range(-0.02, 0.02), 0, rngCrop.range(-0.06, 0.05));
        for (let c = 0; c < 2; c++) {
          d.position.set(px, 0.22, pz);
          d.rotation.set(rngCrop.range(-0.06, 0.06), baseYaw + c * (Math.PI / 2), rngCrop.range(-0.08, 0.08));
          d.scale.setScalar(sc);
          d.updateMatrix();
          inst.setMatrixAt(placedP, d.matrix);
          inst.setColorAt(placedP, col);
          placedP++;
        }
      }
      inst.count = placedP;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      plantGroup.add(inst);
      swayingPaddyGroups.push(plantGroup);
    } else if (cs.id === 'corn') {
      // Realistic Corn/Maize (ভুট্টা গাছ): segmented tall stalks, broad alternating strap leaves, tassels & husks/cobs!
      const cornCount = 35;
      const segGeo = trackG(new THREE.CylinderGeometry(0.055, 0.082, 2.05, 6));
      segGeo.translate(0, 1.02, 0);
      const nodeGeo = trackG(new THREE.CylinderGeometry(0.088, 0.088, 0.05, 6));
      const leafGeo = trackG(new THREE.PlaneGeometry(0.24, 1.08, 1, 4));
      leafGeo.rotateX(-Math.PI / 2);
      leafGeo.translate(0, 0, 0.54);
      const lPos = leafGeo.attributes.position;
      for (let vi = 0; vi < lPos.count; vi++) {
        const lz = lPos.getZ(vi);
        const lt = THREE.MathUtils.clamp(lz / 1.08, 0, 1);
        lPos.setY(vi, Math.sin(lt * Math.PI * 0.72) * 0.22 - Math.pow(lt, 2.1) * 0.42);
      }
      leafGeo.computeVertexNormals();
      leafGeo.computeBoundingSphere();
      const tasselGeo = trackG(new THREE.ConeGeometry(0.11, 0.42, 5));
      tasselGeo.translate(0, 0.21, 0);
      const cobGeo = trackG(new THREE.CylinderGeometry(0.065, 0.085, 0.34, 6));

      const cornStalkMat = trackM(new THREE.MeshStandardMaterial({ color: 0x3b7a24, roughness: 0.82 }));
      const cornLeafMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4b932b, roughness: 0.78, side: THREE.DoubleSide }));
      const tasselMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd9a841, roughness: 0.88 }));
      const cobMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd4b23c, roughness: 0.72 }));

      const stalkInst = new THREE.InstancedMesh(segGeo, cornStalkMat, cornCount);
      const nodeInst = new THREE.InstancedMesh(nodeGeo, cornStalkMat, cornCount * 3);
      const leafInst = new THREE.InstancedMesh(leafGeo, cornLeafMat, cornCount * 5);
      const tasselInst = new THREE.InstancedMesh(tasselGeo, tasselMat, cornCount);
      const cobInst = new THREE.InstancedMesh(cobGeo, cobMat, cornCount * 2);

      const d = new THREE.Object3D();
      let ci = 0;
      for (let ix = -4.2; ix <= 4.21; ix += 1.4) {
        for (let iz = -3.0; iz <= 3.01; iz += 1.5) {
          if (ci >= cornCount) break;
          const px = ix + rngCrop.range(-0.18, 0.18);
          const pz = iz + rngCrop.range(-0.18, 0.18);
          const sc = rngCrop.range(0.86, 1.18);
          const yaw = rngCrop.range(0, Math.PI * 2);

          d.position.set(px, 0.22, pz);
          d.rotation.set(rngCrop.range(-0.04, 0.04), yaw, rngCrop.range(-0.04, 0.04));
          d.scale.setScalar(sc);
          d.updateMatrix();
          stalkInst.setMatrixAt(ci, d.matrix);

          // 3 distinct stem segment nodes
          for (let n = 0; n < 3; n++) {
            d.position.set(px, 0.22 + (0.48 + n * 0.5) * sc, pz);
            d.rotation.set(0, 0, 0);
            d.scale.setScalar(sc);
            d.updateMatrix();
            nodeInst.setMatrixAt(ci * 3 + n, d.matrix);
          }

          // 5 broad strap-like arching leaves at alternating heights & angles
          for (let l = 0; l < 5; l++) {
            const ly = 0.22 + (0.48 + l * 0.31) * sc;
            d.position.set(px, ly, pz);
            d.rotation.set(-0.22, yaw + l * 1.38, 0, 'YXZ');
            d.scale.setScalar(sc * (0.85 + (l === 2 ? 0.2 : 0)));
            d.updateMatrix();
            leafInst.setMatrixAt(ci * 5 + l, d.matrix);
          }

          // Top golden tassel
          d.position.set(px, 0.22 + 2.02 * sc, pz);
          d.rotation.set(0, yaw, 0);
          d.scale.setScalar(sc);
          d.updateMatrix();
          tasselInst.setMatrixAt(ci, d.matrix);

          // 2 tucked husks/cobs angling gently out from mid-stalk
          for (let b = 0; b < 2; b++) {
            const ba = yaw + b * Math.PI + 0.4;
            d.position.set(px + Math.cos(ba) * 0.1 * sc, 0.22 + (0.98 + b * 0.36) * sc, pz + Math.sin(ba) * 0.1 * sc);
            d.rotation.set(0.38 * (b === 0 ? 1 : -1), ba, 0.35);
            d.scale.setScalar(sc);
            d.updateMatrix();
            cobInst.setMatrixAt(ci * 2 + b, d.matrix);
          }
          ci++;
        }
      }
      stalkInst.count = ci;
      nodeInst.count = ci * 3;
      leafInst.count = ci * 5;
      tasselInst.count = ci;
      cobInst.count = ci * 2;
      [stalkInst, nodeInst, leafInst, tasselInst, cobInst].forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        plantGroup.add(im);
      });
      swayingPaddyGroups.push(plantGroup);
    } else {
      const pMat = trackM(new THREE.MeshStandardMaterial({ color: cs.plant, roughness: 0.8 }));
      const stemMat = trackM(new THREE.MeshStandardMaterial({ color: 0x2f8527, roughness: 0.82 }));
      const stalkGeo =
        cs.style === 'root'
          ? trackG(new THREE.ConeGeometry(0.16, cs.h, 6))
          : trackG(new THREE.IcosahedronGeometry(0.32, 0));

      for (let ix = -4; ix <= 4; ix += 2) {
        for (let iz = -3; iz <= 3; iz += 2) {
          const mesh = new THREE.Mesh(stalkGeo, pMat);
          mesh.position.set(ix + rngCrop.range(-0.25, 0.25), 0.2 + cs.h * 0.45, iz + rngCrop.range(-0.25, 0.25));
          if (cs.style === 'root') {
            mesh.rotation.x = Math.PI;
            const top = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.16, 0.35, 5)), stemMat);
            top.position.set(mesh.position.x, 0.2 + cs.h * 0.72, mesh.position.z);
            plantGroup.add(top);
          }
          plantGroup.add(mesh);
        }
      }
    }
    plot.add(plantGroup);
    group.add(plot);
    addSignboard(cs.x, cs.z - 4.7, cs.bn, cs.en, '#365314', '#ecfccb', 0, 2.8, 0.78, 1.5);
    cropPlots.push({
      id: cs.id,
      labelEn: cs.en,
      labelBn: cs.bn,
      mesh: plantGroup,
      position: new THREE.Vector3(cs.x, 0, cs.z),
      harvestedAt: -999,
    });
  }

  // Extra lush swaying golden paddy fields directly behind the farm for the 4 working power tillers!
  const tillerField = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(44, 24)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x6f8c42, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1 }))
  );
  tillerField.rotation.x = -Math.PI / 2;
  tillerField.position.set(-106, 0.03, 94);
  tillerField.receiveShadow = true;
  group.add(tillerField);

  // Dynamic wet tilled mud furrow pool stamped visibly behind working power tillers (কাদামাটি চাষ)
  const MAX_FURROWS = 180;
  const furrowGeo = trackG(new THREE.PlaneGeometry(2.35, 1.6));
  furrowGeo.rotateX(-Math.PI / 2);
  const furrowMat = trackM(
    new THREE.MeshStandardMaterial({ map: tex.tilledMud, roughness: 0.36, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  const furrowInst = new THREE.InstancedMesh(furrowGeo, furrowMat, MAX_FURROWS);
  furrowInst.count = 0;
  furrowInst.frustumCulled = false;
  group.add(furrowInst);
  let furrowCursor = 0;
  const _fd = new THREE.Object3D();
  const addTilledFurrow = (x: number, z: number) => {
    _fd.position.set(x, 0.06, z);
    _fd.rotation.set(0, Math.PI / 2, 0);
    _fd.scale.set(1, 1, 1);
    _fd.updateMatrix();
    furrowInst.setMatrixAt(furrowCursor % MAX_FURROWS, _fd.matrix);
    furrowCursor++;
    furrowInst.count = Math.min(MAX_FURROWS, furrowCursor);
    furrowInst.instanceMatrix.needsUpdate = true;
  };

  // --- CATTLE HAAT (গরুর হাট) WITH EXIT GATE LOCK & RECEIPT CLERK DESK ---
  const b = CATTLE_HAAT_BOUNDS;
  const fenceH = 1.35;
  const postG = trackG(new THREE.CylinderGeometry(0.08, 0.1, fenceH, 6));
  const addFenceLine = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(x2 - x1, z2 - z1);
    const cnt = Math.max(2, Math.floor(len / 3));
    for (let i = 0; i <= cnt; i++) {
      const t = i / cnt;
      const p = new THREE.Mesh(postG, mats.bamboo);
      p.position.set(x1 + (x2 - x1) * t, fenceH * 0.5, z1 + (z2 - z1) * t);
      group.add(p);
    }
    for (const ry of [0.55, 1.05]) {
      const rail = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.09, 0.09, len)), mats.bamboo);
      rail.position.set((x1 + x2) * 0.5, ry, (z1 + z2) * 0.5);
      rail.rotation.y = ang;
      group.add(rail);
    }
  };
  addFenceLine(b.minX, b.maxZ, b.maxX, b.maxZ);
  addFenceLine(b.minX, b.minZ, b.minX, b.maxZ);
  addFenceLine(b.maxX, b.minZ, b.maxX, b.maxZ);
  // North fence split for Exit Gate
  addFenceLine(b.minX, b.minZ, b.gateX - b.gateWidth * 0.5, b.minZ);
  addFenceLine(b.gateX + b.gateWidth * 0.5, b.minZ, b.maxX, b.minZ);

  // Haat ground dirt pad
  const haatGround = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x9c7c52, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -1 }))
  );
  haatGround.rotation.x = -Math.PI / 2;
  haatGround.position.set((b.minX + b.maxX) * 0.5, 0.03, (b.minZ + b.maxZ) * 0.5);
  haatGround.receiveShadow = true;
  group.add(haatGround);

  // Haat exit gate archway + swinging lock barrier
  const gateL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.6, 4.2, 0.6)), mats.brick);
  gateL.position.set(b.gateX - b.gateWidth * 0.5, 2.1, b.gateZ);
  const gateR = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.6, 4.2, 0.6)), mats.brick);
  gateR.position.set(b.gateX + b.gateWidth * 0.5, 2.1, b.gateZ);
  const haatBanner = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(b.gateWidth + 1.4, 1.45, 0.2)),
    trackM(new THREE.MeshStandardMaterial({ map: tex.makeSign('গরুর হাট · এক্সিট গেট', 'রশিদ ছাড়া বের হওয়া নিষেধ', '#7f1d1d', '#fef08a'), roughness: 0.5 }))
  );
  haatBanner.position.set(b.gateX, 4.2, b.gateZ);
  group.add(gateL, gateR, haatBanner);

  // Pivotable barrier bar
  const gateBar = new THREE.Mesh(trackG(new THREE.BoxGeometry(b.gateWidth - 0.5, 0.22, 0.2)), mats.redPaint);
  gateBar.position.set(b.gateX, 1.25, b.gateZ);
  group.add(gateBar);
  const gateStatusLight = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(0.22, 10, 10)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 }))
  );
  gateStatusLight.position.set(b.gateX + b.gateWidth * 0.5, 4.5, b.gateZ);
  group.add(gateStatusLight);

  // Receipt Clerk Desk (রশিদ লেখক) beside exit gate
  const desk = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.4, 0.9, 1.2)), mats.wood);
  desk.position.set(b.clerkX, 0.45, b.clerkZ);
  const clerkCanopy = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.4, 0.12, 2.6)), mats.tinRoof);
  clerkCanopy.position.set(b.clerkX, 2.55, b.clerkZ);
  group.add(desk, clerkCanopy);
  addSignboard(b.clerkX, b.clerkZ + 1.2, 'রশিদ কাউন্টার', '৳200 Hasiler Roshid', '#0f766e', '#fef9c3', 0, 3.2, 0.95, 2.8);

  // --- GOAT MARKET (ছাগলের হাট) ---
  addFenceLine(-44, 70, -30, 70);
  addFenceLine(-44, 86, -30, 86);
  addFenceLine(-30, 70, -30, 86);
  addSignboard(-37, 70, 'ছাগলের হাট', 'Goat Market', '#3f6212', '#fef9c3', 0, 3.6, 1.0, 2.4);

  // --- BICYCLE & MOTORCYCLE BAZAAR SHEDS ---
  const bikeShed = new THREE.Mesh(trackG(new THREE.BoxGeometry(10, 0.14, 5.5)), mats.tinRoof);
  bikeShed.position.set(-36, 2.9, 44);
  group.add(bikeShed);
  for (const [px, pz] of [[-40.5, 41.5], [-31.5, 41.5], [-40.5, 46.5], [-31.5, 46.5]]) {
    const p = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.08, 2.9, 6)), mats.darkSteel);
    p.position.set(px, 1.45, pz);
    group.add(p);
  }
  addSignboard(-36, 41.2, 'সাইকেল মার্কেট', 'Bicycle Market', '#1d4ed8', '#fef9c3', 0, 4.0, 1.0, 3.2);

  const motoShed = new THREE.Mesh(trackG(new THREE.BoxGeometry(10.5, 0.14, 5.8)), mats.tinRoof);
  motoShed.position.set(-50, 3.1, 44);
  group.add(motoShed);
  for (const [px, pz] of [[-54.8, 41.4], [-45.2, 41.4], [-54.8, 46.6], [-45.2, 46.6]]) {
    const p = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.09, 0.09, 3.1, 6)), mats.darkSteel);
    p.position.set(px, 1.55, pz);
    group.add(p);
  }
  addSignboard(-50, 41.2, 'মোটরসাইকেল বাজার', 'Motorcycle Bazaar', '#991b1b', '#fef08a', 0, 4.4, 1.05, 3.4);

  // Subtle decorative village riverbank bamboo ghat (no stray bridges!)
  const ghatZ = 14;
  const ghatX = getRiverCenterX(ghatZ) - getRiverHalfWidth(ghatZ) - 1.2;
  const ghat = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.8, 0.3, 4.2)), mats.wood);
  ghat.position.set(ghatX, 0.08, ghatZ);
  group.add(ghat);

  return {
    group,
    cropPlots,
    toteBagMeshes,
    gateBar,
    gateStatusLight,
    tyingPostPos: new THREE.Vector3(HOME_POST_POS.x, 0, HOME_POST_POS.z),
    homeDoorPos: new THREE.Vector3(HOME_DOOR_POS.x, 0, HOME_DOOR_POS.z),
    ropeRingPos: new THREE.Vector3(HOME_POST_POS.x, 1.15, HOME_POST_POS.z + 0.22),
    addTilledFurrow,
    update: (time: number, gateOpen: boolean) => {
      // Gentle swaying breeze across rice paddy plots
      for (const pg of swayingPaddyGroups) {
        pg.rotation.z = Math.sin(time * 1.4) * 0.035;
      }
      // Animate cooking smoke puffs rising gently
      for (const s of smokePuffs) {
        const cycle = (time * s.speed + s.phase) % 1;
        s.sprite.position.set(
          s.origin.x + Math.sin(time * 0.8 + s.phase * 6) * 0.55 * cycle,
          s.origin.y + cycle * 4.6,
          s.origin.z + Math.cos(time * 0.6 + s.phase * 5) * 0.35 * cycle
        );
        const sc = 0.85 + cycle * 2.1;
        s.sprite.scale.set(sc, sc, 1);
        (s.sprite.material as THREE.SpriteMaterial).opacity = (1 - cycle) * 0.42;
      }
      // Smoothly lift/lower Haat exit barrier
      const targetRot = gateOpen ? 1.15 : 0;
      const targetY = gateOpen ? 3.2 : 1.25;
      gateBar.rotation.z = THREE.MathUtils.lerp(gateBar.rotation.z, targetRot, 0.12);
      gateBar.position.y = THREE.MathUtils.lerp(gateBar.position.y, targetY, 0.12);
      const gm = gateStatusLight.material as THREE.MeshStandardMaterial;
      const hex = gateOpen ? 0x22c55e : 0xef4444;
      gm.color.setHex(hex);
      gm.emissive.setHex(hex);

      // Crop regrowth pulse
      for (const cp of cropPlots) {
        const elapsed = time - cp.harvestedAt;
        const growth = elapsed > 18 ? 1 : Math.max(0.25, elapsed / 18);
        cp.mesh.scale.y = THREE.MathUtils.lerp(cp.mesh.scale.y, growth, 0.08);
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
