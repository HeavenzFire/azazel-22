import { IdentityGateStatus, IdentityReport, PersonaId } from '../types/world';
import { processPortraitPixels, SOURCE_SHEET_URL } from './chromaKey';
import { REAL_WOMAN_PORTRAIT_URL } from './turnaroundProjection';

// Measured exact straight-on Portrait 03 box inside /assets/aistudio/image_93acba99.png (1800x2400)
export const AZAZEL_PORTRAIT_03_RECT = {
  sx: 90,
  sy: 1395,
  sw: 810,
  sh: 810,
} as const;

export const IDENTITY_GATE_PASS = 72;
export const IDENTITY_GATE_WARN = 58;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function l2Normalize(vec: number[]): number[] {
  let normSq = 0;
  for (let i = 0; i < vec.length; i++) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq) || 1;
  return vec.map((v) => v / norm);
}

function cosineSim(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  if (denom < 1e-8) return 0;
  return Math.max(0, Math.min(1, dot / denom));
}

export interface FaceEmbeddingBreakdown {
  full: number[];
  color: number[];
  structure: number[];
  eyeSig: number[];
}

/**
 * Computes a deterministic 64-dim perceptual face embedding from an aligned face canvas:
 * - 3x3 spatial RGB chromaticity grid (27 dims, illumination-tolerant)
 * - 4x4 Sobel oriented edge magnitude descriptor (32 dims)
 * - Eye/iris & skin/hair signature ratios (5 dims)
 */
export function extractFaceEmbedding(faceCanvas: HTMLCanvasElement): FaceEmbeddingBreakdown {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { full: new Array(64).fill(0), color: [], structure: [], eyeSig: [] };
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(faceCanvas, 0, 0, S, S);
  const { data } = ctx.getImageData(0, 0, S, S);

  // 1. 3x3 spatial chromaticity means (27 dims)
  const colorRaw: number[] = [];
  const cell3 = S / 3;
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      let rS = 0;
      let gS = 0;
      let bS = 0;
      let wS = 0;
      const y0 = Math.floor(gy * cell3);
      const y1 = Math.floor((gy + 1) * cell3);
      const x0 = Math.floor(gx * cell3);
      const x1 = Math.floor((gx + 1) * cell3);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const p = (y * S + x) * 4;
          const a = data[p + 3] / 255;
          if (a < 0.2) continue;
          const r = data[p] / 255;
          const g = data[p + 1] / 255;
          const b = data[p + 2] / 255;
          const sum = r + g + b + 0.08;
          rS += (r / sum) * a;
          gS += (g / sum) * a;
          bS += (b / sum) * a;
          wS += a;
        }
      }
      const d = wS || 1;
      colorRaw.push(rS / d, gS / d, bS / d);
    }
  }

  // 2. Grayscale luminance + 4x4 Sobel gradient energy (horizontal/vertical edge descriptor, 32 dims)
  const lum = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const p = i * 4;
    lum[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
  }
  const structRaw: number[] = [];
  const cell4 = S / 4;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      let gxSum = 0;
      let gySum = 0;
      let cnt = 0;
      const y0 = Math.max(1, Math.floor(gy * cell4));
      const y1 = Math.min(S - 1, Math.floor((gy + 1) * cell4));
      const x0 = Math.max(1, Math.floor(gx * cell4));
      const x1 = Math.min(S - 1, Math.floor((gx + 1) * cell4));
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const sx =
            -lum[(y - 1) * S + (x - 1)] + lum[(y - 1) * S + (x + 1)] -
            2 * lum[y * S + (x - 1)] + 2 * lum[y * S + (x + 1)] -
            lum[(y + 1) * S + (x - 1)] + lum[(y + 1) * S + (x + 1)];
          const sy =
            -lum[(y - 1) * S + (x - 1)] - 2 * lum[(y - 1) * S + x] - lum[(y - 1) * S + (x + 1)] +
            lum[(y + 1) * S + (x - 1)] + 2 * lum[(y + 1) * S + x] + lum[(y + 1) * S + (x + 1)];
          gxSum += Math.abs(sx);
          gySum += Math.abs(sy);
          cnt++;
        }
      }
      const d = cnt || 1;
      structRaw.push(gxSum / d, gySum / d);
    }
  }

  // 3. Eye-band violet vs warm-hazel chroma signature + hair luminance ratio (5 dims)
  let violetPx = 0;
  let warmIrisPx = 0;
  let eyeBandCnt = 0;
  let hairLum = 0;
  let hairCnt = 0;
  let skinLum = 0;
  let skinCnt = 0;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const p = (y * S + x) * 4;
      const a = data[p + 3];
      if (a < 128) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;

      if (y >= 16 && y <= 30 && x >= 12 && x <= 52) {
        eyeBandCnt++;
        if (b > g + 16 && b > r * 0.85) violetPx++;
        if (r > g + 8 && g > b + 6 && l < 130) warmIrisPx++;
      }
      if (y < 14) {
        hairLum += l / 255;
        hairCnt++;
      } else if (y >= 26 && y <= 46 && x >= 18 && x <= 46) {
        skinLum += l / 255;
        skinCnt++;
      }
    }
  }

  const eyeDen = eyeBandCnt || 1;
  const eyeSigRaw = [
    Math.min(1, (violetPx / eyeDen) * 18),
    Math.min(1, (warmIrisPx / eyeDen) * 6),
    hairCnt ? hairLum / hairCnt : 0.2,
    skinCnt ? skinLum / skinCnt : 0.55,
    Math.max(0, (skinCnt ? skinLum / skinCnt : 0.55) - (hairCnt ? hairLum / hairCnt : 0.2)),
  ];

  const color = l2Normalize(colorRaw);
  const structure = l2Normalize(structRaw);
  const eyeSig = l2Normalize(eyeSigRaw);

  // Weighted fusion emphasizing facial structure (50%), color/tone (35%), and eye/hair signature (15%)
  const full = l2Normalize([
    ...color.map((v) => v * 0.35),
    ...structure.map((v) => v * 0.50),
    ...eyeSig.map((v) => v * 0.15),
  ]);

  return { full, color, structure, eyeSig };
}

