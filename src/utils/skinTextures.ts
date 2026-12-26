import * as THREE from 'three';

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

export interface CharacterPbrTextures {
  skinMap: THREE.CanvasTexture;
  skinNormal: THREE.CanvasTexture;
  skinRoughness: THREE.CanvasTexture;
  lipNormal: THREE.CanvasTexture;
  muscleMap: THREE.CanvasTexture;
  muscleNormal: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  eyeIrisNaturalMap: THREE.CanvasTexture;
  eyeIrisVioletMap: THREE.CanvasTexture;
  lashMap: THREE.CanvasTexture;
  lowerLashMap: THREE.CanvasTexture;
  browMap: THREE.CanvasTexture;
  nailMap: THREE.CanvasTexture;
  dispose: () => void;
}

function buildEyeIrisCanvas(variant: 'natural' | 'violet'): HTMLCanvasElement {
  const eSize = 512;
  const eyeCanvas = document.createElement('canvas');
  eyeCanvas.width = eSize;
  eyeCanvas.height = eSize;
  const eCtx = eyeCanvas.getContext('2d')!;
  const cx = eSize * 0.5;
  const cy = eSize * 0.5;
  const isNatural = variant === 'natural';

  // Off-white warm physiological sclera (never bright glowing white; darker subtle shade at corners)
  eCtx.fillStyle = isNatural ? '#DDD4CB' : '#DCD5E2';
  eCtx.fillRect(0, 0, eSize, eSize);

  const scleraGrad = eCtx.createRadialGradient(cx, cy, eSize * 0.17, cx, cy, eSize * 0.50);
  scleraGrad.addColorStop(0, isNatural ? 'rgba(220,212,204,1)' : 'rgba(224,218,232,1)');
  scleraGrad.addColorStop(0.64, isNatural ? 'rgba(196,181,174,1)' : 'rgba(196,184,206,1)');
  scleraGrad.addColorStop(1, isNatural ? 'rgba(150,118,114,1)' : 'rgba(148,124,160,1)');
  eCtx.fillStyle = scleraGrad;
  eCtx.fillRect(0, 0, eSize, eSize);

  // Subtle branching scleral capillaries near medial/lateral corners (outside limbal zone)
  const vRng = mulberry32(isNatural ? 7711 : 7719);
  for (let side = -1; side <= 1; side += 2) {
    for (let v = 0; v < 10; v++) {
      let vx = cx + side * eSize * (0.48 - vRng() * 0.06);
      let vy = cy + (vRng() - 0.5) * eSize * 0.28;
      eCtx.strokeStyle = `rgba(158, 60, 62, ${(0.09 + vRng() * 0.12).toFixed(3)})`;
      eCtx.lineWidth = 0.65 + vRng() * 0.7;
      eCtx.beginPath();
      eCtx.moveTo(vx, vy);
      for (let seg = 0; seg < 4; seg++) {
        vx -= side * (eSize * (0.03 + vRng() * 0.025));
        vy += (vRng() - 0.5) * eSize * 0.045;
        eCtx.lineTo(vx, vy);
      }
      eCtx.stroke();
    }
  }

  // ~20% smaller iris diameter so whites frame it calmly (zero wide-eyed bulging)
  const irisR = eSize * 0.212;

  // Soft physiological limbal transition ring
  const limbalGrad = eCtx.createRadialGradient(cx, cy, irisR * 0.80, cx, cy, irisR * 1.09);
  limbalGrad.addColorStop(0, isNatural ? 'rgba(20, 16, 12, 0.98)' : 'rgba(24, 8, 48, 0.98)');
  limbalGrad.addColorStop(0.55, isNatural ? 'rgba(18, 14, 10, 0.92)' : 'rgba(22, 6, 42, 0.92)');
  limbalGrad.addColorStop(1, isNatural ? 'rgba(196, 181, 174, 0)' : 'rgba(196, 184, 206, 0)');
  eCtx.fillStyle = limbalGrad;
  eCtx.beginPath();
  eCtx.arc(cx, cy, irisR * 1.07, 0, Math.PI * 2);
  eCtx.fill();

  // Layered iris stroma gradient (warm hazel-olive with amber collarette vs amethyst violet)
  const irisGrad = eCtx.createRadialGradient(cx, cy, irisR * 0.18, cx, cy, irisR);
  if (isNatural) {
    irisGrad.addColorStop(0.0, '#785026');
    irisGrad.addColorStop(0.32, '#9E733B');
    irisGrad.addColorStop(0.56, '#625D3A');
    irisGrad.addColorStop(0.84, '#3B422D');
    irisGrad.addColorStop(1.0, '#1C1A14');
  } else {
    irisGrad.addColorStop(0.0, '#C084FC');
    irisGrad.addColorStop(0.42, '#8B5CF6');
    irisGrad.addColorStop(0.80, '#5B21B6');
    irisGrad.addColorStop(1.0, '#230942');
  }
  eCtx.beginPath();
  eCtx.arc(cx, cy, irisR * 0.98, 0, Math.PI * 2);
  eCtx.fillStyle = irisGrad;
  eCtx.fill();

  // Radial iris stroma fibers, crypts & irregular collarette ruffling
  const eyeRng = mulberry32(isNatural ? 2127 : 2121);
  for (let i = 0; i < 220; i++) {
    const a = (i / 220) * Math.PI * 2 + (eyeRng() - 0.5) * 0.04;
    const r0 = irisR * (0.24 + eyeRng() * 0.16);
    const r1 = irisR * (0.72 + eyeRng() * 0.24);
    if (isNatural) {
      eCtx.strokeStyle =
        eyeRng() < 0.48
          ? `rgba(196, 152, 92, ${(0.18 + eyeRng() * 0.26).toFixed(2)})`
          : eyeRng() < 0.78
          ? `rgba(104, 118, 84, ${(0.22 + eyeRng() * 0.22).toFixed(2)})`
          : `rgba(34, 28, 20, ${(0.25 + eyeRng() * 0.25).toFixed(2)})`;
    } else {
      eCtx.strokeStyle =
        eyeRng() < 0.55
          ? `rgba(233, 213, 255, ${(0.22 + eyeRng() * 0.22).toFixed(2)})`
          : `rgba(59, 7, 100, ${(0.28 + eyeRng() * 0.22).toFixed(2)})`;
    }
    eCtx.lineWidth = 0.7 + eyeRng() * 1.45;
    eCtx.beginPath();
    eCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    const midA = a + (eyeRng() - 0.5) * 0.07;
    const rMid = (r0 + r1) * 0.5;
    eCtx.quadraticCurveTo(
      cx + Math.cos(midA) * rMid,
      cy + Math.sin(midA) * rMid,
      cx + Math.cos(a) * r1,
      cy + Math.sin(a) * r1
    );
    eCtx.stroke();
  }

  // Soft collarette inner ring accent
  eCtx.strokeStyle = isNatural ? 'rgba(196, 138, 72, 0.34)' : 'rgba(216, 180, 254, 0.38)';
  eCtx.lineWidth = 2.6;
  eCtx.beginPath();
  for (let s = 0; s <= 72; s++) {
    const a = (s / 72) * Math.PI * 2;
    const rr = irisR * (0.44 + Math.sin(a * 9 + 0.4) * 0.025 + Math.cos(a * 5) * 0.018);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (s === 0) eCtx.moveTo(px, py);
    else eCtx.lineTo(px, py);
  }
  eCtx.closePath();
  eCtx.stroke();

  // Deep light-absorbing pupil (NO baked white catchlights — let 3D cornea catch key light!)
  eCtx.beginPath();
  eCtx.arc(cx, cy, irisR * 0.36, 0, Math.PI * 2);
  eCtx.fillStyle = isNatural ? '#070607' : '#080410';
  eCtx.fill();

  return eyeCanvas;
}

