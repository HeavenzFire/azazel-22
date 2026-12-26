import {
  BodyProportions,
  BodyTransform,
  FacialControls,
  FingerCurlTuple,
  HandControls,
  HandPosePresetId,
  JointPoseMap,
  PoseableJointId,
  SavedPose,
} from '../types/world';

export const POSEABLE_JOINT_IDS: PoseableJointId[] = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'leftUpperArm',
  'rightUpperArm',
  'leftForearm',
  'rightForearm',
  'leftHand',
  'rightHand',
  'leftThigh',
  'rightThigh',
  'leftShin',
  'rightShin',
  'leftFoot',
  'rightFoot',
];

export const JOINT_LABELS: Record<PoseableJointId, string> = {
  hips: 'Hips',
  spine: 'Waist',
  chest: 'Chest',
  neck: 'Neck',
  head: 'Head',
  leftUpperArm: 'L Shoulder',
  rightUpperArm: 'R Shoulder',
  leftForearm: 'L Elbow',
  rightForearm: 'R Elbow',
  leftHand: 'L Wrist',
  rightHand: 'R Wrist',
  leftThigh: 'L Hip',
  rightThigh: 'R Hip',
  leftShin: 'L Knee',
  rightShin: 'R Knee',
  leftFoot: 'L Ankle',
  rightFoot: 'R Ankle',
};

export const NEUTRAL_BODY_TRANSFORM: BodyTransform = {
  yaw: 0,
  pitch: 0,
  roll: 0,
};

export const DEFAULT_BODY_PROPORTIONS: BodyProportions = {
  height: 1.0,
  shoulderWidth: 1.0,
  waistWidth: 1.0,
  hipWidth: 1.0,
  limbLength: 1.0,
  headScale: 1.0,
};

export const DEFAULT_FACIAL_CONTROLS: FacialControls = {
  mode: 'auto',
  blink: 0,
  gazeX: 0,
  gazeY: 0,
  brow: 0,
  jaw: 0,
  lips: 0.12,
};

export const HAND_PRESET_CURLS: Record<HandPosePresetId, { label: string; digits: FingerCurlTuple; spread: number }> = {
  relaxed: { label: 'Relaxed', digits: [0.16, 0.14, 0.22, 0.30, 0.38], spread: 0.22 },
  open: { label: 'Open', digits: [0.05, 0.04, 0.04, 0.05, 0.06], spread: 0.85 },
  fist: { label: 'Fist', digits: [0.85, 1.0, 1.0, 1.0, 1.0], spread: 0.0 },
  point: { label: 'Point', digits: [0.68, 0.04, 0.96, 0.98, 0.98], spread: 0.15 },
  peace: { label: 'Peace', digits: [0.74, 0.05, 0.07, 0.96, 0.96], spread: 0.62 },
  pinch: { label: 'Pinch', digits: [0.76, 0.72, 0.14, 0.22, 0.28], spread: 0.32 },
};

export const DEFAULT_HAND_CONTROLS: HandControls = {
  target: 'both',
  preset: 'relaxed',
  spread: HAND_PRESET_CURLS.relaxed.spread,
  leftDigits: [...HAND_PRESET_CURLS.relaxed.digits] as FingerCurlTuple,
  rightDigits: [...HAND_PRESET_CURLS.relaxed.digits] as FingerCurlTuple,
};

export const FINGER_LABELS: readonly string[] = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

