import * as THREE from 'three';
import { EmoteType } from '../types';
import { MaterialPalette } from '../world/materials';

export type OutfitStyle = 'panjabi_lungi' | 'panjabi_pant' | 'saree' | 'shirt_lungi' | 'shirt_pant' | 'clerk' | 'elder';

export interface HumanRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  armL: THREE.Group;
  foreArmL: THREE.Group;
  armR: THREE.Group;
  foreArmR: THREE.Group;
  legL: THREE.Group;
  shinL: THREE.Group;
  footL: THREE.Group;
  legR: THREE.Group;
  shinR: THREE.Group;
  footR: THREE.Group;
  carryAnchor: THREE.Object3D;
  particleGroup: THREE.Group;
  updateAnim: (
    dt: number,
    time: number,
    speed: number,
    emote: EmoteType,
    talking: boolean,
    sitting?: boolean
  ) => void;
}

export interface HumanOptions {
  outfit: OutfitStyle;
  skinTone?: 'warm' | 'dark' | 'light';
  shirtColor?: number;
  lungiVariant?: 'a' | 'b';
  hasGamcha?: boolean;
  hasCap?: boolean; // tupi/kufi for elders/mosque
  isPlayer?: boolean;
  heightScale?: number;
}

export function createHumanRig(opts: HumanOptions, mats: MaterialPalette): HumanRig {
  const root = new THREE.Group();
  const s = opts.heightScale ?? 1.0;
  root.scale.setScalar(s);

  const skinMat =
    opts.skinTone === 'dark' ? mats.skinDark : opts.skinTone === 'light' ? mats.skinLight : mats.skinWarm;
  const shirtMat = new THREE.MeshStandardMaterial({
    color: opts.shirtColor ?? (opts.isPlayer ? 0x0f766e : 0x3b82f6),
    roughness: 0.78,
    metalness: 0.02,
  });
  const pantMat = new THREE.MeshStandardMaterial({
    color: opts.outfit === 'clerk' ? 0x334155 : 0x1e293b,
    roughness: 0.86,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Hips root (pivoted so feet touch y=0)
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  // --- Sculpted Torso using LatheGeometry (organic shoulder/waist/hip transition) ---
  const torso = new THREE.Group();
  hips.add(torso);

  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.15, 0.02),
    new THREE.Vector2(0.16, 0.14), // waist
    new THREE.Vector2(0.20, 0.36), // chest
    new THREE.Vector2(0.22, 0.46), // shoulders
    new THREE.Vector2(0.09, 0.54), // neck collar
    new THREE.Vector2(0.0, 0.55),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 12);
  torsoGeo.scale(1.12, 1.0, 0.74);
  const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Panjabi tunic skirt flare
  if (opts.outfit === 'panjabi_lungi' || opts.outfit === 'panjabi_pant' || opts.outfit === 'elder') {
    const skirtProfile = [
      new THREE.Vector2(0.21, -0.26),
      new THREE.Vector2(0.18, -0.10),
      new THREE.Vector2(0.16, 0.05),
    ];
    const skirtGeo = new THREE.LatheGeometry(skirtProfile, 12);
    skirtGeo.scale(1.08, 1.0, 0.78);
    const skirt = new THREE.Mesh(skirtGeo, shirtMat);
    skirt.castShadow = true;
    torso.add(skirt);
  }

  // Gamcha shoulder drape (traditional Bangladeshi cloth drape)
  if (opts.hasGamcha) {
    const gamchaGeo = new THREE.BoxGeometry(0.14, 0.62, 0.34);
    const gamcha = new THREE.Mesh(gamchaGeo, mats.gamcha);
    gamcha.position.set(0.13, 0.34, 0.02);
    gamcha.rotation.z = -0.12;
    torso.add(gamcha);
  }

  // Saree draped orna across chest & shoulder
  if (opts.outfit === 'saree') {
    const orna = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.66, 0.36), mats.saree);
    orna.position.set(-0.08, 0.32, 0.02);
    orna.rotation.z = 0.52;
    torso.add(orna);
  }

  // --- Sculpted Neck & Head with expressive face ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 8), skinMat);
  neck.position.y = 0.56;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.71;
  torso.add(head);

  const craniumGeo = new THREE.SphereGeometry(0.155, 14, 12);
  craniumGeo.scale(0.92, 1.06, 0.96);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.032, 6, 6);
  earGeo.scale(0.5, 1.1, 0.8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.14, 0.0, 0.0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.14, 0.0, 0.0);
  head.add(earL, earR);

  // Sculpted Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.072, 6), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.005, 0.155);
  head.add(nose);

  // Eyes (blinking animated by Y scale)
  const eyeGeo = new THREE.SphereGeometry(0.021, 8, 8);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.12 });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.052, 0.036, 0.128);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.052, 0.036, 0.128);
  head.add(eyeL, eyeR);

  // Eyebrows
  const browMat = new THREE.MeshStandardMaterial({ color: opts.outfit === 'elder' ? 0xd4d4d8 : 0x1f1916, roughness: 0.9 });
  const browGeo = new THREE.BoxGeometry(0.048, 0.014, 0.016);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.054, 0.068, 0.132);
  browL.rotation.z = 0.06;
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.054, 0.068, 0.132);
  browR.rotation.z = -0.06;
  head.add(browL, browR);

  // Hinged Jaw / Mouth for visual lip-sync when speaking!
  const jaw = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.026, 0.045),
    new THREE.MeshStandardMaterial({ color: 0x7c2d2d, roughness: 0.6 })
  );
  jaw.position.set(0, -0.072, 0.122);
  head.add(jaw);

  // Elder beard
  if (opts.outfit === 'elder') {
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.088, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.9 })
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.115, 0.095);
    head.add(beard);
  }

  // Layered Alpha-Cutout Hair Shell with Parted Bangs & Tapered Side Locks (no blocky helmets!)
  if (opts.hasCap) {
    const tupi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.138, 0.146, 0.11, 14),
      mats.plasterWhite
    );
    tupi.position.y = 0.11;
    head.add(tupi);
  } else {
    const hairShade = new THREE.MeshStandardMaterial({
      color: opts.outfit === 'elder' ? 0xd4d4d8 : 0x1e1a18,
      roughness: 0.88,
      metalness: 0.04,
    });
    // Close-fitting partial scalp cap (keeps forehead & temples natural)
    const scalpGeo = new THREE.SphereGeometry(0.157, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    scalpGeo.scale(0.95, 1.03, 0.99);
    const scalp = new THREE.Mesh(scalpGeo, hairShade);
    scalp.position.set(0, 0.02, -0.014);
    scalp.rotation.x = -0.18;
    head.add(scalp);

    // Layered alpha-cutout volume strands around sides & back
    const cardGeo = new THREE.PlaneGeometry(0.24, 0.21);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      if (Math.sin(a) > 0.55) continue; // open front face
      const c = new THREE.Mesh(cardGeo, mats.hairCard);
      c.position.set(Math.cos(a) * 0.122, 0.048, Math.sin(a) * 0.122 - 0.012);
      c.rotation.y = -a + Math.PI * 0.5;
      c.rotation.x = -0.18;
      head.add(c);
    }

    // Crown layered alpha texture cards for soft organic texture
    for (const ry of [0, Math.PI / 3, -Math.PI / 3]) {
      const topCard = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.21), mats.hairCard);
      topCard.position.set(0, 0.158, -0.012);
      topCard.rotation.x = -Math.PI / 2 + 0.16;
      topCard.rotation.z = ry;
      head.add(topCard);
    }

    // Parted swept front bangs (left + right layered lock)
    const bangL = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.105), mats.hairCard);
    bangL.position.set(-0.046, 0.118, 0.128);
    bangL.rotation.set(-0.32, 0.24, 0.18);
    const bangR = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.105), mats.hairCard);
    bangR.position.set(0.052, 0.114, 0.126);
    bangR.rotation.set(-0.30, -0.26, -0.22);
    head.add(bangL, bangR);

    // Subtle sideburn/temple taper locks
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.135), mats.hairCard);
      lock.position.set(side * 0.138, 0.032, 0.055);
      lock.rotation.y = side * (Math.PI / 2 - 0.25);
      head.add(lock);
    }
  }

  // --- Jointed Arms with Elbow Bends ---
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.265, 0.44, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.22, 5, 8), shirtMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const foreArm = new THREE.Group();
    foreArm.position.y = -0.27;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.22, 5, 8), skinMat);
    lower.position.y = -0.13;
    lower.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.y = -0.27;
    foreArm.add(lower, hand);
    shoulder.add(foreArm);
    torso.add(shoulder);
    return { shoulder, foreArm };
  };
  const { shoulder: armL, foreArm: foreArmL } = makeArm(-1);
  const { shoulder: armR, foreArm: foreArmR } = makeArm(1);

  const carryAnchor = new THREE.Object3D();
  carryAnchor.position.set(0, -0.32, 0.08);
  foreArmR.add(carryAnchor);

  // --- Pleated Lungi / Saree OR Jointed Legs with Knees ---
  const isDraped =
    opts.outfit === 'panjabi_lungi' ||
    opts.outfit === 'shirt_lungi' ||
    opts.outfit === 'saree' ||
    opts.outfit === 'elder';

  if (isDraped) {
    const drapeMat =
      opts.outfit === 'saree'
        ? mats.saree
        : opts.lungiVariant === 'b'
        ? mats.lungiB
        : mats.lungiA;
    const lungiProfile = [
      new THREE.Vector2(0.24, -0.80),
      new THREE.Vector2(0.21, -0.42),
      new THREE.Vector2(0.175, -0.02),
    ];
    const lungiGeo = new THREE.LatheGeometry(lungiProfile, 14);
    lungiGeo.scale(1.06, 1.0, 0.84);
    const lungi = new THREE.Mesh(lungiGeo, drapeMat);
    lungi.castShadow = true;
    hips.add(lungi);
  }

  // --- Jointed Legs with Contoured Thighs, Knees, Calves, Ankles & Shoes/Sandals ---
  const thighProfile = [
    new THREE.Vector2(0.0, -0.40),
    new THREE.Vector2(0.056, -0.38), // knee base
    new THREE.Vector2(0.068, -0.26), // lower thigh
    new THREE.Vector2(0.082, -0.10), // upper quad
    new THREE.Vector2(0.076, 0.0),   // hip socket
    new THREE.Vector2(0.0, 0.0),
  ];
  const thighGeo = new THREE.LatheGeometry(thighProfile, 12);
  const calfProfile = [
    new THREE.Vector2(0.0, -0.38),
    new THREE.Vector2(0.036, -0.37), // slender ankle
    new THREE.Vector2(0.044, -0.28), // Achilles taper
    new THREE.Vector2(0.064, -0.13), // contoured calf muscle
    new THREE.Vector2(0.056, -0.02), // just below knee
    new THREE.Vector2(0.0, 0.0),
  ];
  const calfGeo = new THREE.LatheGeometry(calfProfile, 12);
  const kneeGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const shoeMat = new THREE.MeshStandardMaterial({ color: opts.isPlayer ? 0x2a1f1d : 0x4b3621, roughness: 0.72 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
  const strapMat = new THREE.MeshStandardMaterial({ color: opts.isPlayer ? 0x0f766e : 0x7c2d12, roughness: 0.65 });

  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.108, -0.02, 0);
    if (!isDraped) {
      const thigh = new THREE.Mesh(thighGeo, pantMat);
      thigh.castShadow = true;
      hip.add(thigh);
    }
    const shin = new THREE.Group();
    shin.position.y = -0.40;
    if (!isDraped) {
      const knee = new THREE.Mesh(kneeGeo, pantMat);
      knee.scale.set(0.95, 0.92, 1.05);
      const calf = new THREE.Mesh(calfGeo, pantMat);
      calf.castShadow = true;
      shin.add(knee, calf);
    } else {
      // Subtle ankle skin showing cleanly beneath lungi/saree hem
      const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.16, 8), skinMat);
      ankle.position.y = -0.32;
      shin.add(ankle);
    }

    // Ankle-pivoted foot / shoe or sandal sitting flush on y=0
    const footGrp = new THREE.Group();
    footGrp.position.set(0, -0.40, 0);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.028, 0.24), soleMat);
    sole.position.set(0, -0.046, 0.055);
    sole.castShadow = true;
    const upperFoot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.046, 0.11, 4, 8),
      opts.isPlayer || !isDraped ? shoeMat : skinMat
    );
    upperFoot.rotation.x = Math.PI / 2;
    upperFoot.scale.set(1.02, 0.72, 1.0);
    upperFoot.position.set(0, -0.015, 0.062);
    upperFoot.castShadow = true;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.032, 0.09), opts.isPlayer ? strapMat : shoeMat);
    collar.position.set(0, 0.008, -0.005);
    footGrp.add(sole, upperFoot, collar);

    shin.add(footGrp);
    hip.add(shin);
    hips.add(hip);
    return { hip, shin, footGrp };
  };
  const { hip: legL, shin: shinL, footGrp: footL } = makeLeg(-1);
  const { hip: legR, shin: shinR, footGrp: footR } = makeLeg(1);

  // --- Emote Particles (Cry tears & Laugh joy sparkles) ---
  const particleGroup = new THREE.Group();
  particleGroup.visible = false;
  root.add(particleGroup);
  const tearGeo = new THREE.SphereGeometry(0.028, 6, 6);
  const tearMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const laughMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const particles: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const pm = new THREE.Mesh(tearGeo, i < 4 ? tearMat : laughMat);
    particleGroup.add(pm);
    particles.push(pm);
  }

  let walkPhase = 0;
  let blinkTimer = 1.5 + Math.random() * 2.5;

  return {
    root,
    hips,
    torso,
    head,
    jaw,
    eyeL,
    eyeR,
    armL,
    foreArmL,
    armR,
    foreArmR,
    legL,
    shinL,
    footL,
    legR,
    shinR,
    footR,
    carryAnchor,
    particleGroup,
    updateAnim: (dt, time, speed, emote, talking, sitting = false) => {
      // Eye blink
      blinkTimer -= dt;
      if (blinkTimer <= -0.14) {
        blinkTimer = 2.6 + Math.random() * 3.0;
      }
      const eyeScaleY = blinkTimer < 0 ? 0.14 : 1.0;
      eyeL.scale.y = eyeScaleY;
      eyeR.scale.y = eyeScaleY;

      // Jaw lip-sync animation when talking
      if (talking) {
        jaw.scale.y = 0.8 + Math.abs(Math.sin(time * 16.5)) * 1.4;
        jaw.position.y = -0.072 - Math.abs(Math.sin(time * 16.5)) * 0.015;
      } else {
        jaw.scale.y = 0.65;
        jaw.position.y = -0.072;
      }

      // Reset emote particles by default
      particleGroup.visible = emote === 'cry' || emote === 'laugh';

      if (sitting) {
        hips.position.y = 0.52;
        legL.rotation.x = -1.45;
        shinL.rotation.x = 1.35;
        legR.rotation.x = -1.45;
        shinR.rotation.x = 1.35;
        armL.rotation.x = -0.4;
        armR.rotation.x = -0.5 + Math.sin(time * 1.6) * 0.12;
        torso.rotation.x = 0.05;
        return;
      }

      if (emote === 'dance') {
        const beat = time * 8.5;
        hips.position.y = 0.88 + Math.abs(Math.sin(beat)) * 0.1;
        torso.rotation.y = Math.sin(beat * 0.5) * 0.35;
        torso.rotation.z = Math.sin(beat) * 0.16;
        armL.rotation.z = -2.1 + Math.sin(beat) * 0.55;
        armR.rotation.z = 2.1 + Math.cos(beat) * 0.55;
        armL.rotation.x = -0.4;
        armR.rotation.x = -0.4;
        foreArmL.rotation.x = -0.6;
        foreArmR.rotation.x = -0.6;
        legL.rotation.x = Math.sin(beat) * 0.4;
        shinL.rotation.x = Math.max(0, Math.sin(beat) * 0.45);
        legR.rotation.x = -Math.sin(beat) * 0.4;
        shinR.rotation.x = Math.max(0, -Math.sin(beat) * 0.45);
        return;
      }

      if (emote === 'cry') {
        hips.position.y = 0.86;
        torso.rotation.x = 0.24 + Math.sin(time * 6) * 0.05;
        torso.rotation.z = 0;
        head.rotation.x = 0.28 + Math.sin(time * 9) * 0.06;
        armL.rotation.x = -1.85;
        armL.rotation.z = -0.25;
        foreArmL.rotation.x = -1.1;
        armR.rotation.x = -1.85;
        armR.rotation.z = 0.25;
        foreArmR.rotation.x = -1.1;
        legL.rotation.x = 0;
        legR.rotation.x = 0;
        for (let i = 0; i < 4; i++) {
          const p = particles[i];
          p.visible = true;
          const cyc = (time * 1.9 + i * 0.25) % 1;
          const side = i % 2 === 0 ? -0.07 : 0.07;
          p.position.set(side + side * cyc * 0.9, 1.56 - cyc * 0.65, 0.2 + cyc * 0.14);
        }
        for (let i = 4; i < 8; i++) particles[i].visible = false;
        return;
      }

      if (emote === 'laugh') {
        hips.position.y = 0.88 + Math.abs(Math.sin(time * 11)) * 0.04;
        torso.rotation.x = -0.18 + Math.sin(time * 13) * 0.08;
        torso.rotation.z = 0;
        head.rotation.x = -0.22 + Math.sin(time * 14) * 0.07;
        jaw.scale.y = 1.65;
        armL.rotation.x = -0.7;
        armL.rotation.z = -0.5;
        armR.rotation.x = -0.7;
        armR.rotation.z = 0.5;
        for (let i = 0; i < 4; i++) particles[i].visible = false;
        for (let i = 4; i < 8; i++) {
          const p = particles[i];
          p.visible = true;
          const a = time * 3.5 + (i - 4) * (Math.PI / 2);
          const cyc = (time * 1.4 + i * 0.25) % 1;
          p.position.set(Math.cos(a) * (0.22 + cyc * 0.24), 1.62 + cyc * 0.48, Math.sin(a) * 0.22);
        }
        return;
      }

      // Normal Idle / Walk / Sprint cycle with realistic biomechanics
      if (speed > 0.25) {
        const isRun = speed > 7.5;
        const freq = Math.min(13.5, isRun ? speed * 1.15 : speed * 1.55);
        walkPhase += dt * freq;
        const s = Math.sin(walkPhase);
        const c = Math.cos(walkPhase);
        const strideAmp = Math.min(0.88, isRun ? 0.56 + (speed - 7.5) * 0.045 : 0.25 + speed * 0.068);

        // Pelvis bob, gentle lateral sway & natural hip yaw rotation
        hips.position.y = 0.88 + Math.abs(s) * (isRun ? 0.065 : 0.032) - 0.015;
        hips.position.x = c * 0.018;
        hips.rotation.y = s * (isRun ? 0.16 : 0.11);
        hips.rotation.z = -c * 0.028;

        // Counter-rotating torso & natural forward lean + stabilized head
        torso.rotation.x = isRun ? 0.18 : 0.055;
        torso.rotation.y = -s * (isRun ? 0.22 : 0.15);
        torso.rotation.z = c * 0.022;
        head.rotation.y = -torso.rotation.y * 0.72;
        head.rotation.x = -torso.rotation.x * 0.45;

        // Legs: hip swing + knee flexion during swing + heel-to-toe ankle pitch
        legL.rotation.x = s * strideAmp;
        const lSwing = Math.max(0, c);
        shinL.rotation.x = lSwing * (isRun ? 1.12 : 0.68) + Math.max(0, -s) * 0.14;
        footL.rotation.x = -legL.rotation.x * 0.38 - (s > 0.25 ? 0.24 : 0) + (s < -0.25 ? 0.28 : 0);

        legR.rotation.x = -s * strideAmp;
        const rSwing = Math.max(0, -c);
        shinR.rotation.x = rSwing * (isRun ? 1.12 : 0.68) + Math.max(0, s) * 0.14;
        footR.rotation.x = -legR.rotation.x * 0.38 - (s < -0.25 ? 0.24 : 0) + (s > 0.25 ? 0.28 : 0);

        // Opposite arm swing with dynamic elbow bend
        armL.rotation.x = -s * strideAmp * (isRun ? 0.92 : 0.74);
        armL.rotation.z = -0.09;
        foreArmL.rotation.x = -(isRun ? 0.98 : 0.26 + Math.max(0, -s) * 0.42);
        armR.rotation.x = s * strideAmp * (isRun ? 0.92 : 0.74);
        armR.rotation.z = 0.09;
        foreArmR.rotation.x = -(isRun ? 0.98 : 0.26 + Math.max(0, s) * 0.42);
      } else {
        // Peaceful breathing idle
        hips.position.y = 0.88 + Math.sin(time * 2.1) * 0.012;
        hips.position.x = THREE.MathUtils.lerp(hips.position.x, 0, 0.15);
        hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, 0, 0.15);
        hips.rotation.z = THREE.MathUtils.lerp(hips.rotation.z, 0, 0.15);
        torso.rotation.x = Math.sin(time * 2.1) * 0.018;
        torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, 0, 0.15);
        torso.rotation.z = THREE.MathUtils.lerp(torso.rotation.z, 0, 0.15);
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0, 0.15);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0, 0.15);
        legL.rotation.x = THREE.MathUtils.lerp(legL.rotation.x, 0, 0.16);
        legR.rotation.x = THREE.MathUtils.lerp(legR.rotation.x, 0, 0.16);
        shinL.rotation.x = THREE.MathUtils.lerp(shinL.rotation.x, 0, 0.16);
        shinR.rotation.x = THREE.MathUtils.lerp(shinR.rotation.x, 0, 0.16);
        footL.rotation.x = THREE.MathUtils.lerp(footL.rotation.x, 0, 0.16);
        footR.rotation.x = THREE.MathUtils.lerp(footR.rotation.x, 0, 0.16);
        armL.rotation.x = THREE.MathUtils.lerp(armL.rotation.x, Math.sin(time * 1.4) * 0.035, 0.15);
        armR.rotation.x = THREE.MathUtils.lerp(armR.rotation.x, -Math.sin(time * 1.4) * 0.035, 0.15);
        armL.rotation.z = -0.09;
        armR.rotation.z = 0.09;
        foreArmL.rotation.x = -0.14;
        foreArmR.rotation.x = -0.14;
      }
    },
  };
}
