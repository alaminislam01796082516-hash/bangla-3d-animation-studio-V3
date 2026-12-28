import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  grassVillage: THREE.CanvasTexture;
  mudRoad: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  corrugatedTin: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  glassFacadeBlue: THREE.CanvasTexture;
  glassFacadeTeal: THREE.CanvasTexture;
  glassFacadeWarm: THREE.CanvasTexture;
  lungiCheckA: THREE.CanvasTexture;
  lungiCheckB: THREE.CanvasTexture;
  sareePattern: THREE.CanvasTexture;
  gamchaPattern: THREE.CanvasTexture;
  hairCard: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  footballPitch: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  cowCoats: THREE.CanvasTexture[];
  tilledMud: THREE.CanvasTexture;
  ballast: THREE.CanvasTexture;
  barkTex: THREE.CanvasTexture;
  leafCluster: THREE.CanvasTexture;
  palmFrond: THREE.CanvasTexture;
  kashPlume: THREE.CanvasTexture;
  paddyClump: THREE.CanvasTexture;
  makeSign: (title: string, subtitle: string, bg: string, fg: string, accent?: string) => THREE.CanvasTexture;
  dispose: () => void;
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const textures: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };

  // Village lush grass texture
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#5c8c42';
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = Math.random() > 0.5 ? '#6d9d4b' : '#4a7a36';
    gctx.fillStyle = shade;
    gctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 4);
  }
  const grassVillage = track(finalizeTexture(gc, maxAnisotropy, 18, 18));

  // Mud / dirt road with ruts & subtle puddles
  const [mc, mctx] = makeCanvas(256, 256);
  mctx.fillStyle = '#8b6844';
  mctx.fillRect(0, 0, 256, 256);
  // Wheel ruts
  mctx.fillStyle = 'rgba(72,49,29,0.55)';
  mctx.fillRect(46, 0, 34, 256);
  mctx.fillRect(176, 0, 34, 256);
  for (let i = 0; i < 1600; i++) {
    mctx.fillStyle = Math.random() > 0.5 ? 'rgba(155,118,80,0.4)' : 'rgba(65,44,24,0.35)';
    mctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  // Puddle sheen patches
  mctx.fillStyle = 'rgba(76,112,130,0.42)';
  mctx.beginPath();
  mctx.ellipse(90, 90, 26, 16, 0.2, 0, Math.PI * 2);
  mctx.fill();
  mctx.beginPath();
  mctx.ellipse(175, 195, 22, 12, -0.3, 0, Math.PI * 2);
  mctx.fill();
  const mudRoad = track(finalizeTexture(mc, maxAnisotropy, 1, 10));

  // Asphalt road with lane dashes
  const [ac, actx] = makeCanvas(256, 256);
  actx.fillStyle = '#33383e';
  actx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = 40 + Math.floor(Math.random() * 28);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    actx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Edge lines
  actx.fillStyle = '#e5e7eb';
  actx.fillRect(10, 0, 5, 256);
  actx.fillRect(241, 0, 5, 256);
  // Center dashed yellow line
  actx.fillStyle = '#eab308';
  for (let y = 12; y < 256; y += 64) {
    actx.fillRect(124, y, 8, 34);
  }
  const asphaltRoad = track(finalizeTexture(ac, maxAnisotropy, 1, 8));

  // Crosswalk stripes
  const [cwc, cwctx] = makeCanvas(256, 128);
  cwctx.fillStyle = '#343a40';
  cwctx.fillRect(0, 0, 256, 128);
  cwctx.fillStyle = '#f1f5f9';
  for (let x = 14; x < 246; x += 36) {
    cwctx.fillRect(x, 12, 20, 104);
  }
  const crosswalk = track(finalizeTexture(cwc, maxAnisotropy, 1, 1));

  // Corrugated tin roof (iconic Bangladeshi village tin shed)
  const [tc, tctx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 12) {
    const g = tctx.createLinearGradient(x, 0, x + 12, 0);
    g.addColorStop(0, '#6e7c85');
    g.addColorStop(0.5, '#b8c4cc');
    g.addColorStop(1, '#58656e');
    tctx.fillStyle = g;
    tctx.fillRect(x, 0, 12, 256);
  }
  // Subtle rust spots
  for (let i = 0; i < 65; i++) {
    tctx.fillStyle = 'rgba(130,72,42,0.16)';
    tctx.fillRect(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 20, 4 + Math.random() * 14);
  }
  const corrugatedTin = track(finalizeTexture(tc, maxAnisotropy, 2, 2));

  // Brick wall texture
  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#c8bfb2';
  bctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      const r = 152 + Math.floor(Math.random() * 34);
      const g = 74 + Math.floor(Math.random() * 26);
      const b = 52 + Math.floor(Math.random() * 18);
      bctx.fillStyle = `rgb(${r},${g},${b})`;
      bctx.fillRect(col * 32 + off + 2, row * 16 + 2, 28, 12);
    }
  }
  const brickWall = track(finalizeTexture(bc, maxAnisotropy, 2, 2));

  // Helper for modern glass-curtain skyscraper facades
  const makeGlassFacade = (baseA: string, baseB: string, mullion: string, litColor: string) => {
    const [fc, fctx] = makeCanvas(256, 512);
    const grad = fctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, baseA);
    grad.addColorStop(1, baseB);
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 256, 512);
    // Floor spandrels & glass panes
    for (let y = 0; y < 512; y += 32) {
      fctx.fillStyle = mullion;
      fctx.fillRect(0, y, 256, 6);
      for (let x = 0; x < 256; x += 32) {
        fctx.fillStyle = mullion;
        fctx.fillRect(x, y, 3, 32);
        const rnd = Math.random();
        if (rnd > 0.65) {
          fctx.fillStyle = litColor;
          fctx.fillRect(x + 4, y + 7, 26, 22);
        } else if (rnd < 0.25) {
          fctx.fillStyle = 'rgba(255,255,255,0.16)';
          fctx.fillRect(x + 4, y + 7, 26, 10);
        }
      }
    }
    return track(finalizeTexture(fc, maxAnisotropy, 2, 2));
  };

  const glassFacadeBlue = makeGlassFacade('#2a557c', '#183652', '#122234', 'rgba(180,220,255,0.34)');
  const glassFacadeTeal = makeGlassFacade('#1f6e72', '#124246', '#0e2c2e', 'rgba(165,243,235,0.32)');
  const glassFacadeWarm = makeGlassFacade('#496075', '#2a3745', '#1d2730', 'rgba(255,232,175,0.32)');

  // Lungi checkered patterns
  const makeLungi = (c1: string, c2: string, c3: string) => {
    const [lc, lctx] = makeCanvas(128, 128);
    lctx.fillStyle = c1;
    lctx.fillRect(0, 0, 128, 128);
    lctx.fillStyle = c2;
    for (let i = 0; i < 128; i += 16) {
      lctx.fillRect(i, 0, 6, 128);
      lctx.fillRect(0, i, 128, 5);
    }
    lctx.fillStyle = c3;
    for (let i = 8; i < 128; i += 32) {
      lctx.fillRect(i, 0, 3, 128);
      lctx.fillRect(0, i, 128, 3);
    }
    return track(finalizeTexture(lc, maxAnisotropy, 2, 1));
  };
  const lungiCheckA = makeLungi('#1e4d6b', '#0d2b40', '#d9e6ee');
  const lungiCheckB = makeLungi('#7a2e38', '#421319', '#f2dfd0');
  const gamchaPattern = makeLungi('#b91c1c', '#f5f5f4', '#166534');

  // Saree floral/border pattern
  const [sc, sctx] = makeCanvas(128, 128);
  sctx.fillStyle = '#c2410c';
  sctx.fillRect(0, 0, 128, 128);
  sctx.fillStyle = '#fbbf24';
  sctx.fillRect(0, 108, 128, 14);
  sctx.fillRect(0, 8, 128, 6);
  for (let i = 8; i < 128; i += 20) {
    sctx.beginPath();
    sctx.arc(i, 58, 3, 0, Math.PI * 2);
    sctx.fill();
  }
  const sareePattern = track(finalizeTexture(sc, maxAnisotropy, 2, 1));

  // Alpha-cutout layered hair strand card (no solid helmet!)
  const [hc, hctx] = makeCanvas(128, 128);
  hctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 38; i++) {
    const x = 14 + (i / 37) * 100;
    const len = 72 + Math.sin(i * 0.7) * 28 + Math.random() * 18;
    const w = 3.2 + Math.random() * 2.5;
    hctx.fillStyle = Math.random() > 0.3 ? '#1a1514' : '#2d2420';
    hctx.beginPath();
    hctx.moveTo(x - w, 0);
    hctx.quadraticCurveTo(x + (Math.random() - 0.5) * 10, len * 0.6, x, len);
    hctx.quadraticCurveTo(x + (Math.random() - 0.5) * 10, len * 0.6, x + w, 0);
    hctx.closePath();
    hctx.fill();
  }
  const hairCard = track(finalizeTexture(hc, maxAnisotropy, 1, 1));

  // Soft radial contact shadow
  const [shc, shctx] = makeCanvas(128, 128);
  const shg = shctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  shg.addColorStop(0, 'rgba(15,20,16,0.52)');
  shg.addColorStop(0.55, 'rgba(15,20,16,0.24)');
  shg.addColorStop(1, 'rgba(15,20,16,0)');
  shctx.fillStyle = shg;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = track(finalizeTexture(shc, maxAnisotropy, 1, 1));

  // Smoke puff
  const [smc, smctx] = makeCanvas(64, 64);
  const smg = smctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  smg.addColorStop(0, 'rgba(236,238,236,0.75)');
  smg.addColorStop(0.6, 'rgba(218,222,220,0.3)');
  smg.addColorStop(1, 'rgba(218,222,220,0)');
  smctx.fillStyle = smg;
  smctx.fillRect(0, 0, 64, 64);
  const smokePuff = track(finalizeTexture(smc, maxAnisotropy, 1, 1));

  // Water ripple normal/bump hint
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#8080ff';
  wctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 8 + Math.random() * 20;
    const wg = wctx.createRadialGradient(x, y, 0, x, y, r);
    wg.addColorStop(0, 'rgba(160,160,255,0.45)');
    wg.addColorStop(1, 'rgba(128,128,255,0)');
    wctx.fillStyle = wg;
    wctx.beginPath();
    wctx.arc(x, y, r, 0, Math.PI * 2);
    wctx.fill();
  }
  const waterNormal = track(finalizeTexture(wc, maxAnisotropy, 4, 14, false));

  // Wood plank
  const [wdc, wdctx] = makeCanvas(256, 256);
  wdctx.fillStyle = '#7c5333';
  wdctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wdctx.fillStyle = y % 64 === 0 ? '#875b39' : '#70492b';
    wdctx.fillRect(0, y + 1, 256, 30);
    wdctx.fillStyle = '#472d18';
    wdctx.fillRect(0, y, 256, 2);
  }
  const woodPlank = track(finalizeTexture(wdc, maxAnisotropy, 2, 2));

  // Football pitch
  const [fpc, fpctx] = makeCanvas(512, 256);
  for (let i = 0; i < 12; i++) {
    fpctx.fillStyle = i % 2 === 0 ? '#3f8a3c' : '#4b9b47';
    fpctx.fillRect((i * 512) / 12, 0, 512 / 12 + 1, 256);
  }
  fpctx.strokeStyle = 'rgba(255,255,255,0.92)';
  fpctx.lineWidth = 4;
  fpctx.strokeRect(18, 18, 476, 220);
  fpctx.beginPath();
  fpctx.moveTo(256, 18);
  fpctx.lineTo(256, 238);
  fpctx.stroke();
  fpctx.beginPath();
  fpctx.arc(256, 128, 36, 0, Math.PI * 2);
  fpctx.stroke();
  fpctx.strokeRect(18, 72, 62, 112);
  fpctx.strokeRect(432, 72, 62, 112);
  const footballPitch = track(finalizeTexture(fpc, maxAnisotropy, 1, 1));

  const makeSign = (title: string, subtitle: string, bg: string, fg: string, accent = '#fbbf24') => {
    const [sgc, sgctx] = makeCanvas(512, 160);
    sgctx.fillStyle = bg;
    sgctx.fillRect(0, 0, 512, 160);
    sgctx.strokeStyle = accent;
    sgctx.lineWidth = 8;
    sgctx.strokeRect(6, 6, 500, 148);
    sgctx.fillStyle = fg;
    sgctx.textAlign = 'center';
    sgctx.textBaseline = 'middle';
    sgctx.font = 'bold 46px "Noto Sans Bengali", "Outfit", sans-serif';
    sgctx.fillText(title, 256, subtitle ? 64 : 82);
    if (subtitle) {
      sgctx.font = '600 28px "Outfit", "Noto Sans Bengali", sans-serif';
      sgctx.fillStyle = accent;
      sgctx.fillText(subtitle, 256, 116);
    }
    return track(finalizeTexture(sgc, maxAnisotropy, 1, 1));
  };

  // --- Realistic Cow Coat Textures (spotted piebald, brown, charcoal black, warm white) ---
  const makeCowCoat = (base: string, spot: string, spotCount: number) => {
    const [cc, cctx] = makeCanvas(256, 256);
    cctx.fillStyle = base;
    cctx.fillRect(0, 0, 256, 256);
    // Subtle fur grain
    for (let i = 0; i < 1200; i++) {
      cctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      cctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 2);
    }
    // Organic irregular spots
    cctx.fillStyle = spot;
    for (let s = 0; s < spotCount; s++) {
      const sx = Math.random() * 256;
      const sy = Math.random() * 256;
      const rx = 20 + Math.random() * 38;
      const ry = 16 + Math.random() * 30;
      cctx.beginPath();
      cctx.ellipse(sx, sy, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      cctx.fill();
    }
    return track(finalizeTexture(cc, maxAnisotropy, 1, 1));
  };
  const cowCoats = [
    makeCowCoat('#f4f1ea', '#24201c', 9), // classic spotted white/black
    makeCowCoat('#f5f1e6', '#7c3f1d', 8), // spotted white/brown
    makeCowCoat('#8c4923', '#5c2d12', 5), // rich deshi red-brown
    makeCowCoat('#232120', '#383432', 4), // deep glossy black
    makeCowCoat('#efe9dc', '#d9ceb8', 6), // warm deshi white/cream
  ];

  // Wet tilled mud furrow texture (কাদামাটি চাষ)
  const [tmc, tmctx] = makeCanvas(256, 256);
  tmctx.fillStyle = '#3b2618';
  tmctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    const g = tmctx.createLinearGradient(0, y, 0, y + 22);
    g.addColorStop(0, '#24160d');
    g.addColorStop(0.45, '#543824');
    g.addColorStop(0.7, '#2f1e13');
    g.addColorStop(1, '#1d120a');
    tmctx.fillStyle = g;
    tmctx.fillRect(0, y, 256, 22);
  }
  // Subtle wet mud sheen droplets
  for (let i = 0; i < 420; i++) {
    tmctx.fillStyle = i % 3 === 0 ? 'rgba(130,150,165,0.22)' : 'rgba(25,16,10,0.4)';
    tmctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 5, 2);
  }
  const tilledMud = track(finalizeTexture(tmc, maxAnisotropy, 1, 1));

  // Railway crushed stone ballast
  const [blc, blctx] = makeCanvas(128, 128);
  blctx.fillStyle = '#5e5b54';
  blctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = 65 + Math.floor(Math.random() * 68);
    blctx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
    blctx.fillRect(Math.random() * 128, Math.random() * 128, 3, 3);
  }
  const ballast = track(finalizeTexture(blc, maxAnisotropy, 2, 16));

  // Fissured dark tropical tree bark (Banyan / Mango / Palm)
  const [bkc, bkctx] = makeCanvas(256, 256);
  bkctx.fillStyle = '#4d3b2c';
  bkctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * 256;
    const w = 3 + Math.random() * 9;
    bkctx.fillStyle = i % 3 === 0 ? '#322419' : i % 3 === 1 ? '#5c4735' : '#665440';
    bkctx.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 280; i++) {
    bkctx.fillStyle = i % 2 === 0 ? 'rgba(28,18,12,0.5)' : 'rgba(110,92,72,0.22)';
    bkctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 18 + Math.random() * 44);
  }
  const barkTex = track(finalizeTexture(bkc, maxAnisotropy, 2, 3));

  // Alpha-cutout painterly broadleaf/mango/banyan twig cluster with natural light gaps
  const [lfc, lfctx] = makeCanvas(256, 256);
  lfctx.clearRect(0, 0, 256, 256);
  // Subtle branching twig skeleton
  lfctx.strokeStyle = '#3f2e1f';
  lfctx.lineWidth = 4;
  lfctx.beginPath();
  lfctx.moveTo(128, 224);
  lfctx.quadraticCurveTo(122, 150, 128, 70);
  lfctx.moveTo(126, 178);
  lfctx.quadraticCurveTo(84, 152, 52, 118);
  lfctx.moveTo(128, 166);
  lfctx.quadraticCurveTo(172, 144, 206, 108);
  lfctx.moveTo(126, 126);
  lfctx.quadraticCurveTo(96, 98, 72, 66);
  lfctx.moveTo(128, 120);
  lfctx.quadraticCurveTo(164, 92, 188, 60);
  lfctx.stroke();

  const leafPalette = ['#234d20', '#2f6a29', '#3e8431', '#4d9b37', '#62ad3c', '#2b5d27'];
  const drawLeaf = (cx: number, cy: number, rx: number, ry: number, ang: number, col: string) => {
    lfctx.save();
    lfctx.translate(cx, cy);
    lfctx.rotate(ang);
    lfctx.fillStyle = col;
    lfctx.beginPath();
    lfctx.moveTo(0, -ry);
    lfctx.quadraticCurveTo(rx * 1.15, -ry * 0.15, 0, ry);
    lfctx.quadraticCurveTo(-rx * 1.15, -ry * 0.15, 0, -ry);
    lfctx.closePath();
    lfctx.fill();
    lfctx.strokeStyle = 'rgba(20,42,16,0.35)';
    lfctx.lineWidth = 1.4;
    lfctx.beginPath();
    lfctx.moveTo(0, -ry * 0.85);
    lfctx.lineTo(0, ry * 0.85);
    lfctx.stroke();
    lfctx.restore();
  };
  // Layered elliptical leafy cluster around twigs leaving crisp sky/light gaps around edges
  let seed = 42;
  const sRnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 68; i++) {
    const a = sRnd() * Math.PI * 2;
    const rad = Math.pow(sRnd(), 0.62) * 96;
    const lx = 128 + Math.cos(a) * rad;
    const ly = 128 + Math.sin(a) * rad * 0.86;
    if (lx < 16 || lx > 240 || ly < 16 || ly > 236) continue;
    const rx = 10 + sRnd() * 11;
    const ry = 18 + sRnd() * 18;
    const col = leafPalette[Math.floor(sRnd() * leafPalette.length)];
    drawLeaf(lx, ly, rx, ry, a + (sRnd() - 0.5) * 0.85, col);
  }
  const leafCluster = track(finalizeTexture(lfc, maxAnisotropy, 1, 1));

  // Alpha-cutout pinnate Coconut Palm Frond (arching central rachis + feathered leaflets)
  const [pfc, pfctx] = makeCanvas(256, 512);
  pfctx.clearRect(0, 0, 256, 512);
  // Central stem (rachis)
  const stemG = pfctx.createLinearGradient(0, 512, 0, 0);
  stemG.addColorStop(0, '#5a732a');
  stemG.addColorStop(1, '#3f6e27');
  pfctx.strokeStyle = stemG;
  pfctx.lineWidth = 7;
  pfctx.beginPath();
  pfctx.moveTo(128, 508);
  pfctx.lineTo(128, 18);
  pfctx.stroke();
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const y = 478 - t * 442;
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 116 + (1 - t) * 16;
    for (const side of [-1, 1]) {
      pfctx.fillStyle = i % 3 === 0 ? '#2f6c27' : i % 3 === 1 ? '#40832f' : '#539936';
      pfctx.beginPath();
      pfctx.moveTo(128, y + 4);
      pfctx.quadraticCurveTo(128 + side * span * 0.55, y - 10, 128 + side * span, y - 24);
      pfctx.quadraticCurveTo(128 + side * span * 0.52, y + 2, 128, y - 4);
      pfctx.closePath();
      pfctx.fill();
    }
  }
  const palmFrond = track(finalizeTexture(pfc, maxAnisotropy, 1, 1));

  // Alpha-cutout Kashphool silvery-white feathered plume card
  const [kpc, kpctx] = makeCanvas(128, 256);
  kpctx.clearRect(0, 0, 128, 256);
  // Slender green-olive reed stalk
  kpctx.strokeStyle = '#6f8b46';
  kpctx.lineWidth = 4;
  kpctx.beginPath();
  kpctx.moveTo(64, 254);
  kpctx.quadraticCurveTo(60, 175, 64, 96);
  kpctx.stroke();
  // Narrow arching blade leaves near base
  for (const side of [-1, 1]) {
    kpctx.fillStyle = '#5c7c39';
    kpctx.beginPath();
    kpctx.moveTo(64, 232);
    kpctx.quadraticCurveTo(64 + side * 24, 195, 64 + side * 44, 168);
    kpctx.quadraticCurveTo(64 + side * 18, 204, 64, 240);
    kpctx.closePath();
    kpctx.fill();
  }
  // Feathered wispy white/silver panicle strands
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const py = 128 - t * 112;
    const spread = Math.sin(t * Math.PI) * 34 + (1 - t) * 8;
    const side = i % 2 === 0 ? 1 : -1;
    kpctx.strokeStyle = i % 3 === 0 ? '#f8f6f0' : '#e6e1d5';
    kpctx.lineWidth = 3.4 - t * 1.4;
    kpctx.beginPath();
    kpctx.moveTo(64, py + 8);
    kpctx.quadraticCurveTo(64 + side * spread * 0.65, py - 6, 64 + side * spread, py - 24);
    kpctx.stroke();
  }
  const kashPlume = track(finalizeTexture(kpc, maxAnisotropy, 1, 1));

  // Alpha-cutout multi-blade arching rice paddy clump (ধান গাছ) with stem nodes & golden-green panicles
  const [rdc, rdctx] = makeCanvas(256, 256);
  rdctx.clearRect(0, 0, 256, 256);
  const stalkSpecs = [
    { bx: 112, tx: 62, h: 175, bend: -26, ripe: 0.7 },
    { bx: 120, tx: 88, h: 205, bend: -16, ripe: 0.45 },
    { bx: 128, tx: 122, h: 222, bend: -6, ripe: 0.85 },
    { bx: 132, tx: 152, h: 212, bend: 14, ripe: 0.5 },
    { bx: 140, tx: 184, h: 196, bend: 24, ripe: 0.8 },
    { bx: 146, tx: 212, h: 168, bend: 34, ripe: 0.65 },
  ];
  for (const st of stalkSpecs) {
    const sy = 252;
    const ey = sy - st.h;
    const cpx = st.bx + st.bend * 0.45;
    const cpy = sy - st.h * 0.55;
    // Rice stalk stem
    rdctx.strokeStyle = st.ripe > 0.65 ? '#6d8d2d' : '#3d7c27';
    rdctx.lineWidth = 4.2;
    rdctx.beginPath();
    rdctx.moveTo(st.bx, sy);
    rdctx.quadraticCurveTo(cpx, cpy, st.tx, ey);
    rdctx.stroke();

    // Distinct stem nodes
    for (const nt of [0.3, 0.58, 0.82]) {
      const nx = (1 - nt) * (1 - nt) * st.bx + 2 * (1 - nt) * nt * cpx + nt * nt * st.tx;
      const ny = (1 - nt) * (1 - nt) * sy + 2 * (1 - nt) * nt * cpy + nt * nt * ey;
      rdctx.fillStyle = '#2d571d';
      rdctx.fillRect(nx - 3, ny - 2, 6, 4);
      // Arching long blade leaf springing off node
      const leafSide = st.bend < 0 ? -1 : 1;
      rdctx.strokeStyle = st.ripe > 0.6 ? '#5e962e' : '#4a982e';
      rdctx.lineWidth = 3.2;
      rdctx.beginPath();
      rdctx.moveTo(nx, ny);
      rdctx.quadraticCurveTo(nx + leafSide * 26, ny - 24, nx + leafSide * 52, ny + 8);
      rdctx.stroke();
    }

    // Drooping golden-green rice grain panicle cluster at stalk apex
    const pDir = st.tx < 128 ? -1 : 1;
    const grainColor = st.ripe > 0.6 ? '#d9a926' : '#a8bd34';
    rdctx.strokeStyle = grainColor;
    rdctx.lineWidth = 2.6;
    rdctx.beginPath();
    rdctx.moveTo(st.tx, ey);
    rdctx.quadraticCurveTo(st.tx + pDir * 16, ey - 10, st.tx + pDir * 28, ey + 26);
    rdctx.stroke();
    for (let g = 0; g < 9; g++) {
      const gt = g / 8;
      const gx = st.tx + pDir * (gt * 27) + (g % 2 === 0 ? -3 : 3);
      const gy = ey + Math.sin(gt * Math.PI) * -6 + gt * 26;
      rdctx.fillStyle = g % 2 === 0 ? '#e3b836' : grainColor;
      rdctx.beginPath();
      rdctx.ellipse(gx, gy, 3.8, 2.1, pDir * 0.65, 0, Math.PI * 2);
      rdctx.fill();
    }
  }
  const paddyClump = track(finalizeTexture(rdc, maxAnisotropy, 1, 1));

  return {
    grassVillage,
    mudRoad,
    asphaltRoad,
    corrugatedTin,
    brickWall,
    glassFacadeBlue,
    glassFacadeTeal,
    glassFacadeWarm,
    lungiCheckA,
    lungiCheckB,
    sareePattern,
    gamchaPattern,
    hairCard,
    contactShadow,
    smokePuff,
    waterNormal,
    woodPlank,
    footballPitch,
    crosswalk,
    cowCoats,
    tilledMud,
    ballast,
    barkTex,
    leafCluster,
    palmFrond,
    kashPlume,
    paddyClump,
    makeSign,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