export const BUILT_IN_POSE_PRESETS: SavedPose[] = [
  {
    id: 'preset-neutral',
    name: 'Neutral',
    builtIn: true,
    joints: {},
    bodyTransform: { yaw: 0, pitch: 0, roll: 0 },
  },
  {
    id: 'preset-contrapposto',
    name: 'Contrapposto',
    builtIn: true,
    bodyTransform: { yaw: -14, pitch: 0, roll: 0 },
    joints: {
      hips: { x: 0.04, y: 0.14, z: 0.12 },
      spine: { x: -0.02, y: -0.08, z: -0.09 },
      chest: { x: -0.04, y: -0.06, z: -0.06 },
      neck: { x: 0.03, y: 0.12, z: -0.04 },
      head: { x: -0.04, y: 0.16, z: 0.06 },
      leftUpperArm: { x: 0.08, y: 0.0, z: -0.06 },
      rightUpperArm: { x: -0.10, y: 0.0, z: 0.14 },
      leftForearm: { x: -0.25, y: -0.15, z: 0 },
      rightForearm: { x: -0.18, y: 0.12, z: 0 },
      leftThigh: { x: -0.06, y: 0.06, z: -0.06 },
      rightThigh: { x: -0.14, y: -0.12, z: 0.08 },
      rightShin: { x: 0.24, y: 0, z: 0 },
      rightFoot: { x: -0.12, y: 0, z: 0 },
    },
  },
  {
    id: 'preset-hands-hips',
    name: 'Hands on Hips',
    builtIn: true,
    bodyTransform: { yaw: 12, pitch: -2, roll: 0 },
    joints: {
      hips: { x: 0.02, y: -0.1, z: -0.08 },
      spine: { x: -0.04, y: 0.06, z: 0.05 },
      chest: { x: -0.06, y: 0.05, z: 0.04 },
      head: { x: 0.02, y: -0.14, z: -0.04 },
      leftUpperArm: { x: 0.24, y: 0.14, z: 0.56 },
      rightUpperArm: { x: 0.24, y: -0.14, z: -0.56 },
      leftForearm: { x: -0.46, y: 0.05, z: -1.32 },
      rightForearm: { x: -0.46, y: -0.05, z: 1.32 },
      leftHand: { x: 0.0, y: 0.0, z: -0.22 },
      rightHand: { x: 0.0, y: 0.0, z: 0.22 },
      leftThigh: { x: 0.0, y: 0.08, z: 0.08 },
      rightThigh: { x: -0.06, y: -0.08, z: -0.06 },
      rightShin: { x: 0.12, y: 0, z: 0 },
    },
  },
  {
    id: 'preset-cheer-v',
    name: 'Cheer High-V',
    builtIn: true,
    bodyTransform: { yaw: 0, pitch: -3, roll: 0 },
    joints: {
      chest: { x: -0.12, y: 0, z: 0 },
      neck: { x: -0.06, y: 0, z: 0 },
      head: { x: -0.08, y: 0, z: 0 },
      leftUpperArm: { x: -0.14, y: 0.08, z: 2.38 },
      rightUpperArm: { x: -0.14, y: -0.08, z: -2.38 },
      leftForearm: { x: -0.06, y: 0, z: 0 },
      rightForearm: { x: -0.06, y: 0, z: 0 },
      leftThigh: { x: -0.04, y: 0.08, z: 0.12 },
      rightThigh: { x: -0.04, y: -0.08, z: -0.12 },
    },
  },
  {
    id: 'preset-cheer-touchdown',
    name: 'Touchdown',
    builtIn: true,
    bodyTransform: { yaw: 0, pitch: -2, roll: 0 },
    joints: {
      spine: { x: -0.05, y: 0, z: 0 },
      chest: { x: -0.10, y: 0, z: 0 },
      head: { x: -0.08, y: 0, z: 0 },
      leftUpperArm: { x: -0.08, y: 0.0, z: 2.94 },
      rightUpperArm: { x: -0.08, y: 0.0, z: -2.94 },
      leftForearm: { x: -0.04, y: 0, z: 0 },
      rightForearm: { x: -0.04, y: 0, z: 0 },
      leftThigh: { x: -0.03, y: 0.04, z: 0.06 },
      rightThigh: { x: -0.03, y: -0.04, z: -0.06 },
    },
  },
  {
    id: 'preset-cheer-liberty',
    name: 'Liberty',
    builtIn: true,
    bodyTransform: { yaw: 8, pitch: 0, roll: 0 },
    joints: {
      hips: { x: 0.04, y: -0.06, z: 0.06 },
      chest: { x: -0.08, y: 0.06, z: -0.04 },
      head: { x: -0.06, y: -0.08, z: 0.02 },
      leftUpperArm: { x: -0.12, y: 0.08, z: 2.42 },
      rightUpperArm: { x: -0.12, y: -0.08, z: -2.42 },
      leftForearm: { x: -0.06, y: 0, z: 0 },
      rightForearm: { x: -0.06, y: 0, z: 0 },
      rightThigh: { x: -1.18, y: -0.08, z: -0.18 },
      rightShin: { x: 1.52, y: 0, z: 0 },
      rightFoot: { x: 0.45, y: 0, z: 0 },
    },
  },
  {
    id: 'preset-dance-groove',
    name: 'Dance Groove',
    builtIn: true,
    bodyTransform: { yaw: -16, pitch: 2, roll: 0 },
    joints: {
      hips: { x: 0.06, y: -0.20, z: 0.14 },
      spine: { x: -0.04, y: 0.18, z: -0.10 },
      chest: { x: -0.08, y: 0.22, z: -0.08 },
      head: { x: -0.04, y: 0.14, z: 0.08 },
      leftUpperArm: { x: -0.35, y: 0.15, z: 1.18 },
      leftForearm: { x: -0.95, y: 0.25, z: -0.25 },
      rightUpperArm: { x: 0.22, y: -0.10, z: -0.45 },
      rightForearm: { x: -0.78, y: -0.15, z: 0.45 },
      leftThigh: { x: -0.24, y: 0.06, z: 0.10 },
      leftShin: { x: 0.34, y: 0, z: 0 },
      rightThigh: { x: 0.10, y: -0.12, z: -0.08 },
      rightShin: { x: 0.16, y: 0, z: 0 },
    },
  },
  {
    id: 'preset-arabesque',
    name: 'Arabesque',
    builtIn: true,
    bodyTransform: { yaw: 24, pitch: 12, roll: 0 },
    joints: {
      spine: { x: -0.16, y: -0.08, z: 0 },
      chest: { x: -0.22, y: -0.10, z: 0 },
      neck: { x: -0.14, y: 0.12, z: 0 },
      head: { x: -0.12, y: 0.18, z: 0 },
      leftUpperArm: { x: -1.18, y: 0.10, z: 0.22 },
      leftForearm: { x: -0.18, y: 0, z: 0 },
      rightUpperArm: { x: 0.42, y: -0.15, z: -1.08 },
      rightForearm: { x: -0.22, y: 0, z: 0 },
      leftThigh: { x: -0.12, y: 0.04, z: 0 },
      leftShin: { x: 0.06, y: 0, z: 0 },
      rightThigh: { x: 1.04, y: -0.05, z: -0.04 },
      rightShin: { x: 0.14, y: 0, z: 0 },
      rightFoot: { x: 0.48, y: 0, z: 0 },
    },
  },
  {
    id: 'preset-wave',
    name: 'Wave',
    builtIn: true,
    bodyTransform: { yaw: 8, pitch: 0, roll: 0 },
    joints: {
      hips: { x: 0, y: 0.06, z: -0.05 },
      chest: { x: -0.03, y: -0.06, z: 0.04 },
      head: { x: -0.04, y: -0.06, z: -0.08 },
      leftUpperArm: { x: -0.05, y: 0.05, z: 2.02 },
      leftForearm: { x: -0.62, y: 0.2, z: -0.35 },
      leftHand: { x: 0.0, y: 0.1, z: -0.18 },
      rightUpperArm: { x: 0.05, y: 0, z: -0.08 },
      rightForearm: { x: -0.22, y: 0.15, z: 0 },
      rightThigh: { x: -0.06, y: -0.06, z: -0.04 },
      rightShin: { x: 0.14, y: 0, z: 0 },
    },
  },
  {
    id: 'preset-twist',
    name: 'Dynamic Twist',
    builtIn: true,
    bodyTransform: { yaw: -24, pitch: 4, roll: 0 },
    joints: {
      hips: { x: 0.08, y: -0.28, z: 0.08 },
      spine: { x: -0.04, y: 0.24, z: -0.04 },
      chest: { x: -0.06, y: 0.28, z: -0.04 },
      neck: { x: 0.04, y: 0.16, z: 0 },
      head: { x: -0.02, y: 0.24, z: -0.06 },
      leftUpperArm: { x: -0.65, y: 0.2, z: 0.45 },
      rightUpperArm: { x: 0.45, y: -0.2, z: -0.52 },
      leftForearm: { x: -0.58, y: -0.25, z: 0 },
      rightForearm: { x: -0.45, y: 0.25, z: 0 },
      leftThigh: { x: -0.32, y: 0.05, z: 0.08 },
      leftShin: { x: 0.42, y: 0, z: 0 },
      rightThigh: { x: 0.24, y: -0.05, z: -0.06 },
      rightShin: { x: 0.16, y: 0, z: 0 },
    },
  },
  {
    id: 'preset-float',
    name: 'Weightless',
    builtIn: true,
    bodyTransform: { yaw: 18, pitch: 22, roll: -12 },
    joints: {
      spine: { x: -0.14, y: 0.08, z: 0.06 },
      chest: { x: -0.16, y: 0.10, z: 0.05 },
      head: { x: -0.18, y: -0.14, z: 0.08 },
      leftUpperArm: { x: -0.35, y: 0.1, z: 1.15 },
      rightUpperArm: { x: -0.42, y: -0.1, z: -0.92 },
      leftForearm: { x: -0.38, y: 0, z: 0 },
      rightForearm: { x: -0.52, y: 0, z: 0 },
      leftThigh: { x: 0.18, y: 0.04, z: 0.14 },
      leftShin: { x: 0.48, y: 0, z: 0 },
      rightThigh: { x: -0.24, y: -0.04, z: -0.08 },
      rightShin: { x: 0.65, y: 0, z: 0 },
      leftFoot: { x: 0.42, y: 0, z: 0 },
      rightFoot: { x: 0.48, y: 0, z: 0 },
    },
  },
];

const STORAGE_KEY = 'azazel_saved_poses_v1';

export function loadSavedPoses(): SavedPose[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is SavedPose =>
        p &&
        typeof p.id === 'string' &&
        typeof p.name === 'string' &&
        p.joints &&
        typeof p.joints === 'object' &&
        p.bodyTransform &&
        typeof p.bodyTransform.yaw === 'number' &&
        typeof p.bodyTransform.pitch === 'number' &&
        typeof p.bodyTransform.roll === 'number'
    );
  } catch {
    return [];
  }
}

export function persistSavedPoses(poses: SavedPose[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(poses));
  } catch {
    // ignore storage quota errors
  }
}

export function cloneJointMap(map: JointPoseMap): JointPoseMap {
  const out: JointPoseMap = {};
  for (const key of POSEABLE_JOINT_IDS) {
    const val = map[key];
    if (val) {
      out[key] = { x: val.x, y: val.y, z: val.z };
    }
  }
  return out;
}
