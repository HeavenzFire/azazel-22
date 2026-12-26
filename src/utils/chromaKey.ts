import { BackdropId, FrameAspect, GradeSettings, KeyingSettings } from '../types/studio';

// Exact bounding box of Portrait 01 (top-left) inside /assets/aistudio/image_93acba99.png (1800x2400)
export const PORTRAIT_01_RECT = {
  sx: 90,
  sy: 285,
  sw: 810,
  sh: 810,
} as const;

export const SOURCE_SHEET_URL = '/assets/aistudio/image_93acba99.png';

// Calibrated green screen RGB from Portrait 01: rgb(68, 180, 71)
const KEY_R = 68 / 255;
const KEY_G = 180 / 255;
const KEY_B = 71 / 255;

const KEY_CB = -0.168736 * KEY_R - 0.331264 * KEY_G + 0.5 * KEY_B;
const KEY_CR = 0.5 * KEY_R - 0.418688 * KEY_G - 0.081312 * KEY_B;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const span = Math.max(0.0001, edge1 - edge0);
  const t = Math.max(0, Math.min(1, (x - edge0) / span));
  return t * t * (3 - 2 * t);
}

/**
 * Extracts only the 1st portrait (810x810 top-left panel) from the source sheet
 * onto a dedicated offscreen canvas and returns its raw ImageData.
 */
export function extractFirstPortraitData(img: HTMLImageElement): {
  canvas: HTMLCanvasElement;
  rawImageData: ImageData;
} {
  const canvas = document.createElement('canvas');
  canvas.width = PORTRAIT_01_RECT.sw;
  canvas.height = PORTRAIT_01_RECT.sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }
  ctx.drawImage(
    img,
    PORTRAIT_01_RECT.sx,
    PORTRAIT_01_RECT.sy,
    PORTRAIT_01_RECT.sw,
    PORTRAIT_01_RECT.sh,
    0,
    0,
    PORTRAIT_01_RECT.sw,
    PORTRAIT_01_RECT.sh
  );
  const rawImageData = ctx.getImageData(0, 0, PORTRAIT_01_RECT.sw, PORTRAIT_01_RECT.sh);
  return { canvas, rawImageData };
}

/**
 * Applies YCbCr chroma-keying, green-spill suppression, edge halo trimming,
 * selective violet enhancement, and tonal grading to Portrait 01.
 */
