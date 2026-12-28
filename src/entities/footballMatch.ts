import * as THREE from 'three';
import { MaterialPalette } from '../world/materials';
import { HumanRig, createHumanRig } from './humanoids';

export interface FootballMatchSystem {
  group: THREE.Group;
  update: (dt: number, time: number) => void;
}

export function createFootballMatch(mats: MaterialPalette, centerX = -114, centerZ = 24): FootballMatchSystem {
  const group = new THREE.Group();
  group.name = 'KidsFootballMatch';

  // Football (classic black & white style)
  const ball = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.26, 1),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
  );
  ball.castShadow = true;
  ball.position.set(centerX, 0.26, centerZ);
  group.add(ball);

  const kids: {
    rig: HumanRig;
    team: 0 | 1;
    homeX: number;
    homeZ: number;
    posX: number;
    posZ: number;
    phase: number;
  }[] = [];

  const offsets = [
    { x: -10, z: 0, t: 0 },
    { x: -5, z: -5, t: 0 },
    { x: -4, z: 5, t: 0 },
    { x: -1.5, z: 0.8, t: 0 },
    { x: 10, z: 0, t: 1 },
    { x: 5, z: 5, t: 1 },
    { x: 4, z: -5, t: 1 },
    { x: 1.5, z: -0.8, t: 1 },
  ];

  offsets.forEach((o, i) => {
    const rig = createHumanRig(
      {
        outfit: 'shirt_pant',
        shirtColor: o.t === 0 ? 0x16a34a : 0xdc2626,
        heightScale: 0.68, // lively village/school kids!
        skinTone: i % 2 === 0 ? 'warm' : 'dark',
      },
      mats
    );
    const px = centerX + o.x;
    const pz = centerZ + o.z;
    rig.root.position.set(px, 0, pz);
    group.add(rig.root);
    kids.push({ rig, team: o.t as 0 | 1, homeX: px, homeZ: pz, posX: px, posZ: pz, phase: i * 1.1 });
  });

  // Cheering village spectators along north & south touchlines
  const specColors = [0xeab308, 0x2563eb, 0xf97316, 0xec4899, 0x0ea5e9, 0xf8fafc];
  for (let i = 0; i < 6; i++) {
    const rig = createHumanRig(
      {
        outfit: i % 3 === 0 ? 'saree' : 'shirt_lungi',
        shirtColor: specColors[i],
        lungiVariant: i % 2 === 0 ? 'a' : 'b',
        hasGamcha: i % 2 === 0,
      },
      mats
    );
    const sx = centerX - 10 + i * 4.2;
    const sz = i < 3 ? centerZ - 11.4 : centerZ + 11.4;
    rig.root.position.set(sx, 0, sz);
    rig.root.rotation.y = i < 3 ? 0 : Math.PI;
    group.add(rig.root);
    kids.push({ rig, team: 0, homeX: sx, homeZ: sz, posX: sx, posZ: sz, phase: i * 0.9 + 10 });
  }

  let bx = centerX;
  let bz = centerZ;
  let bvx = 5.2;
  let bvz = 2.4;

  return {
    group,
    update: (dt, time) => {
      // Ball moves organically across the pitch with gentle pass bounces
      bx += bvx * dt;
      bz += bvz * dt;
      if (bx > centerX + 13.5 || bx < centerX - 13.5) {
        bvx *= -1;
        bvz += (Math.sin(time * 3.1) - 0.1) * 1.5;
      }
      if (bz > centerZ + 8.2 || bz < centerZ - 8.2) {
        bvz *= -1;
      }
      // Keep ball speed lively
      const bspd = Math.hypot(bvx, bvz);
      if (bspd > 7.5) {
        bvx = (bvx / bspd) * 7.5;
        bvz = (bvz / bspd) * 7.5;
      }
      ball.position.set(bx, 0.26 + Math.abs(Math.sin(time * 6.5)) * 0.16, bz);
      ball.rotation.x += bvz * dt * 2.2;
      ball.rotation.z -= bvx * dt * 2.2;

      for (let i = 0; i < kids.length; i++) {
        const k = kids[i];
        if (i >= 8) {
          // Spectators cheering occasionally
          k.rig.updateAnim(dt, time, 0, Math.sin(time * 0.9 + k.phase) > 0.45 ? 'laugh' : 'none', false);
          continue;
        }
        // First 8 are playing kids chasing & passing the ball around their home position
        const distBall = Math.hypot(bx - k.homeX, bz - k.homeZ);
        const targetX = distBall < 11 ? bx * 0.65 + k.homeX * 0.35 : k.homeX + Math.sin(time * 0.9 + k.phase) * 2.5;
        const targetZ = distBall < 11 ? bz * 0.65 + k.homeZ * 0.35 : k.homeZ + Math.cos(time * 0.8 + k.phase) * 2.5;

        const dx = targetX - k.posX;
        const dz = targetZ - k.posZ;
        const d = Math.hypot(dx, dz);
        let spd = 0;
        if (d > 0.4) {
          spd = Math.min(5.2, d * 1.4);
          k.posX += (dx / d) * spd * dt;
          k.posZ += (dz / d) * spd * dt;
          k.rig.root.rotation.y = Math.atan2(dx, dz);
        } else {
          k.rig.root.rotation.y = Math.atan2(bx - k.posX, bz - k.posZ);
        }
        k.rig.root.position.set(k.posX, 0, k.posZ);
        k.rig.updateAnim(dt, time, spd, 'none', false);

        // Kick impulse if close to ball
        if (Math.hypot(bx - k.posX, bz - k.posZ) < 1.1) {
          const kickDir = k.team === 0 ? 1 : -1;
          bvx = kickDir * (4.8 + Math.abs(Math.sin(time * 2.3)) * 2.6);
          bvz = Math.sin(time * 4.1 + k.phase) * 4.2;
        }
      }
    },
  };
}
