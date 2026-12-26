import { FacingView, PersonaId } from '../types/world';

// Deterministic PRNG so freckles sit in identical lifelike spots across refreshes
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Enhances a 2x upscaled color canvas (720 x 1512) with subtle subsurface skin warmth,
 * natural freckles, and fine dermal micro-pore grain masked strictly to skin pixels.
 */
export function applySkinFrecklesAndHairStreaks(
  colorCanvas: HTMLCanvasElement,
  view: FacingView,
  persona: PersonaId = 'azazel'
): void {
  const w = colorCanvas.width; // 720
  const h = colorCanvas.height; // 1512
  const ctx = colorCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const isNatural = persona === 'real';
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  // 1. Subsurface warm blush + (for Azazel) richer raven hair violet streak separation
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const a = d[p + 3];
    if (a < 32) continue;

    let r = d[p];
    let g = d[p + 1];
    let b = d[p + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    const isSkin = r > g + 10 && g > b + 6 && luma > 70 && luma < 238;
    if (isSkin) {
      r = Math.min(255, r + (isNatural ? 2 : 4));
      g = Math.min(255, g + 1);
      b = Math.max(0, b - (isNatural ? 1 : 2));
    }

    if (!isNatural) {
      const y = (i / w) | 0;
      if (y < h * 0.42 && b > g + 10 && b > r * 0.85 && luma < 145) {
        const boost = 1.24;
        r = Math.min(255, Math.round(r * 1.12 + 12));
        b = Math.min(255, Math.round(b * boost + 22));
        g = Math.max(0, Math.round(g * 0.88));
      }
    }

    d[p] = r;
    d[p + 1] = g;
    d[p + 2] = b;
  }

  ctx.putImageData(img, 0, 0);

  // 2. Freckle dusting masked softly onto skin regions (very faint natural beauty marks on real human)
  const rng = mulberry32(view === 'front' ? 2101 : view === 'back' ? 2104 : view === 'left' ? 2102 : 2103);

  const stampFreckleCluster = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    count: number,
    maxRadius: number,
    alphaBase: number
  ) => {
    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.72);
      const fx = Math.round(cx + Math.cos(ang) * rx * dist);
      const fy = Math.round(cy + Math.sin(ang) * ry * dist);
      if (fx < 0 || fx >= w || fy < 0 || fy >= h) continue;

      const idx = (fy * w + fx) * 4;
      const a = d[idx + 3];
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const isWarmSkin = a > 190 && r > g + 12 && g > b + 6 && luma > 88 && luma < 236;
      if (!isWarmSkin) continue;

      const rad = 0.85 + rng() * maxRadius;
      const alpha = alphaBase * (0.45 + rng() * 0.75);
      ctx.fillStyle = `rgba(118, 66, 48, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (!isNatural) {
    // Keep body/shoulder/sleeve freckles subtle; never paint dots or red radial circles over Azazel's photographed face!
    if (view === 'front') {
      stampFreckleCluster(360, 316, 108, 34, 62, 1.35, 0.24);
      stampFreckleCluster(456, 338, 42, 46, 38, 1.35, 0.24);
    } else if (view === 'left') {
      stampFreckleCluster(358, 360, 56, 86, 62, 1.4, 0.26);
    } else if (view === 'back') {
      stampFreckleCluster(310, 326, 62, 54, 48, 1.35, 0.24);
    }
  } else {
    // Elena's 4-view studio turnaround already has real photographed freckles, skin tone & blush.
    // Apply only a gentle natural photographic warmth balance instead of stamping dots or circles.
    const wImg = ctx.getImageData(0, 0, w, h);
    const wd = wImg.data;
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (wd[p + 3] < 180) continue;
      const r = wd[p];
      const g = wd[p + 1];
      const b = wd[p + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (r > g + 10 && g > b + 6 && luma > 76 && luma < 238) {
        wd[p] = Math.min(255, r + 1);
      }
    }
    ctx.putImageData(wImg, 0, 0);
  }

  // 4. Ultra-fine photographic skin pore micro-grain strictly on warm skin pixels
  const grainImg = ctx.getImageData(0, 0, w, h);
  const gd = grainImg.data;
  const gRng = mulberry32(view === 'front' ? 9101 : view === 'back' ? 9104 : view === 'left' ? 9102 : 9103);
  const grainStrength = isNatural ? 1.6 : 6.0;
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (gd[p + 3] < 180) continue;
    const r = gd[p];
    const g = gd[p + 1];
    const b = gd[p + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (r > g + 10 && g > b + 6 && luma > 76 && luma < 238) {
      const jitter = (gRng() - 0.5) * grainStrength;
      gd[p] = Math.max(0, Math.min(255, Math.round(r + jitter)));
      gd[p + 1] = Math.max(0, Math.min(255, Math.round(g + jitter * 0.85)));
      gd[p + 2] = Math.max(0, Math.min(255, Math.round(b + jitter * 0.72)));
    }
  }
  ctx.putImageData(grainImg, 0, 0);
}

/**
 * Generates an artistic Muscular Form study overlay (subtle warm-rose & violet
 * anatomical linework and fiber direction guides) matched to her 4 orthographic views.
 */
export function buildMuscleOverlayCanvas(view: FacingView): HTMLCanvasElement {
  const w = 720;
  const h = 1512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.strokeStyle = 'rgba(244, 114, 182, 0.62)';
  ctx.fillStyle = 'rgba(192, 132, 252, 0.1)';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';

  const drawCurve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
  };

  if (view === 'front' || view === 'back') {
    // Deltoid & trapezius contour curves
    drawCurve(316, 294, 260, 316, 232, 376);
    drawCurve(404, 294, 460, 316, 488, 376);
    drawCurve(264, 344, 232, 396, 198, 476);
    drawCurve(456, 344, 488, 396, 522, 476);

    // Core / abdominal or back latissimus contours
    if (view === 'front') {
      // Sternocleidomastoid V
      drawCurve(332, 256, 346, 286, 360, 304);
      drawCurve(388, 256, 374, 286, 360, 304);
      // Rectus abdominis segments & obliques
      drawCurve(360, 486, 360, 560, 360, 622);
      drawCurve(320, 492, 316, 558, 326, 616);
      drawCurve(400, 492, 404, 558, 394, 616);
      drawCurve(296, 494, 280, 554, 290, 616);
      drawCurve(424, 494, 440, 554, 430, 616);
      // Subtle iliac furrow
      drawCurve(288, 636, 326, 668, 356, 694);
      drawCurve(432, 636, 394, 668, 364, 694);
    } else {
      // Spine furrow + scapulae + lower back
      drawCurve(360, 292, 360, 456, 360, 648);
      drawCurve(316, 346, 292, 412, 322, 464);
      drawCurve(404, 346, 428, 412, 398, 464);
    }

    // Thigh (quadriceps / hamstrings) muscle flow
    [282, 438].forEach((tx, idx) => {
      const s = idx === 0 ? -1 : 1;
      drawCurve(tx, 848, tx + s * 28, 976, tx + s * 10, 1110);
      drawCurve(tx + s * 8, 862, tx - s * 22, 984, tx - s * 10, 1106);
      // Calves (gastrocnemius)
      const cx = idx === 0 ? 286 : 434;
      drawCurve(cx, 1172, cx - 22, 1254, cx - 8, 1368);
      drawCurve(cx, 1172, cx + 22, 1254, cx + 8, 1368);
    });
  } else {
    // Profile deltoid, flank, thigh & calf linework
    const cx = view === 'left' ? 356 : 362;
    const dir = view === 'left' ? -1 : 1;
    drawCurve(cx, 318, cx - dir * 18, 432, cx + dir * 10, 560);
    drawCurve(cx + dir * 24, 592, cx + dir * 44, 690, cx + dir * 18, 816);
    drawCurve(cx - dir * 12, 844, cx + dir * 32, 984, cx + dir * 4, 1126);
    drawCurve(cx - dir * 22, 1168, cx - dir * 38, 1258, cx - dir * 14, 1378);
  }

  return canvas;
}

/**
 * Generates a delicate Skeletal Proportion & Joint Alignment Rig overlay
 * matching Azazel 21's exact orthographic joint coordinates.
 */
export function buildSkeletonOverlayCanvas(view: FacingView): HTMLCanvasElement {
  const w = 720;
  const h = 1512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bone = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.strokeStyle = 'rgba(224, 231, 255, 0.72)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };

  const joint = (x: number, y: number, r = 7) => {
    ctx.fillStyle = 'rgba(192, 132, 252, 0.92)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };

  if (view === 'front' || view === 'back') {
    // Skull vertical axis & oval
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(360, 192, 52, 68, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Ribcage guide
    ctx.beginPath();
    ctx.ellipse(360, 424, 92, 114, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Spine
    bone(360, 258, 360, 720);
    // Clavicles & shoulder line
    bone(252, 326, 468, 326);
    // Pelvis cradle
    bone(272, 706, 448, 706);
    bone(272, 706, 360, 756);
    bone(448, 706, 360, 756);

    // Arms (A-pose)
    bone(252, 326, 178, 536);
    bone(178, 536, 98, 728);
    bone(468, 326, 542, 536);
    bone(542, 536, 622, 728);

    // Legs
    bone(292, 724, 286, 1084);
    bone(286, 1084, 274, 1412);
    bone(428, 724, 434, 1084);
    bone(434, 1084, 446, 1412);

    // Key joints
    [
      [360, 260],
      [252, 326],
      [468, 326],
      [178, 536],
      [542, 536],
      [98, 728],
      [622, 728],
      [360, 560],
      [292, 724],
      [428, 724],
      [286, 1084],
      [434, 1084],
      [274, 1412],
      [446, 1412],
    ].forEach(([jx, jy]) => joint(jx, jy, 6.5));
  } else {
    const cx = view === 'left' ? 356 : 364;
    const dir = view === 'left' ? -1 : 1;
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx + dir * 4, 192, 50, 68, 0, 0, Math.PI * 2);
    ctx.stroke();

    // S-curve spine profile
    ctx.strokeStyle = 'rgba(224, 231, 255, 0.72)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - dir * 8, 258);
    ctx.bezierCurveTo(cx - dir * 32, 412, cx + dir * 8, 588, cx - dir * 16, 720);
    ctx.stroke();

    bone(cx + dir * 6, 332, cx - dir * 8, 540);
    bone(cx - dir * 8, 540, cx + dir * 24, 726);
    bone(cx - dir * 10, 726, cx + dir * 10, 1084);
    bone(cx + dir * 10, 1084, cx - dir * 18, 1412);

    [
      [cx + dir * 6, 332],
      [cx - dir * 8, 540],
      [cx + dir * 24, 726],
      [cx - dir * 10, 726],
      [cx + dir * 10, 1084],
      [cx - dir * 18, 1412],
    ].forEach(([jx, jy]) => joint(jx, jy, 6.5));
  }

  return canvas;
}

/**
 * Generates an animated-feeling Breath & Energy meridian overlay connecting
 * her diaphragm, heart/triquetra core, crown, shoulders, and fingertips.
 */
export function buildEnergyOverlayCanvas(view: FacingView): HTMLCanvasElement {
  const w = 720;
  const h = 1512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const cx = 360;
  // Soft core aura at diaphragm & heart/triquetra
  [
    { y: 372, r: 94, color: 'rgba(192, 132, 252, 0.42)' },
    { y: 526, r: 78, color: 'rgba(167, 139, 250, 0.34)' },
    { y: 194, r: 64, color: 'rgba(216, 180, 254, 0.38)' },
  ].forEach(({ y, r, color }) => {
    const g = ctx.createRadialGradient(cx, y, 2, cx, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Glowing meridian lines radiating along breath pathways
  ctx.strokeStyle = 'rgba(216, 180, 254, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.shadowColor = 'rgba(168, 85, 247, 0.9)';
  ctx.shadowBlur = 12;

  ctx.beginPath();
  ctx.moveTo(cx, 132);
  ctx.lineTo(cx, 1410);
  ctx.stroke();

  if (view === 'front' || view === 'back') {
    const drawFlow = (pts: Array<[number, number]>) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke();
    };
    drawFlow([
      [cx, 372],
      [252, 326],
      [178, 536],
      [98, 728],
    ]);
    drawFlow([
      [cx, 372],
      [468, 326],
      [542, 536],
      [622, 728],
    ]);
    drawFlow([
      [cx, 690],
      [292, 724],
      [286, 1084],
      [274, 1412],
    ]);
    drawFlow([
      [cx, 690],
      [428, 724],
      [434, 1084],
      [446, 1412],
    ]);
  }

  return canvas;
}
