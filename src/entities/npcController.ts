import * as THREE from 'three';
import { EmoteType, InteractableKind } from '../types';
import { MaterialPalette } from '../world/materials';
import { CATTLE_HAAT_BOUNDS, resolveRiverExclusion } from '../world/terrain';
import { AnimalEntity } from './animals';
import { HumanRig, OutfitStyle, createHumanRig } from './humanoids';

export interface NpcEntity {
  id: string;
  name: string;
  role: string;
  interactKind: InteractableKind;
  rig: HumanRig;
  hitbox: THREE.Mesh;
  basePos: THREE.Vector3;
  yaw: number;
  sitting?: boolean;
  isQueue?: boolean;
  queueIndex?: number;
  greetingReplyEn: string;
  greetingReplyBn: string;
  talking?: boolean;
  emote?: EmoteType;
  targetPos?: THREE.Vector3;
  speed?: number;
  walkLine?: { x1: number; z1: number; x2: number; z2: number; phase: number; spd: number };
  walkTime?: number;
  /** Hidden internal alignment — NEVER exposed in any UI label, badge, or header. */
  brokerAlignment?: 'honest' | 'scam';
}

export interface NpcSystem {
  group: THREE.Group;
  npcs: NpcEntity[];
  clerkNpc: NpcEntity;
  scamRunner: NpcEntity;
  scamChaser: NpcEntity;
  getFleeingBroker: () => NpcEntity | null;
  triggerScamChase: () => void;
  startBrokerRun: (npc: NpcEntity) => void;
  stopBrokerRun: () => void;
  isScamActive: () => boolean;
  isBrokerChaseRunning: () => boolean;
  update: (dt: number, time: number, clerkApproachTarget: THREE.Vector3 | null) => void;
}

