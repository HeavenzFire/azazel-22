import React, { useRef, useState } from 'react';
import {
  Activity,
  BookmarkPlus,
  Camera,
  Download,
  FileJson,
  Hand,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Move3d,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AnatomyLayers,
  BodyProportions,
  BodyTransform,
  CameraAnglePreset,
  CharacterCheckpoint,
  ChatMessage,
  ExpressionId,
  FacialControls,
  FingerCurlTuple,
  HandControls,
  HandPosePresetId,
  HandTargetSide,
  IdentityReport,
  MemoryFact,
  PerformanceMetrics,
  PersonaId,
  RigStats,
  SavedPose,
  TtsVoiceName,
  VoiceSettings,
} from '../types/world';
import {
  BUILT_IN_POSE_PRESETS,
  DEFAULT_BODY_PROPORTIONS,
  DEFAULT_FACIAL_CONTROLS,
  DEFAULT_HAND_CONTROLS,
  FINGER_LABELS,
  HAND_PRESET_CURLS,
} from '../data/posePresets';

export type StudioDrawerTab = 'kernel' | 'identity' | 'mind' | 'memory' | 'export';

interface StudioDrawerProps {
  open: boolean;
  activeTab: StudioDrawerTab;
  onTabChange: (tab: StudioDrawerTab) => void;
  onClose: () => void;
  persona: PersonaId;
  personaName: string;
  identityReport: IdentityReport | null;
  identityBusy: boolean;
  refCropUrl: string | null;
  liveCropUrl: string | null;
  onVerifyIdentity: () => void;
  metrics: PerformanceMetrics;
  rigStats: RigStats;
  // Universal Kernel Props
  anatomyLayers: AnatomyLayers;
  onAnatomyChange: (next: AnatomyLayers) => void;
  onToggleAnatomyLayer: (key: 'muscle' | 'skeleton' | 'energy') => void;
  poseEditMode: boolean;
  onTogglePoseEditMode: () => void;
  proportions: BodyProportions;
  onProportionsChange: (next: BodyProportions) => void;
  expression: ExpressionId;
  onExpressionChange: (next: ExpressionId) => void;
  facialControls: FacialControls;
  onFacialControlsChange: (next: FacialControls) => void;
  handControls: HandControls;
  onHandControlsChange: (next: HandControls) => void;
  bodyTransform: BodyTransform;
  onBodyTransformChange: (next: BodyTransform) => void;
  onCameraAngle: (angle: CameraAnglePreset) => void;
  savedPoses: SavedPose[];
  activePresetId: string;
  onApplySavedPose: (pose: SavedPose) => void;
  onSaveCurrentPose: (name: string) => void;
  onDeleteSavedPose: (id: string) => void;
  onResetPoseAndAngles: () => void;
  onTriggerGlbImport: () => void;
  // Voice & Mind
  messages: ChatMessage[];
  chatBusy: boolean;
  chatError: string | null;
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
  voiceSettings: VoiceSettings;
  onVoiceSettingsChange: (next: VoiceSettings) => void;
  isSpeaking: boolean;
  mouthLevel: number;
  onStopSpeaking: () => void;
  isRecording: boolean;
  isTranscribing: boolean;
  onToggleRecord: () => void;
  // Memory
  memories: MemoryFact[];
  onAddMemory: (text: string) => void;
  onDeleteMemory: (id: string) => void;
  onClearMemories: () => void;
  // Checkpoints & Export
  checkpoints: CharacterCheckpoint[];
  onSaveCheckpoint: (name: string) => void;
  onRestoreCheckpoint: (cp: CharacterCheckpoint) => void;
  onDeleteCheckpoint: (id: string) => void;
  onExportGlb: () => Promise<void>;
  onExportPng: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<void>;
}

const VOICE_OPTIONS: TtsVoiceName[] = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'];

const STYLE_PRESETS = [
  'Calm, poised, slightly enigmatic adult woman speaking naturally',
  'Warm, relaxed, articulate adult woman in natural conversation',
  'Soft, thoughtful, unhurried late-night tone',
  'Bright, curious, upbeat conversational delivery',
];

