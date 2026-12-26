import {
  BackdropId,
  GradeSettings,
  KeyingSettings,
  TurnaroundViewId,
} from '../types/studio';
import { drawBackdrop } from './chromaKey';
import { applySkinFrecklesAndHairStreaks } from './anatomyOverlays';
import { FacingView } from '../types/world';

export const TURNAROUND_SHEET_URL = '/assets/aistudio/image_79fb6a2d.png';

export const TURNAROUND_SHEET_SIZE = {
  width: 1344,
  height: 756,
} as const;

// Measured 1:1 orthographic crops (all 4 figures share exact head center y=97, crown y=40, feet y=736)
export const TURNAROUND_CROPS: Record<
  Exclude<TurnaroundViewId, 'all'>,
  { sx: number; sy: number; sw: number; sh: number }
> = {
  front: { sx: 3, sy: 0, sw: 360, sh: 756 },
  left: { sx: 342, sy: 0, sw: 360, sh: 756 },
  right: { sx: 641, sy: 0, sw: 360, sh: 756 },
  back: { sx: 979, sy: 0, sw: 360, sh: 756 },
};

export const TURNTABLE_ORDER: Array<Exclude<TurnaroundViewId, 'all'>> = [
  'front',
  'right',
  'back',
  'left',
];

/**
 * Extracts raw ImageData for either the full 4-view turnaround sheet
 * or any single orthographic view (front, left, right, back).
 */
export function extractTurnaroundCanvas(
  img: HTMLImageElement,
  view: TurnaroundViewId
): { canvas: HTMLCanvasElement; rawImageData: ImageData } {
  const rect =
    view === 'all'
      ? { sx: 0, sy: 0, sw: TURNAROUND_SHEET_SIZE.width, sh: TURNAROUND_SHEET_SIZE.height }
      : TURNAROUND_CROPS[view];

  const canvas = document.createElement('canvas');
  canvas.width = rect.sw;
  canvas.height = rect.sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }
  ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.sw, rect.sh);
  const rawImageData = ctx.getImageData(0, 0, rect.sw, rect.sh);
  return { canvas, rawImageData };
}

/**
 * Removes the seamless light-gray studio backdrop using a border-seeded BFS
 * flood fill, performs foreground color decontamination on semi-transparent
 * edge pixels to eliminate gray halos on close zoom, and applies subtle grading.
 */
