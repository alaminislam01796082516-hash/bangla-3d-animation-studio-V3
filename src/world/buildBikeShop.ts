import * as THREE from 'three';
import { TextureLibrary } from '../utils/textures';
import { MaterialPalette } from './materials';
import { VehicleEntity, createBicycle } from '../vehicles/vehicles';

export interface BikeShopHandle {
  group: THREE.Group;
  bikes: VehicleEntity[];
  update: (time: number) => void;
  dispose: () => void;
}

/**
 * Dedicated Bicycle Repair Shop (সাইকেল মেরামতের দোকান) at (-36, 0, 31)
 * Includes signboard, open-front tin workshop, workbench, tool rack, floor air pump,
 * hanging spare tires, and 4 realistic bicycles (one on repair stand spinning its rear wheel).
 */
export function buildBikeShop(tex: TextureLibrary, mats: MaterialPalette): BikeShopHandle {
  const group = new THREE.Group();
  group.name = 'BicycleRepairShop';
  const disposables: { dispose: () => void }[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const shop = new THREE.Group();
  shop.position.set(-36, 0, 31);

  // Concrete floor pad
  const pad = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.4, 0.2, 7.6)), mats.concrete);
  pad.position.y = 0.1;
  pad.receiveShadow = true;
  shop.add(pad);

  // Solid back & side walls (open front facing +Z)
  const backW = new THREE.Mesh(trackG(new THREE.BoxGeometry(8.8, 3.2, 0.35)), mats.plasterCream);
  backW.position.set(0, 1.7, -3.4);
  backW.castShadow = true;
  const sideL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.35, 3.2, 6.8)), mats.brick);
  sideL.position.set(-4.2, 1.7, 0);
  sideL.castShadow = true;
  const sideR = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.35, 3.2, 6.8)), mats.brick);
  sideR.position.set(4.2, 1.7, 0);
  sideR.castShadow = true;
  shop.add(backW, sideL, sideR);

  // Sloped corrugated tin roof + front steel awning posts
  const roof = new THREE.Mesh(trackG(new THREE.BoxGeometry(10.0, 0.18, 8.2)), mats.tinRoof);
  roof.position.set(0, 3.55, 0.35);
  roof.rotation.x = 0.14;
  roof.castShadow = true;
  shop.add(roof);
  for (const px of [-4.2, 4.2]) {
    const post = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.09, 3.1, 8)), mats.darkSteel);
    post.position.set(px, 1.65, 3.4);
    shop.add(post);
  }

  // Prominent Bangla/English signboard
  const sTex = tex.makeSign('সাইকেল মেরামতের দোকান', 'Bicycle Repair Shop · Air & Tune-Up', '#0f172a', '#facc15', '#38bdf8');
  const sign = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(7.2, 1.45, 0.22)),
    trackM(new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.35 }))
  );
  sign.position.set(0, 4.15, 3.6);
  shop.add(sign);

  // Repair Workbench along the back wall
  const bench = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.2, 0.92, 1.05)), mats.wood);
  bench.position.set(0, 0.56, -2.15);
  bench.castShadow = true;
  shop.add(bench);

  // Wall Tool Rack (pegboard + hanging wrenches, screwdrivers, oil cans)
  const pegboard = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(3.8, 1.35, 0.08)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }))
  );
  pegboard.position.set(0, 2.05, -3.18);
  shop.add(pegboard);
  for (let i = 0; i < 6; i++) {
    const tool = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.07, 0.42 + (i % 2) * 0.16, 0.04)),
      i % 3 === 0 ? mats.redPaint : mats.chrome
    );
    tool.position.set(-1.35 + i * 0.54, 2.08, -3.11);
    tool.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
    shop.add(tool);
  }
  // Oil cans on bench
  for (const [ox, col] of [[-1.6, 0xdc2626], [-1.1, 0xeab308]]) {
    const can = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.11, 0.12, 0.28, 10)),
      trackM(new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.35 }))
    );
    can.position.set(ox, 1.16, -2.15);
    shop.add(can);
  }

  // Hanging Spare Tires on left side wall
  const spareGeo = trackG(new THREE.TorusGeometry(0.35, 0.042, 8, 20));
  for (let i = 0; i < 3; i++) {
    const st = new THREE.Mesh(spareGeo, mats.darkSteel);
    st.rotation.y = Math.PI / 2;
    st.position.set(-3.95, 2.05 - (i === 1 ? 0.12 : 0), -1.2 + i * 1.15);
    shop.add(st);
  }

  // Classic red Floor Air Pump beside workbench + hose
  const pumpGrp = new THREE.Group();
  pumpGrp.position.set(3.2, 0.2, -1.2);
  const pumpBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.28, 0.06, 0.22)), mats.darkSteel);
  const pumpCyl = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.048, 0.048, 0.72, 10)), mats.redPaint);
  pumpCyl.position.y = 0.38;
  const pumpRod = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 6)), mats.chrome);
  pumpRod.position.y = 0.85;
  const pumpHandle = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 6)), mats.wood);
  pumpHandle.rotation.z = Math.PI / 2;
  pumpHandle.position.y = 1.01;
  pumpGrp.add(pumpBase, pumpCyl, pumpRod, pumpHandle);
  shop.add(pumpGrp);

  // Repair Stand for the featured bicycle being repaired
  const standBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.65, 0.08, 0.9)), mats.darkSteel);
  standBase.position.set(1.2, 0.24, 0.5);
  const standPost = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.035, 0.045, 0.92, 8)), mats.darkSteel);
  standPost.position.set(1.2, 0.7, 0.5);
  shop.add(standBase, standPost);

  group.add(shop);

  // 4 Realistic Bicycles: 1 elevated on repair stand, 3 parked outside ready to inspect/ride!
  const repairBike = createBicycle('shop_bike_stand', 0xe11d48, mats, -34.8, 31.5, 9200);
  repairBike.group.position.y = 0.48;
  repairBike.yaw = Math.PI / 2;
  repairBike.group.rotation.y = Math.PI / 2;

  const bike2 = createBicycle('shop_bike_2', 0x0284c7, mats, -38.3, 33.2, 8800);
  bike2.yaw = 0.25;
  bike2.group.rotation.y = 0.25;

  const bike3 = createBicycle('shop_bike_3', 0x16a34a, mats, -36.1, 34.4, 9500);
  bike3.yaw = -0.18;
  bike3.group.rotation.y = -0.18;

  const bike4 = createBicycle('shop_bike_4', 0xd97706, mats, -33.2, 34.1, 8600);
  bike4.yaw = -0.45;
  bike4.group.rotation.y = -0.45;

  const bikes = [repairBike, bike2, bike3, bike4];
  return {
    group,
    bikes,
    update: (time: number) => {
      // Gently spin the rear wheel of the bicycle being tuned on the repair stand
      repairBike.wheels[1].rotation.x = time * 4.2;
      pumpHandle.position.y = 0.92 + Math.sin(time * 2.5) * 0.09;
      pumpRod.position.y = 0.76 + Math.sin(time * 2.5) * 0.09;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
