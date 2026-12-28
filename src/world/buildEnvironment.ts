import * as THREE from 'three';
import { QualityConfig } from '../types';
import { SeededRng } from '../utils/rng';
import { TextureLibrary } from '../utils/textures';
import { MaterialPalette } from './materials';
import {
  BRIDGES,
  TERRAIN_EXTENT,
  WATER_Y,
  getBridgeSurfaceY,
  getRiverCenterX,
  getRiverHalfWidth,
  terrainHeightAt,
} from './terrain';

export interface EnvironmentHandle {
  group: THREE.Group;
  update: (time: number) => void;
  setTreeDensity: (density: number) => void;
  dispose: () => void;
}

/**
 * Helper to create a curved, gently V-folded palm frond card geometry
 * whose base sits at the origin (0,0,0) and arcs outward along +Z while drooping down.
 */
function buildCurvedFrondGeometry(length: number, width: number): THREE.BufferGeometry {
  const segL = 5;
  const geo = new THREE.PlaneGeometry(width, length, 2, segL);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, length * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(z / length, 0, 1);
    // Graceful tropical arch: rises near crownshaft, then droops down
    const archY = Math.sin(t * Math.PI * 0.78) * 1.15 - Math.pow(t, 2.2) * 2.25;
    // Slight V-fold along midrib for authentic 3D depth
    const foldY = Math.abs(x) * 0.22;
    pos.setY(i, archY + foldY);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a single gently bowed leaf-cluster card geometry so foliage
 * has organic curved parallax rather than harsh flat planes.
 */
function buildCurvedLeafCard(w: number, h: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 2, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const bendZ = -(x * x * 0.08 + y * y * 0.06);
    pos.setZ(i, bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildEnvironment(
  tex: TextureLibrary,
  mats: MaterialPalette,
  quality: QualityConfig
): EnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'Environment';
  const disposables: { dispose: () => void }[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // --- Seamless sculpted terrain (village lush green, river silt bed, city urban ground, distant hills) ---
  const segs = 128;
  const terrainGeo = trackG(new THREE.PlaneGeometry(TERRAIN_EXTENT, TERRAIN_EXTENT, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeightAt(x, z);
    pos.setY(i, y);

    const cx = getRiverCenterX(z);
    const hw = getRiverHalfWidth(z);
    const distRiver = Math.abs(x - cx);
    const distCenter = Math.hypot(x, z);

    if (distRiver < hw + 1.8) {
      // Natural river silt bed & damp earthy shoreline transitioning to dark teal depth
      const depthT = THREE.MathUtils.clamp(distRiver / (hw + 1.8), 0, 1);
      tmpColor.setHex(depthT < 0.55 ? 0x16383e : depthT < 0.85 ? 0x4b5d4f : 0x7c7b5a);
    } else if (x > cx) {
      const isOuter = distCenter > 152;
      tmpColor.setHex(isOuter ? 0x5c8549 : 0x9aa29e);
    } else {
      const patch = Math.sin(x * 0.06) * Math.cos(z * 0.05) * 0.5 + 0.5;
      tmpColor.setHex(patch > 0.52 ? 0x6fa148 : 0x588a3a);
      if (distCenter > 165) {
        tmpColor.lerp(new THREE.Color(0x416e3a), Math.min(1, (distCenter - 165) / 60));
      }
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = trackM(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // --- Realistic Natural Bangla River Water (deep teal-blue, controlled specular/roughness, NO white washout!) ---
  const riverSegZ = 96;
  const riverGeo = trackG(new THREE.BufferGeometry());
  const rVerts: number[] = [];
  const rUvs: number[] = [];
  const rCols: number[] = [];
  const rIdx: number[] = [];
  const rLen = 480;
  const deepCol = new THREE.Color(0x0d505e);
  const bankCol = new THREE.Color(0x1e6f7a);
  const rTmp = new THREE.Color();

  for (let iz = 0; iz <= riverSegZ; iz++) {
    const v = iz / riverSegZ;
    const z = -rLen * 0.5 + v * rLen;
    const cx = getRiverCenterX(z);
    const hw = getRiverHalfWidth(z) + 0.9;
    const colsAcross = 6;
    for (let ix = 0; ix <= colsAcross; ix++) {
      const u = ix / colsAcross;
      const x = cx - hw + u * hw * 2;
      rVerts.push(x, WATER_Y, z);
      rUvs.push(u * 2, v * 16);
      const edgeT = Math.abs(u - 0.5) * 2;
      rTmp.copy(deepCol).lerp(bankCol, Math.pow(edgeT, 1.8));
      rCols.push(rTmp.r, rTmp.g, rTmp.b);
    }
  }
  const stride = 7;
  for (let iz = 0; iz < riverSegZ; iz++) {
    for (let ix = 0; ix < 6; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      rIdx.push(a, c, b, b, c, d);
    }
  }
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
  riverGeo.setAttribute('color', new THREE.Float32BufferAttribute(rCols, 3));
  riverGeo.setIndex(rIdx);
  riverGeo.computeVertexNormals();

  tex.waterNormal.wrapS = THREE.RepeatWrapping;
  tex.waterNormal.wrapT = THREE.RepeatWrapping;
  tex.waterNormal.repeat.set(2, 14);
  const riverMat = trackM(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: tex.waterNormal,
      normalScale: new THREE.Vector2(0.18, 0.24),
      roughness: 0.28, // Controlled specular — rich Bangla river teal without white glare washout!
      metalness: 0.14,
      transparent: true,
      opacity: 0.9,
    })
  );
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.receiveShadow = true;
  riverMesh.name = 'BanglaRiverWater';
  group.add(riverMesh);

  // --- Wooden country boats (nouka) floating calmly on the river water surface ---
  const boatGroup = new THREE.Group();
  const boatPositions = [
    { z: -6, off: -3.8 },
    { z: 20, off: 3.6 },
    { z: -78, off: -2.2 },
    { z: 68, off: 2.5 },
    { z: -26, off: 4.2 },
  ];
  const boats: { mesh: THREE.Group; phase: number }[] = [];
  const hullGeo = trackG(new THREE.BoxGeometry(1.5, 0.55, 5.2));
  const hoodGeo = trackG(new THREE.CylinderGeometry(0.82, 0.82, 2.2, 8, 1, false, 0, Math.PI));
  hoodGeo.rotateZ(Math.PI / 2);
  hoodGeo.rotateY(Math.PI / 2);
  boatPositions.forEach((bp, idx) => {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(hullGeo, mats.wood);
    hull.position.y = 0.22;
    hull.castShadow = true;
    b.add(hull);
    const prow = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.82, 1.5, 4)), mats.wood);
    prow.rotation.x = Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    prow.position.set(0, 0.3, 3.1);
    b.add(prow);
    const hood = new THREE.Mesh(hoodGeo, mats.bamboo);
    hood.position.set(0, 0.5, -0.3);
    b.add(hood);
    const bx = getRiverCenterX(bp.z) + bp.off;
    b.position.set(bx, WATER_Y + 0.04, bp.z);
    b.rotation.y = idx % 2 === 0 ? 0.12 : -0.1;
    boatGroup.add(b);
    boats.push({ mesh: b, phase: idx * 2.1 });
  });
  group.add(boatGroup);

  // --- Feathered Alpha-Cutout Kashphool (কাশফুল) & Reeds strictly on OUTER dry banks (outside river channel!) ---
  const kashCardGeo = trackG(new THREE.PlaneGeometry(0.95, 2.05));
  kashCardGeo.translate(0, 1.0, 0);
  const kashMat = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.kashPlume,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const kashCount = 220;
  const kashInst = new THREE.InstancedMesh(kashCardGeo, kashMat, kashCount * 2);
  const kRng = new SeededRng(812);
  const kd = new THREE.Object3D();
  let kPlaced = 0;
  for (let i = 0; i < kashCount; i++) {
    const kz = kRng.range(-155, 155);
    // Skip right under bridge approaches
    if (Math.abs(kz + 44) < 8 || Math.abs(kz - 48) < 8) continue;
    const side = kRng.range(0, 1) > 0.5 ? 1 : -1;
    // Strictly OUTSIDE the water channel!
    const kx = getRiverCenterX(kz) + side * (getRiverHalfWidth(kz) + kRng.range(1.65, 5.4));
    const ky = terrainHeightAt(kx, kz);
    const baseYaw = kRng.range(0, Math.PI * 2);
    const ks = kRng.range(0.78, 1.32);
    for (let c = 0; c < 2; c++) {
      kd.position.set(kx, ky - 0.04, kz);
      kd.rotation.set(kRng.range(-0.1, 0.1), baseYaw + c * (Math.PI / 2), kRng.range(-0.08, 0.08));
      kd.scale.setScalar(ks);
      kd.updateMatrix();
      kashInst.setMatrixAt(kPlaced++, kd.matrix);
    }
  }
  kashInst.count = kPlaced;
  kashInst.instanceMatrix.needsUpdate = true;
  kashInst.computeBoundingSphere();
  group.add(kashInst);

  // --- ONLY TWO River Bridges (spanning strictly across the winding river with ramps & guardrails) ---
  const railPostGeo = trackG(new THREE.BoxGeometry(0.24, 1.15, 0.24));
  const pierGeo = trackG(new THREE.CylinderGeometry(0.9, 1.05, 5.5, 10));
  const lampPoleGeo = trackG(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 6));
  const lampBulbGeo = trackG(new THREE.SphereGeometry(0.22, 8, 8));
  const lampBulbMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffd27a, emissiveIntensity: 1.4, roughness: 0.2 })
  );

  for (const br of BRIDGES) {
    const bGroup = new THREE.Group();
    bGroup.name = `Bridge_${br.id}`;
    const startX = br.westEdgeX - br.rampLen;
    const endX = br.eastEdgeX + br.rampLen;
    const steps = 26;
    const dx = (endX - startX) / steps;

    for (let i = 0; i < steps; i++) {
      const x0 = startX + i * dx;
      const x1 = x0 + dx;
      const xm = (x0 + x1) * 0.5;
      const y0 = getBridgeSurfaceY(x0, br.z) ?? 0;
      const y1 = getBridgeSurfaceY(x1, br.z) ?? 0;
      const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.08;
      const angle = Math.atan2(y1 - y0, x1 - x0);

      const slabGeo = trackG(new THREE.BoxGeometry(segLen, 0.5, br.width));
      const slab = new THREE.Mesh(slabGeo, mats.concrete);
      slab.position.set(xm, (y0 + y1) * 0.5 - 0.25, br.z);
      slab.rotation.z = angle;
      slab.receiveShadow = true;
      slab.castShadow = true;
      bGroup.add(slab);

      const topGeo = trackG(new THREE.BoxGeometry(segLen, 0.08, br.width - 1.2));
      const top = new THREE.Mesh(topGeo, mats.asphalt);
      top.position.set(xm, (y0 + y1) * 0.5 + 0.01, br.z);
      top.rotation.z = angle;
      top.receiveShadow = true;
      bGroup.add(top);

      for (const side of [-1, 1]) {
        const rz = br.z + side * (br.width * 0.5 - 0.25);
        const railGeo = trackG(new THREE.BoxGeometry(segLen + 0.05, 0.16, 0.18));
        const railTop = new THREE.Mesh(railGeo, mats.plasterWhite);
        railTop.position.set(xm, (y0 + y1) * 0.5 + 1.02, rz);
        railTop.rotation.z = angle;
        bGroup.add(railTop);
        const railMid = new THREE.Mesh(railGeo, mats.darkSteel);
        railMid.position.set(xm, (y0 + y1) * 0.5 + 0.56, rz);
        railMid.rotation.z = angle;
        bGroup.add(railMid);

        if (i % 2 === 0) {
          const post = new THREE.Mesh(railPostGeo, mats.concrete);
          post.position.set(x0, y0 + 0.55, rz);
          bGroup.add(post);
        }
        if (i % 6 === 3 && x0 > br.westEdgeX && x0 < br.eastEdgeX) {
          const pole = new THREE.Mesh(lampPoleGeo, mats.darkSteel);
          pole.position.set(xm, (y0 + y1) * 0.5 + 2.8, rz);
          bGroup.add(pole);
          const bulb = new THREE.Mesh(lampBulbGeo, lampBulbMat);
          bulb.position.set(xm, (y0 + y1) * 0.5 + 4.7, rz);
          bGroup.add(bulb);
        }
      }
    }

    const span = br.eastEdgeX - br.westEdgeX;
    for (const frac of [0.22, 0.5, 0.78]) {
      const px = br.westEdgeX + span * frac;
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(pierGeo, mats.concrete);
        pier.position.set(px, -0.35, br.z + side * (br.width * 0.34));
        pier.castShadow = true;
        bGroup.add(pier);
      }
    }
    group.add(bGroup);
  }

  // --- Soft procedural sky dome ---
  const skyGeo = trackG(new THREE.SphereGeometry(480, 24, 16));
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 2;
  skyCanvas.height = 256;
  const sctx = skyCanvas.getContext('2d')!;
  const sg = sctx.createLinearGradient(0, 0, 0, 256);
  sg.addColorStop(0.0, '#2e72b8');
  sg.addColorStop(0.45, '#78b9e6');
  sg.addColorStop(0.72, '#cfe8f5');
  sg.addColorStop(1.0, '#e8efe2');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 2, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(skyTex);
  const skyMat = trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Soft stylized clouds drifting across sky
  const cloudGroup = new THREE.Group();
  const cloudMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf7fafc, roughness: 1, metalness: 0 }));
  const cloudGeo = trackG(new THREE.SphereGeometry(7, 10, 8));
  const rngCloud = new SeededRng(4201);
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    const puffs = rngCloud.int(3, 5);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set((p - 1.5) * 6.5, rngCloud.range(-1.2, 1.5), rngCloud.range(-2.5, 2.5));
      m.scale.set(rngCloud.range(0.9, 1.5), rngCloud.range(0.42, 0.65), rngCloud.range(0.7, 1.1));
      c.add(m);
    }
    c.position.set(rngCloud.range(-220, 220), rngCloud.range(68, 105), rngCloud.range(-200, 200));
    cloudGroup.add(c);
    clouds.push(c);
  }
  group.add(cloudGroup);

  // Shared realistic fissured dark bark & alpha-cutout leaf cluster materials
  const barkMat = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.barkTex,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const leafClusterMat = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.leafCluster,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0,
    })
  );
  const palmFrondMat = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.palmFrond,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
    })
  );

  // --- Shared exclusion list (keeps ALL structures, roads, railway & river clear!) ---
  const exclusions = [
    { x: -56, z: 14, r: 16 }, // home
    { x: -48, z: -3, r: 11.5 }, // hero banyan tree
    { x: -40, z: -14, r: 12 }, // tea stall
    { x: -56, z: -29, r: 13 }, // parota
    { x: -66, z: -16, r: 14 }, // kacha bazaar
    { x: -96, z: -12, r: 15 }, // mosque
    { x: -92, z: -39, r: 19 }, // madrasa & courtyard
    { x: -114, z: 24, r: 24 }, // football field
    { x: -98, z: 62, r: 22 }, // crops
    { x: -64, z: 74, r: 22 }, // cattle haat
    { x: -38, z: 78, r: 13 }, // goat market
    { x: -42, z: 38, r: 16 }, // bike/moto/repair
    { x: -126, z: -54, r: 18 }, // airstrip
    { x: 58, z: -12, r: 18 },
    { x: 64, z: -52, r: 18 },
    { x: 62, z: 44, r: 20 },
    { x: 104, z: -8, r: 22 },
    { x: 102, z: -64, r: 24 },
    { x: 111, z: 74, r: 28 }, // stadium
    { x: 96, z: 42, r: 20 }, // post office + license office
  ];

  // --- 1) TRUE 3D REALISTIC MANGO & ROADSIDE TREES (আমগাছ — ZERO spheres, ZERO cones, ZERO blobs!) ---
  const rng = new SeededRng(909);
  const trunkGeo = trackG(new THREE.CylinderGeometry(0.19, 0.44, 3.6, 8));
  trunkGeo.translate(0, 1.8, 0);
  const limbGeo = trackG(new THREE.CylinderGeometry(0.08, 0.17, 2.35, 6));
  limbGeo.translate(0, 1.08, 0);
  const leafCardGeo = trackG(buildCurvedLeafCard(2.95, 2.65));

  const maxTrees = 185;
  const CARDS_PER_TREE = 14;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, maxTrees);
  const branchInst = new THREE.InstancedMesh(limbGeo, barkMat, maxTrees * 4);
  const leafInst = new THREE.InstancedMesh(leafCardGeo, leafClusterMat, maxTrees * CARDS_PER_TREE);
  trunkInst.castShadow = true;
  leafInst.castShadow = true;
  leafInst.receiveShadow = true;

  // Deterministic card layout per mango tree crown forming a rich layered asymmetric dome with light gaps
  const crownLayout: [number, number, number, number, number, number, number][] = [
    [0.0, 5.45, 0.0, -0.92, 0.0, 0.0, 1.25],
    [0.0, 5.65, 0.0, -0.25, 0.8, 0.15, 1.15],
    [0.0, 5.6, 0.0, -0.25, 2.35, -0.15, 1.15],
    [1.6, 4.65, 0.55, -0.45, 0.4, 0.25, 1.05],
    [1.55, 4.85, 0.5, 0.25, 1.9, -0.2, 0.95],
    [-1.55, 4.7, -0.55, -0.4, 2.6, 0.2, 1.05],
    [-1.45, 4.95, -0.45, 0.28, 1.1, -0.18, 0.92],
    [0.35, 4.55, 1.65, -0.52, 0.2, 0.15, 1.0],
    [-0.35, 4.8, 1.5, 0.22, 1.65, -0.25, 0.95],
    [-0.25, 4.55, -1.65, -0.48, 3.05, 0.18, 1.0],
    [0.45, 4.85, -1.5, 0.2, 1.45, 0.2, 0.94],
    [1.2, 5.15, -1.15, -0.55, 2.1, -0.15, 0.92],
    [-1.25, 5.15, 1.1, -0.58, 0.9, 0.22, 0.92],
    [0.1, 6.25, 0.1, -0.65, 1.5, 0.0, 0.88],
  ];

  const dummy = new THREE.Object3D();
  const bd = new THREE.Object3D();
  const tint = new THREE.Color();

  let placed = 0;
  let attempts = 0;
  while (placed < maxTrees && attempts < 2400) {
    attempts++;
    const x = rng.range(-192, 192);
    const z = rng.range(-192, 192);
    const cx = getRiverCenterX(z);
    const hw = getRiverHalfWidth(z);
    if (Math.abs(x - cx) < hw + 6.2) continue;
    if (x > cx && x < 162 && Math.abs(z) < 118) continue;
    if (Math.abs(z + 44) < 8.5 || Math.abs(z - 48) < 8.5) continue;
    if (Math.abs(z + 96) < 9 || Math.abs(z - 110) < 9) continue;

    let blocked = false;
    for (const ex of exclusions) {
      if (Math.hypot(x - ex.x, z - ex.z) < ex.r) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const y = terrainHeightAt(x, z);
    const scale = rng.range(0.76, 1.28);
    const baseYaw = rng.range(0, Math.PI * 2);
    const cosY = Math.cos(baseYaw);
    const sinY = Math.sin(baseYaw);

    dummy.position.set(x, y, z);
    dummy.rotation.set(rng.range(-0.04, 0.04), baseYaw, rng.range(-0.04, 0.04));
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placed, dummy.matrix);

    // 4 forked angled primary branches
    for (let b = 0; b < 4; b++) {
      const ang = baseYaw + (b / 4) * Math.PI * 2 + rng.range(-0.26, 0.26);
      bd.position.set(x, y + 2.85 * scale, z);
      bd.rotation.set(Math.cos(ang) * 0.68, ang, Math.sin(ang) * 0.68);
      bd.scale.set(scale, scale, scale);
      bd.updateMatrix();
      branchInst.setMatrixAt(placed * 4 + b, bd.matrix);
    }

    // 14 curved alpha-cutout leaf cluster cards forming airy, multi-tiered mango canopy
    for (let c = 0; c < CARDS_PER_TREE; c++) {
      const [ox, oy, oz, rx, ry, rz, cs] = crownLayout[c];
      const wx = ox * cosY - oz * sinY;
      const wz = ox * sinY + oz * cosY;
      bd.position.set(x + wx * scale, y + oy * scale, z + wz * scale);
      bd.rotation.set(rx + rng.range(-0.12, 0.12), baseYaw + ry, rz + rng.range(-0.12, 0.12));
      bd.scale.set(cs * scale, cs * scale, scale);
      bd.updateMatrix();
      const idx = placed * CARDS_PER_TREE + c;
      leafInst.setMatrixAt(idx, bd.matrix);
      // Warm-to-deep natural mango green tint variation (brighter sun-kissed upper tiers!)
      const sunBoost = oy > 5.3 ? 0.08 : oy < 4.7 ? -0.05 : 0.0;
      tint.setHSL(rng.range(0.22, 0.3), rng.range(0.18, 0.34), THREE.MathUtils.clamp(0.76 + sunBoost + rng.range(-0.12, 0.1), 0.55, 0.96));
      leafInst.setColorAt(idx, tint);
    }

    placed++;
  }

  const treeCount = Math.floor(placed * quality.treeDensity);
  trunkInst.count = treeCount;
  branchInst.count = treeCount * 4;
  leafInst.count = treeCount * CARDS_PER_TREE;
  [trunkInst, branchInst, leafInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;

  // --- 2) TRUE 3D REALISTIC COCONUT PALMS (নারকেলগাছ — curved ringed trunks + 12 arching pinnate feathered fronds!) ---
  const palmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.45, 2.8, 0.15),
    new THREE.Vector3(0.95, 5.8, 0.32),
    new THREE.Vector3(1.15, 8.6, 0.2),
  ]);
  const palmTrunkGeo = trackG(new THREE.TubeGeometry(palmCurve, 14, 0.22, 8, false));
  const palmCrownPos = palmCurve.getPoint(1);
  const frondGeo = trackG(buildCurvedFrondGeometry(4.45, 1.45));
  const nutGeo = trackG(new THREE.SphereGeometry(0.16, 6, 5));
  const nutMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4d7c2c, roughness: 0.75 }));
  const shaftGeo = trackG(new THREE.CylinderGeometry(0.24, 0.28, 0.85, 7));
  const shaftMat = trackM(new THREE.MeshStandardMaterial({ color: 0x3e6b29, roughness: 0.8 }));

  const maxPalms = 44;
  const FRONDS_PER_PALM = 12;
  const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo, barkMat, maxPalms);
  const palmShafts = new THREE.InstancedMesh(shaftGeo, shaftMat, maxPalms);
  const palmNuts = new THREE.InstancedMesh(nutGeo, nutMat, maxPalms * 4);
  const palmFronds = new THREE.InstancedMesh(frondGeo, palmFrondMat, maxPalms * FRONDS_PER_PALM);
  palmTrunks.castShadow = true;
  palmFronds.castShadow = true;

  const pRng = new SeededRng(3311);
  let pPlaced = 0;
  let pAttempts = 0;
  while (pPlaced < maxPalms && pAttempts < 900) {
    pAttempts++;
    // Place palms naturally along village outer riverbanks & homestead skirts (strictly outside water!)
    const z = pRng.range(-135, 135);
    if (Math.abs(z + 44) < 9 || Math.abs(z - 48) < 9) continue;
    if (Math.abs(z + 96) < 9 || Math.abs(z - 110) < 9) continue;
    const bankChoice = pRng.range(0, 1) > 0.28 ? -1 : 1; // more lush palms on village side
    const cx = getRiverCenterX(z);
    const hw = getRiverHalfWidth(z);
    const x = cx + bankChoice * (hw + pRng.range(6.8, bankChoice < 0 ? 52 : 12));
    if (x > cx && x < 158 && Math.abs(z) < 110 && x < cx + hw + 10) {
      // allow slender riverside boulevard palms east of river bank only outside avenues
    }
    if (x > 36 && x < 158 && Math.abs(z) < 110) continue;

    let blocked = false;
    for (const ex of exclusions) {
      if (Math.hypot(x - ex.x, z - ex.z) < ex.r * 0.9) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const y = terrainHeightAt(x, z);
    const scale = pRng.range(0.84, 1.24);
    const yaw = pRng.range(0, Math.PI * 2);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(pPlaced, dummy.matrix);

    const topX = x + (palmCrownPos.x * cosY + palmCrownPos.z * sinY) * scale;
    const topY = y + palmCrownPos.y * scale;
    const topZ = z + (-palmCrownPos.x * sinY + palmCrownPos.z * cosY) * scale;

    bd.position.set(topX, topY + 0.15 * scale, topZ);
    bd.rotation.set(0, yaw, 0);
    bd.scale.setScalar(scale);
    bd.updateMatrix();
    palmShafts.setMatrixAt(pPlaced, bd.matrix);

    for (let n = 0; n < 4; n++) {
      const na = yaw + (n / 4) * Math.PI * 2;
      bd.position.set(topX + Math.cos(na) * 0.34 * scale, topY - 0.16 * scale, topZ + Math.sin(na) * 0.34 * scale);
      bd.rotation.set(0, 0, 0);
      bd.scale.setScalar(scale);
      bd.updateMatrix();
      palmNuts.setMatrixAt(pPlaced * 4 + n, bd.matrix);
    }

    // 12 arching pinnate fronds arranged in upper rising tier (5) + lower drooping tier (7)
    for (let f = 0; f < FRONDS_PER_PALM; f++) {
      const isUpper = f < 5;
      const fa = yaw + (isUpper ? (f / 5) * Math.PI * 2 + 0.3 : ((f - 5) / 7) * Math.PI * 2);
      const pitch = isUpper ? -0.34 + pRng.range(-0.08, 0.08) : 0.18 + pRng.range(-0.1, 0.1);
      bd.position.set(topX, topY + (isUpper ? 0.38 : 0.16) * scale, topZ);
      bd.rotation.set(pitch, fa, pRng.range(-0.08, 0.08), 'YXZ');
      const fs = (isUpper ? 0.88 : 1.06) * scale;
      bd.scale.set(fs, fs, fs);
      bd.updateMatrix();
      const fi = pPlaced * FRONDS_PER_PALM + f;
      palmFronds.setMatrixAt(fi, bd.matrix);
      tint.setHSL(pRng.range(0.22, 0.28), pRng.range(0.12, 0.24), pRng.range(0.82, 1.0));
      palmFronds.setColorAt(fi, tint);
    }

    pPlaced++;
  }
  const palmCount = Math.max(8, Math.floor(pPlaced * quality.treeDensity));
  palmTrunks.count = palmCount;
  palmShafts.count = palmCount;
  palmNuts.count = palmCount * 4;
  palmFronds.count = palmCount * FRONDS_PER_PALM;
  [palmTrunks, palmShafts, palmNuts, palmFronds].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });
  if (palmFronds.instanceColor) palmFronds.instanceColor.needsUpdate = true;

  return {
    group,
    update: (time: number) => {
      // Gentle living river ripple drift
      tex.waterNormal.offset.y = time * 0.038;
      tex.waterNormal.offset.x = Math.sin(time * 0.28) * 0.015;

      // Calm floating boat bobbing on water surface
      for (let i = 0; i < boats.length; i++) {
        const b = boats[i];
        b.mesh.position.y = WATER_Y + 0.04 + Math.sin(time * 1.4 + b.phase) * 0.055;
        b.mesh.rotation.z = Math.sin(time * 1.1 + b.phase) * 0.035;
        b.mesh.rotation.x = Math.cos(time * 0.9 + b.phase) * 0.022;
      }

      // Subtle breeze sway on outer-bank kashphool & palm crown fronds
      kashInst.rotation.z = Math.sin(time * 1.25) * 0.005;
      palmFronds.rotation.z = Math.sin(time * 0.9) * 0.003;

      for (let i = 0; i < clouds.length; i++) {
        clouds[i].position.x += 0.015;
        if (clouds[i].position.x > 240) clouds[i].position.x = -240;
      }
    },
    setTreeDensity: (density: number) => {
      const c = Math.max(20, Math.floor(placed * density));
      trunkInst.count = c;
      branchInst.count = c * 4;
      leafInst.count = c * CARDS_PER_TREE;
      const pc = Math.max(8, Math.floor(pPlaced * density));
      palmTrunks.count = pc;
      palmShafts.count = pc;
      palmNuts.count = pc * 4;
      palmFronds.count = pc * FRONDS_PER_PALM;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