export function processTurnaroundPixels(
  rawImageData: ImageData,
  keying: KeyingSettings,
  grade: GradeSettings
): ImageData {
  const { width, height, data } = rawImageData;
  const total = width * height;
  const out = new Uint8ClampedArray(data.length);
  const alphaMask = new Float32Array(total);
  alphaMask.fill(1);

  const isBg = new Uint8Array(total);

  if (keying.enabled) {
    const visited = new Uint8Array(total);
    const tolerance = keying.matteTolerance;
    const satLimit = 18 + Math.round(tolerance * 0.24);
    const floorBandStart = Math.round(height * 0.945);
    const shadowAllowance = keying.shadowCutoff * 50;

    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    const matchesStudioBg = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const sat = maxC - minC;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      const y = (idx / width) | 0;
      const isFloorZone = y >= floorBandStart;
      const minLuma = 212 - tolerance - (isFloorZone ? shadowAllowance : 0);
      const maxLuma = 248;

      if (luma < minLuma || luma > maxLuma) return false;
      if (sat > (isFloorZone ? satLimit + 6 : satLimit)) return false;
      if (r - b > 14 && r - g > 6) return false;
      return true;
    };

    const seed = (x: number, y: number) => {
      const idx = y * width + x;
      if (visited[idx]) return;
      if (matchesStudioBg(idx)) {
        visited[idx] = 1;
        isBg[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    for (let x = 0; x < width; x++) {
      seed(x, 0);
      seed(x, height - 1);
    }
    for (let y = 0; y < height; y++) {
      seed(0, y);
      seed(width - 1, y);
    }

    while (qHead < qTail) {
      const cur = queue[qHead++];
      const cx = cur % width;
      const cy = (cur / width) | 0;

      if (cx > 0) {
        const n = cur - 1;
        if (!visited[n] && matchesStudioBg(n)) {
          visited[n] = 1;
          isBg[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (cx < width - 1) {
        const n = cur + 1;
        if (!visited[n] && matchesStudioBg(n)) {
          visited[n] = 1;
          isBg[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (cy > 0) {
        const n = cur - width;
        if (!visited[n] && matchesStudioBg(n)) {
          visited[n] = 1;
          isBg[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (cy < height - 1) {
        const n = cur + width;
        if (!visited[n] && matchesStudioBg(n)) {
          visited[n] = 1;
          isBg[n] = 1;
          queue[qTail++] = n;
        }
      }
    }

    const softness = Math.max(4, keying.matteEdgeSoftness);
    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        const idx = rowOffset + x;
        if (isBg[idx]) {
          alphaMask[idx] = 0;
          continue;
        }

        let bgNeighbors = 0;
        if (x > 0 && isBg[idx - 1]) bgNeighbors++;
        if (x < width - 1 && isBg[idx + 1]) bgNeighbors++;
        if (y > 0 && isBg[idx - width]) bgNeighbors++;
        if (y < height - 1 && isBg[idx + width]) bgNeighbors++;

        if (bgNeighbors > 0) {
          const p = idx * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const distToBg = Math.hypot(r - 213, g - 213, b - 213);
          const edgeAlpha = Math.max(
            0,
            Math.min(1, (distToBg - softness * 0.35) / (softness * 2.5))
          );
          alphaMask[idx] = Math.min(1, edgeAlpha * (bgNeighbors >= 3 ? 0.45 : 0.88));
        }
      }
    }
  }

  const contrast = grade.contrast;
  const violetBoost = grade.violetBoost;
  const monoNoir = grade.monochromeNoir;

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    let r = data[p] / 255;
    let g = data[p + 1] / 255;
    let b = data[p + 2] / 255;
    const alpha = alphaMask[i];

    // Foreground color decontamination on semi-transparent boundary pixels
    if (keying.enabled && alpha > 0 && alpha < 0.94) {
      const ix = i % width;
      const iy = (i / width) | 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let count = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = iy + oy;
        if (ny < 0 || ny >= height) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = ix + ox;
          if (nx < 0 || nx >= width) continue;
          const nIdx = ny * width + nx;
          if (alphaMask[nIdx] >= 0.96) {
            const np = nIdx * 4;
            sumR += data[np] / 255;
            sumG += data[np + 1] / 255;
            sumB += data[np + 2] / 255;
            count++;
          }
        }
      }
      if (count > 0) {
        const fgR = sumR / count;
        const fgG = sumG / count;
        const fgB = sumB / count;
        const mix = (1 - alpha) * 0.85;
        r = r * (1 - mix) + fgR * mix;
        g = g * (1 - mix) + fgG * mix;
        b = b * (1 - mix) + fgB * mix;
      }
    }

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const isVioletHue = b > g * 1.09 && r > g * 0.84 && b >= r * 0.7 && sat > 0.12;
    const violetWeight = isVioletHue ? Math.min(1, (b - g) * 3.8) : 0;

    if (monoNoir) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const keepColor = Math.min(1, violetWeight * 1.45);
      r = luma * (1 - keepColor) + r * keepColor;
      g = luma * (1 - keepColor) + g * keepColor;
      b = luma * (1 - keepColor) + b * keepColor;
    }

    if (violetBoost > 0 && violetWeight > 0) {
      const boost = violetBoost * violetWeight;
      r = Math.min(1, r + boost * 0.14);
      b = Math.min(1, b + boost * 0.22);
      g = Math.max(0, g - boost * 0.04);
    }

    if (contrast !== 1) {
      r = (r - 0.5) * contrast + 0.5;
      g = (g - 0.5) * contrast + 0.5;
      b = (b - 0.5) * contrast + 0.5;
    }

    out[p] = Math.max(0, Math.min(255, Math.round(r * 255)));
    out[p + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
    out[p + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    out[p + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
  }

  return new ImageData(out, width, height);
}

/**
 * Generates high-resolution (2x) PBR texture canvases + tangent-space normal map +
 * subsurface-weighted emissive bounce map + normalized silhouette thickness field
 * for realistic 3D relief shading on MeshPhysicalMaterial.
 */
export function createTurnaroundPbrCanvases(
  keyed: ImageData,
  view: FacingView = 'front'
): {
  colorCanvas: HTMLCanvasElement;
  normalCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
  emissiveCanvas: HTMLCanvasElement;
  reliefMask: Float32Array;
} {
  const { width, height, data } = keyed;
  const total = width * height;

  // 1. Build smoothed anatomical height scalar + horizontal silhouette thickness for 3D Z-relief
  const rawHeight = new Float32Array(total);
  const rawRelief = new Float32Array(total);

  for (let y = 0; y < height; y++) {
    const vNorm = y / height;
    // Slight sculptural fullness over head (0.06..0.18), chest/torso (0.22..0.44), hips (0.44..0.56)
    const headVol = Math.exp(-Math.pow((vNorm - 0.12) / 0.065, 2)) * 0.22;
    const chestVol = Math.exp(-Math.pow((vNorm - 0.29) / 0.085, 2)) * 0.2;
    const hipVol = Math.exp(-Math.pow((vNorm - 0.49) / 0.085, 2)) * 0.14;
    const sculpturalBias = 1 + headVol + chestVol + hipVol;

    // Measure contiguous horizontal foreground spans per row so limbs & torso swell organically
    let x = 0;
    while (x < width) {
      const idx = y * width + x;
      if (data[idx * 4 + 3] < 32) {
        x++;
        continue;
      }
      const startX = x;
      while (x < width && data[(y * width + x) * 4 + 3] >= 32) {
        x++;
      }
      const endX = x - 1;
      const span = endX - startX + 1;
      const halfSpan = Math.max(1, span * 0.5);
      const midX = (startX + endX) * 0.5;
      // Wider torso gets slightly deeper cylindrical curvature than narrow ankles
      const thicknessScale = Math.min(1, span / 112);

      for (let sx = startX; sx <= endX; sx++) {
        const sIdx = y * width + sx;
        const normDist = Math.min(1, Math.abs(sx - midX) / halfSpan);
        const cyl = Math.sqrt(Math.max(0, 1 - normDist * normDist));
        const p = sIdx * 4;
        const luma = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;

        rawRelief[sIdx] = cyl * (0.34 + 0.66 * thicknessScale) * sculpturalBias;
        rawHeight[sIdx] = cyl * 0.68 + luma * 0.32;
      }
    }
  }

  // Separable 2-pass box blur (approximates Gaussian) to eliminate row-to-row horizontal banding
  const smoothField = (src: Float32Array, radius: number, passes: number): Float32Array => {
    let a = src;
    let b = new Float32Array(total);
    for (let pass = 0; pass < passes; pass++) {
      // Horizontal pass
      for (let y = 0; y < height; y++) {
        const row = y * width;
        let sum = 0;
        let cnt = 0;
        for (let dx = -radius; dx <= radius; dx++) {
          const sx = Math.max(0, Math.min(width - 1, dx));
          sum += a[row + sx];
          cnt++;
        }
        for (let x = 0; x < width; x++) {
          b[row + x] = sum / cnt;
          const outX = Math.max(0, Math.min(width - 1, x - radius));
          const inX = Math.max(0, Math.min(width - 1, x + radius + 1));
          sum += a[row + inX] - a[row + outX];
        }
      }
      // Vertical pass
      const tmp = a === src ? new Float32Array(total) : a;
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          const sy = Math.max(0, Math.min(height - 1, dy));
          sum += b[sy * width + x];
          cnt++;
        }
        for (let y = 0; y < height; y++) {
          tmp[y * width + x] = sum / cnt;
          const outY = Math.max(0, Math.min(height - 1, y - radius));
          const inY = Math.max(0, Math.min(height - 1, y + radius + 1));
          sum += b[inY * width + x] - b[outY * width + x];
        }
      }
      a = tmp;
    }
    return a;
  };

  const reliefMask = smoothField(rawRelief, 4, 2);
  // Keep fine photographic height detail mixed lightly into smoothed curvature for silky Sobel normals
  const smoothedH = smoothField(rawHeight, 2, 1);
  const heightScalar = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    heightScalar[i] = smoothedH[i] * 0.72 + rawHeight[i] * 0.28;
  }

  // 2. Sobel tangent-space normal map + physical roughness + subsurface emissive map
  const normalSrc = document.createElement('canvas');
  normalSrc.width = width;
  normalSrc.height = height;
  const normalCtx = normalSrc.getContext('2d')!;
  const normalImg = normalCtx.createImageData(width, height);

  const roughSrc = document.createElement('canvas');
  roughSrc.width = width;
  roughSrc.height = height;
  const roughCtx = roughSrc.getContext('2d')!;
  const roughImg = roughCtx.createImageData(width, height);

  const emissiveSrc = document.createElement('canvas');
  emissiveSrc.width = width;
  emissiveSrc.height = height;
  const emissiveCtx = emissiveSrc.getContext('2d')!;
  const emissiveImg = emissiveCtx.createImageData(width, height);

  const sampleH = (x: number, y: number) => {
    const cx = x < 0 ? 0 : x >= width ? width - 1 : x;
    const cy = y < 0 ? 0 : y >= height ? height - 1 : y;
    return heightScalar[cy * width + cx];
  };

  const normalStrength = 2.85;

  for (let y = 0; y < height; y++) {
    const vNorm = y / height;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const a = data[p + 3];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const isWarmSkin = r > g + 10 && g > b + 6 && luma > 75;
      const isVioletHair = vNorm < 0.42 && b > g + 10 && luma < 145;
      const isEyeRegion =
        view === 'front' && vNorm > 0.112 && vNorm < 0.145 && x > 142 && x < 218;

      if (a > 16) {
        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const ri = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const bo = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        let dX = (tr + 2 * ri + br - (tl + 2 * l + bl)) * normalStrength;
        let dY = (bl + 2 * bo + br - (tl + 2 * t + tr)) * normalStrength;

        // Subtle deterministic skin micro-pore normal perturbation so close-up lighting reads organic
        if (isWarmSkin && !isEyeRegion) {
          const h1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const h2 = Math.sin(x * 39.3468 + y * 11.135) * 24634.6345;
          const n1 = (h1 - Math.floor(h1)) - 0.5;
          const n2 = (h2 - Math.floor(h2)) - 0.5;
          dX += n1 * 0.085;
          dY += n2 * 0.085;
        }

        const nz = 1.0;
        const invLen = 1 / Math.hypot(dX, dY, nz);

        normalImg.data[p] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
        normalImg.data[p + 1] = Math.round((dY * invLen * 0.5 + 0.5) * 255);
        normalImg.data[p + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
        normalImg.data[p + 3] = 255;
      } else {
        normalImg.data[p] = 128;
        normalImg.data[p + 1] = 128;
        normalImg.data[p + 2] = 255;
        normalImg.data[p + 3] = 255;
      }

      // Physically varied roughness:
      // - Cornea / eyes: crisp specular (~68)
      // - Violet-streaked hair highlights: silky hair sheen (~96..118)
      // - Warm skin: natural satin glow biased slightly dewyer on nose/cheekbones/clavicles (~128..166)
      // - Athletic/swim/cheer fabric: matte-satin (~195..224)
      const isCharcoalFabric = luma >= 42 && luma <= 105 && Math.abs(r - b) < 16;
      let roughVal = 198;
      if (isEyeRegion && luma > 95) {
        roughVal = 72;
      } else if (isWarmSkin) {
        const highlightBoost = Math.max(0, (luma - 150) / 90) * 32;
        roughVal = Math.round(164 - highlightBoost);
      } else if (isVioletHair) {
        roughVal = Math.round(108 + (1 - Math.min(1, luma / 140)) * 22);
      } else if (isCharcoalFabric) {
        roughVal = 224;
      }
      roughImg.data[p] = roughVal;
      roughImg.data[p + 1] = roughVal;
      roughImg.data[p + 2] = roughVal;
      roughImg.data[p + 3] = 255;

      // Subsurface-weighted emissive bounce: keeps shadows sculptural while glowing softly in eyes & warm skin
      const isVioletGlow = b > g + 28 && b > 125;
      const bounce = isVioletGlow ? 0.94 : isWarmSkin ? 0.44 : 0.24;
      emissiveImg.data[p] = Math.round(r * bounce);
      emissiveImg.data[p + 1] = Math.round(g * bounce);
      emissiveImg.data[p + 2] = Math.round(b * bounce);
      emissiveImg.data[p + 3] = a;
    }
  }

  normalCtx.putImageData(normalImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  emissiveCtx.putImageData(emissiveImg, 0, 0);

  // 3. Subtle photographic unsharp clarity pass on 1x color buffer
  const sharpCanvas = document.createElement('canvas');
  sharpCanvas.width = width;
  sharpCanvas.height = height;
  const sharpCtx = sharpCanvas.getContext('2d')!;
  const sharpData = sharpCtx.createImageData(width, height);
  const amount = 0.28;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const a = data[idx + 3];
      if (a === 0 || x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        sharpData.data[idx] = data[idx];
        sharpData.data[idx + 1] = data[idx + 1];
        sharpData.data[idx + 2] = data[idx + 2];
        sharpData.data[idx + 3] = a;
        continue;
      }
      const up = ((y - 1) * width + x) * 4;
      const dn = ((y + 1) * width + x) * 4;
      const lf = (y * width + (x - 1)) * 4;
      const rt = (y * width + (x + 1)) * 4;
      for (let c = 0; c < 3; c++) {
        const avg = (data[up + c] + data[dn + c] + data[lf + c] + data[rt + c]) * 0.25;
        const val = data[idx + c] + (data[idx + c] - avg) * amount;
        sharpData.data[idx + c] = Math.max(0, Math.min(255, Math.round(val)));
      }
      sharpData.data[idx + 3] = a;
    }
  }
  sharpCtx.putImageData(sharpData, 0, 0);

  // Upscale cleanly to 2x (720 x 1512)
  const scale = 2;
  const upW = width * scale;
  const upH = height * scale;

  const upscale = (src: HTMLCanvasElement): HTMLCanvasElement => {
    const dst = document.createElement('canvas');
    dst.width = upW;
    dst.height = upH;
    const ctx = dst.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, upW, upH);
    return dst;
  };

  const colorCanvas = upscale(sharpCanvas);
  applySkinFrecklesAndHairStreaks(colorCanvas, view);

  return {
    colorCanvas,
    normalCanvas: upscale(normalSrc),
    roughnessCanvas: upscale(roughSrc),
    emissiveCanvas: upscale(emissiveSrc),
    reliefMask,
  };
}

/**
 * Draws the turnaround studio backdrop onto a target canvas context.
 */
export function drawTurnaroundBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  backdropId: BackdropId,
  customBgImage: HTMLImageElement | null,
  rimGlow: number
): void {
  if (backdropId === 'original') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#D2D2D2');
    grad.addColorStop(1, '#DCDCD8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  drawBackdrop(ctx, width, height, backdropId, customBgImage, rimGlow);

  if (
    backdropId !== 'transparent' &&
    backdropId !== 'silver-studio' &&
    backdropId !== 'custom'
  ) {
    const floorY = height * 0.965;
    const shadow = ctx.createRadialGradient(
      width * 0.5,
      floorY,
      width * 0.04,
      width * 0.5,
      floorY,
      width * 0.42
    );
    shadow.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, height * 0.88, width, height * 0.12);
  }
}

export function getTurnaroundExportSize(
  view: TurnaroundViewId
): { width: number; height: number } {
  if (view === 'all') {
    return { width: TURNAROUND_SHEET_SIZE.width, height: TURNAROUND_SHEET_SIZE.height };
  }
  return { width: 540, height: 756 };
}

/**
 * Exports either the transparent full-body cutout or composited turnaround view as PNG.
 */
export function downloadTurnaroundPng(options: {
  processedCanvas: HTMLCanvasElement;
  view: TurnaroundViewId;
  zoom: number;
  panX: number;
  panY: number;
  backdropId: BackdropId;
  customBgImage: HTMLImageElement | null;
  rimGlow: number;
  transparentOnly: boolean;
}): void {
  const { width, height } = getTurnaroundExportSize(options.view);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return;

  if (!options.transparentOnly) {
    drawTurnaroundBackdrop(
      ctx,
      width,
      height,
      options.backdropId,
      options.customBgImage,
      options.rimGlow
    );
  }

  const srcW = options.processedCanvas.width;
  const srcH = options.processedCanvas.height;
  const fitScale = Math.min(width / srcW, height / srcH);
  const drawW = srcW * fitScale * options.zoom;
  const drawH = srcH * fitScale * options.zoom;
  const dx = (width - drawW) / 2 + options.panX * width;
  const dy = (height - drawH) / 2 + options.panY * height;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(options.processedCanvas, dx, dy, drawW, drawH);

  const link = document.createElement('a');
  const suffix = options.transparentOnly ? 'alpha-cutout' : options.backdropId;
  link.download = `azazel-21-entire-form-${options.view}-${suffix}.png`;
  link.href = outCanvas.toDataURL('image/png');
  link.click();
}
