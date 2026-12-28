export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}

export function boxCollider(id: string, cx: number, cz: number, w: number, d: number, label?: string): AabbCollider {
  return {
    id,
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
    label,
  };
}

/**
 * Push-back + sliding circle-vs-AABB resolution on the XZ plane.
 * Keeps player and vehicles completely outside solid walls while sliding smoothly along edges.
 */
export function resolveCircleColliders(
  x: number,
  z: number,
  radius: number,
  colliders: AabbCollider[]
): { x: number; z: number; hitId: string | null } {
  let rx = x;
  let rz = z;
  let hitId: string | null = null;

  // Two passes resolve corner overlaps cleanly without snagging or tunneling
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        hitId = c.id;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          // Inside the box: push out along the shallowest axis
          const left = rx - c.minX;
          const right = c.maxX - rx;
          const top = rz - c.minZ;
          const bottom = c.maxZ - rz;
          const minPen = Math.min(left, right, top, bottom);
          if (minPen === left) rx = c.minX - radius;
          else if (minPen === right) rx = c.maxX + radius;
          else if (minPen === top) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }
  }

  return { x: rx, z: rz, hitId };
}

/**
 * Single source of truth for solid building footprints across Village & City.
 * Player Home (-56, 14) uses individual wall AABBs leaving the 2.4m front doorway OPEN to enter!
 * Parota Hotel (-52, -29) leaves the front open for indoor seating.
 */
