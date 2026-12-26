import { FacingView, OutfitFabricId, OutfitPreset, OutfitState, PersonaId, SwimsuitId } from '../types/world';

export interface FabricPalette {
  id: OutfitFabricId;
  label: string;
  swatch: string;
  tint: [number, number, number]; // normalized target RGB multiplier for mid-tone charcoal
  contrastBoost: number;
  brightnessOffset: number;
  baseHex: string;
  hiHex: string;
  shadowHex: string;
  trimHex: string;
}

export const SWIMSUIT_OPTIONS: Array<{ id: SwimsuitId; label: string; note: string }> = [
  { id: 'none', label: 'Active Base', note: 'Fitted sports bra & shorts' },
  { id: 'classic-one-piece', label: 'One-Piece', note: 'Sleek scoop-neck athletic swim contour' },
  { id: 'halter-two-piece', label: 'Halter Set', note: 'Two-piece halter top & side-tie bottoms' },
  { id: 'retro-high-waist', label: 'High-Waist', note: 'Vintage sweetheart top & high-rise cut' },
  { id: 'cutout-monokini', label: 'Monokini', note: 'Editorial waist-bridge one-piece silhouette' },
  { id: 'sport-rashguard', label: 'Rashguard', note: 'Short-sleeve zip surf top & swim shorts' },
  { id: 'swim-dress', label: 'Swim Dress', note: 'Pleated A-line skirted swim silhouette' },
  { id: 'long-sleeve-surf', label: 'Surf Suit', note: 'Full-sleeve zip bodysuit with seam piping' },
];

export const CHEER_OPTIONS: Array<{ id: SwimsuitId; label: string; note: string }> = [
  { id: 'cheer-shell-pleat', label: 'Cheer Classic', note: 'Varsity chevron shell top & pleated cheer skirt' },
  { id: 'cheer-crop-pleat', label: 'Cheer Crop', note: 'Cropped team shell & high-pleat varsity skirt' },
  { id: 'cheer-warm-up', label: 'Cheer Warm-Up', note: 'Fitted varsity sleeve top & striped cheer skirt' },
];

export const FABRIC_PALETTES: FabricPalette[] = [
  {
    id: 'charcoal',
    label: 'Original',
    swatch: '#4B4C52',
    tint: [1, 1, 1],
    contrastBoost: 1,
    brightnessOffset: 0,
    baseHex: '#42434C',
    hiHex: '#696A76',
    shadowHex: '#23232A',
    trimHex: 'rgba(216, 180, 254, 0.48)',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    swatch: '#1B1922',
    tint: [0.46, 0.44, 0.54],
    contrastBoost: 1.18,
    brightnessOffset: -0.05,
    baseHex: '#191722',
    hiHex: '#353145',
    shadowHex: '#0C0A11',
    trimHex: 'rgba(192, 132, 252, 0.55)',
  },
  {
    id: 'amethyst',
    label: 'Amethyst',
    swatch: '#6B21A8',
    tint: [1.32, 0.56, 1.68],
    contrastBoost: 1.1,
    brightnessOffset: 0.02,
    baseHex: '#622096',
    hiHex: '#9A54D4',
    shadowHex: '#310C52',
    trimHex: 'rgba(243, 232, 255, 0.65)',
  },
  {
    id: 'crimson',
    label: 'Crimson',
    swatch: '#881337',
    tint: [1.68, 0.42, 0.58],
    contrastBoost: 1.12,
    brightnessOffset: 0.01,
    baseHex: '#7D1736',
    hiHex: '#B8395F',
    shadowHex: '#3F081A',
    trimHex: 'rgba(255, 228, 230, 0.58)',
  },
  {
    id: 'teal',
    label: 'Ocean Teal',
    swatch: '#155E75',
    tint: [0.48, 1.25, 1.56],
    contrastBoost: 1.1,
    brightnessOffset: 0.02,
    baseHex: '#165F76',
    hiHex: '#3899B4',
    shadowHex: '#0B303D',
    trimHex: 'rgba(207, 250, 254, 0.6)',
  },
  {
    id: 'coral',
    label: 'Sunset Coral',
    swatch: '#B84A62',
    tint: [1.85, 0.88, 1.02],
    contrastBoost: 1.05,
    brightnessOffset: 0.04,
    baseHex: '#B44B62',
    hiHex: '#DE7F94',
    shadowHex: '#692234',
    trimHex: 'rgba(255, 241, 242, 0.62)',
  },
  {
    id: 'ivory',
    label: 'Moon Ivory',
    swatch: '#D8D3DC',
    tint: [2.45, 2.38, 2.48],
    contrastBoost: 0.92,
    brightnessOffset: 0.08,
    baseHex: '#D1CCD8',
    hiHex: '#F3EFF8',
    shadowHex: '#8E8899',
    trimHex: 'rgba(126, 34, 206, 0.45)',
  },
  {
    id: 'sage',
    label: 'Night Moss',
    swatch: '#365347',
    tint: [0.72, 1.16, 0.92],
    contrastBoost: 1.08,
    brightnessOffset: 0.0,
    baseHex: '#315244',
    hiHex: '#598471',
    shadowHex: '#182A22',
    trimHex: 'rgba(220, 252, 231, 0.5)',
  },
];

export const OUTFIT_PRESETS: OutfitPreset[] = [
  {
    id: 'natural',
    label: 'Natural Form',
    outfit: { fabric: 'charcoal', swimsuit: 'none', choker: false, jacket: false, skirt: false, boots: false, pomPoms: false },
  },
  {
    id: 'moon-onepiece',
    label: 'Moon One-Piece',
    outfit: { fabric: 'amethyst', swimsuit: 'classic-one-piece', choker: true, jacket: false, skirt: false, boots: false, pomPoms: false },
  },
  {
    id: 'ocean-halter',
    label: 'Ocean Halter',
    outfit: { fabric: 'teal', swimsuit: 'halter-two-piece', choker: false, jacket: false, skirt: true, boots: false, pomPoms: false },
  },
  {
    id: 'cheer-squad',
    label: 'Cheer Captain',
    outfit: { fabric: 'amethyst', swimsuit: 'cheer-shell-pleat', choker: false, jacket: false, skirt: false, boots: false, pomPoms: true },
  },
  {
    id: 'surf-pro',
    label: 'Surf Suit',
    outfit: { fabric: 'obsidian', swimsuit: 'long-sleeve-surf', choker: false, jacket: false, skirt: false, boots: false, pomPoms: false },
  },
];

