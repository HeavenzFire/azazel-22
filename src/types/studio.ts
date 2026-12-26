export type AssetMode = 'turnaround' | 'portrait';

export type TurnaroundViewId = 'all' | 'front' | 'right' | 'back' | 'left';

export type BackdropId =
  | 'obsidian'
  | 'amethyst-dusk'
  | 'cathedral'
  | 'silver-studio'
  | 'transparent'
  | 'original'
  | 'custom';

export type FrameAspect = '1:1' | '3:4' | '16:9' | 'circle' | 'auto';

export type FocusPresetId =
  | 'full'
  | 'eyes'
  | 'amulet'
  | 'tattoo'
  | 'full-body'
  | 'head-detail'
  | 'sleeve-detail'
  | 'stance';

export interface KeyingSettings {
  enabled: boolean;
  // Portrait 01 green-screen YCbCr parameters
  sensitivity: number; // 0.12 to 0.72
  feather: number; // 0.02 to 0.35
  despill: number; // 0 to 1
  edgeTrim: number; // 0 to 1
  // Turnaround studio-gray border-matte parameters
  matteTolerance: number; // 18 to 72 (RGB/luma distance around neutral gray)
  matteEdgeSoftness: number; // 4 to 28
  shadowCutoff: number; // 0 to 1 (removes soft floor shadow under feet)
}

export interface GradeSettings {
  contrast: number; // 0.8 to 1.35
  violetBoost: number; // 0 to 1
  monochromeNoir: boolean;
  rimGlow: number; // 0 to 1
}

export interface FramingSettings {
  aspect: FrameAspect;
  zoom: number; // 1 to 3.4
  panX: number; // -0.6 to 0.6
  panY: number; // -0.6 to 0.6
  activePreset: FocusPresetId | 'custom';
}

export interface BackdropOption {
  id: BackdropId;
  label: string;
  subtitle: string;
  swatch: string;
}

export interface TurnaroundViewMeta {
  id: TurnaroundViewId;
  label: string;
  shortLabel: string;
  angleLabel: string;
  crop: { sx: number; sy: number; sw: number; sh: number };
  description: string;
}

export interface FocusPreset {
  id: FocusPresetId;
  label: string;
  mode: AssetMode;
  view?: TurnaroundViewId;
  zoom: number;
  panX: number;
  panY: number;
  description: string;
}

export interface CharacterTrait {
  id: string;
  index: string;
  title: string;
  regionLabel: string;
  summary: string;
  paletteNote: string;
  focusPreset: FocusPresetId;
  mode: AssetMode;
  view?: TurnaroundViewId;
}