/**
 * Extracts a clean 256x256 straight-on face crop canvas from the official persona reference sheet.
 */
export async function extractReferenceFaceCrop(persona: PersonaId): Promise<HTMLCanvasElement> {
  const out = document.createElement('canvas');
  out.width = 256;
  out.height = 256;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (persona === 'azazel') {
    const img = await loadImage(SOURCE_SHEET_URL);
    const tmp = document.createElement('canvas');
    tmp.width = AZAZEL_PORTRAIT_03_RECT.sw;
    tmp.height = AZAZEL_PORTRAIT_03_RECT.sh;
    const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
    tctx.drawImage(
      img,
      AZAZEL_PORTRAIT_03_RECT.sx,
      AZAZEL_PORTRAIT_03_RECT.sy,
      AZAZEL_PORTRAIT_03_RECT.sw,
      AZAZEL_PORTRAIT_03_RECT.sh,
      0,
      0,
      tmp.width,
      tmp.height
    );
    const raw = tctx.getImageData(0, 0, tmp.width, tmp.height);
    const keyed = processPortraitPixels(
      raw,
      {
        enabled: true,
        sensitivity: 0.34,
        feather: 0.14,
        despill: 0.88,
        edgeTrim: 0.45,
        matteTolerance: 34,
        matteEdgeSoftness: 10,
        shadowCutoff: 0.55,
      },
      {
        contrast: 1.02,
        violetBoost: 0.22,
        monochromeNoir: false,
        rimGlow: 0.0,
      }
    );
    tctx.putImageData(keyed, 0, 0);
    // Neutral mid-studio backdrop for fair lighting comparison against live WebGL face
    ctx.fillStyle = '#312A3E';
    ctx.fillRect(0, 0, 256, 256);
    // Crop tightly around face (R_eye=352, L_eye=457, eyesY=255, chin=410)
    ctx.drawImage(tmp, 222, 120, 366, 366, 0, 0, 256, 256);
  } else {
    const img = await loadImage(REAL_WOMAN_PORTRAIT_URL);
    // Real woman portrait (1024x1024): eyes at y=405, inter-ocular=210, chin=752
    ctx.drawImage(img, 180, 120, 664, 664, 0, 0, 256, 256);
  }

  return out;
}

/**
 * Evaluates perceptual identity similarity between the official reference sheet portrait
 * and a live WebGL rendered face crop canvas. Never fabricates scores.
 */
export async function evaluateIdentityGate(
  persona: PersonaId,
  liveFaceCanvas: HTMLCanvasElement,
  sourceLabel = 'Live WebGL Face Crop'
): Promise<IdentityReport> {
  const refCanvas = await extractReferenceFaceCrop(persona);
  const refEmb = extractFaceEmbedding(refCanvas);
  const liveEmb = extractFaceEmbedding(liveFaceCanvas);

  const colorScore = Math.round(cosineSim(refEmb.color, liveEmb.color) * 1000) / 10;
  const structureScore = Math.round(cosineSim(refEmb.structure, liveEmb.structure) * 1000) / 10;
  const eyeSignatureScore = Math.round(cosineSim(refEmb.eyeSig, liveEmb.eyeSig) * 1000) / 10;
  const overallScore = Math.round(cosineSim(refEmb.full, liveEmb.full) * 1000) / 10;

  let status: IdentityGateStatus = 'REJECT';
  if (overallScore >= IDENTITY_GATE_PASS) status = 'PASS';
  else if (overallScore >= IDENTITY_GATE_WARN) status = 'WARN';

  const note =
    status === 'PASS'
      ? 'Aligned with reference sheet color, facial structure & eye signature (perceptual embedding proxy — not neural FaceNet/ArcFace).'
      : status === 'WARN'
      ? 'Partial match — turn avatar front-facing in Face mode under balanced light for a clean lock.'
      : 'Rejected — live crop diverges from reference portrait (check camera angle, mask alignment, or custom GLB model).';

  return {
    persona,
    status,
    overallScore,
    colorScore,
    structureScore,
    eyeSignatureScore,
    thresholdPass: IDENTITY_GATE_PASS,
    thresholdWarn: IDENTITY_GATE_WARN,
    embeddingSample: liveEmb.full.slice(0, 8).map((v) => Math.round(v * 1000) / 1000),
    sourceLabel,
    checkedAt: Date.now(),
    note,
  };
}