export function createNpcSystem(mats: MaterialPalette, animals: AnimalEntity[]): NpcSystem {
  const group = new THREE.Group();
  group.name = 'LivingNPCs';
  const npcs: NpcEntity[] = [];

  const spawn = (
    id: string,
    name: string,
    role: string,
    interactKind: InteractableKind,
    outfit: OutfitStyle,
    x: number,
    z: number,
    yaw: number,
    shirtColor: number,
    replyEn: string,
    replyBn: string,
    opts?: {
      sitting?: boolean;
      hasGamcha?: boolean;
      hasCap?: boolean;
      skinTone?: 'warm' | 'dark' | 'light';
      lungiVariant?: 'a' | 'b';
      isQueue?: boolean;
      queueIndex?: number;
      emote?: EmoteType;
      walkLine?: { x1: number; z1: number; x2: number; z2: number; phase: number; spd: number };
      brokerAlignment?: 'honest' | 'scam';
    }
  ): NpcEntity => {
    const rig = createHumanRig(
      {
        outfit,
        shirtColor,
        hasGamcha: opts?.hasGamcha,
        hasCap: opts?.hasCap,
        skinTone: opts?.skinTone ?? 'warm',
        lungiVariant: opts?.lungiVariant ?? 'a',
      },
      mats
    );
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = yaw;

    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 2.25, 1.45),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 1.1;
    hitbox.userData = { interactKind, id };
    rig.root.add(hitbox);
    group.add(rig.root);

    const npc: NpcEntity = {
      id,
      name,
      role,
      interactKind,
      rig,
      hitbox,
      basePos: new THREE.Vector3(x, 0, z),
      yaw,
      sitting: opts?.sitting,
      isQueue: opts?.isQueue,
      queueIndex: opts?.queueIndex,
      greetingReplyEn: replyEn,
      greetingReplyBn: replyBn,
      emote: opts?.emote,
      speed: 0,
      walkLine: opts?.walkLine,
      walkTime: 0,
      brokerAlignment: opts?.brokerAlignment,
    };
    npcs.push(npc);
    return npc;
  };

  // --- Tea Stall (Chaayer Dokan) Murubbi Elders & Tea Master ---
  spawn('tea_master', 'হাকিম চাচা', 'Chaayer Dokan Master', 'npc', 'shirt_lungi', -37, -13.1, 0, 0xeab308,
    'Welcome brother! Hot milk tea is ready right now.',
    'স্বাগতম ভাই! গরম দুধ চা রেডি আছে।', { hasGamcha: true, skinTone: 'dark' });
  spawn('murubbi_1', 'মুরুব্বি সালাম', 'Village Elder', 'npc', 'elder', -37.8, -9.9, Math.PI, 0xf8fafc,
    'Alhamdulillah, doing well brother. Enjoy the peaceful village breeze!',
    'আলহামদুলিল্লাহ, ভালো আছি ভাই। গ্রামের বাতাসটা দারুণ!', { sitting: true, hasCap: true, skinTone: 'light' });
  spawn('murubbi_2', 'মুরুব্বি রশিদ', 'Village Elder', 'npc', 'elder', -36.2, -9.9, Math.PI, 0xdbeafe,
    'Doing great! Go check the Cattle Haat or watch the new train.',
    'ভালো আছি ভাই! গরুর হাট বা নতুন ট্রেনটা দেখে এসো।', { sitting: true, hasCap: true, lungiVariant: 'b' });

  // --- Parota Hotel Outdoor Caller ---
  spawn('parota_caller', 'সোহেল ভাই', 'Parota Hotel Caller', 'npc', 'shirt_lungi', -52, -23.8, 0, 0xdc2626,
    'Fresh hot parota and bhaji! Step inside brother!',
    'গরম গরম পরোটা আর ভাজি! ভিতরে এসে বসুন ভাই!', { hasGamcha: true, emote: 'laugh' });

  // --- Kacha Bazaar Vendors ---
  spawn('bazaar_vendor', 'আজিজ মামা', 'Kacha Bazaar Vendor', 'npc', 'shirt_lungi', -64, -17.8, 0, 0x16a34a,
    'Fresh vegetables here! Grab a tote bag from the front.',
    'টাটকা সবজি আছে! সামনে থেকে বাজারের ব্যাগ নিয়ে যান।', { hasGamcha: true, lungiVariant: 'b' });
  spawn('bazaar_vendor_2', 'মাসুদ ভাই', 'Kacha Bazaar Vendor', 'npc', 'shirt_lungi', -69, -17.8, 0, 0x0ea5e9,
    'Onions, potatoes, carrots straight from the village farm!',
    'আলু, পেঁয়াজ, গাজর সব খেতের টাটকা ভাই!', { hasGamcha: true });

  // --- Cattle Haat Receipt Clerk (রশিদ লেখক) ---
  const clerkNpc = spawn(
    'receipt_clerk',
    'রশিদ লেখক',
    'Haat Receipt Clerk',
    'clerk',
    'clerk',
    CATTLE_HAAT_BOUNDS.clerkX,
    CATTLE_HAAT_BOUNDS.clerkZ,
    -Math.PI / 2,
    0xf8fafc,
    'I write the official ৳200 Hasiler Roshid so the exit gate unlocks.',
    'আমি ২০০ টাকার হাসিলের রশিদ লিখি। রশিদ কাটলে গেট খুলে যাবে।',
    { skinTone: 'light' }
  );

  // --- EVERY COW / COW CLUSTER GETS AN ASSIGNED "গরুর মালিক • Cow Owner" HOLDING A ROPE! ---
  const ownerNames = [
    'রহিম মালিক', 'করিম ব্যাপারী', 'সালমান খামারি', 'জসিম মালিক', 'হাবিব ভাই',
    'মিজান ব্যাপারী', 'আলী আকবর', 'নাসির মালিক', 'রফিক চাচা', 'শহিদুল ভাই',
    'জাহাঙ্গীর মালিক', 'ফারুক ব্যাপারী', 'সুজন খামারি', 'মোস্তফা ভাই',
  ];
  const shirtColors = [0x15803d, 0xb45309, 0x1d4ed8, 0x9a3412, 0x0f766e, 0x475569, 0x7c2d12, 0x0369a1];
  const ropeMat = new THREE.LineBasicMaterial({ color: 0xcaa066 });
  const assignedOwnerIds = new Set<string>();

  for (const a of animals) {
    if (a.kind !== 'cow' && a.kind !== 'goat') continue;
    const ownerKey = a.ownerId ?? `owner_${a.id}`;
    if (assignedOwnerIds.has(ownerKey)) continue;
    assignedOwnerIds.add(ownerKey);

    const isGoat = a.kind === 'goat';
    const ox = a.group.position.x + (isGoat ? 1.15 : 1.55);
    const oz = a.group.position.z + (isGoat ? -0.9 : -1.25);
    const idx = assignedOwnerIds.size;
    const ownerNpc = spawn(
      ownerKey,
      isGoat ? `${ownerNames[idx % ownerNames.length]} (ছাগলের মালিক)` : `${ownerNames[idx % ownerNames.length]} (গরুর মালিক)`,
      isGoat ? 'ছাগলের মালিক • Goat Owner' : 'গরুর মালিক • Cow Owner',
      'npc',
      idx % 2 === 0 ? 'shirt_lungi' : 'panjabi_lungi',
      ox,
      oz,
      Math.atan2(a.group.position.x - ox, a.group.position.z - oz),
      shirtColors[idx % shirtColors.length],
      isGoat
        ? `I am the goat owner! Tap any goat beside me to bargain.`
        : `I am the cow owner (গরুর মালিক)! Tap my cow beside me to bargain fairly.`,
      isGoat
        ? `আমি এই ছাগলের মালিক ভাই! দাম দর করে নিয়ে যান।`
        : `আমি এই গরুর মালিক ভাই! ভালো গরু, দরদাম করে নিন।`,
      { hasGamcha: true, lungiVariant: idx % 2 === 0 ? 'a' : 'b', skinTone: idx % 3 === 0 ? 'dark' : 'warm' }
    );

    // Visible rope connecting owner's hand directly to the animal's neck halter!
    const p0 = new THREE.Vector3(ox - 0.1, 1.05, oz);
    const p1 = new THREE.Vector3(a.group.position.x, isGoat ? 0.65 : 1.15, a.group.position.z + (isGoat ? -0.2 : -0.4));
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      const pt = new THREE.Vector3().lerpVectors(p0, p1, t);
      pt.y -= Math.sin(t * Math.PI) * 0.24;
      pts.push(pt);
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ropeMat));
    // keep reference unused warning clean
    void ownerNpc;
  }

  // --- 8 LIVELY "মধ্যস্থকারী" NPCs around Cattle Haat, Entrance & Goat Market (hidden alignment) ---
  const agentSpots: [number, number, 'honest' | 'scam'][] = [
    [-68, 59.5, 'honest'],
    [-60, 59.5, 'scam'],
    [-75, 67, 'honest'],
    [-55, 67, 'honest'],
    [-66, 73, 'scam'],
    [-58, 79, 'honest'],
    [-71, 82, 'honest'],
    [-40, 71.2, 'honest'],
  ];
  agentSpots.forEach(([ax, az, alignment], i) => {
    spawn(
      `agent_mid_${i}`,
      'মধ্যস্থকারী',
      'মধ্যস্থকারী',
      'escort',
      i % 2 === 0 ? 'panjabi_pant' : 'shirt_pant',
      ax,
      az,
      i % 2 === 0 ? 0.4 : -0.5,
      i % 2 === 0 ? 0x0284c7 : 0x0f766e,
      'I know people inside here. Let me help arrange your deal!',
      'আমার ভিতরে লোক আছে ভাই, আপনার কাজটা দ্রুত এগিয়ে দিতে পারি!',
      { hasGamcha: i % 2 === 1, skinTone: i % 3 === 0 ? 'light' : 'warm', brokerAlignment: alignment }
    );
  });

  // --- Neutral "মধ্যস্থকারী" NPCs at City Govt Office & Hospital ---
  spawn(
    'escort_govt',
    'মধ্যস্থকারী',
    'মধ্যস্থকারী',
    'escort',
    'shirt_pant',
    98.5,
    4.5,
    -Math.PI / 2,
    0x0d9488,
    'I have someone inside the civic office. Want me to help speed things up?',
    'আমার ভিতরে লোক আছে। আপনার কাগজপত্রের কাজে সাহায্য লাগবে?',
    { skinTone: 'light', brokerAlignment: 'honest' }
  );
  spawn(
    'escort_hosp',
    'মধ্যস্থকারী',
    'মধ্যস্থকারী',
    'escort',
    'shirt_pant',
    56.8,
    55.2,
    Math.PI / 2,
    0x2563eb,
    'I know the counter desk inside. Need help joining the medical queue?',
    'আমার ভিতরে লোক আছে! হাসপাতালের সিরিয়ালে সাহায্য লাগবে?',
    { skinTone: 'warm', brokerAlignment: 'honest' }
  );

  // --- 12-NPC Civic Queue at Government Office ---
  const qColors = [0x3b82f6, 0xe11d48, 0x059669, 0xd97706, 0x6366f1, 0x0891b2, 0xf8fafc, 0x7c3aed];
  for (let i = 0; i < 12; i++) {
    spawn(
      `govt_q_${i}`,
      `নাগরিক ${i + 1}`,
      'Civic Queue Visitor',
      'npc',
      i % 3 === 0 ? 'saree' : i % 2 === 0 ? 'panjabi_pant' : 'shirt_pant',
      104 + (i % 2 === 0 ? -0.35 : 0.35),
      5.5 + i * 1.15,
      Math.PI,
      qColors[i % qColors.length],
      'Waiting peacefully in line for civic documents.',
      'সরকারি কাজের জন্য শান্তভাবে সিরিয়ালে দাঁড়িয়ে আছি।',
      { isQueue: true, queueIndex: i, lungiVariant: i % 2 === 0 ? 'a' : 'b' }
    );
  }

  // --- 11-NPC Medical Queue at Metro Hospital ---
  for (let i = 0; i < 11; i++) {
    spawn(
      `hosp_q_${i}`,
      `রোগী ${i + 1}`,
      'Hospital Queue Visitor',
      'npc',
      i % 3 === 0 ? 'saree' : i % 2 === 0 ? 'panjabi_lungi' : 'shirt_pant',
      62 + (i % 2 === 0 ? -0.3 : 0.3),
      55.8 + i * 1.12,
      Math.PI,
      qColors[(i + 3) % qColors.length],
      'Waiting for the doctor checkup token at Metro Hospital.',
      'ডাক্তার দেখানোর সিরিয়ালে দাঁড়িয়ে আছি।',
      { isQueue: true, queueIndex: i }
    );
  }

  // --- CROWDED STROLLING VILLAGERS & CITY SIDEWALK PEDESTRIANS ---
  const walkers: { x1: number; z1: number; x2: number; z2: number; name: string; outfit: OutfitStyle; col: number; spd: number }[] = [
    { x1: -44, z1: -2, x2: -88, z2: 10, name: 'আব্দুল ভাই', outfit: 'panjabi_lungi', col: 0x0ea5e9, spd: 1.9 },
    { x1: -47, z1: -22, x2: -47, z2: 20, name: 'লিটন', outfit: 'shirt_lungi', col: 0xf97316, spd: 2.3 },
    { x1: -55, z1: 30, x2: -55, z2: 52, name: 'ফরিদা আপা', outfit: 'saree', col: 0xc026d3, spd: 1.7 },
    { x1: -76, z1: -12, x2: -54, z2: -12, name: 'নূরুল ভাই', outfit: 'shirt_lungi', col: 0x16a34a, spd: 1.8 },
    { x1: -88, z1: -36, x2: -62, z2: -24, name: 'সালেহা আপা', outfit: 'saree', col: 0xe11d48, spd: 1.8 },
    { x1: -52, z1: -44, x2: -76, z2: -44, name: 'রাশেদ ভাই', outfit: 'panjabi_pant', col: 0x2563eb, spd: 2.1 },
    { x1: -64, z1: 58, x2: -80, z2: 58, name: 'হাট ক্রেতা ১', outfit: 'shirt_lungi', col: 0xca8a04, spd: 1.7 },
    { x1: -60, z1: 86, x2: -78, z2: 86, name: 'হাট ক্রেতা ২', outfit: 'panjabi_lungi', col: 0x4d7c0f, spd: 1.5 },
    { x1: 47, z1: -42, x2: 47, z2: 12, name: 'শহুরে পথিক ১', outfit: 'shirt_pant', col: 0x0284c7, spd: 2.4 },
    { x1: 77, z1: -32, x2: 77, z2: 26, name: 'অফিস কর্মী', outfit: 'shirt_pant', col: 0x334155, spd: 2.6 },
    { x1: 47, z1: 30, x2: 77, z2: 30, name: 'নাদিয়া', outfit: 'saree', col: 0xdb2777, spd: 2.1 },
    { x1: 88, z1: -48, x2: 120, z2: -48, name: 'ছাত্র', outfit: 'shirt_pant', col: 0x059669, spd: 2.3 },
    { x1: 54, z1: -4, x2: 74, z2: -4, name: 'অক্সি ইঞ্জিনিয়ার', outfit: 'shirt_pant', col: 0x0f766e, spd: 2.2 },
    { x1: -98, z1: -4, x2: -98, z2: 16, name: 'মসজিদের মুসল্লি', outfit: 'elder', col: 0xf8fafc, spd: 1.6 },
  ];
  walkers.forEach((w, i) => {
    spawn(
      `walker_${i}`,
      w.name,
      i >= 8 && i < 13 ? 'City Pedestrian' : 'Village Resident',
      'npc',
      w.outfit,
      w.x1,
      w.z1,
      0,
      w.col,
      'Peaceful day brother! Everything looks lively here.',
      'আজকের দিনটা খুব সুন্দর ভাই! চারদিকে দারুণ প্রাণবন্ত পরিবেশ।',
      {
        hasGamcha: w.outfit === 'shirt_lungi',
        hasCap: w.outfit === 'elder',
        walkLine: { x1: w.x1, z1: w.z1, x2: w.x2, z2: w.z2, phase: i * 0.7, spd: w.spd },
      }
    );
  });

  // --- Bicycle Repair Shop Mechanic (সাইকেল মেকানিক) ---
  spawn(
    'bike_mechanic',
    'করিম মেকানিক',
    'সাইকেল মেকানিক • Bicycle Mechanic',
    'mechanic',
    'shirt_lungi',
    -35.8,
    30.3,
    0.45,
    0x0369a1,
    'Bring any bicycle here! I tune spokes, grease chains, and pump tires.',
    'সাইকেল এখানে নিয়ে আসুন ভাই! স্পোক, চেইন আর হাওয়া সব ঠিক করে দিই।',
    { hasGamcha: true, skinTone: 'dark' }
  );

  // --- Post Office (পোস্ট অফিস) Counter Clerk & Brokers ---
  spawn(
    'post_clerk',
    'পোস্ট মাস্টার',
    'Post Office Counter',
    'post_counter',
    'clerk',
    104,
    40.8,
    0,
    0x7f1d1d,
    'Welcome to Bangladesh Post Office! Drop letters in the red mailbox or get a parcel stamp here.',
    'বাংলাদেশ পোস্ট অফিসে স্বাগতম! পার্সেল বা ডাকটিকিট এখান থেকে নিতে পারেন।',
    { skinTone: 'light' }
  );
  spawn(
    'post_agent_a',
    'মধ্যস্থকারী',
    'মধ্যস্থকারী',
    'broker',
    'panjabi_pant',
    100.8,
    44.2,
    0.25,
    0x0f766e,
    'I can help arrange your Post Office stamp quickly for ৳150.',
    'আমি ১৫০ টাকায় আপনার পোস্ট অফিসের কাজটা দ্রুত করিয়ে দিতে পারি ভাই।',
    { skinTone: 'warm', brokerAlignment: 'honest' }
  );
  spawn(
    'post_agent_b',
    'মধ্যস্থকারী',
    'মধ্যস্থকারী',
    'broker',
    'panjabi_pant',
    107.2,
    44.2,
    -0.25,
    0x0284c7,
    'I know the desk staff inside — pay ৳150 and I will get your stamp done right away.',
    'ভিতরে আমার পরিচিত লোক আছে ভাই — ১৫০ টাকা দিলে এক্ষুনি ডাকটিকিট করিয়ে দেবো।',
    { skinTone: 'warm', brokerAlignment: 'scam' }
  );

  // --- Driving License Office (ড্রাইভিং লাইসেন্স অফিস): Counter, Guard, 12-NPC Queue & মধ্যস্থকারী ---
  spawn(
    'license_clerk',
    'লাইসেন্স অফিসার',
    'BRTA License Counter',
    'license_counter',
    'clerk',
    86,
    49.3,
    0,
    0x0f172a,
    'Please wait in the queue for your Driving License token.',
    'দয়া করে সিরিয়ালে দাঁড়িয়ে আপনার ড্রাইভিং লাইসেন্স সংগ্রহ করুন।',
    { skinTone: 'light' }
  );
  spawn(
    'license_guard',
    'সিরিয়াল গার্ড',
    'Queue Security Guard',
    'npc',
    'clerk',
    84.1,
    51.0,
    0.2,
    0x1e3a8a,
    'Please respect the line! Do not cut ahead of waiting citizens.',
    'সিরিয়াল ভাঙবেন না, লাইনে দাঁড়ান!',
    { hasCap: true }
  );
  for (let i = 0; i < 12; i++) {
    spawn(
      `license_q_${i}`,
      `আবেদনকারী ${i + 1}`,
      'Driving License Queue',
      'npc',
      i % 4 === 0 ? 'saree' : i % 2 === 0 ? 'shirt_pant' : 'panjabi_pant',
      86 + (i % 2 === 0 ? -0.25 : 0.25),
      52.0 + i * 1.12,
      Math.PI,
      qColors[(i + 2) % qColors.length],
      'Waiting patiently in line for my Driving License!',
      'সিরিয়াল ভাঙবেন না, লাইনে দাঁড়ান! আমিও লাইসেন্সের জন্য দাঁড়িয়ে আছি।',
      { isQueue: true, queueIndex: i + 15 }
    );
  }
  spawn(
    'license_agent_a',
    'মধ্যস্থকারী',
    'মধ্যস্থকারী',
    'broker',
    'panjabi_pant',
    82.2,
    54.2,
    0.45,
    0x0369a1,
    'Pay ৳150 fee and I will help move your Driving License file quickly.',
    '১৫০ টাকা দিলে আপনার ড্রাইভিং লাইসেন্সের ফাইলটা দ্রুত এগিয়ে দিতে পারি ভাই।',
    { skinTone: 'light', brokerAlignment: 'honest' }
  );
  spawn(
    'license_agent_b',
    'মধ্যস্থকারী',
    'মধ্যস্থকারী',
    'broker',
    'panjabi_pant',
    89.8,
    54.2,
    -0.45,
    0x0d9488,
    'I can fast-track your Driving License ahead of the queue for ৳150.',
    '১৫০ টাকা দিলে লাইনের বাইরে থেকেই আপনার লাইসেন্স করিয়ে দিতে পারি ভাই!',
    { skinTone: 'light', brokerAlignment: 'scam' }
  );

  // --- ENTERABLE UNIVERSITY INTERIOR CAST: Principal (অধ্যক্ষ স্যার) & 4 Students ---
  spawn(
    'uni_principal',
    'অধ্যক্ষ স্যার',
    'University Principal',
    'npc',
    'panjabi_pant',
    102,
    -66.2,
    0,
    0x1e3a8a,
    'Welcome to City University, Alamin! Feel free to look around the hall and speak with our students.',
    'বিশ্ববিদ্যালয়ে স্বাগতম আলামিন! আমাদের ছাত্র-ছাত্রীদের সাথে কথা বলুন ও ক্লাসরুম ঘুরে দেখুন।',
    { skinTone: 'light' }
  );
  const uniStudents: [number, number, string, OutfitStyle, number][] = [
    [96.2, -63.0, 'তানভীর (ছাত্র)', 'shirt_pant', 0x0284c7],
    [107.8, -63.0, 'মিম (ছাত্রী)', 'saree', 0xdb2777],
    [97.5, -56.2, 'সজীব (ছাত্র)', 'shirt_pant', 0x059669],
    [106.5, -56.2, 'ফারজানা (ছাত্রী)', 'saree', 0x7c3aed],
  ];
  uniStudents.forEach(([sx, sz, sname, outfit, col], idx) => {
    spawn(
      `uni_student_${idx}`,
      sname,
      'University Student',
      'npc',
      outfit,
      sx,
      sz,
      idx < 2 ? 0 : Math.PI,
      col,
      'Studying hard for our final presentation today! Hope you enjoy visiting our campus.',
      'আজ আমাদের ক্লাসের প্রস্তুতি চলছে ভাই! ক্যাম্পাস ঘুরে কেমন লাগছে?',
      { skinTone: idx % 2 === 0 ? 'warm' : 'light' }
    );
  });

  // --- ENTERABLE HOSPITAL / MEDICAL CLINIC CAST: Doctor, Nurse & 3 Patients (রোগী) ---
  spawn(
    'hosp_doctor',
    'ডা. কামরুল হাসান',
    'Chief Doctor • ডাক্তার',
    'npc',
    'clerk',
    62,
    45.2,
    0,
    0xffffff,
    'Welcome to Metro Hospital! All patients are resting comfortably and getting good care.',
    'মেট্রো হাসপাতালে স্বাগতম! সব রোগীকে সুন্দরভাবে চিকিৎসা দেওয়া হচ্ছে।',
    { skinTone: 'light' }
  );
  spawn(
    'hosp_nurse',
    'নার্স রিনা',
    'Clinic Nurse • নার্স',
    'npc',
    'saree',
    58.5,
    42.2,
    0.5,
    0xe0f2fe,
    'Good to see you Alamin! Let us know if you need directions inside the ward.',
    'আসসালামু আলাইকুম ভাই! ওয়ার্ডে কোনো সাহায্য লাগলে বলবেন।',
    { skinTone: 'warm' }
  );
  const clinicPatients: [number, number, string, string, string][] = [
    [56.2, 41.8, 'রহিম সাহেব (রোগী)', 'Feeling much better after the doctor checkup. Thank you for visiting!', 'ডাক্তার দেখানোর পর এখন অনেক ভালো লাগছে ভাই। খোঁজ নেওয়ার জন্য ধন্যবাদ!'],
    [60.2, 41.8, 'আমিনা বেগম (রোগী)', 'Waiting peacefully for medicine — the clinic feels very clean and calm.', 'ওষুধের অপেক্ষায় আছি, হাসপাতালের পরিবেশটা খুব শান্ত ও সুন্দর।'],
    [67.8, 41.8, 'হাসান ভাই (রোগী)', 'Just a routine fever checkup, heading home soon!', 'হালকা জ্বরের চেকআপ করছি ভাই, শিগগিরই বাড়ি ফিরবো!'],
  ];
  clinicPatients.forEach(([px, pz, pname, en, bn], idx) => {
    spawn(
      `clinic_patient_${idx}`,
      pname,
      'Hospital Patient • রোগী',
      'npc',
      idx === 1 ? 'saree' : 'shirt_lungi',
      px,
      pz,
      0,
      idx === 0 ? 0x64748b : idx === 1 ? 0x9d174d : 0x0f766e,
      en,
      bn,
      { sitting: true, skinTone: idx === 2 ? 'dark' : 'warm' }
    );
  });

  // --- ENTERABLE MADRASA (মাদ্রাসা) CAST: Ustad (ওস্তাদ) & 5 Students ---
  spawn(
    'madrasa_ustad',
    'হাফেজ মাওলানা ইউসুফ',
    'ওস্তাদ • Madrasa Teacher',
    'npc',
    'elder',
    -92,
    -45.6,
    0,
    0xf8fafc,
    'Assalamu Alaikum Alamin! Welcome to our Madrasa. Please meet our students inside and in the courtyard.',
    'আসসালামু আলাইকুম আলামিন! আমাদের মাদ্রাসায় স্বাগতম। ভিতরে ক্লাসরুমে ছাত্রদের সাথে কথা বলুন।',
    { hasCap: true, skinTone: 'light' }
  );
  const madrasaStudents: [number, number, string, number, boolean][] = [
    [-96.8, -43.5, 'আব্দুল্লাহ (ছাত্র)', 0xf8fafc, true],
    [-94.9, -43.5, 'ইব্রাহিম (ছাত্র)', 0xe0f2fe, true],
    [-87.1, -43.5, 'ওমর (ছাত্র)', 0xecfdf5, true],
    [-95.2, -35.8, 'বিল্লাল (ছাত্র)', 0xfef3c7, false],
    [-88.6, -35.8, 'সাদিক (ছাত্র)', 0xe2e8f0, false],
  ];
  madrasaStudents.forEach(([mx, mz, mname, col, sitting], idx) => {
    spawn(
      `madrasa_student_${idx}`,
      mname,
      'মাদ্রাসার ছাত্র • Student',
      'npc',
      'panjabi_lungi',
      mx,
      mz,
      sitting ? Math.PI : idx === 3 ? 0.6 : -0.6,
      col,
      sitting
        ? 'Studying our lessons peacefully on the floor mat today. Welcome to our Madrasa!'
        : 'Taking a short break in the Madrasa courtyard! Hope you like our peaceful campus.',
      sitting
        ? 'আমরা আজ ক্লাসরুমে মন দিয়ে পড়াশোনা করছি ভাই। মাদ্রাসায় স্বাগতম!'
        : 'মাদ্রাসার উঠোনে একটু ঘুরে বেড়াচ্ছি ভাই! আমাদের পরিবেশটা খুব শান্ত ও সুন্দর।',
      { hasCap: true, sitting, skinTone: idx % 2 === 0 ? 'warm' : 'light', lungiVariant: idx % 2 === 0 ? 'a' : 'b' }
    );
  });

  // --- Comedic Chase Event Characters ---
  const scamRunner = spawn(
    'scam_runner',
    'মধ্যস্থকারী',
    'মধ্যস্থকারী',
    'escort',
    'shirt_pant',
    96,
    12,
    0,
    0x0284c7,
    'Want a fast shortcut through the civic office? I can try!',
    'সরকারি অফিসের কাজটা দ্রুত এগিয়ে দিতে পারি ভাই!',
    { skinTone: 'dark', brokerAlignment: 'scam' }
  );
  const scamChaser = spawn(
    'scam_chaser',
    'গার্ড ভাই',
    'Civic Security Guard',
    'npc',
    'clerk',
    93,
    14,
    0,
    0x1e3a8a,
    'No skipping the civic queue! Wait your turn please!',
    'এই দাঁড়াও! লাইন ভাঙা যাবে না, সিরিয়ালে আসো!',
    { hasCap: true }
  );

  let scamTimer = 0;
  let fleeingBroker: NpcEntity | null = null;
  let brokerRunAngle = 0;

  return {
    group,
    npcs,
    clerkNpc,
    scamRunner,
    scamChaser,
    getFleeingBroker: () => fleeingBroker,
    triggerScamChase: () => {
      scamTimer = 9.0;
    },
    startBrokerRun: (npc: NpcEntity) => {
      fleeingBroker = npc;
      brokerRunAngle = 0;
    },
    stopBrokerRun: () => {
      if (fleeingBroker) {
        fleeingBroker.speed = 0;
        fleeingBroker.rig.root.position.copy(fleeingBroker.basePos);
        fleeingBroker.rig.root.rotation.y = fleeingBroker.yaw;
        fleeingBroker.rig.root.visible = true;
        fleeingBroker.rig.root.scale.set(1, 1, 1);
        fleeingBroker = null;
      }
    },
    isScamActive: () => scamTimer > 0,
    isBrokerChaseRunning: () => fleeingBroker !== null,
    update: (dt, time, clerkApproachTarget) => {
      if (scamTimer > 0) {
        scamTimer -= dt;
        const a = time * 1.9;
        const cx = 96;
        const cz = 14;
        const rx = cx + Math.cos(a) * 8.5;
        const rz = cz + Math.sin(a) * 5.5;
        const nx = cx + Math.cos(a + 0.1) * 8.5;
        const nz = cz + Math.sin(a + 0.1) * 5.5;
        scamRunner.rig.root.position.set(rx, 0, rz);
        scamRunner.rig.root.lookAt(nx, 0, nz);
        scamRunner.speed = 6.2;

        const ca = a - 0.55;
        const gx = cx + Math.cos(ca) * 8.5;
        const gz = cz + Math.sin(ca) * 5.5;
        scamChaser.rig.root.position.set(gx, 0, gz);
        scamChaser.rig.root.lookAt(rx, 0, rz);
        scamChaser.speed = 6.0;
      } else {
        scamRunner.speed = 0;
        scamChaser.speed = 0;
      }
      scamRunner.rig.root.visible = true;
      scamChaser.rig.root.visible = true;

      // Fleeing মধ্যস্থকারী comedic sprint loop around their home plaza so player can sprint & catch them!
      if (fleeingBroker) {
        brokerRunAngle += dt * 1.35;
        const cx = fleeingBroker.basePos.x;
        const cz = fleeingBroker.basePos.z + 4;
        const rx = cx + Math.cos(brokerRunAngle) * 10.5;
        const rz = cz + Math.sin(brokerRunAngle) * 7.2;
        const safe = resolveRiverExclusion(rx, rz, fleeingBroker.rig.root.position.x, fleeingBroker.rig.root.position.z, 0.9);
        const nx = cx + Math.cos(brokerRunAngle + 0.15) * 10.5;
        const nz = cz + Math.sin(brokerRunAngle + 0.15) * 7.2;
        fleeingBroker.rig.root.position.set(safe.x, 0, safe.z);
        fleeingBroker.rig.root.lookAt(nx, 0, nz);
        fleeingBroker.rig.root.visible = true;
        fleeingBroker.speed = 7.4;
      }

      // Receipt clerk auto-approaches player when a cow/goat is bought without receipt
      const clerkDest = clerkApproachTarget ?? clerkNpc.basePos;
      const cdx = clerkDest.x - clerkNpc.rig.root.position.x;
      const cdz = clerkDest.z - clerkNpc.rig.root.position.z;
      const cdist = Math.hypot(cdx, cdz);
      if (!clerkNpc.talking && cdist > (clerkApproachTarget ? 2.4 : 0.35)) {
        const move = Math.min(cdist, 4.4 * dt);
        const nx = clerkNpc.rig.root.position.x + (cdx / cdist) * move;
        const nz = clerkNpc.rig.root.position.z + (cdz / cdist) * move;
        const safe = resolveRiverExclusion(nx, nz, clerkNpc.rig.root.position.x, clerkNpc.rig.root.position.z, 0.8);
        clerkNpc.rig.root.position.x = safe.x;
        clerkNpc.rig.root.position.z = safe.z;
        clerkNpc.rig.root.rotation.y = Math.atan2(cdx, cdz);
        clerkNpc.speed = 4.4;
      } else {
        clerkNpc.speed = 0;
        if (clerkApproachTarget && !clerkNpc.talking) {
          clerkNpc.rig.root.rotation.y = Math.atan2(cdx, cdz);
        }
      }

      for (const npc of npcs) {
        // Guarantee NPCs NEVER disappear, hide, or scale to zero after dialogue expiry
        if (!npc.rig.root.visible) npc.rig.root.visible = true;

        const isChasing =
          npc === fleeingBroker || (scamTimer > 0 && (npc === scamRunner || npc === scamChaser));

        if (npc.talking) {
          // Pause patrol/walk cleanly while talking — jaw lip-sync & face-lock handled by engine
          if (!isChasing) npc.speed = 0;
        } else if (npc.walkLine && !isChasing) {
          // Advance per-NPC walkTime ONLY when not talking so NPC resumes smoothly from exact spot!
          npc.walkTime = (npc.walkTime ?? 0) + dt;
          const wl = npc.walkLine;
          const len = Math.hypot(wl.x2 - wl.x1, wl.z2 - wl.z1);
          const ang = npc.walkTime * (wl.spd / Math.max(1, len)) * 2 + wl.phase;
          const prog = (Math.sin(ang) + 1) * 0.5;
          const dir = Math.cos(ang) >= 0 ? 1 : -1;
          const tx = wl.x1 + (wl.x2 - wl.x1) * prog;
          const tz = wl.z1 + (wl.z2 - wl.z1) * prog;
          const safe = resolveRiverExclusion(tx, tz, npc.rig.root.position.x, npc.rig.root.position.z, 0.75);
          npc.rig.root.position.set(safe.x, 0, safe.z);
          const targetYaw = Math.atan2((wl.x2 - wl.x1) * dir, (wl.z2 - wl.z1) * dir);
          const diff = Math.atan2(
            Math.sin(targetYaw - npc.rig.root.rotation.y),
            Math.cos(targetYaw - npc.rig.root.rotation.y)
          );
          npc.rig.root.rotation.y += diff * Math.min(1, dt * 7.5);
          npc.speed = wl.spd;
        } else if (!isChasing && npc !== clerkNpc) {
          // Stationary NPC (owner, clerk, shopkeeper, queue, linesman, teacher, student, doctor):
          // smoothly turn back toward original assigned resting yaw after conversation ends
          npc.speed = 0;
          const diff = Math.atan2(
            Math.sin(npc.yaw - npc.rig.root.rotation.y),
            Math.cos(npc.yaw - npc.rig.root.rotation.y)
          );
          if (Math.abs(diff) > 0.01) {
            npc.rig.root.rotation.y += diff * Math.min(1, dt * 5.0);
          }
        }

        const speed = npc.speed ?? 0;
        if (npc.isQueue && npc.queueIndex !== undefined && !npc.talking) {
          npc.rig.root.position.x = npc.basePos.x + Math.sin(time * 0.7 + npc.queueIndex) * 0.08;
        }
        npc.rig.updateAnim(
          dt,
          time + npc.basePos.x * 0.1,
          speed,
          npc.emote ?? 'none',
          Boolean(npc.talking),
          npc.sitting
        );
      }
    },
  };
}