function badgeClasses(status: IdentityReport['status'] | 'PENDING'): string {
  if (status === 'PASS') return 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100';
  if (status === 'WARN') return 'border-amber-400/50 bg-amber-500/20 text-amber-100';
  if (status === 'REJECT') return 'border-rose-400/50 bg-rose-500/20 text-rose-100';
  return 'border-white/15 bg-white/5 text-zinc-300';
}

export function StudioDrawer(props: StudioDrawerProps) {
  const {
    open,
    activeTab: tab,
    onTabChange: setTab,
    onClose,
    personaName,
    identityReport,
    identityBusy,
    refCropUrl,
    liveCropUrl,
    onVerifyIdentity,
    metrics,
    rigStats,
    anatomyLayers,
    onAnatomyChange,
    onToggleAnatomyLayer,
    poseEditMode,
    onTogglePoseEditMode,
    proportions,
    onProportionsChange,
    expression,
    onExpressionChange,
    facialControls,
    onFacialControlsChange,
    handControls,
    onHandControlsChange,
    bodyTransform,
    onBodyTransformChange,
    onCameraAngle,
    savedPoses,
    activePresetId,
    onApplySavedPose,
    onSaveCurrentPose,
    onDeleteSavedPose,
    onResetPoseAndAngles,
    onTriggerGlbImport,
    messages,
    chatBusy,
    chatError,
    onSendMessage,
    onClearChat,
    voiceSettings,
    onVoiceSettingsChange,
    isSpeaking,
    mouthLevel,
    onStopSpeaking,
    isRecording,
    isTranscribing,
    onToggleRecord,
    memories,
    onAddMemory,
    onDeleteMemory,
    onClearMemories,
    checkpoints,
    onSaveCheckpoint,
    onRestoreCheckpoint,
    onDeleteCheckpoint,
    onExportGlb,
    onExportPng,
    onExportJson,
    onImportJson,
  } = props;

  const [draftMsg, setDraftMsg] = useState('');
  const [newMem, setNewMem] = useState('');
  const [cpName, setCpName] = useState('');
  const [kernelPoseName, setKernelPoseName] = useState('');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const displayedDigits: FingerCurlTuple =
    handControls.target === 'right' ? handControls.rightDigits : handControls.leftDigits;

  const updateTargetDigits = (idx: number, val: number) => {
    const nextLeft = [...handControls.leftDigits] as FingerCurlTuple;
    const nextRight = [...handControls.rightDigits] as FingerCurlTuple;
    if (handControls.target === 'both' || handControls.target === 'left') {
      nextLeft[idx] = val;
    }
    if (handControls.target === 'both' || handControls.target === 'right') {
      nextRight[idx] = val;
    }
    onHandControlsChange({
      ...handControls,
      preset: handControls.preset === 'relaxed' ? 'open' : handControls.preset,
      leftDigits: nextLeft,
      rightDigits: nextRight,
    });
  };

  const applyHandPreset = (presetId: HandPosePresetId) => {
    const cfg = HAND_PRESET_CURLS[presetId];
    const nextLeft =
      handControls.target === 'both' || handControls.target === 'left'
        ? ([...cfg.digits] as FingerCurlTuple)
        : handControls.leftDigits;
    const nextRight =
      handControls.target === 'both' || handControls.target === 'right'
        ? ([...cfg.digits] as FingerCurlTuple)
        : handControls.rightDigits;
    onHandControlsChange({
      ...handControls,
      preset: presetId,
      spread: cfg.spread,
      leftDigits: nextLeft,
      rightDigits: nextRight,
    });
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftMsg.trim();
    if (!trimmed || chatBusy) return;
    setDraftMsg('');
    onSendMessage(trimmed);
  };

  const handleMemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMem.trim();
    if (!trimmed) return;
    setNewMem('');
    onAddMemory(trimmed);
  };

  const handleGlbClick = async () => {
    setExportBusy(true);
    setExportStatus('Exporting binary GLB…');
    try {
      await onExportGlb();
      setExportStatus('Exported .glb successfully.');
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'GLB export failed.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      await onImportJson(file);
      setExportStatus(`Restored checkpoint from ${file.name}.`);
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Invalid JSON checkpoint.');
    }
  };

  return (
    <aside
      aria-label="Avatar Kernel & Studio Controls"
      className="fixed top-4 right-4 bottom-24 z-30 flex w-[min(392px,94vw)] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0E0B18]/94 text-[#F4F2F8] shadow-2xl backdrop-blur-md"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold leading-tight text-white truncate">
            {personaName} — Avatar Kernel
          </h2>
          <p className="text-[10px] font-mono tabular-nums text-zinc-400">
            {rigStats.boneCount} bones · {metrics.fps} fps · {metrics.frameMs} ms ·{' '}
            {identityReport ? `ID ${identityReport.overallScore.toFixed(1)}%` : 'ID pending'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close studio drawer"
          className="rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-5 gap-1 border-b border-white/10 bg-[#140F22] p-1.5 text-[10px]">
        {(
          [
            ['kernel', 'Kernel', SlidersHorizontal],
            ['identity', 'Identity', ShieldCheck],
            ['mind', 'Voice', MessageSquare],
            ['memory', 'Memory', Activity],
            ['export', 'Export', Download],
          ] as Array<[StudioDrawerTab, string, typeof ShieldCheck]>
        ).map(([id, label, Icon]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-purple-600/80 text-white'
                  : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
        {tab === 'kernel' && (
          <div className="space-y-3">
            {/* Skeleton & Rig Summary + GLB Quick Actions */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Articulated Skeleton
                </span>
                <span className="font-mono text-[10px] text-purple-200">
                  {rigStats.boneCount} bones · {rigStats.fingerBoneCount} fingers · {rigStats.draggableJointCount} orbs
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={Boolean(anatomyLayers.showRig)}
                  onClick={() =>
                    onAnatomyChange({ ...anatomyLayers, showRig: !anatomyLayers.showRig })
                  }
                  className={`inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    anatomyLayers.showRig
                      ? 'border-purple-400/70 bg-purple-500/25 text-purple-100'
                      : 'border-white/12 bg-white/[0.03] text-zinc-300 hover:text-white'
                  }`}
                >
                  <span>Rig Overlay</span>
                </button>
                <button
                  type="button"
                  aria-pressed={poseEditMode}
                  onClick={onTogglePoseEditMode}
                  className={`inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    poseEditMode
                      ? 'border-purple-400/70 bg-purple-500/25 text-purple-100'
                      : 'border-white/12 bg-white/[0.03] text-zinc-300 hover:text-white'
                  }`}
                >
                  <Move3d className="h-3 w-3" aria-hidden="true" />
                  <span>Drag Joints</span>
                </button>
                <button
                  type="button"
                  onClick={onTriggerGlbImport}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-white/12 bg-white/[0.04] px-2 py-1 text-[11px] text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
                >
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  <span>Import GLB</span>
                </button>
                <button
                  type="button"
                  disabled={exportBusy}
                  onClick={handleGlbClick}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-purple-400/45 bg-purple-500/18 px-2 py-1 text-[11px] text-purple-100 hover:bg-purple-500/30 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  <span>Export GLB</span>
                </button>
              </div>
              {exportStatus && <p className="text-[10px] text-purple-200">{exportStatus}</p>}
            </div>

            {/* Anatomy Layers */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Anatomy Layers
              </p>
              <label className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-zinc-300 w-16">Skin</span>
                <input
                  type="range"
                  min={0.22}
                  max={1}
                  step={0.02}
                  value={anatomyLayers.skinOpacity}
                  onChange={(e) =>
                    onAnatomyChange({ ...anatomyLayers, skinOpacity: parseFloat(e.target.value) })
                  }
                  className="studio-slider flex-1"
                  aria-label="Skin opacity layer"
                />
                <span className="font-mono tabular-nums text-[10px] text-purple-200 w-9 text-right">
                  {Math.round(anatomyLayers.skinOpacity * 100)}%
                </span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['muscle', 'Muscle'],
                    ['skeleton', 'Bone'],
                    ['energy', 'Breath'],
                  ] as Array<['muscle' | 'skeleton' | 'energy', string]>
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={anatomyLayers[k]}
                    onClick={() => onToggleAnatomyLayer(k)}
                    className={`rounded-md border py-1 text-[11px] font-medium cursor-pointer ${
                      anatomyLayers[k]
                        ? 'border-purple-400/60 bg-purple-500/25 text-purple-100'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Adjustable Body Proportions */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Body Proportions
                </p>
                <button
                  type="button"
                  onClick={() => onProportionsChange({ ...DEFAULT_BODY_PROPORTIONS })}
                  className="text-[10px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="space-y-1.5">
                {(
                  [
                    ['height', 'Height', 0.86, 1.14],
                    ['shoulderWidth', 'Shoulders', 0.84, 1.20],
                    ['waistWidth', 'Waist', 0.80, 1.22],
                    ['hipWidth', 'Hips', 0.84, 1.22],
                    ['limbLength', 'Limbs', 0.88, 1.14],
                    ['headScale', 'Head', 0.88, 1.15],
                  ] as Array<[keyof BodyProportions, string, number, number]>
                ).map(([key, label, minV, maxV]) => (
                  <label key={key} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-zinc-300 w-16 shrink-0">{label}</span>
                    <input
                      type="range"
                      min={minV}
                      max={maxV}
                      step={0.01}
                      value={proportions[key]}
                      onChange={(e) =>
                        onProportionsChange({ ...proportions, [key]: parseFloat(e.target.value) })
                      }
                      className="studio-slider flex-1"
                      aria-label={`Proportion ${label}`}
                    />
                    <span className="font-mono tabular-nums text-[10px] text-purple-200 w-10 text-right">
                      {Math.round(proportions[key] * 100)}%
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Facial Controls */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Facial Controls
                </p>
                <div className="flex items-center gap-1">
                  {(['auto', 'manual'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onFacialControlsChange({ ...facialControls, mode: m })}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium cursor-pointer ${
                        facialControls.mode === m
                          ? 'bg-purple-600/80 text-white'
                          : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {m === 'auto' ? 'Auto' : 'Manual'}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      onFacialControlsChange({ ...DEFAULT_FACIAL_CONTROLS });
                      onExpressionChange('auto');
                    }}
                    className="rounded px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-white cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['auto', 'Auto'],
                    ['neutral', 'Neutral'],
                    ['warm', 'Warm'],
                    ['calm', 'Calm'],
                    ['curious', 'Curious'],
                    ['focused', 'Focused'],
                  ] as Array<[ExpressionId, string]>
                ).map(([eid, label]) => (
                  <button
                    key={eid}
                    type="button"
                    onClick={() => {
                      onExpressionChange(eid);
                      if (facialControls.mode === 'manual') {
                        onFacialControlsChange({ ...facialControls, mode: 'auto' });
                      }
                    }}
                    className={`rounded border px-1.5 py-0.5 text-[10px] cursor-pointer ${
                      facialControls.mode === 'auto' && expression === eid
                        ? 'border-purple-400/60 bg-purple-500/25 text-purple-100'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                {(
                  [
                    ['blink', 'Blink', 0, 1, 0.02, '%'],
                    ['gazeX', 'Gaze X', -1, 1, 0.04, 'f'],
                    ['gazeY', 'Gaze Y', -1, 1, 0.04, 'f'],
                    ['brow', 'Brow', -1, 1, 0.04, 'f'],
                    ['jaw', 'Jaw', 0, 1, 0.02, '%'],
                    ['lips', 'Lips', -0.6, 1, 0.04, 'f'],
                  ] as Array<[keyof Omit<FacialControls, 'mode'>, string, number, number, number, '%' | 'f']>
                ).map(([key, label, minV, maxV, stepV, fmt]) => (
                  <label key={key} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-zinc-300 w-16 shrink-0">{label}</span>
                    <input
                      type="range"
                      min={minV}
                      max={maxV}
                      step={stepV}
                      value={facialControls[key]}
                      onChange={(e) =>
                        onFacialControlsChange({
                          ...facialControls,
                          mode: 'manual',
                          [key]: parseFloat(e.target.value),
                        })
                      }
                      className="studio-slider flex-1"
                      aria-label={`Facial control ${label}`}
                    />
                    <span className="font-mono tabular-nums text-[10px] text-purple-200 w-10 text-right">
                      {fmt === '%'
                        ? `${Math.round(facialControls[key] * 100)}%`
                        : facialControls[key].toFixed(2)}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Hand & Finger Articulation (30 finger bones) */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Hand className="h-3 w-3" aria-hidden="true" />
                  <span>Hand Fingers ({rigStats.fingerBoneCount} bones)</span>
                </p>
                <div className="flex items-center gap-1">
                  {(['both', 'left', 'right'] as HandTargetSide[]).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => onHandControlsChange({ ...handControls, target: side })}
                      className={`rounded px-1.5 py-0.5 text-[10px] capitalize cursor-pointer ${
                        handControls.target === side
                          ? 'bg-purple-600/80 text-white'
                          : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {side}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {(Object.keys(HAND_PRESET_CURLS) as HandPosePresetId[]).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => applyHandPreset(pid)}
                    className={`rounded border px-1.5 py-0.5 text-[10px] cursor-pointer ${
                      handControls.preset === pid
                        ? 'border-purple-400/60 bg-purple-500/25 text-purple-100'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {HAND_PRESET_CURLS[pid].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onHandControlsChange({ ...DEFAULT_HAND_CONTROLS })}
                  className="ml-auto text-[10px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-300 w-16 shrink-0">Spread</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={handControls.spread}
                    onChange={(e) =>
                      onHandControlsChange({
                        ...handControls,
                        preset: handControls.preset === 'relaxed' ? 'open' : handControls.preset,
                        spread: parseFloat(e.target.value),
                      })
                    }
                    className="studio-slider flex-1"
                    aria-label="Finger spread"
                  />
                  <span className="font-mono tabular-nums text-[10px] text-purple-200 w-10 text-right">
                    {Math.round(handControls.spread * 100)}%
                  </span>
                </label>

                {FINGER_LABELS.map((fname, idx) => (
                  <label key={fname} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-zinc-300 w-16 shrink-0">{fname}</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={displayedDigits[idx]}
                      onChange={(e) => updateTargetDigits(idx, parseFloat(e.target.value))}
                      className="studio-slider flex-1"
                      aria-label={`${fname} finger curl`}
                    />
                    <span className="font-mono tabular-nums text-[10px] text-purple-200 w-10 text-right">
                      {Math.round(displayedDigits[idx] * 100)}%
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* 360° Inspection & Pose Save / Restore */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  360° Inspection &amp; Poses
                </p>
                <button
                  type="button"
                  onClick={onResetPoseAndAngles}
                  className="text-[10px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  Reset Pose
                </button>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {(
                  [
                    ['front', 'Front'],
                    ['left', 'Left'],
                    ['right', 'Right'],
                    ['back', 'Back'],
                    ['top', 'Top'],
                    ['low', 'Low'],
                  ] as Array<[CameraAnglePreset, string]>
                ).map(([ang, label]) => (
                  <button
                    key={ang}
                    type="button"
                    onClick={() => onCameraAngle(ang)}
                    className="rounded border border-white/10 bg-white/[0.03] py-1 text-[10px] text-zinc-300 hover:bg-purple-500/20 hover:text-white cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                {(
                  [
                    ['yaw', 'Yaw'],
                    ['pitch', 'Tilt'],
                    ['roll', 'Roll'],
                  ] as Array<[keyof BodyTransform, string]>
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-zinc-300 w-16 shrink-0">{label}</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={bodyTransform[key]}
                      onChange={(e) =>
                        onBodyTransformChange({ ...bodyTransform, [key]: parseInt(e.target.value, 10) })
                      }
                      className="studio-slider flex-1"
                      aria-label={`Kernel ${label}`}
                    />
                    <span className="font-mono tabular-nums text-[10px] text-purple-200 w-10 text-right">
                      {bodyTransform[key]}°
                    </span>
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap gap-1 pt-1 border-t border-white/10">
                {BUILT_IN_POSE_PRESETS.slice(0, 6).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplySavedPose(preset)}
                    className={`rounded border px-1.5 py-0.5 text-[10px] cursor-pointer ${
                      activePresetId === preset.id
                        ? 'border-purple-400/60 bg-purple-500/25 text-purple-100'
                        : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:text-white'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
                {savedPoses.map((sp) => (
                  <span
                    key={sp.id}
                    className={`inline-flex items-center gap-0.5 rounded border pl-1.5 pr-0.5 py-0.5 text-[10px] ${
                      activePresetId === sp.id
                        ? 'border-purple-400/70 bg-purple-600/28 text-purple-50'
                        : 'border-purple-300/25 bg-purple-500/10 text-purple-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onApplySavedPose(sp)}
                      className="cursor-pointer hover:text-white"
                    >
                      {sp.name}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete pose ${sp.name}`}
                      onClick={() => onDeleteSavedPose(sp.id)}
                      className="rounded p-0.5 text-purple-200/70 hover:text-white cursor-pointer"
                    >
                      <X className="h-2.5 w-2.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={kernelPoseName}
                  onChange={(e) => setKernelPoseName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onSaveCurrentPose(kernelPoseName);
                      setKernelPoseName('');
                    }
                  }}
                  placeholder="Save current pose…"
                  className="min-w-0 flex-1 rounded-md border border-white/15 bg-[#171226] px-2 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-purple-400/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSaveCurrentPose(kernelPoseName);
                    setKernelPoseName('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-purple-400/50 bg-purple-500/20 px-2 py-1 text-[11px] font-medium text-purple-100 hover:bg-purple-500/35 cursor-pointer"
                >
                  <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
                  <span>Save</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'identity' && (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-mono font-semibold tracking-wider ${badgeClasses(
                    identityReport?.status ?? 'PENDING'
                  )}`}
                >
                  {identityReport?.status ?? 'PENDING'}
                </span>
                {identityReport && (
                  <span className="font-mono tabular-nums text-sm font-semibold text-white">
                    {identityReport.overallScore.toFixed(1)}%
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={identityBusy}
                onClick={onVerifyIdentity}
                className="inline-flex items-center gap-1 rounded-md border border-purple-400/50 bg-purple-500/20 px-2.5 py-1 text-[11px] font-medium text-purple-100 hover:bg-purple-500/35 disabled:opacity-50 cursor-pointer"
              >
                {identityBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                )}
                <span>Verify</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <div className="aspect-square overflow-hidden rounded-lg border border-white/10 bg-[#1B152B]">
                  {refCropUrl ? (
                    <img src={refCropUrl} alt="Official reference face crop" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-zinc-500">
                      Reference
                    </div>
                  )}
                </div>
                <p className="text-center text-[10px] text-zinc-400">Reference Crop</p>
              </div>
              <div className="space-y-1">
                <div className="aspect-square overflow-hidden rounded-lg border border-white/10 bg-[#1B152B]">
                  {liveCropUrl ? (
                    <img src={liveCropUrl} alt="Live WebGL face crop" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-zinc-500">
                      Live Crop
                    </div>
                  )}
                </div>
                <p className="text-center text-[10px] text-zinc-400">Live WebGL Crop</p>
              </div>
            </div>

            {identityReport && (
              <div className="space-y-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                {[
                  ['Color Match', identityReport.colorScore],
                  ['Facial Structure', identityReport.structureScore],
                  ['Eye / Hair Sig', identityReport.eyeSignatureScore],
                ].map(([label, score]) => (
                  <div key={String(label)} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-zinc-300">{label}</span>
                      <span className="font-mono tabular-nums text-purple-200">{Number(score).toFixed(1)}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-purple-400/90 transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, Number(score)))}%` }}
                      />
                    </div>
                  </div>
                ))}

                <div className="pt-1.5 border-t border-white/10 text-[10px] font-mono text-zinc-400">
                  <div>
                    Gate: PASS ≥ {identityReport.thresholdPass}% · WARN ≥ {identityReport.thresholdWarn}%
                  </div>
                  <div className="mt-1 truncate" title={identityReport.embeddingSample.join(', ')}>
                    vec[0..7]: [{identityReport.embeddingSample.join(', ')}]
                  </div>
                </div>
                <p className="text-[10px] leading-relaxed text-zinc-400">{identityReport.note}</p>
              </div>
            )}

            {/* Compact Live Metrics Card */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Live Render &amp; Latency
              </p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono tabular-nums text-[11px]">
                <div className="flex justify-between">
                  <span className="text-zinc-400">FPS</span>
                  <span>{metrics.fps}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Frame</span>
                  <span>{metrics.frameMs} ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Draws</span>
                  <span>{metrics.drawCalls}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Tris</span>
                  <span>{metrics.triangles.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Chat</span>
                  <span>{metrics.chatLatencyMs != null ? `${metrics.chatLatencyMs}ms` : '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">TTS</span>
                  <span>{metrics.ttsLatencyMs != null ? `${metrics.ttsLatencyMs}ms` : '—'}</span>
                </div>
                <div className="flex justify-between col-span-2">
                  <span className="text-zinc-400">ASR (Mic)</span>
                  <span>{metrics.transcribeLatencyMs != null ? `${metrics.transcribeLatencyMs}ms` : '—'}</span>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'mind' && (
          <div className="flex h-full flex-col gap-2.5">
            {/* Voice Prosody Controls */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onVoiceSettingsChange({ ...voiceSettings, enabled: !voiceSettings.enabled })}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    voiceSettings.enabled
                      ? 'border-purple-400/60 bg-purple-500/20 text-purple-100'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400'
                  }`}
                >
                  {voiceSettings.enabled ? (
                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{voiceSettings.enabled ? 'Voice On' : 'Voice Off'}</span>
                </button>

                {isSpeaking && (
                  <button
                    type="button"
                    onClick={onStopSpeaking}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/15 px-2 py-1 text-[10px] font-medium text-rose-100 cursor-pointer"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                )}

                <select
                  value={voiceSettings.voice}
                  aria-label="Voice timbre"
                  onChange={(e) =>
                    onVoiceSettingsChange({ ...voiceSettings, voice: e.target.value as TtsVoiceName })
                  }
                  className="rounded-md border border-white/15 bg-[#171226] px-2 py-1 text-[11px] text-zinc-100 outline-none"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={STYLE_PRESETS.includes(voiceSettings.style) ? voiceSettings.style : STYLE_PRESETS[0]}
                aria-label="Prosody style"
                onChange={(e) => onVoiceSettingsChange({ ...voiceSettings, style: e.target.value })}
                className="w-full rounded-md border border-white/12 bg-[#171226] px-2 py-1 text-[10px] text-zinc-200 outline-none"
              >
                {STYLE_PRESETS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-zinc-400">Rate</span>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={voiceSettings.rate}
                  onChange={(e) =>
                    onVoiceSettingsChange({ ...voiceSettings, rate: parseFloat(e.target.value) })
                  }
                  className="studio-slider flex-1"
                  aria-label="Speech playback rate"
                />
                <span className="font-mono tabular-nums text-purple-200 w-9 text-right">
                  {voiceSettings.rate.toFixed(2)}×
                </span>
              </div>

              <div className="flex items-center gap-2 text-[10px]">
                <span className="text-zinc-400 shrink-0">Lip-sync</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${Math.round(mouthLevel * 100)}%` }}
                  />
                </div>
                <span className="font-mono tabular-nums text-zinc-300 w-8 text-right">
                  {Math.round(mouthLevel * 100)}%
                </span>
              </div>
            </div>

            {chatError && (
              <div className="rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-2 text-[11px] leading-snug text-amber-100">
                {chatError}
              </div>
            )}

            {/* Chat Transcript */}
            <div className="min-h-[150px] flex-1 space-y-2 overflow-y-auto rounded-lg border border-white/10 bg-[#0A0812]/70 p-2.5">
              {messages.length === 0 ? (
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Say hello or hold/tap Mic to speak. Replies drive real Gemini TTS audio and live jaw/lip-sync motion.
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-6 bg-purple-600/30 border border-purple-400/30 text-white'
                        : 'mr-4 bg-white/[0.06] border border-white/10 text-zinc-100'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between text-[9px] text-zinc-400">
                      <span>{m.role === 'user' ? 'You' : personaName}</span>
                      <span className="font-mono">
                        {m.mood ? `${m.mood} ` : ''}
                        {m.latencyMs != null ? `· ${m.latencyMs}ms` : ''}
                      </span>
                    </div>
                    <p>{m.text}</p>
                  </div>
                ))
              )}
              {chatBusy && (
                <div className="inline-flex items-center gap-1.5 text-[11px] text-purple-200">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  <span>Thinking…</span>
                </div>
              )}
            </div>

            {/* Composer */}
            <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleRecord}
                disabled={isTranscribing}
                title={isRecording ? 'Stop recording & transcribe' : 'Record mic speech'}
                aria-label={isRecording ? 'Stop recording' : 'Record voice message'}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  isRecording
                    ? 'border-rose-400 bg-rose-500/30 text-rose-100 animate-pulse'
                    : 'border-white/15 bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1]'
                }`}
              >
                {isTranscribing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : isRecording ? (
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <input
                type="text"
                value={draftMsg}
                onChange={(e) => setDraftMsg(e.target.value)}
                placeholder={`Talk to ${personaName}…`}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#171226] px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-purple-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draftMsg.trim() || chatBusy}
                aria-label="Send message"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-purple-400/60 bg-purple-600/80 text-white hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                className="self-end text-[10px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                Clear conversation
              </button>
            )}
          </div>
        )}

        {tab === 'memory' && (
          <div className="space-y-3">
            <p className="text-[11px] leading-relaxed text-zinc-400">
              Persistent local memories injected into {personaName}&apos;s live context on every chat turn. Durable facts are also auto-captured from conversation.
            </p>
            <form onSubmit={handleMemSubmit} className="flex gap-1.5">
              <input
                type="text"
                value={newMem}
                onChange={(e) => setNewMem(e.target.value)}
                placeholder="Add a memory fact…"
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#171226] px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-purple-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newMem.trim()}
                className="inline-flex items-center gap-1 rounded-lg border border-purple-400/50 bg-purple-500/20 px-2.5 py-1.5 text-[11px] font-medium text-purple-100 hover:bg-purple-500/35 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Add</span>
              </button>
            </form>

            {memories.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/12 p-4 text-center text-[11px] text-zinc-500">
                No memories stored for {personaName} yet.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {memories.map((fact) => (
                  <li
                    key={fact.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="text-zinc-100 leading-snug">{fact.text}</p>
                      <span className="mt-0.5 block text-[9px] uppercase tracking-wider text-zinc-500">
                        {fact.source === 'auto' ? 'Auto-learned' : 'Manual'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMemory(fact.id)}
                      aria-label="Delete memory"
                      className="rounded p-1 text-zinc-500 hover:bg-white/10 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {memories.length > 0 && (
              <button
                type="button"
                onClick={onClearMemories}
                className="text-[10px] text-zinc-400 hover:text-rose-300 cursor-pointer"
              >
                Clear all memories for {personaName}
              </button>
            )}
          </div>
        )}

        {tab === 'export' && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Export Assets
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={exportBusy}
                  onClick={handleGlbClick}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-purple-400/50 bg-purple-500/20 px-2.5 py-2 text-[11px] font-medium text-purple-100 hover:bg-purple-500/35 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export GLB</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportPng();
                    setExportStatus('Saved PNG snapshot.');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-2 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportJson();
                    setExportStatus('Exported character JSON checkpoint.');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-2 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
                >
                  <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-2 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleJsonImport}
                />
              </div>
              {exportStatus && (
                <p className="text-[10px] text-purple-200/90">{exportStatus}</p>
              )}
            </div>

            {/* Checkpoints */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Saved Character Checkpoints
              </p>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={cpName}
                  onChange={(e) => setCpName(e.target.value)}
                  placeholder="Checkpoint name…"
                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#171226] px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-purple-400/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSaveCheckpoint(cpName.trim() || `${personaName} ${checkpoints.length + 1}`);
                    setCpName('');
                    setExportStatus('Saved checkpoint to local browser storage.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-purple-400/50 bg-purple-500/20 px-2.5 py-1.5 text-[11px] font-medium text-purple-100 hover:bg-purple-500/35 cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save</span>
                </button>
              </div>

              {checkpoints.length === 0 ? (
                <p className="text-[11px] text-zinc-500">
                  Checkpoints store persona, outfit, pose, lighting, joint angles, voice settings, and memories.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {checkpoints.map((cp) => (
                    <li
                      key={cp.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-medium text-white">{cp.name}</p>
                        <p className="text-[9px] font-mono text-zinc-400">
                          {cp.persona === 'azazel' ? 'Azazel' : 'Elena'} · {cp.pose} · {cp.memories.length} mem
                          {cp.identityScore != null ? ` · ID ${Math.round(cp.identityScore)}%` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRestoreCheckpoint(cp)}
                          aria-label={`Restore checkpoint ${cp.name}`}
                          className="rounded p-1 text-purple-200 hover:bg-purple-500/20 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCheckpoint(cp.id)}
                          aria-label={`Delete checkpoint ${cp.name}`}
                          className="rounded p-1 text-zinc-500 hover:bg-white/10 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
