import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { SOURCE_SHEET_URL, extractFirstPortraitData, processPortraitPixels } from '../utils/chromaKey';
import { TURNAROUND_SHEET_URL } from '../utils/turnaround';
import { AZAZEL_PORTRAIT_03_RECT } from '../utils/identityLock';

interface ReferenceSheetModalProps {
  open: boolean;
  onClose: () => void;
}

export function ReferenceSheetModal({ open, onClose }: ReferenceSheetModalProps) {
  const [tab, setTab] = useState<'form' | 'portrait3' | 'portrait'>('form');
  const [portraitDataUrl, setPortraitDataUrl] = useState<string | null>(null);
  const [portrait3DataUrl, setPortrait3DataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open || (portraitDataUrl && portrait3DataUrl)) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const keyCfg = {
        enabled: true,
        sensitivity: 0.34,
        feather: 0.14,
        despill: 0.86,
        edgeTrim: 0.45,
        matteTolerance: 36,
        matteEdgeSoftness: 10,
        shadowCutoff: 0.55,
      };
      const gradeCfg = {
        contrast: 1.04,
        violetBoost: 0.25,
        monochromeNoir: false,
        rimGlow: 0.2,
      };
      try {
        if (!portraitDataUrl) {
          const { rawImageData } = extractFirstPortraitData(img);
          const keyed = processPortraitPixels(rawImageData, keyCfg, gradeCfg);
          const c = document.createElement('canvas');
          c.width = keyed.width;
          c.height = keyed.height;
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.putImageData(keyed, 0, 0);
            setPortraitDataUrl(c.toDataURL('image/png'));
          }
        }
        if (!portrait3DataUrl) {
          const c3 = document.createElement('canvas');
          c3.width = AZAZEL_PORTRAIT_03_RECT.sw;
          c3.height = AZAZEL_PORTRAIT_03_RECT.sh;
          const ctx3 = c3.getContext('2d', { willReadFrequently: true });
          if (ctx3) {
            ctx3.drawImage(
              img,
              AZAZEL_PORTRAIT_03_RECT.sx,
              AZAZEL_PORTRAIT_03_RECT.sy,
              AZAZEL_PORTRAIT_03_RECT.sw,
              AZAZEL_PORTRAIT_03_RECT.sh,
              0,
              0,
              c3.width,
              c3.height
            );
            const keyed3 = processPortraitPixels(ctx3.getImageData(0, 0, c3.width, c3.height), keyCfg, gradeCfg);
            ctx3.putImageData(keyed3, 0, 0);
            setPortrait3DataUrl(c3.toDataURL('image/png'));
          }
        }
      } catch {
        // leave fallback empty
      }
    };
    img.src = SOURCE_SHEET_URL;
  }, [open, portraitDataUrl, portrait3DataUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Azazel 21 character sheets"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-xl border border-white/15 bg-[#120F1A] p-5 sm:p-6 text-[#F4F2F8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight">
              Azazel 21 — Reference Forms
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Active 3D sanctuary textures &amp; straight-on identity lock crop extracted from both sheets
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#0B0910] p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setTab('form')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'form' ? 'bg-[#261E38] text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Entire Form
              </button>
              <button
                type="button"
                onClick={() => setTab('portrait3')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'portrait3' ? 'bg-[#261E38] text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Portrait 03 (Lock)
              </button>
              <button
                type="button"
                onClick={() => setTab('portrait')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'portrait' ? 'bg-[#261E38] text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Portrait 01
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close reference sheet modal"
              className="rounded-lg border border-white/12 p-2 text-zinc-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {tab === 'form' ? (
          <div className="mt-5 space-y-3">
            <div className="overflow-hidden rounded-lg border border-white/10 bg-[#D6D6D6]">
              <img
                src={TURNAROUND_SHEET_URL}
                alt="Azazel 21 full-body four-view orthographic turnaround sheet"
                referrerPolicy="no-referrer"
                className="block w-full h-auto"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span>Front · Left Profile · Right Profile (sleeve) · Back</span>
              <span className="font-mono tabular-nums">1344 × 756 px · 4 keyed 3D angles</span>
            </div>
          </div>
        ) : tab === 'portrait3' ? (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
            <div className="aspect-square overflow-hidden rounded-lg border border-white/10 alpha-checkerboard flex items-center justify-center">
              {portrait3DataUrl ? (
                <img
                  src={portrait3DataUrl}
                  alt="Azazel 21 Portrait 03 straight-on identity lock cutout"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-zinc-400">Extracting Portrait 03…</span>
              )}
            </div>
            <div className="space-y-3 text-sm text-zinc-300">
              <p className="font-display text-2xl font-semibold text-white">Portrait 03 — Identity Lock</p>
              <p className="text-xs leading-relaxed text-zinc-400">
                Dead straight-on eye-level panel (eyes aligned within 0.2 px) used for Azazel 21&apos;s live 3D head projection and perceptual cosine-similarity identity gate.
              </p>
              <div className="pt-2 border-t border-white/10 text-xs font-mono tabular-nums text-zinc-400 space-y-1">
                <div>Crop Origin: x 90 px · y 1395 px</div>
                <div>Native Size: 810 × 810 px</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
            <div className="aspect-square overflow-hidden rounded-lg border border-white/10 alpha-checkerboard flex items-center justify-center">
              {portraitDataUrl ? (
                <img
                  src={portraitDataUrl}
                  alt="Azazel 21 Portrait 01 chroma-keyed cutout"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-zinc-400">Extracting Portrait 01…</span>
              )}
            </div>
            <div className="space-y-3 text-sm text-zinc-300">
              <p className="font-display text-2xl font-semibold text-white">Portrait 01 Cutout</p>
              <p className="text-xs leading-relaxed text-zinc-400">
                Extracted from the top-left panel of the original Azazel 21 sheet (+9.9° tilt) with calibrated YCbCr green-screen keying (#44B447) and green-spill suppression.
              </p>
              <div className="pt-2 border-t border-white/10 text-xs font-mono tabular-nums text-zinc-400 space-y-1">
                <div>Crop Origin: x 90 px · y 285 px</div>
                <div>Native Size: 810 × 810 px</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
