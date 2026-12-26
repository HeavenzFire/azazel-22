import * as THREE from 'three';
import { FacingView, OutfitState, PersonaId } from '../types/world';
import { KeyingSettings, GradeSettings } from '../types/studio';
import {
  extractTurnaroundCanvas,
  processTurnaroundPixels,
  TURNAROUND_SHEET_URL,
} from './turnaround';
import { processPortraitPixels, SOURCE_SHEET_URL } from './chromaKey';
import { applySkinFrecklesAndHairStreaks } from './anatomyOverlays';
import { renderOutfitOnView } from './wardrobe';
import REAL_TURNAROUND_IMG_URL from '../assets/images/real_woman_turnaround_1797750299657.jpg';
import REAL_PORTRAIT_IMG_URL from '../assets/images/real_woman_portrait_1797750300591.jpg';

export const REAL_WOMAN_PORTRAIT_URL = REAL_PORTRAIT_IMG_URL;

export interface TurnaroundBaseViews {
  persona: PersonaId;
  front: ImageData;
  left: ImageData;
  right: ImageData;
  back: ImageData;
  width: number;
  height: number;
}

export interface ProjectedOutfitTextures {
  front: THREE.CanvasTexture;
  left: THREE.CanvasTexture;
  right: THREE.CanvasTexture;
  back: THREE.CanvasTexture;
  dispose: () => void;
}

const DEFAULT_KEYING: KeyingSettings = {
  enabled: true,
  sensitivity: 0.36,
  feather: 0.12,
  despill: 0.5,
  edgeTrim: 0.3,
  matteTolerance: 22,
  matteEdgeSoftness: 14,
  shadowCutoff: 0.48,
};