export function buildWorldColliders(): AabbCollider[] {
  const c: AabbCollider[] = [];

  // --- Player Home (-56, 14): hollow interior with wide OPEN doorway facing +Z ---
  c.push(
    boxCollider('home_back', -56, 10.5, 9.4, 0.55, 'Alamin Home'),
    boxCollider('home_left', -60.42, 14, 0.55, 7.3, 'Alamin Home'),
    boxCollider('home_right', -51.58, 14, 0.55, 7.3, 'Alamin Home'),
    boxCollider('home_front_l', -58.9, 17.5, 3.4, 0.55, 'Alamin Home'),
    boxCollider('home_front_r', -53.1, 17.5, 3.4, 0.55, 'Alamin Home'),
    boxCollider('home_post', -48.5, 20.5, 0.72, 0.72, 'Tying Post')
  );

  // --- Rural Homestead Huts ---
  c.push(
    boxCollider('hut_1', -82, 28, 7.2, 5.8, 'Village Hut'),
    boxCollider('hut_2', -76, -34, 7.2, 5.8, 'Village Hut'),
    boxCollider('hut_3', -118, -18, 7.2, 5.8, 'Village Hut'),
    boxCollider('hut_4', -108, 4, 7.2, 5.8, 'Village Hut'),
    boxCollider('hut_5', -134, 48, 7.2, 5.8, 'Village Hut')
  );

  // --- Banyan Tree Plinth & Tea Stall ---
  c.push(
    boxCollider('banyan_trunk', -48, -3, 3.1, 3.1, 'Banyan Tree'),
    boxCollider('tea_counter', -37, -12, 3.9, 1.3, 'Tea Stall'),
    boxCollider('fuchka_cart', -32, -5, 2.2, 1.3, 'Fuchka Cart'),
    boxCollider('chanachur_cart', -32, -16, 2.2, 1.3, 'Chanachur Cart')
  );

  // --- Kacha Bazaar Stalls ---
  for (let i = 0; i < 4; i++) {
    c.push(boxCollider(`bazaar_stall_${i}`, -66 + (i - 1.5) * 4.2, -16, 3.3, 1.9, 'Kacha Bazaar'));
  }

  // --- Parota Hotel (-56, -29): open front for indoor seating, solid back & side walls + stove ---
  c.push(
    boxCollider('parota_back', -56, -32.0, 9.2, 0.55, 'Parota Hotel'),
    boxCollider('parota_left', -60.35, -29, 0.55, 6.4, 'Parota Hotel'),
    boxCollider('parota_right', -51.65, -29, 0.55, 6.4, 'Parota Hotel'),
    boxCollider('parota_stove', -56, -26.0, 1.7, 1.3, 'Parota Stove')
  );

  // --- Green-Domed Mosque (-96, -12) & Minaret ---
  c.push(
    boxCollider('mosque_hall', -97.5, -12, 11.7, 9.7, 'Mosque'),
    boxCollider('mosque_minaret', -90.2, -14.5, 2.5, 2.5, 'Minaret')
  );

  // --- Enterable Madrasa (মাদ্রাসা) (-92, -44): hollow walls with open 3.8m doorway & courtyard gate ---
  c.push(
    boxCollider('madrasa_back', -92, -48.1, 18.2, 0.65, 'Madrasa'),
    boxCollider('madrasa_left', -100.8, -44, 0.65, 8.8, 'Madrasa'),
    boxCollider('madrasa_right', -83.2, -44, 0.65, 8.8, 'Madrasa'),
    boxCollider('madrasa_front_l', -97.45, -39.9, 7.1, 0.65, 'Madrasa'),
    boxCollider('madrasa_front_r', -86.55, -39.9, 7.1, 0.65, 'Madrasa'),
    boxCollider('madrasa_desk', -92, -46.6, 2.2, 1.0, 'Ustad Desk'),
    boxCollider('madrasa_yard_l', -101.8, -34.3, 0.6, 11.4, 'Madrasa Wall'),
    boxCollider('madrasa_yard_r', -82.2, -34.3, 0.6, 11.4, 'Madrasa Wall'),
    boxCollider('madrasa_gate_l', -98.4, -28.8, 6.8, 0.6, 'Madrasa Wall'),
    boxCollider('madrasa_gate_r', -85.6, -28.8, 6.8, 0.6, 'Madrasa Wall')
  );

  // --- Bicycle Repair Shop (সাইকেল মেরামতের দোকান) at (-36, 31) ---
  c.push(
    boxCollider('bike_shop_back', -36, 27.6, 8.8, 0.55, 'Bicycle Repair Shop'),
    boxCollider('bike_shop_left', -40.2, 31, 0.55, 6.8, 'Bicycle Repair Shop'),
    boxCollider('bike_shop_right', -31.8, 31, 0.55, 6.8, 'Bicycle Repair Shop'),
    boxCollider('bike_shop_bench', -36, 28.9, 5.2, 1.2, 'Repair Bench')
  );

  // --- City Real-Estate Skyscrapers & Podiums (exact outer podium footprints, clear of ALL roads!) ---
  c.push(
    boxCollider('oxy_tower', 58, -12, 16.6, 15.6, 'Oxy Tower'),
    boxCollider('tower_2', 58, 10, 14.6, 13.6, 'City Tower'),
    boxCollider('tower_3', 118, -40, 15.6, 15.6, 'City Tower'),
    boxCollider('tower_4', 122, 8, 14.6, 14.6, 'City Tower'),
    boxCollider('tower_5', 152, -8, 16.6, 15.6, 'City Tower'),
    boxCollider('tower_6', 152, -46, 15.6, 13.6, 'City Tower'),
    boxCollider('tower_7', 152, 42, 15.6, 14.6, 'City Tower')
  );

  // --- City Shopping Mall, Govt Office ---
  c.push(
    boxCollider('city_mall', 62, -54, 22.4, 16.4, 'Shopping Mall'),
    boxCollider('govt_office', 104, -8, 20.4, 14.4, 'Civic Govt Office'),
    boxCollider('govt_desk', 104, 3.4, 4.4, 1.6, 'Service Counter')
  );

  // --- ENTERABLE HOSPITAL (62, 44): individual outer walls with wide 3.8m OPEN doorway facing +Z ---
  c.push(
    boxCollider('hosp_back', 62, 37.7, 18.2, 0.65, 'Hospital'),
    boxCollider('hosp_left', 53.2, 44, 0.65, 13.2, 'Hospital'),
    boxCollider('hosp_right', 70.8, 44, 0.65, 13.2, 'Hospital'),
    boxCollider('hosp_front_l', 56.55, 50.3, 7.1, 0.65, 'Hospital'),
    boxCollider('hosp_front_r', 67.45, 50.3, 7.1, 0.65, 'Hospital'),
    boxCollider('hosp_rec', 62, 46.2, 4.2, 1.35, 'Hospital Reception')
  );

  // --- ENTERABLE UNIVERSITY (102, -64): individual outer walls with wide 3.8m OPEN doorway facing +Z ---
  c.push(
    boxCollider('uni_back', 102, -69.8, 24.2, 0.65, 'University'),
    boxCollider('uni_left', 90.2, -64, 0.65, 12.2, 'University'),
    boxCollider('uni_right', 113.8, -64, 0.65, 12.2, 'University'),
    boxCollider('uni_front_l', 95.05, -58.2, 10.1, 0.65, 'University'),
    boxCollider('uni_front_r', 108.95, -58.2, 10.1, 0.65, 'University'),
    boxCollider('uni_lectern', 102, -67.4, 1.7, 1.0, 'Lectern')
  );

  // --- Post Office (পোস্ট অফিস) at (104, 36) ---
  c.push(
    boxCollider('post_office', 104, 36, 13.4, 9.6, 'Post Office'),
    boxCollider('post_counter', 104, 41.8, 4.6, 1.3, 'Post Counter'),
    boxCollider('post_mailbox', 99.2, 42.2, 1.0, 1.0, 'Mailbox')
  );

  // --- Driving License Office (ড্রাইভিং লাইসেন্স অফিস) at (86, 44) ---
  c.push(
    boxCollider('license_office', 86, 44, 13.8, 10.2, 'Driving License Office'),
    boxCollider('license_desk', 86, 50.2, 4.6, 1.3, 'License Counter')
  );

  // --- City Stadium Outer Wall Ring approximation (4 curved perimeter blocks, keeping entrance open) ---
  c.push(
    boxCollider('stad_n', 111, 55.5, 22, 3.2, 'Stadium Wall'),
    boxCollider('stad_s', 111, 92.5, 22, 3.2, 'Stadium Wall'),
    boxCollider('stad_e', 129.5, 74, 3.2, 22, 'Stadium Wall')
  );

  // --- Railway Station Back Platforms (keep front railside visually clear) ---
  c.push(
    boxCollider('v_station_pillar', -76, -89.4, 22, 1.2, 'Village Station Canopy'),
    boxCollider('c_station_pillar', 76, -89.4, 22, 1.2, 'City Station Canopy')
  );

  return c;
}