function buildLashAlphaCanvas(isLower: boolean): HTMLCanvasElement {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const rng = mulberry32(isLower ? 8812 : 8801);
  // Dark root anchor band for crisp upper lash line without creating a solid block
  if (!isLower) {
    const rootBand = ctx.createLinearGradient(0, h - 42, 0, h - 4);
    rootBand.addColorStop(0, 'rgba(255,255,255,0)');
    rootBand.addColorStop(0.65, 'rgba(255,255,255,0.68)');
    rootBand.addColorStop(1, 'rgba(255,255,255,0.92)');
    ctx.fillStyle = rootBand;
    ctx.fillRect(w * 0.05, h - 42, w * 0.90, 38);
  }
  const count = isLower ? 38 : 68;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x0 = w * (0.05 + t * 0.90) + (rng() - 0.5) * 5;
    const y0 = isLower ? 16 : h - 14;
    // Shorter near inner corner (t near 0), longer toward outer wing (t ~ 0.72..0.92)
    const archLen = isLower
      ? 0.28 + Math.sin(t * Math.PI) * 0.34
      : 0.42 + Math.pow(Math.sin(t * Math.PI * 0.92), 0.72) * 0.52;
    const len = h * archLen * (0.85 + rng() * 0.30);
    const lean = (t - 0.36) * (isLower ? 36 : 46) + (rng() - 0.5) * 12;
    const yEnd = isLower ? y0 + len : y0 - len;
    const tipX = x0 + lean;
    const ctrlX = x0 + lean * 0.35;
    const ctrlY = isLower ? y0 + len * 0.55 : y0 - len * 0.58;

    // Tapered individual lash fiber (drawn in 6 segments for smooth root-to-tip taper)
    const rootW = isLower ? 2.1 : 3.6;
    const segs = 6;
    for (let s = 0; s < segs; s++) {
      const a0 = s / segs;
      const qx = (u: number) => (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * ctrlX + u * u * tipX;
      const qy = (u: number) => (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * ctrlY + u * u * yEnd;
      const wSeg = Math.max(0.55, rootW * (1 - a0 * 0.80));
      const alpha = (isLower ? 0.65 : 0.96) * (1 - a0 * 0.46);
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = wSeg;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(qx(a0), qy(a0));
      ctx.lineTo(qx((s + 1) / segs), qy((s + 1) / segs));
      ctx.stroke();
    }
  }
  return c;
}

function buildBrowAlphaCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 192;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const rng = mulberry32(6143);
  const hairCount = 210;
  for (let i = 0; i < hairCount; i++) {
    const t = i / (hairCount - 1);
    const x0 = w * (0.05 + t * 0.90) + (rng() - 0.5) * 7;
    // Slight natural arch curve
    const archY = Math.sin(t * Math.PI * 0.92) * 36;
    const bandSpread = (1 - t * 0.52) * 34;
    const y0 = h * 0.72 - archY + (rng() - 0.5) * bandSpread;
    // Medial hairs grow up & out; lateral hairs sweep laterally along arch
    const angle = -Math.PI * 0.42 + t * 1.15 + (rng() - 0.5) * 0.22;
    const len = 20 + rng() * 24 * (1 - t * 0.35);
    const x1 = x0 + Math.cos(angle) * len;
    const y1 = y0 + Math.sin(angle) * len;

    const alpha = (0.55 + rng() * 0.42) * Math.min(1, t * 4.5 + 0.32) * Math.min(1, (1 - t) * 4.0 + 0.35);
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, alpha).toFixed(3)})`;
    ctx.lineWidth = 1.6 + rng() * 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 - 4, x1, y1);
    ctx.stroke();
  }
  return c;
}

function buildNailCanvas(): HTMLCanvasElement {
  const w = 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Rounded anatomical fingernail plate with rose nail bed, lunula crescent & translucent ivory free edge
  ctx.beginPath();
  ctx.moveTo(22, 108);
  ctx.quadraticCurveTo(16, 48, 28, 20);
  ctx.quadraticCurveTo(64, 4, 100, 20);
  ctx.quadraticCurveTo(112, 48, 106, 108);
  ctx.quadraticCurveTo(64, 122, 22, 108);
  ctx.closePath();

  const nailGrad = ctx.createLinearGradient(0, 120, 0, 10);
  nailGrad.addColorStop(0.0, '#DFB4AE');
  nailGrad.addColorStop(0.22, '#E8C5BF');
  nailGrad.addColorStop(0.76, '#E2ABA5');
  nailGrad.addColorStop(0.84, '#EFE5DD');
  nailGrad.addColorStop(1.0, '#F5ECE4');
  ctx.fillStyle = nailGrad;
  ctx.fill();

  // Pale lunula half-moon near cuticle
  ctx.fillStyle = 'rgba(248, 238, 234, 0.52)';
  ctx.beginPath();
  ctx.ellipse(64, 110, 26, 16, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Subtle longitudinal ridge highlights
  ctx.strokeStyle = 'rgba(255, 250, 248, 0.16)';
  ctx.lineWidth = 1.2;
  for (let x = 36; x <= 92; x += 11) {
    ctx.beginPath();
    ctx.moveTo(x, 106);
    ctx.lineTo(x, 22);
    ctx.stroke();
  }
  return c;
}

/**
 * Generates multi-scale procedural PBR maps for continuous human skin (768x768 albedo micro-variation,
 * tangent-space dermal pores + Langer line normal map, zone/pore roughness breakup),
 * vertical lip micro-line normal map, striated muscle fibers, athletic knit weave normal,
 * veined sclera + layered radial iris eye textures, individual tapered lash/brow alpha maps,
 * and translucent fingernail plate texture.
 */
export function createCharacterPbrTextures(maxAniso = 8): CharacterPbrTextures {
  // 1. Multi-Scale Skin Pore / Micro-Line / Roughness Maps (768x768 seamless)
  const skinSize = 768;
  const heightField = new Float32Array(skinSize * skinSize);
  const rng = mulberry32(4217);

  const gridN = 24;
  const grid = new Float32Array(gridN * gridN);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const sampleSmooth = (u: number, v: number, freq: number) => {
    const x = u * freq;
    const y = v * freq;
    const x0 = ((Math.floor(x) % gridN) + gridN) % gridN;
    const y0 = ((Math.floor(y) % gridN) + gridN) % gridN;
    const x1 = (x0 + 1) % gridN;
    const y1 = (y0 + 1) % gridN;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = grid[y0 * gridN + x0];
    const b = grid[y0 * gridN + x1];
    const c = grid[y1 * gridN + x0];
    const d = grid[y1 * gridN + x1];
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };

  for (let y = 0; y < skinSize; y++) {
    const v = y / skinSize;
    for (let x = 0; x < skinSize; x++) {
      const u = x / skinSize;
      const mottle =
        sampleSmooth(u, v, 8) * 0.45 +
        sampleSmooth(u, v, 16) * 0.30 +
        sampleSmooth(u, v, 24) * 0.16;
      const warp = (mottle - 0.45) * 0.08;
      // Organic warped dermal Langer creases & micro-lines
      const langerA = Math.sin(((u + warp) * 54 + v * 31) * Math.PI * 2) * 0.045;
      const langerB = Math.sin((u * 33 - (v + warp) * 61) * Math.PI * 2) * 0.032;
      const micro = (rng() - 0.5) * 0.22;
      heightField[y * skinSize + x] = 0.52 + (mottle - 0.42) * 0.42 + langerA + langerB + micro;
    }
  }

  // Stamp 7,200 crisp microscopic skin pores seamlessly (varied scale + organic rim)
  const poreCount = 7200;
  for (let i = 0; i < poreCount; i++) {
    const px = Math.floor(rng() * skinSize);
    const py = Math.floor(rng() * skinSize);
    const depth = 0.22 + rng() * 0.28;
    const r = rng() < 0.65 ? 1 : rng() < 0.90 ? 2 : 3;
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        const d2 = ox * ox + oy * oy;
        if (d2 > r * r + 0.6) continue;
        const tx = (px + ox + skinSize) % skinSize;
        const ty = (py + oy + skinSize) % skinSize;
        const fall = 1 - Math.sqrt(d2) / (r + 0.65);
        heightField[ty * skinSize + tx] -= depth * fall;
      }
    }
  }

  const skinColorCanvas = document.createElement('canvas');
  skinColorCanvas.width = skinSize;
  skinColorCanvas.height = skinSize;
  const scCtx = skinColorCanvas.getContext('2d')!;
  const scImg = scCtx.createImageData(skinSize, skinSize);

  const skinNormCanvas = document.createElement('canvas');
  skinNormCanvas.width = skinSize;
  skinNormCanvas.height = skinSize;
  const snCtx = skinNormCanvas.getContext('2d')!;
  const snImg = snCtx.createImageData(skinSize, skinSize);

  const skinRoughCanvas = document.createElement('canvas');
  skinRoughCanvas.width = skinSize;
  skinRoughCanvas.height = skinSize;
  const srCtx = skinRoughCanvas.getContext('2d')!;
  const srImg = srCtx.createImageData(skinSize, skinSize);

  const sampleH = (x: number, y: number) =>
    heightField[((y + skinSize) % skinSize) * skinSize + ((x + skinSize) % skinSize)];

  for (let y = 0; y < skinSize; y++) {
    const v = y / skinSize;
    for (let x = 0; x < skinSize; x++) {
      const u = x / skinSize;
      const idx = y * skinSize + x;
      const p = idx * 4;
      const h = heightField[idx];

      const capillary = sampleSmooth(u, v, 8) - 0.5;
      const tone = 240 + Math.round((h - 0.46) * 32);
      const warmTint = Math.round(capillary * 18);
      scImg.data[p] = Math.max(198, Math.min(255, tone + Math.max(0, warmTint)));
      scImg.data[p + 1] = Math.max(188, Math.min(252, tone - 3 - Math.round(Math.abs(warmTint) * 0.25)));
      scImg.data[p + 2] = Math.max(182, Math.min(250, tone - 6 - Math.max(0, warmTint)));
      scImg.data[p + 3] = 255;

      const dx =
        (sampleH(x + 1, y - 1) + 2 * sampleH(x + 1, y) + sampleH(x + 1, y + 1)) -
        (sampleH(x - 1, y - 1) + 2 * sampleH(x - 1, y) + sampleH(x - 1, y + 1));
      const dy =
        (sampleH(x - 1, y + 1) + 2 * sampleH(x, y + 1) + sampleH(x + 1, y + 1)) -
        (sampleH(x - 1, y - 1) + 2 * sampleH(x, y - 1) + sampleH(x + 1, y - 1));
      const strength = 2.05;
      const nx = -dx * strength;
      const ny = dy * strength;
      const nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      snImg.data[p] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      snImg.data[p + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      snImg.data[p + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      snImg.data[p + 3] = 255;

      // Specular-breakup roughness: pore bottoms rougher (~0.76), micro-ridges satin (~0.42)
      const poreRough = Math.max(0, (0.50 - h) * 120);
      const patchVar = (sampleSmooth(u, v, 12) - 0.5) * 34;
      const rVal = Math.max(106, Math.min(204, Math.round(138 + poreRough + patchVar)));
      srImg.data[p] = rVal;
      srImg.data[p + 1] = rVal;
      srImg.data[p + 2] = rVal;
      srImg.data[p + 3] = 255;
    }
  }
  scCtx.putImageData(scImg, 0, 0);
  snCtx.putImageData(snImg, 0, 0);
  srCtx.putImageData(srImg, 0, 0);

  // 1B. Lip Vertical Micro-Crease Normal Map (256x128 seamless)
  const lw = 256;
  const lh = 128;
  const lipNormCanvas = document.createElement('canvas');
  lipNormCanvas.width = lw;
  lipNormCanvas.height = lh;
  const lnCtx = lipNormCanvas.getContext('2d')!;
  const lnImg = lnCtx.createImageData(lw, lh);
  const lipRng = mulberry32(5519);
  for (let y = 0; y < lh; y++) {
    const v = y / lh;
    for (let x = 0; x < lw; x++) {
      const u = x / lw;
      const p = (y * lw + x) * 4;
      const warp = Math.sin(v * Math.PI * 4 + u * Math.PI * 6) * 0.014;
      const crease =
        Math.cos((u + warp) * 34 * Math.PI * 2) * 0.55 +
        Math.cos((u - warp * 0.6) * 68 * Math.PI * 2) * 0.25 +
        (lipRng() - 0.5) * 0.12;
      const nx = -crease;
      const ny = Math.sin(v * Math.PI * 10) * 0.08;
      const inv = 1 / Math.hypot(nx, ny, 1);
      lnImg.data[p] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      lnImg.data[p + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      lnImg.data[p + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      lnImg.data[p + 3] = 255;
    }
  }
  lnCtx.putImageData(lnImg, 0, 0);

  // 2. Striated Anatomical Muscle Fiber Maps (256x256 seamless)
  const mSize = 256;
  const muscleCanvas = document.createElement('canvas');
  muscleCanvas.width = mSize;
  muscleCanvas.height = mSize;
  const mcCtx = muscleCanvas.getContext('2d')!;
  const mcImg = mcCtx.createImageData(mSize, mSize);

  const muscleNormCanvas = document.createElement('canvas');
  muscleNormCanvas.width = mSize;
  muscleNormCanvas.height = mSize;
  const mnCtx = muscleNormCanvas.getContext('2d')!;
  const mnImg = mnCtx.createImageData(mSize, mSize);

  for (let y = 0; y < mSize; y++) {
    const v = y / mSize;
    for (let x = 0; x < mSize; x++) {
      const u = x / mSize;
      const idx = y * mSize + x;
      const p = idx * 4;
      const warp = Math.sin(v * Math.PI * 2) * 0.04;
      const fiberA = Math.sin((u + warp) * 34 * Math.PI * 2) * 0.5 + 0.5;
      const fiberB = Math.sin((u - warp * 0.5) * 68 * Math.PI * 2) * 0.5 + 0.5;
      const bundle = Math.pow(fiberA * 0.65 + fiberB * 0.35, 1.35);
      const fascia = Math.pow(Math.abs(Math.sin((v * 2 + u) * Math.PI)), 10) * 0.25;

      mcImg.data[p] = Math.min(255, Math.round(125 + bundle * 88 + fascia * 80));
      mcImg.data[p + 1] = Math.min(255, Math.round(28 + bundle * 44 + fascia * 125));
      mcImg.data[p + 2] = Math.min(255, Math.round(38 + bundle * 48 + fascia * 130));
      mcImg.data[p + 3] = 255;

      const dF = Math.cos((u + warp) * 34 * Math.PI * 2) * 0.72;
      const nx = -dF;
      const nz = 1;
      const inv = 1 / Math.hypot(nx, nz);
      mnImg.data[p] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      mnImg.data[p + 1] = 128;
      mnImg.data[p + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      mnImg.data[p + 3] = 255;
    }
  }
  mcCtx.putImageData(mcImg, 0, 0);
  mnCtx.putImageData(mnImg, 0, 0);

  // 3. Athletic / Swim Knit Micro-Weave Normal Map (256x256 seamless)
  const fSize = 256;
  const fabricNormCanvas = document.createElement('canvas');
  fabricNormCanvas.width = fSize;
  fabricNormCanvas.height = fSize;
  const fnCtx = fabricNormCanvas.getContext('2d')!;
  const fnImg = fnCtx.createImageData(fSize, fSize);
  for (let y = 0; y < fSize; y++) {
    for (let x = 0; x < fSize; x++) {
      const p = (y * fSize + x) * 4;
      const wx = Math.cos((x / fSize) * 56 * Math.PI * 2) * 0.34;
      const wy = Math.cos((y / fSize) * 56 * Math.PI * 2) * 0.34;
      const inv = 1 / Math.hypot(wx, wy, 1);
      fnImg.data[p] = Math.round((-wx * inv * 0.5 + 0.5) * 255);
      fnImg.data[p + 1] = Math.round((wy * inv * 0.5 + 0.5) * 255);
      fnImg.data[p + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      fnImg.data[p + 3] = 255;
    }
  }
  fnCtx.putImageData(fnImg, 0, 0);

  const makeTex = (canvas: HTMLCanvasElement, srgb: boolean, repeat = 1) => {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = repeat > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.wrapT = repeat > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (repeat > 1) t.repeat.set(repeat, repeat);
    t.anisotropy = Math.min(maxAniso, 8);
    t.needsUpdate = true;
    return t;
  };

  const skinMap = makeTex(skinColorCanvas, true, 5);
  const skinNormal = makeTex(skinNormCanvas, false, 5);
  const skinRoughness = makeTex(skinRoughCanvas, false, 5);
  const lipNormal = makeTex(lipNormCanvas, false, 1);
  const muscleMap = makeTex(muscleCanvas, true, 4);
  const muscleNormal = makeTex(muscleNormCanvas, false, 4);
  const fabricNormal = makeTex(fabricNormCanvas, false, 8);
  const eyeIrisNaturalMap = makeTex(buildEyeIrisCanvas('natural'), true, 1);
  const eyeIrisVioletMap = makeTex(buildEyeIrisCanvas('violet'), true, 1);
  const lashMap = makeTex(buildLashAlphaCanvas(false), false, 1);
  const lowerLashMap = makeTex(buildLashAlphaCanvas(true), false, 1);
  const browMap = makeTex(buildBrowAlphaCanvas(), false, 1);
  const nailMap = makeTex(buildNailCanvas(), true, 1);

  return {
    skinMap,
    skinNormal,
    skinRoughness,
    lipNormal,
    muscleMap,
    muscleNormal,
    fabricNormal,
    eyeIrisNaturalMap,
    eyeIrisVioletMap,
    lashMap,
    lowerLashMap,
    browMap,
    nailMap,
    dispose: () => {
      skinMap.dispose();
      skinNormal.dispose();
      skinRoughness.dispose();
      lipNormal.dispose();
      muscleMap.dispose();
      muscleNormal.dispose();
      fabricNormal.dispose();
      eyeIrisNaturalMap.dispose();
      eyeIrisVioletMap.dispose();
      lashMap.dispose();
      lowerLashMap.dispose();
      browMap.dispose();
      nailMap.dispose();
    },
  };
}