export function processPortraitPixels(
  rawImageData: ImageData,
  keying: KeyingSettings,
  grade: GradeSettings
): ImageData {
  const { width, height, data } = rawImageData;
  const out = new Uint8ClampedArray(data.length);

  const sens = keying.sensitivity;
  const feather = keying.feather;
  const despill = keying.despill;
  const edgeTrim = keying.edgeTrim;

  const contrast = grade.contrast;
  const violetBoost = grade.violetBoost;
  const monoNoir = grade.monochromeNoir;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] / 255;
    let g = data[i + 1] / 255;
    let b = data[i + 2] / 255;
    let alpha = 1;

    if (keying.enabled) {
      const maxRB = r > b ? r : b;
      const greenExcess = g - maxRB;

      if (greenExcess > 0.005) {
        const cb = -0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 0.5 * r - 0.418688 * g - 0.081312 * b;
        const dist = Math.hypot(cb - KEY_CB, cr - KEY_CR);

        // Combine chroma distance with green dominance to protect dark shadows and cool blues
        const keyScore = dist - greenExcess * (0.45 + edgeTrim * 0.25);
        alpha = smoothstep(sens * 0.58, sens * 0.58 + feather, keyScore);

        // Spill suppression along hair strands & soft shoulder aura
        if (despill > 0) {
          const spillAmount = Math.max(0, g - maxRB);
          const correctedG = g - spillAmount * despill;
          g = correctedG;

          // Suppress bright green-white halo tint on semi-transparent edges
          if (alpha < 0.92 && edgeTrim > 0) {
            const haloFade = 1 - (1 - alpha) * edgeTrim * 0.45;
            r *= haloFade;
            g *= haloFade;
            b *= haloFade;
          }
        }
      }
    }

    // Apply selective violet detection for Azazel's amethyst eyes, pendant, & hair highlights
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const isVioletHue = b > g * 1.1 && r > g * 0.85 && b >= r * 0.72 && sat > 0.14;
    const violetWeight = isVioletHue ? Math.min(1, (b - g) * 3.4) : 0;

    if (monoNoir) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const keepColor = Math.min(1, violetWeight * 1.35);
      r = luma * (1 - keepColor) + r * keepColor;
      g = luma * (1 - keepColor) + g * keepColor;
      b = luma * (1 - keepColor) + b * keepColor;
    }

    if (violetBoost > 0 && violetWeight > 0) {
      const boost = violetBoost * violetWeight;
      r = Math.min(1, r + boost * 0.16);
      b = Math.min(1, b + boost * 0.26);
      g = Math.max(0, g - boost * 0.05);
    }

    if (contrast !== 1) {
      r = (r - 0.5) * contrast + 0.5;
      g = (g - 0.5) * contrast + 0.5;
      b = (b - 0.5) * contrast + 0.5;
    }

    out[i] = Math.max(0, Math.min(255, Math.round(r * 255)));
    out[i + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
    out[i + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    out[i + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
  }

  return new ImageData(out, width, height);
}

/**
 * Draws a curated backdrop onto a target canvas context before compositing the portrait.
 */
export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  backdropId: BackdropId,
  customBgImage: HTMLImageElement | null,
  rimGlow: number
): void {
  ctx.clearRect(0, 0, width, height);

  if (backdropId === 'transparent') {
    return;
  }

  if (backdropId === 'original') {
    ctx.fillStyle = '#44B447';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (backdropId === 'custom' && customBgImage) {
    const imgRatio = customBgImage.width / customBgImage.height;
    const targetRatio = width / height;
    let drawW = width;
    let drawH = height;
    let dx = 0;
    let dy = 0;
    if (imgRatio > targetRatio) {
      drawW = height * imgRatio;
      dx = (width - drawW) / 2;
    } else {
      drawH = width / imgRatio;
      dy = (height - drawH) / 2;
    }
    ctx.drawImage(customBgImage, dx, dy, drawW, drawH);
    ctx.fillStyle = 'rgba(11, 9, 16, 0.28)';
    ctx.fillRect(0, 0, width, height);
  } else if (backdropId === 'obsidian') {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.36,
      width * 0.05,
      width * 0.5,
      height * 0.5,
      width * 0.85
    );
    grad.addColorStop(0, '#1D172B');
    grad.addColorStop(0.55, '#110D1A');
    grad.addColorStop(1, '#08060C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (backdropId === 'amethyst-dusk') {
    const grad = ctx.createLinearGradient(0, 0, width * 0.2, height);
    grad.addColorStop(0, '#2B1748');
    grad.addColorStop(0.45, '#19102A');
    grad.addColorStop(1, '#0B0812');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const halo = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      width * 0.04,
      width * 0.5,
      height * 0.42,
      width * 0.55
    );
    halo.addColorStop(0, 'rgba(168, 85, 247, 0.26)');
    halo.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);
  } else if (backdropId === 'cathedral') {
    const base = ctx.createLinearGradient(0, 0, 0, height);
    base.addColorStop(0, '#14111E');
    base.addColorStop(1, '#09070D');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);

    // Subtle architectural gothic arch geometry
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.14)';
    ctx.lineWidth = Math.max(1.5, width * 0.0025);
    const archW = width * 0.68;
    const archX = (width - archW) / 2;
    const springY = height * 0.48;
    ctx.beginPath();
    ctx.moveTo(archX, height);
    ctx.lineTo(archX, springY);
    ctx.quadraticCurveTo(archX, height * 0.08, width * 0.5, height * 0.06);
    ctx.quadraticCurveTo(archX + archW, height * 0.08, archX + archW, springY);
    ctx.lineTo(archX + archW, height);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    const innerPad = width * 0.045;
    ctx.beginPath();
    ctx.moveTo(archX + innerPad, height);
    ctx.lineTo(archX + innerPad, springY);
    ctx.quadraticCurveTo(archX + innerPad, height * 0.13, width * 0.5, height * 0.11);
    ctx.quadraticCurveTo(archX + archW - innerPad, height * 0.13, archX + archW - innerPad, springY);
    ctx.lineTo(archX + archW - innerPad, height);
    ctx.stroke();
    ctx.restore();
  } else if (backdropId === 'silver-studio') {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.35,
      width * 0.08,
      width * 0.5,
      height * 0.5,
      width * 0.85
    );
    grad.addColorStop(0, '#E9E6EE');
    grad.addColorStop(0.7, '#CFCAD8');
    grad.addColorStop(1, '#A9A2B6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // Optional violet ambient rim backlight behind Azazel
  if (rimGlow > 0 && backdropId !== 'silver-studio') {
    const rim = ctx.createRadialGradient(
      width * 0.5,
      height * 0.38,
      width * 0.06,
      width * 0.5,
      height * 0.42,
      width * 0.52
    );
    rim.addColorStop(0, `rgba(168, 85, 247, ${(0.36 * rimGlow).toFixed(3)})`);
    rim.addColorStop(0.55, `rgba(109, 40, 217, ${(0.14 * rimGlow).toFixed(3)})`);
    rim.addColorStop(1, 'rgba(109, 40, 217, 0)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, width, height);
  }
}

export function getExportDimensions(aspect: FrameAspect): { width: number; height: number } {
  switch (aspect) {
    case '3:4':
      return { width: 810, height: 1080 };
    case '16:9':
      return { width: 1280, height: 720 };
    case 'circle':
    case '1:1':
    default:
      return { width: 810, height: 810 };
  }
}

/**
 * Renders the full framed composite (or transparent cutout) and triggers a clean PNG download.
 */
export function downloadPortraitPng(options: {
  processedCanvas: HTMLCanvasElement;
  aspect: FrameAspect;
  zoom: number;
  panX: number;
  panY: number;
  backdropId: BackdropId;
  customBgImage: HTMLImageElement | null;
  rimGlow: number;
  transparentOnly: boolean;
}): void {
  const { width, height } = getExportDimensions(options.aspect);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return;

  if (options.aspect === 'circle') {
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, Math.min(width, height) / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  }

  if (!options.transparentOnly) {
    drawBackdrop(ctx, width, height, options.backdropId, options.customBgImage, options.rimGlow);
  }

  // Fit 810x810 portrait cleanly into target aspect box with zoom & pan
  const baseScale = Math.max(width / PORTRAIT_01_RECT.sw, height / PORTRAIT_01_RECT.sh);
  const drawW = PORTRAIT_01_RECT.sw * baseScale * options.zoom;
  const drawH = PORTRAIT_01_RECT.sh * baseScale * options.zoom;
  const dx = (width - drawW) / 2 + options.panX * width;
  const dy = (height - drawH) / 2 + options.panY * height;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(options.processedCanvas, dx, dy, drawW, drawH);

  const link = document.createElement('a');
  const suffix = options.transparentOnly ? 'alpha-cutout' : options.backdropId;
  link.download = `azazel-21-portrait-01-${suffix}.png`;
  link.href = outCanvas.toDataURL('image/png');
  link.click();
}