const DEFAULT_GRADE: GradeSettings = {
  contrast: 1.04,
  violetBoost: 0.28,
  monochromeNoir: false,
  rimGlow: 0.22,
};

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image asset: ${src}`));
    img.src = src;
  });
}

/**
 * Extracts a normalized 360x756 orthographic view from the 1376x768 real-woman
 * studio turnaround, aligning crown y=43 and sole y=760 -> exact y=40..736
 * centered horizontally at cx=180 so all 4 views lock symmetrically in 3D space.
 */
function extractRealWomanViewCanvas(
  img: HTMLImageElement,
  view: FacingView
): { canvas: HTMLCanvasElement; rawImageData: ImageData } {
  const dstW = 360;
  const dstH = 756;
  const scale = 696 / 717; // maps 43..760 -> 40..736

  // Measured centers & safe non-overlapping crop intervals in 1376x768 source sheet
  const specs: Record<FacingView, { sx0: number; sx1: number; cx: number }> = {
    front: { sx0: 8, sx1: 350, cx: 174.25 },
    right: { sx0: 364, sx1: 686, cx: 530.0 },
    left: { sx0: 702, sx1: 1018, cx: 848.5 },
    back: { sx0: 1028, sx1: 1368, cx: 1191.0 },
  };

  const sp = specs[view];
  const srcW = sp.sx1 - sp.sx0;
  const srcH = 768;
  const dstDrawW = srcW * scale;
  const dstDrawH = srcH * scale;
  const cxInCrop = sp.cx - sp.sx0;
  const dx = dstW * 0.5 - cxInCrop * scale;
  const dy = 40 - 43 * scale;

  const canvas = document.createElement('canvas');
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  // Fill subtle neutral studio edge fill before drawImage so slight crop padding matches top backdrop
  ctx.fillStyle = 'rgb(201, 201, 201)';
  ctx.fillRect(0, 0, dstW, dstH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sp.sx0, 0, srcW, srcH, dx, dy, dstDrawW, dstDrawH);

  return {
    canvas,
    rawImageData: ctx.getImageData(0, 0, dstW, dstH),
  };
}

/**
 * Adaptive cyclorama studio background remover for real photography:
 * measures per-row studio wall/floor sweep colors along the side margins and
 * performs border + low-leg-gap BFS keying with foreground color decontamination.
 */
function processRealTurnaroundPixels(rawImageData: ImageData, view: FacingView): ImageData {
  const { width, height, data } = rawImageData;
  const total = width * height;
  const out = new Uint8ClampedArray(data.length);
  const alphaMask = new Float32Array(total);
  alphaMask.fill(1);

  // Sample per-row neutral wall/floor tone from outer margins (x=6..18 and x=width-18..width-6)
  const rowBgR = new Float32Array(height);
  const rowBgG = new Float32Array(height);
  const rowBgB = new Float32Array(height);

  for (let y = 0; y < height; y++) {
    let rS = 0;
    let gS = 0;
    let bS = 0;
    let cnt = 0;
    for (let x = 6; x <= 18; x++) {
      const p = (y * width + x) * 4;
      rS += data[p];
      gS += data[p + 1];
      bS += data[p + 2];
      cnt++;
    }
    for (let x = width - 19; x <= width - 7; x++) {
      const p = (y * width + x) * 4;
      rS += data[p];
      gS += data[p + 1];
      bS += data[p + 2];
      cnt++;
    }
    rowBgR[y] = rS / cnt;
    rowBgG[y] = gS / cnt;
    rowBgB[y] = bS / cnt;
  }

  const isBg = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const matchesCycloramaBg = (idx: number): boolean => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const y = (idx / width) | 0;

    // Never key definite warm skin pixels or colorful garments
    const rg = r - g;
    const rb = r - b;
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const sat = maxC - minC;
    if (rg > 10 && rb > 18) return false;
    if (sat > 24 && rg > 7) return false;

    const br = rowBgR[y];
    const bg = rowBgG[y];
    const bb = rowBgB[y];
    const rgbDist = Math.hypot(r - br, g - bg, b - bb);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const bgLuma = 0.299 * br + 0.587 * bg + 0.114 * bb;

    // Studio floor horizon around y >= 500 has neutral warm-gray shadows
    if (y > 495) {
      if (luma < 88 && rgbDist > 34) return false; // Protect dark sole underside / heel shadow if tight
      return rgbDist < 42 && Math.abs(rg) < 10 && Math.abs(rb) < 22;
    }

    // Upper studio cyclorama wall (protect dark brown hair & dark matte activewear)
    if (luma < bgLuma - 34) return false;
    return rgbDist < 34 && sat < 22;
  };

  const seed = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    if (matchesCycloramaBg(idx)) {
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
  // Seed between ankles/calves on front & back views if floor shows cleanly in gap
  if (view === 'front' || view === 'back') {
    for (let y = 460; y <= 730; y += 6) {
      seed(Math.round(width * 0.5), y);
    }
  }

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % width;
    const cy = (cur / width) | 0;

    if (cx > 0) {
      const n = cur - 1;
      if (!visited[n] && matchesCycloramaBg(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cx < width - 1) {
      const n = cur + 1;
      if (!visited[n] && matchesCycloramaBg(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cy > 0) {
      const n = cur - width;
      if (!visited[n] && matchesCycloramaBg(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cy < height - 1) {
      const n = cur + width;
      if (!visited[n] && matchesCycloramaBg(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  // Soft antialiased boundary alpha + neutral edge decontamination
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const br = rowBgR[y];
    const bg = rowBgG[y];
    const bb = rowBgB[y];
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (isBg[idx]) {
        alphaMask[idx] = 0;
        continue;
      }
      let bgNb = 0;
      if (x > 0 && isBg[idx - 1]) bgNb++;
      if (x < width - 1 && isBg[idx + 1]) bgNb++;
      if (y > 0 && isBg[idx - width]) bgNb++;
      if (y < height - 1 && isBg[idx + width]) bgNb++;
      if (bgNb > 0) {
        const p = idx * 4;
        const dist = Math.hypot(data[p] - br, data[p + 1] - bg, data[p + 2] - bb);
        const edgeA = Math.max(0, Math.min(1, (dist - 10) / 28));
        alphaMask[idx] = Math.min(1, edgeA * (bgNb >= 3 ? 0.45 : 0.88));
      }
    }
  }

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    let r = data[p] / 255;
    let g = data[p + 1] / 255;
    let b = data[p + 2] / 255;
    const alpha = alphaMask[i];

    if (alpha > 0 && alpha < 0.94) {
      const ix = i % width;
      const iy = (i / width) | 0;
      let sR = 0;
      let sG = 0;
      let sB = 0;
      let cnt = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = iy + oy;
        if (ny < 0 || ny >= height) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = ix + ox;
          if (nx < 0 || nx >= width) continue;
          const nIdx = ny * width + nx;
          if (alphaMask[nIdx] >= 0.96) {
            const np = nIdx * 4;
            sR += data[np] / 255;
            sG += data[np + 1] / 255;
            sB += data[np + 2] / 255;
            cnt++;
          }
        }
      }
      if (cnt > 0) {
        const mix = (1 - alpha) * 0.86;
        r = r * (1 - mix) + (sR / cnt) * mix;
        g = g * (1 - mix) + (sG / cnt) * mix;
        b = b * (1 - mix) + (sB / cnt) * mix;
      }
    }

    out[p] = Math.max(0, Math.min(255, Math.round(r * 255)));
    out[p + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
    out[p + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    out[p + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
  }

  return new ImageData(out, width, height);
}

/**
 * Loads the 4-view orthographic turnaround sheet for either the Real Woman (Elena)
 * or Azazel 21, strips the studio cyclorama backdrop cleanly, and caches the
 * keyed buffers for instant wardrobe switching.
 */
export async function loadTurnaroundBaseViews(
  persona: PersonaId = 'azazel'
): Promise<TurnaroundBaseViews> {
  const img = await loadHtmlImage(
    persona === 'real' ? REAL_TURNAROUND_IMG_URL : TURNAROUND_SHEET_URL
  );
  const views: FacingView[] = ['front', 'left', 'right', 'back'];
  const out = {} as Record<FacingView, ImageData>;
  let w = 360;
  let h = 756;

  for (const v of views) {
    if (persona === 'real') {
      const { rawImageData } = extractRealWomanViewCanvas(img, v);
      out[v] = processRealTurnaroundPixels(rawImageData, v);
    } else {
      const { rawImageData } = extractTurnaroundCanvas(img, v);
      out[v] = processTurnaroundPixels(rawImageData, DEFAULT_KEYING, DEFAULT_GRADE);
    }
    w = out[v].width;
    h = out[v].height;
  }

  return {
    persona,
    front: out.front,
    left: out.left,
    right: out.right,
    back: out.back,
    width: w,
    height: h,
  };
}

/**
 * Computes average warm cheek/forehead skin color from an ImageData region for seamless tone matching.
 */
function sampleMedianSkinRgb(
  data: Uint8ClampedArray,
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): [number, number, number] {
  let rS = 0;
  let gS = 0;
  let bS = 0;
  let cnt = 0;
  for (let y = y0; y <= y1; y += 2) {
    for (let x = x0; x <= x1; x += 2) {
      const p = (y * width + x) * 4;
      if (data[p + 3] < 200) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (r > g + 10 && g > b + 6 && lum > 110 && lum < 238) {
        rS += r;
        gS += g;
        bS += b;
        cnt++;
      }
    }
  }
  if (cnt < 6) return [204, 152, 128];
  return [rS / cnt, gS / cnt, bS / cnt];
}

/**
 * Builds an ultra-crisp 1024x1024 DSLR Portrait Close-Up Texture aligned 1:1
 * to the 3D sculpted eyes, nose, lips & chin and automatically color-matched
 * to the turnaround body's neck skin tone so close-up face views show real
 * pores, eyelashes, irises, and lips with zero blurry turnaround upscale artifacts.
 */
export async function buildFaceHiResTexture(
  persona: PersonaId,
  baseViews: TurnaroundBaseViews,
  maxAniso = 4
): Promise<THREE.CanvasTexture> {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  // Sample target body skin tone from the turnaround cheek/chest zone (in 360x756 front view)
  const targetSkin = sampleMedianSkinRgb(
    baseViews.front.data,
    baseViews.width,
    158,
    92,
    202,
    176
  );

  // Mapped 3D facial bounding box in bind coordinates: x in [-0.115, +0.115], y in [1.41, 1.69]
  // Note: Shader maps x=[-0.115..+0.115] -> u=[0..1], y=[1.41..1.69] -> v=[0..1] (canvasY = (1 - v)*1024)
  if (persona === 'real') {
    const img = await loadHtmlImage(REAL_PORTRAIT_IMG_URL);

    // Measured in real_woman_portrait_1797750300591.jpg (1024x1024):
    // R_eye=(408, 405), L_eye=(618, 404), lip=612, chin=752 (true 1:1 inter-ocular 210px, eye->chin 347.5px)
    // In 3D bind coordinates for 'real': eyesY=1.581, eyeHalfSep=0.0325, chinY=1.472
    const eyeHalfSepPx = (0.0325 / 0.23) * size; // 144.7px per side (289.4px inter-ocular)
    const scale = (eyeHalfSepPx * 2) / 210; // exact 1:1 undistorted aspect ratio!
    const targetEyeY = (1 - (1.581 - 1.41) / 0.28) * size; // ~398.6px

    const dx = size * 0.5 - 513 * scale;
    const dy = targetEyeY - 404.5 * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, dx, dy, img.naturalWidth * scale, img.naturalHeight * scale);
  } else {
    const img = await loadHtmlImage(SOURCE_SHEET_URL);
    // Extract exact straight-on Portrait 03 (bottom-left green-screen panel in 1800x2400 sheet)
    // Measured exact bounds: x=90..899 (810), y=1395..2204 (810) — zero black border padding!
    const pw = 810;
    const ph = 810;
    const tmp = document.createElement('canvas');
    tmp.width = pw;
    tmp.height = ph;
    const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
    tctx.drawImage(img, 90, 1395, pw, ph, 0, 0, pw, ph);

    // Strip the bright green #44B447 chroma backdrop + suppress green spill BEFORE projecting onto 3D head
    const rawP03 = tctx.getImageData(0, 0, pw, ph);
    const keyedP03 = processPortraitPixels(
      rawP03,
      {
        enabled: true,
        sensitivity: 0.34,
        feather: 0.14,
        despill: 0.90,
        edgeTrim: 0.48,
        matteTolerance: 34,
        matteEdgeSoftness: 10,
        shadowCutoff: 0.55,
      },
      {
        contrast: 1.02,
        violetBoost: 0.24,
        monochromeNoir: false,
        rimGlow: 0.0,
      }
    );
    tctx.putImageData(keyedP03, 0, 0);

    // Pre-fill canvas with Azazel's warm median skin tone so feathered hair edges never bleed black/green
    ctx.fillStyle = `rgb(${Math.round(targetSkin[0])}, ${Math.round(targetSkin[1])}, ${Math.round(targetSkin[2])})`;
    ctx.fillRect(0, 0, size, size);

    // Measured exact eye centroids in Portrait 03 (810x810 local coords):
    // R_eye=(352.5, 255.1), L_eye=(457.2, 255.3) -> level within 0.2px, centerX=404.85, inter-ocular=104.7px
    // 3D bind coords for Azazel: eyesY=1.558, eyeHalfSep=0.0325 -> targetEyeY=(1-(1.558-1.41)/0.28)*1024 = 482.74
    const eyeHalfSepPx = (0.0325 / 0.23) * size; // 144.7px
    const scale = (eyeHalfSepPx * 2) / 104.7;
    const targetEyeY = (1 - (1.558 - 1.41) / 0.28) * size;
    const dx = size * 0.5 - 404.85 * scale;
    const dy = targetEyeY - 255.2 * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(tmp, 0, 0, pw, ph, dx, dy, pw * scale, ph * scale);
  }

  // Smoothly match portrait cheek tone to turnaround body skin tone + gentle hairline/jawline feather alpha
  const imgData = ctx.getImageData(0, 0, size, size);
  const srcSkin = sampleMedianSkinRgb(imgData.data, size, 370, 440, 654, 600);
  const isRealPersona = persona === 'real';
  const gainMin = isRealPersona ? 0.90 : 0.91;
  const gainMax = isRealPersona ? 1.09 : 1.10;
  const gainR = Math.max(gainMin, Math.min(gainMax, targetSkin[0] / Math.max(40, srcSkin[0])));
  const gainG = Math.max(gainMin, Math.min(gainMax, targetSkin[1] / Math.max(40, srcSkin[1])));
  const gainB = Math.max(isRealPersona ? 0.89 : 0.88, Math.min(gainMax, targetSkin[2] / Math.max(40, srcSkin[2])));

  const d = imgData.data;
  const cx = size * 0.5;
  // Cover full hairline -> eyes -> nose -> lips -> chin -> jawline without fading lower lip/chin
  // (Azazel eyes=482.7, lips=755.8, chin=910.6; Elena eyes=398.6, lips=684.5, chin=877.5)
  const cy = isRealPersona ? 536 : 566;
  const radX = isRealPersona ? size * 0.305 : size * 0.300;
  const radY = isRealPersona ? size * 0.405 : size * 0.418;
  const featherStart = isRealPersona ? 0.78 : 0.79;
  const featherSpan = 1.0 - featherStart;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      let r = d[p];
      let g = d[p + 1];
      let b = d[p + 2];

      // Preserve vivid violet irises, whites of eyes, lips & dark lashes faithfully while softly harmonizing skin midtones
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const isVioletIris = !isRealPersona && b > g + 18 && b > r * 0.82;
      const isLipTone = r > g + 26 && r > b + 20 && y > (isRealPersona ? 620 : 690) && y < (isRealPersona ? 770 : 840);
      const toneBlend = !isVioletIris && !isLipTone && lum > 68 && lum < 236 ? (isRealPersona ? 0.34 : 0.28) : 0.06;
      r = r * (1 - toneBlend + toneBlend * gainR);
      g = g * (1 - toneBlend + toneBlend * gainG);
      b = b * (1 - toneBlend + toneBlend * gainB);

      const nx = (x - cx) / radX;
      const ny = (y - cy) / radY;
      const dist = Math.hypot(nx, ny);
      const ovalMask = 1 - Math.max(0, Math.min(1, (dist - featherStart) / featherSpan));

      d[p] = Math.max(0, Math.min(255, Math.round(r)));
      d[p + 1] = Math.max(0, Math.min(255, Math.round(g)));
      d[p + 2] = Math.max(0, Math.min(255, Math.round(b)));
      d[p + 3] = Math.round(ovalMask * ovalMask * (3 - 2 * ovalMask) * 255);
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Elena's 1024x1024 studio DSLR portrait already carries real pores, freckles, and capillary blush;
  // do not stamp synthetic dot freckles, moles, or radial-gradient flush spots over it.

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp 2x (720x1512) multi-view CanvasTextures with the chosen swimsuit,
 * cheer outfit, colorway, choker, jacket, or boots photorealistically rendered onto
 * all 4 orthographic views.
 */
export function buildProjectedOutfitTextures(
  baseViews: TurnaroundBaseViews,
  outfit: OutfitState,
  maxAniso = 4
): ProjectedOutfitTextures {
  const flatOutfit: OutfitState = {
    ...outfit,
    skirt: false,
    pomPoms: false,
  };

  const makeViewTex = (view: FacingView): THREE.CanvasTexture => {
    const rendered = renderOutfitOnView(baseViews[view], view, flatOutfit, baseViews.persona);
    dilateEdgeColors(rendered, 14);

    const src = document.createElement('canvas');
    src.width = rendered.width;
    src.height = rendered.height;
    src.getContext('2d')!.putImageData(rendered, 0, 0);

    const dst = document.createElement('canvas');
    dst.width = rendered.width * 2;
    dst.height = rendered.height * 2;
    const dCtx = dst.getContext('2d')!;
    dCtx.imageSmoothingEnabled = true;
    dCtx.imageSmoothingQuality = 'high';
    dCtx.drawImage(src, 0, 0, dst.width, dst.height);

    const alphaSnap = dCtx.getImageData(0, 0, dst.width, dst.height);
    applySkinFrecklesAndHairStreaks(dst, view, baseViews.persona);
    const outImg = dCtx.getImageData(0, 0, dst.width, dst.height);
    const { width: sw, height: sh, data: sd } = outImg;
    const copy = new Uint8ClampedArray(sd);
    const amount = baseViews.persona === 'real' ? 0.08 : 0.28;

    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const idx = (y * sw + x) * 4;
        const a = alphaSnap.data[idx + 3];
        if (a < 220) {
          sd[idx + 3] = a;
          continue;
        }
        const iL = idx - 4;
        const iR = idx + 4;
        const iU = idx - sw * 4;
        const iD = idx + sw * 4;
        if (
          alphaSnap.data[iL + 3] < 200 ||
          alphaSnap.data[iR + 3] < 200 ||
          alphaSnap.data[iU + 3] < 200 ||
          alphaSnap.data[iD + 3] < 200
        ) {
          sd[idx + 3] = a;
          continue;
        }
        for (let c = 0; c < 3; c++) {
          const center = copy[idx + c];
          const avg = (copy[iL + c] + copy[iR + c] + copy[iU + c] + copy[iD + c]) * 0.25;
          const sharpened = center + (center - avg) * amount;
          sd[idx + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
        }
        sd[idx + 3] = a;
      }
    }
    for (let y = 0; y < sh; y++) {
      sd[(y * sw) * 4 + 3] = alphaSnap.data[(y * sw) * 4 + 3];
      sd[(y * sw + sw - 1) * 4 + 3] = alphaSnap.data[(y * sw + sw - 1) * 4 + 3];
    }
    for (let x = 0; x < sw; x++) {
      sd[x * 4 + 3] = alphaSnap.data[x * 4 + 3];
      sd[((sh - 1) * sw + x) * 4 + 3] = alphaSnap.data[((sh - 1) * sw + x) * 4 + 3];
    }
    dCtx.putImageData(outImg, 0, 0);

    const tex = new THREE.CanvasTexture(dst);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = Math.min(maxAniso, 8);
    tex.needsUpdate = true;
    return tex;
  };

  const front = makeViewTex('front');
  const left = makeViewTex('left');
  const right = makeViewTex('right');
  const back = makeViewTex('back');

  return {
    front,
    left,
    right,
    back,
    dispose: () => {
      front.dispose();
      left.dispose();
      right.dispose();
      back.dispose();
    },
  };
}

function dilateEdgeColors(img: ImageData, passes = 5): void {
  const { width, height, data } = img;
  const total = width * height;
  const alphaMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    alphaMask[i] = data[i * 4 + 3] > 28 ? 1 : 0;
  }

  const nextMask = new Uint8Array(total);
  const nextRgb = new Uint8ClampedArray(data);

  for (let pass = 0; pass < passes; pass++) {
    nextMask.set(alphaMask);
    nextRgb.set(data);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        if (alphaMask[idx]) continue;
        let rS = 0;
        let gS = 0;
        let bS = 0;
        let cnt = 0;
        for (let oy = -1; oy <= 1; oy++) {
          const ny = y + oy;
          if (ny < 0 || ny >= height) continue;
          for (let ox = -1; ox <= 1; ox++) {
            const nx = x + ox;
            if (nx < 0 || nx >= width) continue;
            const nIdx = ny * width + nx;
            if (alphaMask[nIdx]) {
              const np = nIdx * 4;
              rS += data[np];
              gS += data[np + 1];
              bS += data[np + 2];
              cnt++;
            }
          }
        }
        if (cnt > 0) {
          const p = idx * 4;
          nextRgb[p] = Math.round(rS / cnt);
          nextRgb[p + 1] = Math.round(gS / cnt);
          nextRgb[p + 2] = Math.round(bS / cnt);
          nextMask[idx] = 1;
        }
      }
    }
    alphaMask.set(nextMask);
    data.set(nextRgb);
  }
}

/**
 * Generates a silky, feathered individual-strand hair texture
 * calibrated to either natural chestnut/espresso brunette ('real')
 * or raven + amethyst strands ('azazel').
 */
export function createHairStrandTexture(
  maxAniso = 4,
  persona: PersonaId = 'azazel'
): THREE.CanvasTexture {
  const w = 384;
  const h = 768;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const isReal = persona === 'real';
  let seed = 9187;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Dense dark root base across top 36% so hairline & parting show rich dark brown-black depth (no pale scalp)
  const rootGrad = ctx.createLinearGradient(0, 0, 0, h * 0.36);
  if (isReal) {
    rootGrad.addColorStop(0.0, 'rgba(12, 8, 6, 1.0)');
    rootGrad.addColorStop(0.62, 'rgba(18, 12, 9, 0.94)');
    rootGrad.addColorStop(1.0, 'rgba(20, 14, 10, 0.0)');
  } else {
    rootGrad.addColorStop(0.0, 'rgba(9, 5, 16, 1.0)');
    rootGrad.addColorStop(0.62, 'rgba(14, 8, 24, 0.92)');
    rootGrad.addColorStop(1.0, 'rgba(16, 9, 28, 0.0)');
  }
  ctx.fillStyle = rootGrad;
  ctx.fillRect(w * 0.03, 0, w * 0.94, h * 0.36);

  // Solid opaque dark core behind upper/mid strands so alphaTest cutout cards never look see-through
  const bodyCore = ctx.createLinearGradient(0, 0, 0, h * 0.88);
  if (isReal) {
    bodyCore.addColorStop(0.0, 'rgba(16, 11, 8, 1.0)');
    bodyCore.addColorStop(0.68, 'rgba(26, 18, 13, 0.95)');
    bodyCore.addColorStop(1.0, 'rgba(22, 15, 11, 0.0)');
  } else {
    bodyCore.addColorStop(0.0, 'rgba(10, 6, 18, 1.0)');
    bodyCore.addColorStop(0.68, 'rgba(18, 10, 28, 0.94)');
    bodyCore.addColorStop(1.0, 'rgba(16, 9, 26, 0.0)');
  }
  ctx.fillStyle = bodyCore;
  ctx.fillRect(w * 0.08, 0, w * 0.84, h * 0.88);

  // 640 crisp dark brown-black individual strands with restrained warm highlights
  const strandCount = 640;
  for (let i = 0; i < strandCount; i++) {
    const isFlyaway = i > 580;
    const startX = isFlyaway
      ? w * (0.04 + rng() * 0.92)
      : w * (0.07 + rng() * 0.86);
    const waveAmp = isFlyaway ? 8 + rng() * 16 : 3 + rng() * 11;
    const waveFreq = 1.4 + rng() * 1.9;
    const phase = rng() * Math.PI * 2;
    const tipY = isFlyaway ? h * (0.58 + rng() * 0.42) : h * (0.76 + rng() * 0.24);
    const endDrift =
      (startX - w * 0.5) * (isFlyaway ? 0.18 : -0.22) + (rng() - 0.5) * (isFlyaway ? 34 : 24);
    const isHighlight = rng() < 0.20;
    const isSpecular = !isHighlight && rng() < 0.14;

    const grad = ctx.createLinearGradient(startX, 0, startX + endDrift, tipY);
    if (isReal) {
      if (isHighlight) {
        grad.addColorStop(0.0, 'rgba(18, 12, 9, 1.0)');
        grad.addColorStop(0.28, 'rgba(54, 36, 25, 0.98)');
        grad.addColorStop(0.68, 'rgba(76, 52, 36, 0.94)');
        grad.addColorStop(1.0, 'rgba(48, 32, 22, 0.0)');
      } else if (isSpecular) {
        grad.addColorStop(0.0, 'rgba(16, 10, 8, 1.0)');
        grad.addColorStop(0.45, 'rgba(84, 58, 40, 0.90)');
        grad.addColorStop(1.0, 'rgba(40, 26, 18, 0.0)');
      } else {
        grad.addColorStop(0.0, 'rgba(10, 7, 6, 1.0)');
        grad.addColorStop(0.38, 'rgba(20, 14, 11, 1.0)');
        grad.addColorStop(0.82, 'rgba(28, 19, 14, 0.96)');
        grad.addColorStop(1.0, 'rgba(22, 15, 11, 0.0)');
      }
    } else if (isHighlight) {
      const bright = rng() < 0.45;
      grad.addColorStop(0.0, 'rgba(14, 8, 24, 1.0)');
      grad.addColorStop(0.25, bright ? 'rgba(139, 92, 246, 0.96)' : 'rgba(91, 33, 182, 0.96)');
      grad.addColorStop(0.60, bright ? 'rgba(192, 132, 252, 0.95)' : 'rgba(124, 58, 237, 0.94)');
      grad.addColorStop(1.0, 'rgba(109, 40, 217, 0.0)');
    } else if (isSpecular) {
      grad.addColorStop(0.0, 'rgba(14, 8, 24, 1.0)');
      grad.addColorStop(0.45, 'rgba(84, 60, 112, 0.88)');
      grad.addColorStop(1.0, 'rgba(24, 14, 38, 0.0)');
    } else {
      grad.addColorStop(0.0, 'rgba(8, 5, 14, 1.0)');
      grad.addColorStop(0.72, 'rgba(16, 9, 26, 0.98)');
      grad.addColorStop(1.0, 'rgba(16, 9, 26, 0.0)');
    }

    ctx.strokeStyle = grad;
    ctx.lineWidth = isFlyaway
      ? 0.9 + rng() * 1.1
      : isHighlight
      ? 1.6 + rng() * 2.4
      : 1.8 + rng() * 3.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = 22;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const y = tipY * t;
      const x =
        startX +
        endDrift * t * t +
        Math.sin(t * Math.PI * waveFreq + phase) * waveAmp * t;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'destination-in';
  const hMask = ctx.createLinearGradient(0, 0, w, 0);
  hMask.addColorStop(0.0, 'rgba(255,255,255,0)');
  hMask.addColorStop(0.04, 'rgba(255,255,255,1)');
  hMask.addColorStop(0.96, 'rgba(255,255,255,1)');
  hMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hMask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}
