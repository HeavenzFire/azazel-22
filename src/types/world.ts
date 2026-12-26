export type PersonaId = 'real' | 'azazel';

export type WeatherId = 'clear' | 'rain' | 'fireflies' | 'wind';

export type TimeOfDayId = 'studio' | 'dawn' | 'dusk' | 'midnight';

export type CameraModeId = 'follow' | 'close' | 'scenic';

export type CameraFocusId = 'auto' | 'full' | 'face' | 'tattoo';

export type LandmarkId = 'pool' | 'hearth' | 'arch' | 'grove';

export type FacingView = 'front' | 'right' | 'back' | 'left';

export type PoseId = 'relaxed' | 'breathe' | 'curious' | 'stride' | 'dance' | 'cheer' | 'mirror';

export type ExpressionId = 'auto' | 'neutral' | 'warm' | 'calm' | 'curious' | 'focused';

export type RealismQuality = 'photo' | 'balanced';

export type PoseableJointId =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftUpperArm'
  | 'rightUpperArm'
  | 'leftForearm'
  | 'rightForearm'
  | 'leftHand'
  | 'rightHand'
  | 'leftThigh'
  | 'rightThigh'
  | 'leftShin'
  | 'rightShin'
  | 'leftFoot'
  | 'rightFoot';

export interface JointEulerOffset {
  x: number;
  y: number;
  z: number;
}

export type JointPoseMap = Partial<Record<PoseableJointId, JointEulerOffset>>;

export interface BodyTransform {
  yaw: number;   // degrees -180..180
  pitch: number; // degrees -180..180 (tilt forward/back)
  roll: number;  // degrees -180..180 (lean/roll left/right)
}

export interface SavedPose {
  id: string;
  name: string;
  joints: JointPoseMap;
  bodyTransform: BodyTransform;
  builtIn?: boolean;
}

export type CameraAnglePreset = 'front' | 'back' | 'left' | 'right' | 'top' | 'low';

export interface AnatomyLayers {
  muscle: boolean;
  skeleton: boolean;
  energy: boolean;
  skinOpacity: number;
  showRig?: boolean;
}

export type OutfitFabricId =
  | 'charcoal'
  | 'obsidian'
  | 'amethyst'
  | 'crimson'
  | 'teal'
  | 'coral'
  | 'ivory'
  | 'sage';

export type SwimsuitId =
  | 'none'
  | 'classic-one-piece'
  | 'halter-two-piece'
  | 'retro-high-waist'
  | 'cutout-monokini'
  | 'sport-rashguard'
  | 'swim-dress'
  | 'long-sleeve-surf'
  | 'cheer-shell-pleat'
  | 'cheer-crop-pleat'
  | 'cheer-warm-up';

export interface OutfitState {
  fabric: OutfitFabricId;
  swimsuit: SwimsuitId;
  choker: boolean;
  jacket: boolean;
  skirt: boolean;
  boots: boolean;
  pomPoms: boolean;
}

export interface OutfitPreset {
  id: string;
  label: string;
  outfit: OutfitState;
}

export interface LandmarkDef {
  id: LandmarkId;
  name: string;
  x: number;
  z: number;
  radius: number;
  accentHex: string;
  feeling: string;
  sensation: string;
  thought: string;
}

export interface WorldSnapshot {
  x: number;
  z: number;
  speed: number;
  isMoving: boolean;
  isRunning: boolean;
  isInWater: boolean;
  facingView: FacingView;
  activeLandmark: LandmarkId | null;
  surface: 'stone' | 'water' | 'moss';
  calmLevel: number;
  warmthLevel: number;
  discoveryCount: number;
  discovered: LandmarkId[];
  feeling: string;
  sensation: string;
  thought: string;
  locationName: string;
  breathPhase: number;
  isBlinking: boolean;
  isAutonomousRoaming: boolean;
  activityLabel: string;
}

export interface WorldWeatherConfig {
  id: WeatherId;
  label: string;
  sensationNote: string;
}

export interface WorldTimeConfig {
  id: TimeOfDayId;
  label: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  moonColor: number;
  moonHalo: number;
  exposure: number;
  baseWarmth: number;
}

export type IdentityGateStatus = 'PASS' | 'WARN' | 'REJECT' | 'PENDING';

export interface IdentityReport {
  persona: PersonaId;
  status: IdentityGateStatus;
  overallScore: number; // 0..100 cosine similarity percentage
  colorScore: number;
  structureScore: number;
  eyeSignatureScore: number;
  thresholdPass: number;
  thresholdWarn: number;
  embeddingSample: number[];
  sourceLabel: string;
  checkedAt: number;
  note: string;
}

export interface PerformanceMetrics {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  chatLatencyMs: number | null;
  ttsLatencyMs: number | null;
  transcribeLatencyMs: number | null;
}

export type TtsVoiceName = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export interface VoiceSettings {
  enabled: boolean;
  voice: TtsVoiceName;
  style: string;
  rate: number; // 0.75..1.35
}

export interface MemoryFact {
  id: string;
  text: string;
  createdAt: number;
  source: 'user' | 'auto';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mood?: string;
  timestamp: number;
  latencyMs?: number;
}

export interface BodyProportions {
  height: number;
  shoulderWidth: number;
  waistWidth: number;
  hipWidth: number;
  limbLength: number;
  headScale: number;
}

export interface FacialControls {
  mode: 'auto' | 'manual';
  blink: number;
  gazeX: number;
  gazeY: number;
  brow: number;
  jaw: number;
  lips: number;
}

export type HandTargetSide = 'both' | 'left' | 'right';

export type HandPosePresetId = 'relaxed' | 'open' | 'fist' | 'point' | 'peace' | 'pinch';

export type FingerCurlTuple = [number, number, number, number, number];

export interface HandControls {
  target: HandTargetSide;
  preset: HandPosePresetId;
  spread: number;
  leftDigits: FingerCurlTuple;
  rightDigits: FingerCurlTuple;
}

export interface RigStats {
  boneCount: number;
  fingerBoneCount: number;
  draggableJointCount: number;
}

export interface CharacterCheckpoint {
  id: string;
  name: string;
  createdAt: number;
  persona: PersonaId;
  outfit: OutfitState;
  pose: PoseId;
  expression?: ExpressionId;
  timeOfDay: TimeOfDayId;
  weather: WeatherId;
  realismQuality: RealismQuality;
  manualJoints: JointPoseMap;
  bodyTransform: BodyTransform;
  proportions?: BodyProportions;
  facialControls?: FacialControls;
  handControls?: HandControls;
  voiceSettings: VoiceSettings;
  identityScore: number | null;
  memories: MemoryFact[];
  chatCount: number;
}