/**
 * Computes average warm skin tone sampled cleanly from Azazel's visible upper thighs
 * so higher-cut swim silhouettes blend naturally over her athletic shorts zone.
 */
function sampleSkinTone(data: Uint8ClampedArray, width: number, view: FacingView): [number, number, number] {
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  const minX = view === 'left' || view === 'right' ? 140 : 128;
  const maxX = view === 'left' || view === 'right' ? 216 : 232;
  for (let y = 448; y <= 496; y += 2) {
    for (let x = minX; x <= maxX; x += 2) {
      const idx = (y * width + x) * 4;
      if (data[idx + 3] < 200) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (r > g + 12 && g > b + 6 && r > 125) {
        rSum += r;
        gSum += g;
        bSum += b;
        count++;
      }
    }
  }
  if (count < 8) return [198, 146, 126];
  return [Math.round(rSum / count), Math.round(gSum / count), Math.round(bSum / count)];
}

/**
 * Applies fabric recoloring (preserving photographic folds & highlights),
 * renders any selected swimsuit silhouette cleanly across all 4 orthographic views,
 * and layers removable accessories (sarong wrap skirt, jacket, choker, boots).
 */
export function renderOutfitOnView(
  baseKeyed: ImageData,
  view: FacingView,
  outfit: OutfitState,
  persona: PersonaId = 'azazel'
): ImageData {
  const { width, height, data } = baseKeyed;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  const isReal = persona === 'real';
  const palette = FABRIC_PALETTES.find((p) => p.id === outfit.fabric) ?? FABRIC_PALETTES[0];
  const recolored = new Uint8ClampedArray(data);
  const [skinR, skinG, skinB] = sampleSkinTone(data, width, view);

  // Determine whether this swimsuit uses higher-cut bottoms revealing upper thighs smoothly
  const exposesLowerShorts =
    outfit.swimsuit === 'classic-one-piece' ||
    outfit.swimsuit === 'halter-two-piece' ||
    outfit.swimsuit === 'retro-high-waist' ||
    outfit.swimsuit === 'cutout-monokini' ||
    outfit.swimsuit === 'swim-dress' ||
    outfit.swimsuit === 'cheer-shell-pleat' ||
    outfit.swimsuit === 'cheer-crop-pleat' ||
    outfit.swimsuit === 'cheer-warm-up';

  // 1. Recolor existing athletic top/shorts (preserving skin, hair & tattoo)
  for (let y = 144; y <= 442; y++) {
    const minX = view === 'front' || view === 'back' ? (isReal ? 112 : 116) : 112;
    const maxX = view === 'front' || view === 'back' ? (isReal ? 248 : 244) : 244;

    for (let x = minX; x <= maxX; x++) {
      const idx = (y * width + x) * 4;
      const a = data[idx + 3];
      if (a < 25) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const sat = maxC - minC;
      const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const isClothZone = (y >= 148 && y <= 296) || (y >= 310 && y <= 438);
      const isClothPixel =
        isClothZone && sat <= (isReal ? 24 : 16) && luma >= 0.12 && luma <= 0.52 && r - b <= 14;

      if (!isClothPixel) continue;

      // Gently restore natural thigh skin shading underneath shorter swimsuit cuts
      if (exposesLowerShorts && y >= 362 && y <= 438) {
        const shade = Math.max(0.76, Math.min(1.12, luma / 0.26));
        const centerX = isReal ? 180 : view === 'left' ? 172 : view === 'right' ? 184 : 180;
        const distFactor = Math.abs(x - centerX) / 56;
        const edgeShade = 1 - Math.min(0.2, distFactor * distFactor * 0.14);
        recolored[idx] = Math.min(255, Math.round(skinR * (0.86 + shade * 0.18) * edgeShade));
        recolored[idx + 1] = Math.min(255, Math.round(skinG * (0.86 + shade * 0.18) * edgeShade));
        recolored[idx + 2] = Math.min(255, Math.round(skinB * (0.86 + shade * 0.18) * edgeShade));
        continue;
      }

      if (outfit.fabric !== 'charcoal') {
        const [tr, tg, tb] = palette.tint;
        const baseLuma = Math.max(
          0,
          Math.min(1, (luma - 0.28) * palette.contrastBoost + 0.28 + palette.brightnessOffset)
        );
        recolored[idx] = Math.max(0, Math.min(255, Math.round(baseLuma * 255 * tr)));
        recolored[idx + 1] = Math.max(0, Math.min(255, Math.round(baseLuma * 255 * tg)));
        recolored[idx + 2] = Math.max(0, Math.min(255, Math.round(baseLuma * 255 * tb)));
      }
    }
  }

  ctx.putImageData(new ImageData(recolored, width, height), 0, 0);

  // Clip helper so garments hug her exact body alpha seamlessly
  const drawLayerWithinBody = (drawFn: (lctx: CanvasRenderingContext2D) => void, allowOutside = false) => {
    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = height;
    const lctx = layer.getContext('2d')!;
    drawFn(lctx);

    if (!allowOutside) {
      lctx.globalCompositeOperation = 'destination-in';
      lctx.drawImage(canvas, 0, 0);
    }
    ctx.drawImage(layer, 0, 0);
  };

  // Gradient helper giving sleek wet-satin lycra swimwear dimension
  const swimGrad = (lctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
    const g = lctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, palette.shadowHex);
    g.addColorStop(0.32, palette.baseHex);
    g.addColorStop(0.52, palette.hiHex);
    g.addColorStop(0.74, palette.baseHex);
    g.addColorStop(1, palette.shadowHex);
    return g;
  };

  // 2. Render Tailored Swimsuit Silhouettes (8 Styles, All 4 Views)
  if (outfit.swimsuit !== 'none') {
    const cx = isReal ? 180 : view === 'left' ? 172 : view === 'right' ? 184 : 180;
    const isSide = view === 'left' || view === 'right';
    const torsoHalf = isSide ? 39 : 54;

    drawLayerWithinBody((lctx) => {
      const style = outfit.swimsuit;

      if (style === 'classic-one-piece') {
        // Sleek scoop-neck athletic one-piece swimsuit
        lctx.fillStyle = swimGrad(lctx, cx - torsoHalf, 152, cx + torsoHalf, 405);
        lctx.beginPath();
        if (!isSide) {
          // Straps curving smoothly over collarbones
          lctx.moveTo(cx - 38, 152);
          lctx.quadraticCurveTo(cx, view === 'front' ? 210 : 228, cx + 38, 152);
          lctx.lineTo(cx + 46, 152);
          lctx.quadraticCurveTo(cx + 48, 224, cx + 44, 290);
          lctx.quadraticCurveTo(cx + 58, 336, cx + 56, 366);
          // High-leg flattering arch
          lctx.quadraticCurveTo(cx + 28, 382, cx + 14, 410);
          lctx.lineTo(cx - 14, 410);
          lctx.quadraticCurveTo(cx - 28, 382, cx - 56, 366);
          lctx.quadraticCurveTo(cx - 58, 336, cx - 44, 290);
          lctx.quadraticCurveTo(cx - 48, 224, cx - 46, 152);
        } else {
          lctx.moveTo(cx - 24, 154);
          lctx.lineTo(cx + 24, 154);
          lctx.quadraticCurveTo(cx + 42, 232, cx + 38, 310);
          lctx.quadraticCurveTo(cx + 46, 354, cx + 34, 388);
          lctx.quadraticCurveTo(cx, 408, cx - 34, 388);
          lctx.quadraticCurveTo(cx - 42, 342, cx - 34, 290);
          lctx.quadraticCurveTo(cx - 38, 212, cx - 24, 154);
        }
        lctx.closePath();
        lctx.fill();

        // Crisp athletic piping & princess seams
        lctx.strokeStyle = palette.trimHex;
        lctx.lineWidth = 1.6;
        if (!isSide) {
          lctx.beginPath();
          lctx.moveTo(cx - 26, 200);
          lctx.quadraticCurveTo(cx - 20, 290, cx - 34, 368);
          lctx.moveTo(cx + 26, 200);
          lctx.quadraticCurveTo(cx + 20, 290, cx + 34, 368);
          lctx.stroke();

          // Satin neckline highlight
          lctx.beginPath();
          lctx.moveTo(cx - 38, 154);
          lctx.quadraticCurveTo(cx, view === 'front' ? 210 : 228, cx + 38, 154);
          lctx.stroke();
        }
      } else if (style === 'halter-two-piece') {
        // Clean full-coverage editorial halter two-piece with subtle silver clasp & side ties
        lctx.fillStyle = swimGrad(lctx, cx - torsoHalf, 165, cx + torsoHalf, 286);

        // Top bodice + halter straps curving neatly to nape
        if (!isSide) {
          lctx.beginPath();
          lctx.moveTo(cx - 48, 210);
          lctx.quadraticCurveTo(cx - 34, 165, cx - 10, 146);
          lctx.lineTo(cx + 10, 146);
          lctx.quadraticCurveTo(cx + 34, 165, cx + 48, 210);
          lctx.lineTo(cx + 46, 272);
          lctx.lineTo(cx - 46, 272);
          lctx.closePath();
          lctx.fill();

          // Subtle center clasp ring (front only)
          if (view === 'front') {
            lctx.strokeStyle = '#E2DCED';
            lctx.lineWidth = 1.6;
            lctx.beginPath();
            lctx.arc(cx, 224, 4.5, 0, Math.PI * 2);
            lctx.stroke();
          }
        } else {
          lctx.fillRect(cx - 36, 174, 72, 98);
        }

        // Clean mid-rise swim bottoms
        lctx.fillStyle = swimGrad(lctx, cx - 58, 326, cx + 58, 408);
        lctx.beginPath();
        if (!isSide) {
          lctx.moveTo(cx - 56, 326);
          lctx.quadraticCurveTo(cx, 336, cx + 56, 326);
          lctx.lineTo(cx + 58, 358);
          lctx.quadraticCurveTo(cx + 28, 378, cx + 14, 408);
          lctx.lineTo(cx - 14, 408);
          lctx.quadraticCurveTo(cx - 28, 378, cx - 58, 358);
        } else {
          lctx.moveTo(cx - 40, 326);
          lctx.lineTo(cx + 42, 326);
          lctx.quadraticCurveTo(cx + 46, 366, cx + 28, 396);
          lctx.quadraticCurveTo(cx, 408, cx - 28, 394);
          lctx.quadraticCurveTo(cx - 42, 362, cx - 40, 326);
        }
        lctx.closePath();
        lctx.fill();

        // Delicate side-tie bows & trim piping
        lctx.strokeStyle = palette.trimHex;
        lctx.lineWidth = 1.4;
        if (!isSide) {
          lctx.beginPath();
          lctx.moveTo(cx - 56, 327);
          lctx.quadraticCurveTo(cx, 337, cx + 56, 327);
          lctx.moveTo(cx - 56, 336);
          lctx.lineTo(cx - 66, 352);
          lctx.moveTo(cx + 56, 336);
          lctx.lineTo(cx + 66, 352);
          lctx.stroke();
        }
      } else if (style === 'retro-high-waist') {
        // Vintage sweetheart bodice + high-waisted belted swim bottom
        lctx.fillStyle = swimGrad(lctx, cx - 52, 174, cx + 52, 268);
        if (!isSide) {
          lctx.beginPath();
          lctx.moveTo(cx - 48, 200);
          lctx.quadraticCurveTo(cx - 24, 172, cx, 198);
          lctx.quadraticCurveTo(cx + 24, 172, cx + 48, 200);
          lctx.lineTo(cx + 44, 266);
          lctx.lineTo(cx - 44, 266);
          lctx.closePath();
          lctx.fill();
        } else {
          lctx.fillRect(cx - 36, 184, 72, 82);
        }

        // High-waisted vintage swim bottoms rising smoothly to natural waist (y=298)
        lctx.fillStyle = swimGrad(lctx, cx - 58, 296, cx + 58, 412);
        lctx.beginPath();
        if (!isSide) {
          lctx.moveTo(cx - 44, 296);
          lctx.lineTo(cx + 44, 296);
          lctx.quadraticCurveTo(cx + 60, 342, cx + 58, 386);
          lctx.quadraticCurveTo(cx + 28, 392, cx + 14, 412);
          lctx.lineTo(cx - 14, 412);
          lctx.quadraticCurveTo(cx - 28, 392, cx - 58, 386);
          lctx.quadraticCurveTo(cx - 60, 342, cx - 44, 296);
        } else {
          lctx.moveTo(cx - 35, 296);
          lctx.lineTo(cx + 35, 296);
          lctx.quadraticCurveTo(cx + 46, 346, cx + 38, 392);
          lctx.quadraticCurveTo(cx, 408, cx - 36, 392);
          lctx.quadraticCurveTo(cx - 42, 344, cx - 35, 296);
        }
        lctx.closePath();
        lctx.fill();

        // Crisp retro waistband trim + twin pearl accents
        lctx.fillStyle = 'rgba(245, 240, 255, 0.25)';
        lctx.fillRect(cx - (isSide ? 36 : 45), 296, isSide ? 72 : 90, 8);
        if (view === 'front') {
          lctx.fillStyle = '#F3EFF8';
          [-14, 14].forEach((ox) => {
            lctx.beginPath();
            lctx.arc(cx + ox, 314, 2.3, 0, Math.PI * 2);
            lctx.fill();
          });
        }
      } else if (style === 'cutout-monokini') {
        // Architectural editorial monokini with hourglass center bridge & waist straps
        lctx.fillStyle = swimGrad(lctx, cx - 56, 156, cx + 56, 408);
        if (!isSide) {
          // Upper bodice
          lctx.beginPath();
          lctx.moveTo(cx - 36, 154);
          lctx.quadraticCurveTo(cx, view === 'front' ? 216 : 230, cx + 36, 154);
          lctx.lineTo(cx + 46, 156);
          lctx.lineTo(cx + 44, 266);
          // Hourglass center bridge down to hip panel
          lctx.quadraticCurveTo(cx + 18, 292, cx + 22, 326);
          lctx.lineTo(cx + 58, 332);
          lctx.lineTo(cx + 58, 366);
          lctx.quadraticCurveTo(cx + 28, 382, cx + 14, 410);
          lctx.lineTo(cx - 14, 410);
          lctx.quadraticCurveTo(cx - 28, 382, cx - 58, 366);
          lctx.lineTo(cx - 58, 332);
          lctx.lineTo(cx - 22, 326);
          lctx.quadraticCurveTo(cx - 18, 292, cx - 44, 266);
          lctx.lineTo(cx - 46, 156);
          lctx.closePath();
          lctx.fill();

          // Luminous side contour waist straps framing cutout
          lctx.strokeStyle = palette.trimHex;
          lctx.lineWidth = 2.0;
          lctx.beginPath();
          lctx.moveTo(cx - 42, 266);
          lctx.quadraticCurveTo(cx - 52, 300, cx - 56, 332);
          lctx.moveTo(cx + 42, 266);
          lctx.quadraticCurveTo(cx + 52, 300, cx + 56, 332);
          lctx.stroke();

          if (view === 'front') {
            lctx.strokeStyle = '#EDE9FE';
            lctx.lineWidth = 1.6;
            lctx.beginPath();
            lctx.arc(cx, 292, 5.2, 0, Math.PI * 2);
            lctx.stroke();
          }
        } else {
          lctx.fillRect(cx - 34, 162, 68, 102);
          lctx.fillRect(cx - 38, 326, 76, 74);
          lctx.strokeStyle = palette.baseHex;
          lctx.lineWidth = 6;
          lctx.beginPath();
          lctx.moveTo(cx, 262);
          lctx.lineTo(cx, 328);
          lctx.stroke();
        }
      } else if (style === 'sport-rashguard') {
        // Fitted athletic short-sleeve zip rashguard + matching swim shorts
        lctx.fillStyle = swimGrad(lctx, cx - 78, 140, cx + 78, 286);
        lctx.beginPath();
        if (!isSide) {
          lctx.moveTo(cx - 24, 138);
          lctx.lineTo(cx + 24, 138);
          lctx.quadraticCurveTo(cx + 62, 150, cx + 76, 186);
          lctx.lineTo(cx + 88, 232);
          lctx.lineTo(cx + 64, 240);
          lctx.lineTo(cx + 46, 198);
          lctx.lineTo(cx + 44, 284);
          lctx.lineTo(cx - 44, 284);
          lctx.lineTo(cx - 46, 198);
          lctx.lineTo(cx - 64, 240);
          lctx.lineTo(cx - 88, 232);
          lctx.lineTo(cx - 76, 186);
          lctx.quadraticCurveTo(cx - 62, 150, cx - 24, 138);
        } else {
          lctx.moveTo(cx - 22, 140);
          lctx.lineTo(cx + 22, 140);
          lctx.quadraticCurveTo(cx + 44, 162, cx + 42, 284);
          lctx.lineTo(cx - 40, 284);
          lctx.quadraticCurveTo(cx - 44, 168, cx - 22, 140);
        }
        lctx.closePath();
        lctx.fill();

        // Subtle racing seam piping & front half-zip pull
        lctx.strokeStyle = palette.trimHex;
        lctx.lineWidth = 1.6;
        if (!isSide) {
          lctx.beginPath();
          lctx.moveTo(cx - 28, 150);
          lctx.lineTo(cx - 38, 282);
          lctx.moveTo(cx + 28, 150);
          lctx.lineTo(cx + 38, 282);
          lctx.stroke();

          if (view === 'front') {
            lctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
            lctx.lineWidth = 1.8;
            lctx.beginPath();
            lctx.moveTo(cx, 140);
            lctx.lineTo(cx, 208);
            lctx.stroke();
          }
        }
      } else if (style === 'swim-dress') {
        // Graceful pleated A-line swim dress flowing past hips
        lctx.fillStyle = swimGrad(lctx, cx - 52, 152, cx + 52, 330);
        lctx.beginPath();
        if (!isSide) {
          lctx.moveTo(cx - 36, 152);
          lctx.quadraticCurveTo(cx, view === 'front' ? 208 : 226, cx + 36, 152);
          lctx.lineTo(cx + 46, 154);
          lctx.lineTo(cx + 44, 300);
          lctx.lineTo(cx - 44, 300);
          lctx.lineTo(cx - 46, 154);
        } else {
          lctx.moveTo(cx - 24, 154);
          lctx.lineTo(cx + 24, 154);
          lctx.lineTo(cx + 38, 300);
          lctx.lineTo(cx - 36, 300);
        }
        lctx.closePath();
        lctx.fill();

        // Flowing pleated A-line skirt hem extending naturally over thighs
        const skirtBot = 468;
        const topW = isSide ? 38 : 45;
        const botW = isSide ? 64 : 84;
        const sg = lctx.createLinearGradient(cx - botW, 300, cx + botW, skirtBot);
        sg.addColorStop(0, palette.shadowHex);
        sg.addColorStop(0.42, palette.baseHex);
        sg.addColorStop(0.6, palette.hiHex);
        sg.addColorStop(1, palette.shadowHex);
        lctx.fillStyle = sg;
        lctx.beginPath();
        lctx.moveTo(cx - topW, 298);
        lctx.lineTo(cx + topW, 298);
        lctx.quadraticCurveTo(cx + botW * 0.92, 386, cx + botW, skirtBot - 10);
        lctx.quadraticCurveTo(cx, skirtBot + 14, cx - botW, skirtBot - 10);
        lctx.quadraticCurveTo(cx - botW * 0.92, 386, cx - topW, 298);
        lctx.closePath();
        lctx.fill();

        // Soft vertical pleat sheen lines & waist sash
        lctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        lctx.lineWidth = 1.5;
        for (let f = -3; f <= 3; f++) {
          lctx.beginPath();
          lctx.moveTo(cx + f * (topW * 0.24), 302);
          lctx.lineTo(cx + f * (botW * 0.25), skirtBot - 4);
          lctx.stroke();
        }
        lctx.fillStyle = palette.shadowHex;
        lctx.fillRect(cx - topW, 292, topW * 2, 10);
        lctx.strokeStyle = palette.trimHex;
        lctx.lineWidth = 1.2;
        lctx.beginPath();
        lctx.moveTo(cx - topW, 302);
        lctx.lineTo(cx + topW, 302);
        lctx.stroke();
      } else if (style === 'long-sleeve-surf') {
        // Full-sleeve sleek zip-front surf bodysuit hugging arms & torso
        const armWristX = isReal ? 96 : 124;
        const armInWristX = isReal ? 72 : 98;
        const armElbowX = isReal ? 58 : 52;
        lctx.fillStyle = swimGrad(lctx, cx - 110, 140, cx + 110, 420);
        lctx.beginPath();
        if (!isSide) {
          lctx.moveTo(cx - 24, 138);
          lctx.lineTo(cx + 24, 138);
          lctx.quadraticCurveTo(cx + 62, 152, cx + 78, 192);
          lctx.lineTo(cx + armWristX, 344);
          lctx.lineTo(cx + armInWristX, 354);
          lctx.lineTo(cx + armElbowX, 224);
          lctx.lineTo(cx + 46, 296);
          lctx.quadraticCurveTo(cx + 60, 350, cx + 58, 412);
          lctx.quadraticCurveTo(cx + 28, 416, cx + 14, 416);
          lctx.lineTo(cx - 14, 416);
          lctx.quadraticCurveTo(cx - 28, 416, cx - 58, 412);
          lctx.quadraticCurveTo(cx - 60, 350, cx - 46, 296);
          lctx.lineTo(cx - armElbowX, 224);
          lctx.lineTo(cx - armInWristX, 354);
          lctx.lineTo(cx - armWristX, 344);
          lctx.lineTo(cx - 78, 192);
          lctx.quadraticCurveTo(cx - 62, 152, cx - 24, 138);
        } else {
          lctx.moveTo(cx - 24, 140);
          lctx.lineTo(cx + 24, 140);
          lctx.quadraticCurveTo(cx + 46, 174, cx + 44, 396);
          lctx.lineTo(cx - 42, 396);
          lctx.quadraticCurveTo(cx - 46, 174, cx - 24, 140);
        }
        lctx.closePath();
        lctx.fill();

        // Luminous surf seam piping + center zipper pull
        lctx.strokeStyle = palette.trimHex;
        lctx.lineWidth = 1.6;
        if (!isSide) {
          lctx.beginPath();
          lctx.moveTo(cx - 28, 148);
          lctx.quadraticCurveTo(cx - 34, 290, cx - 46, 404);
          lctx.moveTo(cx + 28, 148);
          lctx.quadraticCurveTo(cx + 34, 290, cx + 46, 404);
          lctx.stroke();

          if (view === 'front' || view === 'back') {
            lctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
            lctx.lineWidth = 1.6;
            lctx.beginPath();
            lctx.moveTo(cx, 140);
            lctx.lineTo(cx, 272);
            lctx.stroke();
          }
        }
      } else if (
        style === 'cheer-shell-pleat' ||
        style === 'cheer-crop-pleat' ||
        style === 'cheer-warm-up'
      ) {
        const isCrop = style === 'cheer-crop-pleat';
        const isWarmUp = style === 'cheer-warm-up';
        const topBot = isCrop ? 266 : 292;
        const skirtTop = isCrop ? 308 : 296;
        const skirtBot = 434;

        // 1. Varsity Cheer Top / Warm-Up Shell
        lctx.fillStyle = swimGrad(lctx, cx - 56, 148, cx + 56, topBot);
        lctx.beginPath();
        if (!isSide) {
          if (isWarmUp) {
            // Long-sleeve fitted varsity warm-up cheer jacket
            const armWristX = isReal ? 94 : 120;
            const armInWristX = isReal ? 72 : 96;
            lctx.moveTo(cx - 26, 142);
            lctx.lineTo(cx + 26, 142);
            lctx.quadraticCurveTo(cx + 62, 154, cx + 78, 192);
            lctx.lineTo(cx + armWristX, 336);
            lctx.lineTo(cx + armInWristX, 344);
            lctx.lineTo(cx + 50, 218);
            lctx.lineTo(cx + 46, topBot);
            lctx.lineTo(cx - 46, topBot);
            lctx.lineTo(cx - 50, 218);
            lctx.lineTo(cx - armInWristX, 344);
            lctx.lineTo(cx - armWristX, 336);
            lctx.lineTo(cx - 78, 192);
            lctx.quadraticCurveTo(cx - 62, 154, cx - 26, 142);
          } else {
            // Classic sleeveless V-neck athletic cheer shell
            lctx.moveTo(cx - 40, 152);
            lctx.lineTo(cx, view === 'front' ? 186 : 168);
            lctx.lineTo(cx + 40, 152);
            lctx.lineTo(cx + 50, 156);
            lctx.lineTo(cx + 46, topBot);
            lctx.lineTo(cx - 46, topBot);
            lctx.lineTo(cx - 50, 156);
          }
        } else {
          lctx.moveTo(cx - 26, 148);
          lctx.lineTo(cx + 26, 148);
          lctx.quadraticCurveTo(cx + 44, 174, cx + 40, topBot);
          lctx.lineTo(cx - 38, topBot);
          lctx.quadraticCurveTo(cx - 42, 174, cx - 26, 148);
        }
        lctx.closePath();
        lctx.fill();

        // Crisp V-neck / collar varsity stripes & chest chevron
        if (!isSide) {
          // Pearl white bold chevron stripe across torso
          lctx.strokeStyle = 'rgba(248, 245, 255, 0.92)';
          lctx.lineWidth = 7.5;
          lctx.beginPath();
          lctx.moveTo(cx - 46, isCrop ? 218 : 226);
          lctx.lineTo(cx, isCrop ? 250 : 262);
          lctx.lineTo(cx + 46, isCrop ? 218 : 226);
          lctx.stroke();

          // Secondary thinner violet/accent stripe parallel above
          lctx.strokeStyle = palette.trimHex;
          lctx.lineWidth = 3.0;
          lctx.beginPath();
          lctx.moveTo(cx - 47, isCrop ? 205 : 212);
          lctx.lineTo(cx, isCrop ? 236 : 247);
          lctx.lineTo(cx + 47, isCrop ? 205 : 212);
          lctx.stroke();

          if (!isWarmUp) {
            // V-neck collar trim
            lctx.strokeStyle = 'rgba(248, 245, 255, 0.85)';
            lctx.lineWidth = 2.6;
            lctx.beginPath();
            lctx.moveTo(cx - 40, 152);
            lctx.lineTo(cx, view === 'front' ? 186 : 168);
            lctx.lineTo(cx + 40, 152);
            lctx.stroke();
          } else {
            // Center zip seam
            lctx.strokeStyle = 'rgba(248, 245, 255, 0.72)';
            lctx.lineWidth = 1.6;
            lctx.beginPath();
            lctx.moveTo(cx, 144);
            lctx.lineTo(cx, topBot);
            lctx.stroke();
          }

          // Collegiate "A" emblem monogram on front chest
          if (view === 'front' && !isWarmUp) {
            lctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
            lctx.font = 'bold 20px Georgia, serif';
            lctx.textAlign = 'center';
            lctx.fillText('A', cx, isCrop ? 212 : 218);
          }
        } else {
          // Side chevron accent stripe
          lctx.strokeStyle = 'rgba(248, 245, 255, 0.88)';
          lctx.lineWidth = 6;
          lctx.beginPath();
          lctx.moveTo(cx - 38, 224);
          lctx.lineTo(cx + 40, 238);
          lctx.stroke();
        }

        // 2. Flared Knife-Pleat Varsity Cheer Skirt with alternating contrast box pleats
        const sTopW = isSide ? 40 : 48;
        const sBotW = isSide ? 66 : 86;
        const skGrad = lctx.createLinearGradient(cx - sBotW, skirtTop, cx + sBotW, skirtBot);
        skGrad.addColorStop(0, palette.shadowHex);
        skGrad.addColorStop(0.5, palette.baseHex);
        skGrad.addColorStop(1, palette.shadowHex);
        lctx.fillStyle = skGrad;
        lctx.beginPath();
        lctx.moveTo(cx - sTopW, skirtTop);
        lctx.lineTo(cx + sTopW, skirtTop);
        lctx.lineTo(cx + sBotW, skirtBot - 8);
        lctx.quadraticCurveTo(cx, skirtBot + 14, cx - sBotW, skirtBot - 8);
        lctx.closePath();
        lctx.fill();

        // Crisp alternating white box-pleat inserts
        const pleatCount = isSide ? 4 : 6;
        for (let p = 0; p < pleatCount; p++) {
          if (p % 2 !== 0) continue;
          const t0 = p / pleatCount;
          const t1 = (p + 0.55) / pleatCount;
          lctx.fillStyle = 'rgba(248, 245, 255, 0.82)';
          lctx.beginPath();
          lctx.moveTo(cx - sTopW + sTopW * 2 * t0, skirtTop + 14);
          lctx.lineTo(cx - sTopW + sTopW * 2 * t1, skirtTop + 14);
          lctx.lineTo(cx - sBotW + sBotW * 2 * t1, skirtBot - 4);
          lctx.lineTo(cx - sBotW + sBotW * 2 * t0, skirtBot - 4);
          lctx.closePath();
          lctx.fill();
        }

        // Sharp dark pleat shadow creases
        lctx.strokeStyle = 'rgba(12, 8, 20, 0.45)';
        lctx.lineWidth = 1.4;
        for (let p = 1; p < pleatCount; p++) {
          const t = p / pleatCount;
          lctx.beginPath();
          lctx.moveTo(cx - sTopW + sTopW * 2 * t, skirtTop + 10);
          lctx.lineTo(cx - sBotW + sBotW * 2 * t, skirtBot - 2);
          lctx.stroke();
        }

        // Fitted varsity waistband + double hem ribbon stripes
        lctx.fillStyle = palette.shadowHex;
        lctx.fillRect(cx - sTopW - 1, skirtTop - 2, (sTopW + 1) * 2, 12);
        lctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        lctx.lineWidth = 3.2;
        lctx.beginPath();
        lctx.moveTo(cx - sBotW + 2, skirtBot - 16);
        lctx.quadraticCurveTo(cx, skirtBot + 4, cx + sBotW - 2, skirtBot - 16);
        lctx.stroke();
        lctx.strokeStyle = palette.trimHex;
        lctx.lineWidth = 1.8;
        lctx.beginPath();
        lctx.moveTo(cx - sBotW + 2, skirtBot - 23);
        lctx.quadraticCurveTo(cx, skirtBot - 3, cx + sBotW - 2, skirtBot - 23);
        lctx.stroke();
      }
    },
      outfit.swimsuit === 'swim-dress' ||
      outfit.swimsuit === 'cheer-shell-pleat' ||
      outfit.swimsuit === 'cheer-crop-pleat' ||
      outfit.swimsuit === 'cheer-warm-up'
    );
  }

  // 3. Sheer Draped Wrap Skirt / Beach Sarong (can be put on or taken off over any swimsuit)
  if (outfit.skirt) {
    drawLayerWithinBody((lctx) => {
      const topY = 318;
      const botY = 505;
      const cx = view === 'left' ? 172 : view === 'right' ? 184 : 180;
      const halfTop = view === 'left' || view === 'right' ? 46 : 64;
      const halfBot = view === 'left' || view === 'right' ? 68 : 96;

      const grad = lctx.createLinearGradient(0, topY, 0, botY);
      grad.addColorStop(0, 'rgba(26, 20, 38, 0.92)');
      grad.addColorStop(0.55, 'rgba(34, 24, 52, 0.8)');
      grad.addColorStop(1, 'rgba(20, 14, 30, 0.54)');

      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.moveTo(cx - halfTop, topY);
      lctx.quadraticCurveTo(cx, topY + 12, cx + halfTop, topY);
      lctx.lineTo(cx + halfBot, botY - 12);
      if (view === 'front' || view === 'back') {
        lctx.quadraticCurveTo(cx + halfBot * 0.45, botY + 8, cx + 8, botY - 26);
        lctx.quadraticCurveTo(cx - halfBot * 0.45, botY + 12, cx - halfBot, botY - 6);
      } else {
        lctx.quadraticCurveTo(cx, botY + 10, cx - halfBot, botY - 6);
      }
      lctx.closePath();
      lctx.fill();

      lctx.strokeStyle = 'rgba(216, 180, 254, 0.16)';
      lctx.lineWidth = 1.6;
      for (let f = -3; f <= 3; f++) {
        const fxTop = cx + f * (halfTop * 0.24);
        const fxBot = cx + f * (halfBot * 0.26);
        lctx.beginPath();
        lctx.moveTo(fxTop, topY + 8);
        lctx.quadraticCurveTo((fxTop + fxBot) * 0.5, (topY + botY) * 0.5, fxBot, botY - 16);
        lctx.stroke();
      }

      lctx.fillStyle = 'rgba(18, 14, 24, 0.96)';
      lctx.fillRect(cx - halfTop - 2, topY - 2, (halfTop + 2) * 2, 13);
      lctx.strokeStyle = 'rgba(192, 132, 252, 0.42)';
      lctx.lineWidth = 1.2;
      lctx.beginPath();
      lctx.moveTo(cx - halfTop, topY + 11);
      lctx.lineTo(cx + halfTop, topY + 11);
      lctx.stroke();
    }, true);
  }

  // 4. Cropped Obsidian Leather Jacket
  if (outfit.jacket) {
    drawLayerWithinBody((lctx) => {
      if (view === 'front') {
        const drawPanel = (side: -1 | 1) => {
          const innerX = 180 + side * 24;
          const shoulderOuter = 180 + side * 66;
          const sleeveBottomX = 180 + side * 96;
          const g = lctx.createLinearGradient(innerX, 152, sleeveBottomX, 310);
          g.addColorStop(0, '#272330');
          g.addColorStop(0.5, '#191620');
          g.addColorStop(1, '#100E15');
          lctx.fillStyle = g;
          lctx.beginPath();
          lctx.moveTo(180 + side * 20, 148);
          lctx.quadraticCurveTo(shoulderOuter, 154, shoulderOuter + side * 12, 185);
          lctx.lineTo(sleeveBottomX, 294);
          lctx.lineTo(sleeveBottomX - side * 24, 304);
          lctx.lineTo(180 + side * 56, 212);
          lctx.lineTo(180 + side * 44, 272);
          lctx.lineTo(innerX, 274);
          lctx.quadraticCurveTo(innerX - side * 4, 200, 180 + side * 20, 148);
          lctx.closePath();
          lctx.fill();

          lctx.strokeStyle = 'rgba(220, 215, 232, 0.34)';
          lctx.lineWidth = 1.6;
          lctx.beginPath();
          lctx.moveTo(180 + side * 22, 152);
          lctx.lineTo(innerX + side * 2, 272);
          lctx.stroke();

          lctx.strokeStyle = 'rgba(168, 85, 247, 0.25)';
          lctx.lineWidth = 1.1;
          lctx.beginPath();
          lctx.moveTo(shoulderOuter, 160);
          lctx.lineTo(sleeveBottomX - side * 8, 296);
          lctx.stroke();
        };
        drawPanel(-1);
        drawPanel(1);
      } else if (view === 'back') {
        const g = lctx.createLinearGradient(115, 148, 245, 286);
        g.addColorStop(0, '#231F2B');
        g.addColorStop(0.5, '#17141E');
        g.addColorStop(1, '#100D15');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.moveTo(148, 144);
        lctx.lineTo(212, 144);
        lctx.quadraticCurveTo(246, 154, 254, 186);
        lctx.lineTo(278, 292);
        lctx.lineTo(254, 302);
        lctx.lineTo(234, 215);
        lctx.lineTo(232, 272);
        lctx.lineTo(128, 272);
        lctx.lineTo(126, 215);
        lctx.lineTo(106, 302);
        lctx.lineTo(82, 292);
        lctx.lineTo(106, 186);
        lctx.quadraticCurveTo(114, 154, 148, 144);
        lctx.closePath();
        lctx.fill();

        lctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        lctx.lineWidth = 1.3;
        lctx.beginPath();
        lctx.moveTo(180, 148);
        lctx.lineTo(180, 270);
        lctx.moveTo(122, 186);
        lctx.lineTo(238, 186);
        lctx.stroke();
      } else {
        const dir = view === 'right' ? 1 : -1;
        const cx = view === 'right' ? 176 : 182;
        const g = lctx.createLinearGradient(cx - 48, 148, cx + 48, 286);
        g.addColorStop(0, '#25212E');
        g.addColorStop(1, '#120F18');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.moveTo(cx - 28, 146);
        lctx.lineTo(cx + 28, 146);
        lctx.quadraticCurveTo(cx + dir * 48, 165, cx + dir * 44, 274);
        lctx.lineTo(cx - dir * 42, 274);
        lctx.quadraticCurveTo(cx - dir * 48, 182, cx - 28, 146);
        lctx.closePath();
        lctx.fill();

        lctx.strokeStyle = 'rgba(216, 180, 254, 0.22)';
        lctx.lineWidth = 1.4;
        lctx.beginPath();
        lctx.moveTo(cx, 158);
        lctx.lineTo(cx - dir * 4, 272);
        lctx.stroke();
      }
    }, false);
  }

  // 5. Portrait 01 Triquetra Choker & Silver Chain
  if (outfit.choker) {
    drawLayerWithinBody((lctx) => {
      if (view === 'front') {
        lctx.fillStyle = '#15121B';
        lctx.beginPath();
        lctx.roundRect(160, 128, 40, 8, 3);
        lctx.fill();
        lctx.strokeStyle = 'rgba(216, 180, 254, 0.32)';
        lctx.lineWidth = 0.8;
        lctx.stroke();

        lctx.strokeStyle = '#C8C4D4';
        lctx.lineWidth = 1.3;
        lctx.beginPath();
        lctx.arc(180, 137, 3.2, 0, Math.PI * 2);
        lctx.stroke();

        lctx.beginPath();
        lctx.moveTo(164, 136);
        lctx.quadraticCurveTo(180, 166, 196, 136);
        lctx.stroke();

        const glow = lctx.createRadialGradient(180, 156, 1, 180, 156, 10);
        glow.addColorStop(0, 'rgba(192, 132, 252, 0.95)');
        glow.addColorStop(0.45, 'rgba(147, 51, 234, 0.72)');
        glow.addColorStop(1, 'rgba(147, 51, 234, 0)');
        lctx.fillStyle = glow;
        lctx.beginPath();
        lctx.arc(180, 156, 10, 0, Math.PI * 2);
        lctx.fill();

        lctx.strokeStyle = '#E9D5FF';
        lctx.lineWidth = 1.2;
        lctx.beginPath();
        lctx.arc(180, 156, 5.2, 0, Math.PI * 2);
        lctx.stroke();
      } else if (view === 'back') {
        lctx.fillStyle = '#15121B';
        lctx.fillRect(160, 128, 40, 7);
        lctx.fillStyle = '#A1A1AA';
        lctx.fillRect(177, 129, 6, 5);
      } else {
        const x0 = view === 'left' ? 166 : 158;
        const px = view === 'left' ? 164 : 196;
        lctx.fillStyle = '#15121B';
        lctx.fillRect(x0, 128, 36, 7);
        lctx.strokeStyle = '#C8C4D4';
        lctx.lineWidth = 1.1;
        lctx.beginPath();
        lctx.moveTo(x0 + (view === 'left' ? 4 : 32), 135);
        lctx.lineTo(px, 154);
        lctx.stroke();

        lctx.fillStyle = '#C084FC';
        lctx.beginPath();
        lctx.arc(px, 155, 3.8, 0, Math.PI * 2);
        lctx.fill();
      }
    }, false);
  }

  // 6. Laced Obsidian Ankle Boots
  if (outfit.boots) {
    drawLayerWithinBody((lctx) => {
      const drawBoot = (bx: number, bw: number, yTop: number, yBot: number) => {
        const g = lctx.createLinearGradient(bx, yTop, bx, yBot);
        g.addColorStop(0, '#26222E');
        g.addColorStop(0.7, '#141219');
        g.addColorStop(1, '#09080D');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.roundRect(bx - bw / 2, yTop, bw, yBot - yTop, 5);
        lctx.fill();

        lctx.strokeStyle = 'rgba(216, 180, 254, 0.36)';
        lctx.lineWidth = 1.1;
        for (let ly = yTop + 12; ly < yBot - 18; ly += 9) {
          lctx.beginPath();
          lctx.moveTo(bx - bw * 0.18, ly);
          lctx.lineTo(bx + bw * 0.18, ly);
          lctx.stroke();
        }
        lctx.fillStyle = '#070609';
        lctx.fillRect(bx - bw / 2 - 2, yBot - 7, bw + 4, 7);
      };

      if (view === 'front' || view === 'back') {
        drawBoot(isReal ? 148 : 140, 42, 636, 736);
        drawBoot(isReal ? 212 : 220, 42, 636, 736);
      } else if (view === 'left') {
        drawBoot(isReal ? 180 : 172, 92, 636, 736);
      } else {
        drawBoot(isReal ? 180 : 184, 92, 636, 736);
      }
    }, false);
  }

  // 7. Shimmering Metallic Cheer Pom-Poms (held cleanly at her fingertips)
  if (outfit.pomPoms) {
    drawLayerWithinBody((lctx) => {
      const drawPom = (px: number, py: number, radius: number) => {
        // Soft metallic halo behind streamers
        const glow = lctx.createRadialGradient(px, py, 2, px, py, radius * 1.15);
        glow.addColorStop(0, palette.hiHex);
        glow.addColorStop(0.55, palette.baseHex);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = glow;
        lctx.beginPath();
        lctx.arc(px, py, radius * 1.15, 0, Math.PI * 2);
        lctx.fill();

        // Layered fanned foil ribbons matching team color + crisp silver/pearl strands
        const strands = 46;
        for (let i = 0; i < strands; i++) {
          const ang = (i / strands) * Math.PI * 2 + (i % 3) * 0.11;
          const len = radius * (0.72 + ((i * 37) % 10) * 0.036);
          const x1 = px + Math.cos(ang) * len;
          const y1 = py + Math.sin(ang) * len;
          const cxCtrl = px + Math.cos(ang + 0.18) * (len * 0.58);
          const cyCtrl = py + Math.sin(ang + 0.18) * (len * 0.58);
          lctx.strokeStyle =
            i % 3 === 0
              ? 'rgba(255, 255, 255, 0.92)'
              : i % 2 === 0
              ? palette.hiHex
              : palette.baseHex;
          lctx.lineWidth = i % 3 === 0 ? 1.8 : 2.8;
          lctx.lineCap = 'round';
          lctx.beginPath();
          lctx.moveTo(px, py);
          lctx.quadraticCurveTo(cxCtrl, cyCtrl, x1, y1);
          lctx.stroke();
        }
      };

      if (view === 'front' || view === 'back') {
        drawPom(isReal ? 86 : 46, isReal ? 395 : 368, 34);
        drawPom(isReal ? 274 : 314, isReal ? 395 : 368, 34);
      } else if (view === 'left') {
        drawPom(isReal ? 178 : 166, isReal ? 395 : 372, 34);
      } else {
        drawPom(isReal ? 182 : 194, isReal ? 395 : 372, 34);
      }
    }, true);
  }

  return ctx.getImageData(0, 0, width, height);
}
