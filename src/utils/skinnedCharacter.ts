import * as THREE from 'three';
import {
  BodyProportions,
  ExpressionId,
  FacialControls,
  FacingView,
  HandControls,
  JointPoseMap,
  OutfitState,
  PersonaId,
  PoseableJointId,
  PoseId,
  RealismQuality,
} from '../types/world';
import {
  DEFAULT_BODY_PROPORTIONS,
  DEFAULT_FACIAL_CONTROLS,
  DEFAULT_HAND_CONTROLS,
  POSEABLE_JOINT_IDS,
} from '../data/posePresets';
import { CharacterPbrTextures } from './skinTextures';
import { ProjectedOutfitTextures } from './turnaroundProjection';
import { FABRIC_PALETTES, FabricPalette } from './wardrobe';

function findFabricPalette(id: OutfitState['fabric']): FabricPalette {
  return FABRIC_PALETTES.find((p) => p.id === id) ?? FABRIC_PALETTES[0];
}

export interface RigJoints {
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  upperChest: THREE.Bone;
  neck: THREE.Bone;
  head: THREE.Bone;
  jaw: THREE.Bone;
  leftEye: THREE.Bone;
  rightEye: THREE.Bone;
  leftClavicle: THREE.Bone;
  rightClavicle: THREE.Bone;
  leftUpperArm: THREE.Bone;
  rightUpperArm: THREE.Bone;
  leftForearm: THREE.Bone;
  rightForearm: THREE.Bone;
  leftHand: THREE.Bone;
  rightHand: THREE.Bone;
  leftThigh: THREE.Bone;
  rightThigh: THREE.Bone;
  leftShin: THREE.Bone;
  rightShin: THREE.Bone;
  leftFoot: THREE.Bone;
  rightFoot: THREE.Bone;
  leftToe: THREE.Bone;
  rightToe: THREE.Bone;
  leftFingers: THREE.Bone[][];
  rightFingers: THREE.Bone[][];
}

export interface SkinnedCharacterRig {
  persona: PersonaId;
  root: THREE.Group;
  skeleton: THREE.Skeleton;
  boneCount: number;
  fingerBoneCount: number;
  joints: RigJoints;
  skinMesh: THREE.SkinnedMesh;
  skinMaterial: THREE.MeshPhysicalMaterial;
  muscleMesh: THREE.SkinnedMesh;
  muscleMaterial: THREE.MeshStandardMaterial;
  skeletonGroup: THREE.Group;
  breathGroup: THREE.Group;
  skeletonHelper: THREE.SkeletonHelper;
  leftPom: THREE.Group;
  rightPom: THREE.Group;
  hairLocks: Array<{
    mesh: THREE.Mesh;
    baseRotX: number;
    baseRotZ: number;
    phase: number;
    curX: number;
    velX: number;
    curZ: number;
    velZ: number;
    isFlyaway?: boolean;
  }>;
  garmentMeshes: THREE.Object3D[];
  jointHandles: Map<PoseableJointId, THREE.Mesh>;
  setJointHandlesVisible: (
    visible: boolean,
    activeId?: PoseableJointId | null,
    hoveredId?: PoseableJointId | null
  ) => void;
  setProjectedTextures: (texSet: ProjectedOutfitTextures, faceHiRes?: THREE.Texture | null) => void;
  setFaceHiResTexture: (tex: THREE.Texture | null) => void;
  setLightingMood: (isDaylight: boolean) => void;
  setRealismQuality: (quality: RealismQuality) => void;
  applyOutfit: (outfit: OutfitState) => void;
  setSkinOpacity: (alpha: number) => void;
  setAnatomyVisibility: (opts: {
    muscle: number;
    skeleton: number;
    breath: number;
    breathPhase: number;
    showRig: boolean;
  }) => void;
  updateLife: (opts: {
    elapsed: number;
    dt: number;
    pose: PoseId;
    isMoving: boolean;
    isRunning: boolean;
    isAutoRoaming: boolean;
    moveSpeed?: number;
    isInWater: boolean;
    isRaining: boolean;
    isWindy: boolean;
    mirrorMode: boolean;
    gazeX: number;
    gazeY: number;
    blink: number;
    breathWave: number;
    breathAmp: number;
    weightShift: number;
    moveLagX: number;
    moveLagZ: number;
    mouthOpen?: number;
    expression?: ExpressionId;
    proportions?: BodyProportions;
    facialControls?: FacialControls;
    handControls?: HandControls;
    manualJoints?: JointPoseMap;
    poseEditMode?: boolean;
  }) => void;
  copyPoseFrom: (source: SkinnedCharacterRig) => void;
  dispose: () => void;
}

// ---------- Persona-Calibrated Anatomical Proportions ----------

interface BodyCalibration {
  craniumY: number;
  eyesY: number;
  eyeHalfSep: number;
  noseTopY: number;
  noseTipY: number;
  lipsY: number;
  chinY: number;
  neckTopY: number;
  neckBaseY: number;
  shoulderX: number;
  shoulderY: number;
  elbowX: number;
  elbowY: number;
  wristX: number;
  wristY: number;
  palmX: number;
  palmY: number;
  palmShiftX: number;
  thighX: number;
  kneeX: number;
  ankleX: number;
  armDropBase: number;
  hairBackDepth: number;
  bustScale: number;
}

const CALIBRATION: Record<PersonaId, BodyCalibration> = {
  azazel: {
    craniumY: 1.584,
    eyesY: 1.558,
    eyeHalfSep: 0.0325,
    noseTopY: 1.572,
    noseTipY: 1.523,
    lipsY: 1.490,
    chinY: 1.460,
    neckTopY: 1.472,
    neckBaseY: 1.375,
    shoulderX: 0.162,
    shoulderY: 1.352,
    elbowX: 0.242,
    elbowY: 1.115,
    wristX: 0.332,
    wristY: 0.895,
    palmX: 0.348,
    palmY: 0.844,
    palmShiftX: 0,
    thighX: 0.092,
    kneeX: 0.098,
    ankleX: 0.114,
    armDropBase: 0.095,
    hairBackDepth: 0.058,
    bustScale: 1.0,
  },
  real: {
    craniumY: 1.602,
    eyesY: 1.581,
    eyeHalfSep: 0.0325,
    noseTopY: 1.594,
    noseTipY: 1.536,
    lipsY: 1.516,
    chinY: 1.472,
    neckTopY: 1.490,
    neckBaseY: 1.385,
    shoulderX: 0.154,
    shoulderY: 1.368,
    elbowX: 0.192,
    elbowY: 1.122,
    wristX: 0.218,
    wristY: 0.902,
    palmX: 0.226,
    palmY: 0.848,
    palmShiftX: -0.122,
    thighX: 0.086,
    kneeX: 0.088,
    ankleX: 0.088,
    armDropBase: -0.048,
    hairBackDepth: 0.048,
    bustScale: 0.94,
  },
};

// ---------- SDF Primitives (strictly inside implicit field, never rendered as standalone primitives) ----------

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

function sdEllipsoid(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): number {
  const dx = (px - cx) / rx;
  const dy = (py - cy) / ry;
  const dz = (pz - cz) / rz;
  const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const k1 = Math.sqrt((dx / rx) * (dx / rx) + (dy / ry) * (dy / ry) + (dz / rz) * (dz / rz));
  return (k0 * (k0 - 1.0)) / Math.max(k1, 1e-6);
}

function sdTaperedCapsule(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  ra: number,
  rb: number
): number {
  const pax = px - ax;
  const pay = py - ay;
  const paz = pz - az;
  const bax = bx - ax;
  const bay = by - ay;
  const baz = bz - az;
  const dotBA = bax * bax + bay * bay + baz * baz;
  const h = clamp01((pax * bax + pay * bay + paz * baz) / Math.max(dotBA, 1e-6));
  const dx = pax - bax * h;
  const dy = pay - bay * h;
  const dz = paz - baz * h;
  const r = ra + (rb - ra) * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
}

interface FingerDef {
  name: string;
  base: [number, number, number];
  mid: [number, number, number];
  knuckle: [number, number, number];
  tip: [number, number, number];
  r0: number;
  r1: number;
  r2: number;
}

function getFingerDefs(side: 1 | -1, persona: PersonaId): FingerDef[] {
  const sx = CALIBRATION[persona].palmShiftX;
  const sy = persona === 'real' ? 0.005 : 0;
  const s = (x: number, y: number, z: number): [number, number, number] => [
    side * (x + sx),
    y + sy,
    z,
  ];
  // Real-woman fingers hang slightly closer together toward thighs
  const spread = persona === 'real' ? 0.72 : 1.0;
  const ox = (delta: number) => 0.348 + sx + (delta - 0.348) * spread;

  return [
    {
      name: 'Thumb',
      base: s(ox(0.320) - sx, 0.858, 0.036),
      mid: s(ox(0.308) - sx, 0.832, 0.044),
      knuckle: s(ox(0.304) - sx, 0.810, 0.048),
      tip: s(ox(0.306) - sx, 0.790, 0.048),
      r0: 0.0082,
      r1: 0.0072,
      r2: 0.0062,
    },
    {
      name: 'Index',
      base: s(ox(0.328) - sx, 0.822, 0.032),
      mid: s(ox(0.325) - sx, 0.796, 0.035),
      knuckle: s(ox(0.324) - sx, 0.774, 0.036),
      tip: s(ox(0.324) - sx, 0.754, 0.036),
      r0: 0.0075,
      r1: 0.0065,
      r2: 0.0055,
    },
    {
      name: 'Middle',
      base: s(ox(0.346) - sx, 0.819, 0.030),
      mid: s(ox(0.347) - sx, 0.790, 0.032),
      knuckle: s(ox(0.348) - sx, 0.766, 0.033),
      tip: s(ox(0.349) - sx, 0.744, 0.033),
      r0: 0.0077,
      r1: 0.0067,
      r2: 0.0057,
    },
    {
      name: 'Ring',
      base: s(ox(0.365) - sx, 0.821, 0.027),
      mid: s(ox(0.368) - sx, 0.795, 0.029),
      knuckle: s(ox(0.371) - sx, 0.773, 0.030),
      tip: s(ox(0.372) - sx, 0.754, 0.030),
      r0: 0.0073,
      r1: 0.0063,
      r2: 0.0054,
    },
    {
      name: 'Pinky',
      base: s(ox(0.382) - sx, 0.828, 0.023),
      mid: s(ox(0.386) - sx, 0.806, 0.025),
      knuckle: s(ox(0.389) - sx, 0.788, 0.026),
      tip: s(ox(0.391) - sx, 0.772, 0.026),
      r0: 0.0067,
      r1: 0.0059,
      r2: 0.0050,
    },
  ];
}

// Millimeter-calibrated continuous female SDF parameterized per persona
function evaluateBodySDF(px: number, py: number, pz: number, persona: PersonaId): number {
  const ax = Math.abs(px);
  if (ax > 0.44 || py < -0.04 || py > 1.74 || pz < -0.18 || pz > 0.22) {
    return 0.12;
  }

  const cal = CALIBRATION[persona];
  let d = 10.0;

  // --- Head, Hair Crown Volume, Neck, Trapezius & Clavicles ---
  if (py > 1.32) {
    const dyFace = cal.eyesY - 1.558;
    const cranium = sdEllipsoid(px, py, pz, 0, cal.craniumY, -0.006, 0.077, 0.098, 0.093);
    const hairBack = sdEllipsoid(
      px,
      py,
      pz,
      0,
      cal.craniumY - 0.042,
      -0.044,
      0.080,
      0.118,
      cal.hairBackDepth
    );
    const jaw = sdTaperedCapsule(
      px,
      py,
      pz,
      0,
      cal.lipsY + 0.042,
      0.020,
      0,
      cal.chinY,
      0.040,
      0.056,
      0.024
    );
    let head = smin(cranium, jaw, 0.027);
    head = smin(head, hairBack, 0.030);

    // Sculpted cheekbones, orbital sockets, recessed eyeballs, nose bridge, alar nostrils with hollow cavities, philtrum & lips
    const cheek = sdEllipsoid(ax, py, pz, 0.038, 1.534 + dyFace, 0.050, 0.024, 0.020, 0.023);
    const eyeSocket = sdEllipsoid(ax, py, pz, cal.eyeHalfSep * 0.85, cal.eyesY, 0.080, 0.0185, 0.0110, 0.0175);
    const eyeball = sdEllipsoid(ax, py, pz, cal.eyeHalfSep * 0.85, cal.eyesY, 0.063, 0.0102, 0.0074, 0.0098);
    const nose = sdTaperedCapsule(px, py, pz, 0, cal.noseTopY, 0.068, 0, cal.noseTipY, 0.096, 0.0066, 0.0086);
    const nostril = sdEllipsoid(ax, py, pz, 0.0090, cal.noseTipY, 0.085, 0.0062, 0.0052, 0.0074);
    const nostrilHollow = sdEllipsoid(ax, py, pz, 0.0058, cal.noseTipY - 0.0042, 0.086, 0.0032, 0.0036, 0.0046);
    const philtrumDimple = sdEllipsoid(px, py, pz, 0, (cal.noseTipY + cal.lipsY) * 0.5, 0.082, 0.0032, 0.0055, 0.005);
    const upperLip = sdEllipsoid(px, py, pz, 0, cal.lipsY + 0.0045, 0.074, 0.0180, 0.0054, 0.0105);
    const lowerLip = sdEllipsoid(px, py, pz, 0, cal.lipsY - 0.0055, 0.072, 0.0158, 0.0058, 0.0105);

    head = smax(head, -eyeSocket, 0.008);
    head = smin(head, eyeball, 0.004);
    head = smin(head, cheek, 0.017);
    head = smin(head, nose, 0.009);
    head = smin(head, nostril, 0.0046);
    head = smax(head, -nostrilHollow, 0.0022);
    head = smax(head, -philtrumDimple, 0.003);
    head = smin(head, upperLip, 0.0048);
    head = smin(head, lowerLip, 0.0048);

    const brow = sdEllipsoid(ax, py, pz, 0.029, cal.eyesY + 0.019, 0.072, 0.023, 0.0080, 0.017);
    const ear = sdEllipsoid(ax, py, pz, 0.071, cal.eyesY - 0.006, -0.006, 0.0082, 0.023, 0.014);
    const earHollow = sdEllipsoid(ax, py, pz, 0.077, cal.eyesY - 0.006, -0.003, 0.0046, 0.013, 0.0075);
    head = smin(head, brow, 0.010);
    head = smin(head, ear, 0.0075);
    head = smax(head, -earHollow, 0.0028);

    const neck = sdTaperedCapsule(px, py, pz, 0, cal.neckBaseY, -0.006, 0, cal.neckTopY, 0.004, 0.046, 0.041);
    const sterno = sdTaperedCapsule(
      ax,
      py,
      pz,
      0.010,
      cal.neckBaseY - 0.010,
      0.044,
      0.039,
      cal.neckTopY - 0.005,
      -0.002,
      0.0098,
      0.0085
    );
    const trap = sdTaperedCapsule(
      ax,
      py,
      pz,
      0.040,
      cal.neckBaseY + 0.035,
      -0.012,
      cal.shoulderX - 0.020,
      cal.shoulderY + 0.008,
      -0.006,
      0.033,
      0.029
    );
    const clavicle = sdTaperedCapsule(
      ax,
      py,
      pz,
      0.016,
      cal.shoulderY + 0.008,
      0.056,
      cal.shoulderX - 0.026,
      cal.shoulderY + 0.014,
      0.016,
      0.0112,
      0.0098
    );
    const sternalNotch = sdEllipsoid(px, py, pz, 0, cal.shoulderY + 0.010, 0.062, 0.013, 0.011, 0.014);

    d = smin(head, smin(neck, trap, 0.034), 0.028);
    d = smin(d, sterno, 0.012);
    d = smin(d, clavicle, 0.013);
    d = smax(d, -sternalNotch, 0.009);
  }

  // --- Continuous Torso, Bust, Waist, Iliac Curve, Spine Furrow & Glutes ---
  if (py > 0.72 && py < 1.44) {
    const upperChest = sdEllipsoid(px, py, pz, 0, 1.262, 0.012, 0.132, 0.122, 0.088);
    const ribcage = sdEllipsoid(px, py, pz, 0, 1.152, 0.022, 0.114, 0.112, 0.080);
    const waist = sdEllipsoid(px, py, pz, 0, 1.042, 0.030, 0.104, 0.096, 0.070);
    const pelvis = sdEllipsoid(px, py, pz, 0, 0.896, 0.014, 0.152, 0.120, 0.088);

    const bs = cal.bustScale;
    const bust = sdEllipsoid(ax, py, pz, 0.062, 1.222, 0.075, 0.062 * bs, 0.060 * bs, 0.068 * bs);
    const scapula = sdEllipsoid(ax, py, pz, 0.066, 1.275, -0.056, 0.043, 0.062, 0.028);
    const erector = sdTaperedCapsule(ax, py, pz, 0.028, 0.945, -0.064, 0.032, 1.340, -0.058, 0.025, 0.021);
    const spineGroove = sdTaperedCapsule(px, py, pz, 0, 0.935, -0.082, 0, 1.355, -0.076, 0.012, 0.009);
    const iliac = sdEllipsoid(ax, py, pz, 0.116, 0.944, 0.040, 0.031, 0.044, 0.041);
    const glute = sdEllipsoid(ax, py, pz, 0.070, 0.868, -0.045, 0.076, 0.086, 0.070);
    const sacralDimple = sdEllipsoid(ax, py, pz, 0.034, 0.922, -0.088, 0.008, 0.009, 0.010);
    const lumbarHollow = sdEllipsoid(px, py, pz, 0, 1.028, -0.074, 0.058, 0.062, 0.038);
    const navel = sdEllipsoid(px, py, pz, 0, 1.012, 0.100, 0.007, 0.008, 0.0085);
    const upperHairDrape = sdEllipsoid(px, py, pz, 0, 1.365, -0.072, 0.078, 0.105, 0.030);

    let torso = smin(upperChest, ribcage, 0.064);
    torso = smin(torso, waist, 0.056);
    torso = smin(torso, pelvis, 0.068);
    torso = smin(torso, bust, 0.044);
    torso = smin(torso, scapula, 0.022);
    torso = smin(torso, erector, 0.020);
    torso = smin(torso, iliac, 0.024);
    torso = smin(torso, glute, 0.046);
    torso = smax(torso, -lumbarHollow, 0.024);
    torso = smax(torso, -spineGroove, 0.010);
    torso = smax(torso, -sacralDimple, 0.006);
    torso = smax(torso, -navel, 0.007);
    torso = smin(torso, upperHairDrape, 0.028);

    d = smin(d, torso, 0.040);
  }

  // --- Arms Calibrated to Persona Bind Pose (Hanging Natural vs A-Pose) + Palms + 5 Fingers ---
  if (py > 0.72 && py < 1.44 && ax > 0.095) {
    const deltoid = sdEllipsoid(ax, py, pz, cal.shoulderX, cal.shoulderY, 0.004, 0.045, 0.050, 0.043);
    const upperArm = sdTaperedCapsule(
      ax,
      py,
      pz,
      cal.shoulderX + 0.002,
      cal.shoulderY,
      0.004,
      cal.elbowX,
      cal.elbowY,
      0.010,
      0.039,
      0.032
    );
    const bicep = sdEllipsoid(
      ax,
      py,
      pz,
      (cal.shoulderX + cal.elbowX) * 0.5,
      (cal.shoulderY + cal.elbowY) * 0.5,
      0.020,
      0.025,
      0.054,
      0.027
    );
    const forearm = sdTaperedCapsule(
      ax,
      py,
      pz,
      cal.elbowX,
      cal.elbowY,
      0.010,
      cal.wristX,
      cal.wristY,
      0.026,
      0.032,
      0.021
    );
    let arm = smin(deltoid, upperArm, 0.028);
    arm = smin(arm, bicep, 0.019);
    arm = smin(arm, forearm, 0.021);

    const wrist = sdTaperedCapsule(
      ax,
      py,
      pz,
      cal.wristX,
      cal.wristY,
      0.026,
      cal.palmX,
      cal.palmY + 0.014,
      0.030,
      0.020,
      0.022
    );
    const palm = sdEllipsoid(ax, py, pz, cal.palmX, cal.palmY, 0.030, 0.029, 0.033, 0.012);
    const thenar = sdEllipsoid(ax, py, pz, cal.palmX - 0.018, cal.palmY + 0.008, 0.036, 0.013, 0.019, 0.0105);
    let hand = smin(wrist, palm, 0.014);
    hand = smin(hand, thenar, 0.009);

    const fingers = getFingerDefs(1, persona);
    for (let f = 0; f < fingers.length; f++) {
      const fn = fingers[f];
      const f1 = sdTaperedCapsule(ax, py, pz, fn.base[0], fn.base[1], fn.base[2], fn.mid[0], fn.mid[1], fn.mid[2], fn.r0, fn.r1);
      const f2 = sdTaperedCapsule(ax, py, pz, fn.mid[0], fn.mid[1], fn.mid[2], fn.knuckle[0], fn.knuckle[1], fn.knuckle[2], fn.r1, fn.r1 * 0.92);
      const f3 = sdTaperedCapsule(ax, py, pz, fn.knuckle[0], fn.knuckle[1], fn.knuckle[2], fn.tip[0], fn.tip[1], fn.tip[2], fn.r1 * 0.92, fn.r2);
      const knuckMid = sdEllipsoid(ax, py, pz, fn.mid[0], fn.mid[1], fn.mid[2] - fn.r1 * 0.25, fn.r1 * 1.08, fn.r1 * 0.92, fn.r1 * 1.05);
      const knuckDist = sdEllipsoid(ax, py, pz, fn.knuckle[0], fn.knuckle[1], fn.knuckle[2] - fn.r1 * 0.22, fn.r1 * 0.98, fn.r1 * 0.86, fn.r1 * 0.96);
      const fingerD = smin(Math.min(f1, f2, f3), Math.min(knuckMid, knuckDist), 0.0024);
      hand = smin(hand, fingerD, 0.0036);
    }

    arm = smin(arm, hand, 0.014);
    d = smin(d, arm, 0.026);
  }

  // --- Sculpted Legs, Patella, Dual Calf Heads, Achilles, Ankle Bones & 5-Toe Feet ---
  if (py < 0.96) {
    const thigh = sdTaperedCapsule(ax, py, pz, cal.thighX, 0.865, 0.016, cal.kneeX, 0.490, 0.025, 0.079, 0.049);
    const quad = sdEllipsoid(ax, py, pz, (cal.thighX + cal.kneeX) * 0.5, 0.680, 0.038, 0.051, 0.125, 0.047);
    const knee = sdEllipsoid(ax, py, pz, cal.kneeX, 0.486, 0.036, 0.037, 0.042, 0.039);
    const backKneeHollow = sdEllipsoid(ax, py, pz, cal.kneeX, 0.482, -0.026, 0.027, 0.032, 0.022);
    const shin = sdTaperedCapsule(ax, py, pz, cal.kneeX, 0.480, 0.020, cal.ankleX, 0.086, -0.016, 0.044, 0.027);
    const calfMedial = sdEllipsoid(ax, py, pz, cal.ankleX - 0.016, 0.345, -0.014, 0.035, 0.105, 0.041);
    const calfLateral = sdEllipsoid(ax, py, pz, cal.ankleX + 0.010, 0.356, -0.016, 0.033, 0.098, 0.039);
    const achilles = sdTaperedCapsule(ax, py, pz, cal.ankleX, 0.210, -0.034, cal.ankleX, 0.056, -0.046, 0.014, 0.0115);

    const ankle = sdEllipsoid(ax, py, pz, cal.ankleX, 0.072, -0.018, 0.028, 0.034, 0.031);
    const malleolusIn = sdEllipsoid(ax, py, pz, cal.ankleX - 0.024, 0.076, -0.012, 0.0095, 0.0115, 0.0115);
    const malleolusOut = sdEllipsoid(ax, py, pz, cal.ankleX + 0.024, 0.068, -0.018, 0.0095, 0.0115, 0.0115);
    const heel = sdTaperedCapsule(ax, py, pz, cal.ankleX, 0.030, -0.052, cal.ankleX, 0.028, 0.024, 0.027, 0.029);
    const forefoot = sdTaperedCapsule(ax, py, pz, cal.ankleX, 0.024, 0.022, cal.ankleX + 0.001, 0.017, 0.100, 0.034, 0.031);
    const archHollow = sdEllipsoid(ax, py, pz, cal.ankleX - 0.024, 0.004, 0.018, 0.017, 0.015, 0.034);

    let foot = smin(heel, forefoot, 0.020);
    foot = smin(foot, ankle, 0.018);
    foot = smin(foot, malleolusIn, 0.008);
    foot = smin(foot, malleolusOut, 0.008);
    foot = smax(foot, -archHollow, 0.010);

    if (pz > 0.07 && py < 0.05) {
      const toeXs = [-0.021, -0.009, 0.002, 0.012, 0.022];
      const toeZs = [0.132, 0.130, 0.125, 0.117, 0.108];
      const toeRs = [0.0090, 0.0070, 0.0064, 0.0058, 0.0052];
      for (let t = 0; t < 5; t++) {
        const toeCap = sdTaperedCapsule(
          ax,
          py,
          pz,
          cal.ankleX + toeXs[t],
          0.014,
          0.090,
          cal.ankleX + toeXs[t],
          0.011,
          toeZs[t],
          toeRs[t] * 1.05,
          toeRs[t] * 0.85
        );
        foot = smin(foot, toeCap, 0.003);
      }
    }
    foot = smax(foot, -py, 0.006);

    let leg = smin(thigh, quad, 0.036);
    leg = smin(leg, knee, 0.024);
    leg = smax(leg, -backKneeHollow, 0.016);
    leg = smin(leg, shin, 0.024);
    leg = smin(leg, calfMedial, 0.026);
    leg = smin(leg, calfLateral, 0.026);
    leg = smin(leg, achilles, 0.016);
    leg = smin(leg, foot, 0.018);

    d = smin(d, leg, 0.034);
  }

  return d;
}

function evaluateBodyNormal(
  x: number,
  y: number,
  z: number,
  persona: PersonaId,
  out: THREE.Vector3
): THREE.Vector3 {
  const e = 0.0020;
  const nx = evaluateBodySDF(x + e, y, z, persona) - evaluateBodySDF(x - e, y, z, persona);
  const ny = evaluateBodySDF(x, y + e, z, persona) - evaluateBodySDF(x, y - e, z, persona);
  const nz = evaluateBodySDF(x, y, z + e, persona) - evaluateBodySDF(x, y, z - e, persona);
  out.set(nx, ny, nz);
  if (out.lengthSq() < 1e-10) out.set(0, 1, 0);
  else out.normalize();
  return out;
}

// High-resolution adaptive axes with ~4.2mm facial precision & finger bands matching persona
function buildAdaptiveAxes(persona: PersonaId): { xs: number[]; ys: number[]; zs: number[] } {
  const pushSpan = (arr: number[], a: number, b: number, step: number) => {
    const start = arr.length > 0 ? a + step : a;
    for (let v = start; v < b - step * 0.25; v += step) arr.push(v);
    arr.push(b);
  };

  const xs: number[] = [];
  if (persona === 'real') {
    pushSpan(xs, -0.30, -0.26, 0.014);
    pushSpan(xs, -0.26, -0.175, 0.0050); // razor-clean real-woman hanging fingers & hands
    pushSpan(xs, -0.175, -0.078, 0.0086);
    pushSpan(xs, -0.078, 0.078, 0.0044);  // ultra-dense face, eyes, nostrils & lips (~4.4mm)
    pushSpan(xs, 0.078, 0.175, 0.0086);
    pushSpan(xs, 0.175, 0.26, 0.0050);
    pushSpan(xs, 0.26, 0.30, 0.014);
  } else {
    pushSpan(xs, -0.43, -0.405, 0.014);
    pushSpan(xs, -0.405, -0.285, 0.0052); // razor-clean A-pose fingers
    pushSpan(xs, -0.285, -0.175, 0.012);
    pushSpan(xs, -0.175, -0.078, 0.0088);
    pushSpan(xs, -0.078, 0.078, 0.0046);  // ultra-dense face, eyes, nostrils & lips
    pushSpan(xs, 0.078, 0.175, 0.0088);
    pushSpan(xs, 0.175, 0.285, 0.012);
    pushSpan(xs, 0.285, 0.405, 0.0052);
    pushSpan(xs, 0.405, 0.43, 0.014);
  }

  const ys: number[] = [];
  pushSpan(ys, -0.02, 0.12, 0.0085);
  pushSpan(ys, 0.12, 0.72, 0.0096);
  pushSpan(ys, 0.72, 0.92, 0.0084);
  pushSpan(ys, 0.92, 1.44, 0.0090);
  pushSpan(ys, 1.44, 1.66, 0.0044);    // razor-crisp facial anatomy & eyelids (~4.4mm)
  pushSpan(ys, 1.66, 1.72, 0.0095);

  const zs: number[] = [];
  pushSpan(zs, -0.15, -0.04, 0.0090);
  pushSpan(zs, -0.04, 0.01, 0.0078);
  pushSpan(zs, 0.01, 0.115, 0.0048);   // high-detail nose, lips, eye sockets & toes
  pushSpan(zs, 0.115, 0.165, 0.0095);

  return { xs, ys, zs };
}

function extractContinuousBodyGeometry(persona: PersonaId): {
  geometry: THREE.BufferGeometry;
  rawNormals: Float32Array;
} {
  const { xs, ys, zs } = buildAdaptiveAxes(persona);
  const nx = xs.length;
  const ny = ys.length;
  const nz = zs.length;

  const field = new Float32Array(nx * ny * nz);
  const fIdx = (i: number, j: number, k: number) => i + j * nx + k * nx * ny;
  for (let k = 0; k < nz; k++) {
    const z = zs[k];
    for (let j = 0; j < ny; j++) {
      const y = ys[j];
      for (let i = 0; i < nx; i++) {
        field[fIdx(i, j, k)] = evaluateBodySDF(xs[i], y, z, persona);
      }
    }
  }

  const cnx = nx - 1;
  const cny = ny - 1;
  const cnz = nz - 1;
  const cellVert = new Int32Array(cnx * cny * cnz);
  cellVert.fill(-1);
  const cIdx = (i: number, j: number, k: number) => i + j * cnx + k * cnx * cny;

  const cornerOffsets: Array<[number, number, number]> = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const cubeEdges: Array<[number, number]> = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const positions: number[] = [];
  const cv = new Float32Array(8);
  for (let k = 0; k < cnz; k++) {
    for (let j = 0; j < cny; j++) {
      for (let i = 0; i < cnx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const o = cornerOffsets[c];
          const val = field[fIdx(i + o[0], j + o[1], k + o[2])];
          cv[c] = val;
          if (val < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;
        for (let e = 0; e < 12; e++) {
          const [a, b] = cubeEdges[e];
          const va = cv[a];
          const vb = cv[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          const oa = cornerOffsets[a];
          const ob = cornerOffsets[b];
          sx += xs[i + oa[0]] + (xs[i + ob[0]] - xs[i + oa[0]]) * t;
          sy += ys[j + oa[1]] + (ys[j + ob[1]] - ys[j + oa[1]]) * t;
          sz += zs[k + oa[2]] + (zs[k + ob[2]] - zs[k + oa[2]]) * t;
          count++;
        }
        if (count > 0) {
          cellVert[cIdx(i, j, k)] = positions.length / 3;
          positions.push(sx / count, sy / count, sz / count);
        }
      }
    }
  }

  const indices: number[] = [];
  const emitQuad = (v00: number, v10: number, v11: number, v01: number, flip: boolean) => {
    if (v00 < 0 || v10 < 0 || v11 < 0 || v01 < 0) return;
    if (!flip) indices.push(v00, v10, v11, v00, v11, v01);
    else indices.push(v00, v11, v10, v00, v01, v11);
  };

  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const va = field[fIdx(i, j, k)];
        const vb = field[fIdx(i + 1, j, k)];
        if ((va < 0) === (vb < 0)) continue;
        emitQuad(
          cellVert[cIdx(i, j - 1, k - 1)],
          cellVert[cIdx(i, j, k - 1)],
          cellVert[cIdx(i, j, k)],
          cellVert[cIdx(i, j - 1, k)],
          va >= 0
        );
      }
    }
  }
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const va = field[fIdx(i, j, k)];
        const vb = field[fIdx(i, j + 1, k)];
        if ((va < 0) === (vb < 0)) continue;
        emitQuad(
          cellVert[cIdx(i - 1, j, k - 1)],
          cellVert[cIdx(i - 1, j, k)],
          cellVert[cIdx(i, j, k)],
          cellVert[cIdx(i, j, k - 1)],
          va >= 0
        );
      }
    }
  }
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const va = field[fIdx(i, j, k)];
        const vb = field[fIdx(i, j, k + 1)];
        if ((va < 0) === (vb < 0)) continue;
        emitQuad(
          cellVert[cIdx(i - 1, j - 1, k)],
          cellVert[cIdx(i, j - 1, k)],
          cellVert[cIdx(i, j, k)],
          cellVert[cIdx(i - 1, j, k)],
          va >= 0
        );
      }
    }
  }

  const vCount = positions.length / 3;
  const posArr = new Float32Array(positions);
  const adj: number[][] = Array.from({ length: vCount }, () => []);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    adj[a].push(b, c);
    adj[b].push(a, c);
    adj[c].push(a, b);
  }

  const tmpArr = new Float32Array(posArr.length);
  const taubinStep = (weight: number) => {
    for (let v = 0; v < vCount; v++) {
      const nb = adj[v];
      if (nb.length === 0) {
        tmpArr[v * 3] = posArr[v * 3];
        tmpArr[v * 3 + 1] = posArr[v * 3 + 1];
        tmpArr[v * 3 + 2] = posArr[v * 3 + 2];
        continue;
      }
      let mx = 0;
      let my = 0;
      let mz = 0;
      for (let n = 0; n < nb.length; n++) {
        const id = nb[n] * 3;
        mx += posArr[id];
        my += posArr[id + 1];
        mz += posArr[id + 2];
      }
      const inv = 1 / nb.length;
      const vi = v * 3;
      tmpArr[vi] = posArr[vi] + weight * (mx * inv - posArr[vi]);
      tmpArr[vi + 1] = posArr[vi + 1] + weight * (my * inv - posArr[vi + 1]);
      tmpArr[vi + 2] = posArr[vi + 2] + weight * (mz * inv - posArr[vi + 2]);
    }
    posArr.set(tmpArr);
  };
  for (let pass = 0; pass < 5; pass++) {
    taubinStep(0.42);
    taubinStep(-0.44);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const geomNorms = geometry.attributes.normal as THREE.BufferAttribute;
  const rawNormals = new Float32Array(vCount * 3);
  const nTmp = new THREE.Vector3();
  for (let v = 0; v < vCount; v++) {
    evaluateBodyNormal(posArr[v * 3], posArr[v * 3 + 1], posArr[v * 3 + 2], persona, nTmp);
    const gx = geomNorms.getX(v);
    const gy = geomNorms.getY(v);
    const gz = geomNorms.getZ(v);
    let bx = nTmp.x * 0.65 + gx * 0.35;
    let by = nTmp.y * 0.65 + gy * 0.35;
    let bz = nTmp.z * 0.65 + gz * 0.35;
    const len = Math.hypot(bx, by, bz) || 1;
    bx /= len;
    by /= len;
    bz /= len;
    geomNorms.setXYZ(v, bx, by, bz);
    rawNormals[v * 3] = bx;
    rawNormals[v * 3 + 1] = by;
    rawNormals[v * 3 + 2] = bz;
  }
  geomNorms.needsUpdate = true;

  const uvs = new Float32Array(vCount * 2);
  for (let v = 0; v < vCount; v++) {
    const px = posArr[v * 3];
    const py = posArr[v * 3 + 1];
    const pz = posArr[v * 3 + 2];
    const nxv = Math.abs(rawNormals[v * 3]);
    const nzv = Math.abs(rawNormals[v * 3 + 2]);
    if (nxv > nzv * 1.15) {
      uvs[v * 2] = (pz + 0.16) * 2.4;
      uvs[v * 2 + 1] = py * 2.4;
    } else {
      uvs[v * 2] = (px + 0.5) * 2.4;
      uvs[v * 2 + 1] = py * 2.4;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  return { geometry, rawNormals };
}

// ---------- Full 55-Bone Rig (including 30 articulated finger bones) ----------

type LimbRegion = 'core' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';

interface BoneSegment {
  boneIndex: number;
  region: LimbRegion;
  isFinger?: boolean;
  isClavicle?: boolean;
  isUpperArm?: boolean;
  isThigh?: boolean;
  isHips?: boolean;
  isSpine?: boolean;
  isChestOrUpper?: boolean;
  isHeadOrNeck?: boolean;
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  weightScale: number;
}

function buildSkeleton(persona: PersonaId): {
  bones: THREE.Bone[];
  joints: RigJoints;
  segments: BoneSegment[];
} {
  const cal = CALIBRATION[persona];
  const bones: THREE.Bone[] = [];
  const segments: BoneSegment[] = [];

  const mkBone = (
    name: string,
    parent: THREE.Bone | null,
    worldPos: [number, number, number],
    parentWorld: [number, number, number]
  ): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(
      worldPos[0] - parentWorld[0],
      worldPos[1] - parentWorld[1],
      worldPos[2] - parentWorld[2]
    );
    if (parent) parent.add(b);
    bones.push(b);
    return b;
  };

  const addSeg = (
    bone: THREE.Bone,
    a: [number, number, number],
    b: [number, number, number],
    region: LimbRegion,
    weightScale = 1.0,
    flags: Partial<Pick<BoneSegment, 'isFinger' | 'isClavicle' | 'isUpperArm' | 'isThigh' | 'isHips' | 'isSpine' | 'isChestOrUpper' | 'isHeadOrNeck'>> = {}
  ) => {
    segments.push({
      boneIndex: bones.indexOf(bone),
      region,
      ax: a[0], ay: a[1], az: a[2],
      bx: b[0], by: b[1], bz: b[2],
      weightScale,
      ...flags,
    });
  };

  const pHips: [number, number, number] = [0, 0.896, 0.014];
  const pSpine: [number, number, number] = [0, 1.032, 0.030];
  const pChest: [number, number, number] = [0, 1.155, 0.020];
  const pUpper: [number, number, number] = [0, 1.275, 0.012];
  const pNeck: [number, number, number] = [0, cal.neckBaseY + 0.010, -0.004];
  const pHead: [number, number, number] = [0, cal.neckTopY, 0.002];

  const hips = mkBone('Hips', null, pHips, [0, 0, 0]);
  const spine = mkBone('Spine', hips, pSpine, pHips);
  const chest = mkBone('Chest', spine, pChest, pSpine);
  const upperChest = mkBone('UpperChest', chest, pUpper, pChest);
  const neck = mkBone('Neck', upperChest, pNeck, pUpper);
  const head = mkBone('Head', neck, pHead, pNeck);
  const jaw = mkBone('Jaw', head, [0, cal.lipsY + 0.012, 0.022], pHead);
  const leftEye = mkBone('LeftEye', head, [cal.eyeHalfSep, cal.eyesY, 0.068], pHead);
  const rightEye = mkBone('RightEye', head, [-cal.eyeHalfSep, cal.eyesY, 0.068], pHead);

  addSeg(hips, [0, 0.80, 0.012], pSpine, 'core', 1.0, { isHips: true });
  addSeg(spine, pSpine, pChest, 'core', 0.96, { isSpine: true });
  addSeg(chest, pChest, pUpper, 'core', 0.96, { isChestOrUpper: true });
  addSeg(upperChest, pUpper, pNeck, 'core', 0.98, { isChestOrUpper: true });
  addSeg(neck, pNeck, pHead, 'core', 0.96, { isHeadOrNeck: true });
  addSeg(head, pHead, [0, cal.craniumY + 0.08, -0.006], 'core', 1.04, { isHeadOrNeck: true });

  const buildArm = (side: 1 | -1, prefix: 'Left' | 'Right') => {
    const region: LimbRegion = side === 1 ? 'leftArm' : 'rightArm';
    const pClav: [number, number, number] = [side * 0.055, cal.shoulderY + 0.008, 0.010];
    const pShld: [number, number, number] = [side * cal.shoulderX, cal.shoulderY, 0.004];
    const pElbw: [number, number, number] = [side * cal.elbowX, cal.elbowY, 0.010];
    const pWrst: [number, number, number] = [side * cal.wristX, cal.wristY, 0.026];
    const pHand: [number, number, number] = [side * cal.palmX, cal.palmY, 0.030];

    const clav = mkBone(`${prefix}Clavicle`, upperChest, pClav, pUpper);
    const uArm = mkBone(`${prefix}UpperArm`, clav, pShld, pClav);
    const fArm = mkBone(`${prefix}Forearm`, uArm, pElbw, pShld);
    const hand = mkBone(`${prefix}Hand`, fArm, pWrst, pElbw);

    addSeg(clav, pClav, pShld, region, 0.88, { isClavicle: true });
    addSeg(uArm, pShld, pElbw, region, 1.0, { isUpperArm: true });
    addSeg(fArm, pElbw, pWrst, region, 1.0);
    addSeg(hand, pWrst, pHand, region, 0.98);

    const fingerBones: THREE.Bone[][] = [];
    getFingerDefs(side, persona).forEach((fd) => {
      const b1 = mkBone(`${prefix}${fd.name}1`, hand, fd.base, pWrst);
      const b2 = mkBone(`${prefix}${fd.name}2`, b1, fd.mid, fd.base);
      const b3 = mkBone(`${prefix}${fd.name}3`, b2, fd.knuckle, fd.mid);
      // Keep weightScale at 1.0 so fingers only deform their own phalanges and never pull thighs/hips
      addSeg(b1, fd.base, fd.mid, region, 1.0, { isFinger: true });
      addSeg(b2, fd.mid, fd.knuckle, region, 1.0, { isFinger: true });
      addSeg(b3, fd.knuckle, fd.tip, region, 1.0, { isFinger: true });
      fingerBones.push([b1, b2, b3]);
    });

    return { clav, uArm, fArm, hand, fingerBones };
  };

  const buildLeg = (side: 1 | -1, prefix: 'Left' | 'Right') => {
    const region: LimbRegion = side === 1 ? 'leftLeg' : 'rightLeg';
    const pThigh: [number, number, number] = [side * cal.thighX, 0.865, 0.016];
    const pShin: [number, number, number] = [side * cal.kneeX, 0.490, 0.025];
    const pFoot: [number, number, number] = [side * cal.ankleX, 0.072, -0.018];
    const pToe: [number, number, number] = [side * cal.ankleX, 0.024, 0.065];

    const thigh = mkBone(`${prefix}Thigh`, hips, pThigh, pHips);
    const shin = mkBone(`${prefix}Shin`, thigh, pShin, pThigh);
    const foot = mkBone(`${prefix}Foot`, shin, pFoot, pShin);
    const toe = mkBone(`${prefix}Toe`, foot, pToe, pFoot);

    addSeg(thigh, pThigh, pShin, region, 1.0, { isThigh: true });
    addSeg(shin, pShin, pFoot, region, 1.0);
    addSeg(foot, [side * cal.ankleX, 0.032, -0.052], pToe, region, 1.02);
    addSeg(toe, pToe, [side * cal.ankleX, 0.018, 0.132], region, 1.06);

    return { thigh, shin, foot, toe };
  };

  const lArm = buildArm(1, 'Left');
  const rArm = buildArm(-1, 'Right');
  const lLeg = buildLeg(1, 'Left');
  const rLeg = buildLeg(-1, 'Right');

  return {
    bones,
    segments,
    joints: {
      hips, spine, chest, upperChest, neck, head, jaw, leftEye, rightEye,
      leftClavicle: lArm.clav, rightClavicle: rArm.clav,
      leftUpperArm: lArm.uArm, rightUpperArm: rArm.uArm,
      leftForearm: lArm.fArm, rightForearm: rArm.fArm,
      leftHand: lArm.hand, rightHand: rArm.hand,
      leftThigh: lLeg.thigh, rightThigh: rLeg.thigh,
      leftShin: lLeg.shin, rightShin: rLeg.shin,
      leftFoot: lLeg.foot, rightFoot: rLeg.foot,
      leftToe: lLeg.toe, rightToe: rLeg.toe,
      leftFingers: lArm.fingerBones, rightFingers: rArm.fingerBones,
    },
  };
}

function pointToSegDist(px: number, py: number, pz: number, s: BoneSegment): number {
  const bax = s.bx - s.ax;
  const bay = s.by - s.ay;
  const baz = s.bz - s.az;
  const dot = bax * bax + bay * bay + baz * baz;
  const t = clamp01(((px - s.ax) * bax + (py - s.ay) * bay + (pz - s.az) * baz) / Math.max(dot, 1e-6));
  const dx = px - (s.ax + bax * t);
  const dy = py - (s.ay + bay * t);
  const dz = pz - (s.az + baz * t);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Compute exact signed distance to each major body part so skin weights NEVER bleed across arms, legs, or torso
function evalPartSignedDists(
  px: number,
  py: number,
  pz: number,
  persona: PersonaId
): Record<LimbRegion, number> {
  const cal = CALIBRATION[persona];
  const ax = Math.abs(px);

  let core = 10.0;
  if (py > 1.28) {
    const cranium = sdEllipsoid(px, py, pz, 0, cal.craniumY, -0.006, 0.082, 0.118, 0.098);
    const hairBack = sdEllipsoid(px, py, pz, 0, cal.craniumY - 0.042, -0.044, 0.080, 0.118, cal.hairBackDepth);
    const jaw = sdTaperedCapsule(px, py, pz, 0, cal.lipsY + 0.042, 0.020, 0, cal.chinY, 0.040, 0.056, 0.026);
    const neck = sdTaperedCapsule(px, py, pz, 0, cal.neckBaseY, -0.006, 0, cal.neckTopY, 0.004, 0.048, 0.042);
    const trap = sdTaperedCapsule(
      ax, py, pz,
      0.040, cal.neckBaseY + 0.035, -0.012,
      cal.shoulderX - 0.026, cal.shoulderY + 0.008, -0.006,
      0.033, 0.027
    );
    core = Math.min(core, cranium, hairBack, jaw, neck, trap);
  }
  if (py > 0.70 && py < 1.46) {
    const upperChest = sdEllipsoid(px, py, pz, 0, 1.262, 0.012, 0.132, 0.122, 0.088);
    const ribcage = sdEllipsoid(px, py, pz, 0, 1.152, 0.022, 0.114, 0.112, 0.080);
    const waist = sdEllipsoid(px, py, pz, 0, 1.042, 0.030, 0.104, 0.096, 0.070);
    const pelvis = sdEllipsoid(px, py, pz, 0, 0.896, 0.014, 0.152, 0.120, 0.088);
    const bs = cal.bustScale;
    const bust = sdEllipsoid(ax, py, pz, 0.062, 1.222, 0.075, 0.062 * bs, 0.060 * bs, 0.068 * bs);
    const iliac = sdEllipsoid(ax, py, pz, 0.116, 0.944, 0.040, 0.031, 0.044, 0.041);
    const glute = sdEllipsoid(ax, py, pz, 0.070, 0.868, -0.045, 0.076, 0.086, 0.070);
    const upperHairDrape = sdEllipsoid(px, py, pz, 0, 1.365, -0.072, 0.078, 0.105, 0.030);
    core = Math.min(core, upperChest, ribcage, waist, pelvis, bust, iliac, glute, upperHairDrape);
  }

  const evalArmSide = (side: 1 | -1): number => {
    if (py < 0.70 || py > 1.46 || px * side < 0.06) return 10.0;
    const lx = px * side;
    const deltoid = sdEllipsoid(lx, py, pz, cal.shoulderX, cal.shoulderY, 0.004, 0.045, 0.050, 0.043);
    const upperArm = sdTaperedCapsule(lx, py, pz, cal.shoulderX + 0.002, cal.shoulderY, 0.004, cal.elbowX, cal.elbowY, 0.010, 0.039, 0.032);
    const bicep = sdEllipsoid(lx, py, pz, (cal.shoulderX + cal.elbowX) * 0.5, (cal.shoulderY + cal.elbowY) * 0.5, 0.020, 0.025, 0.054, 0.027);
    const forearm = sdTaperedCapsule(lx, py, pz, cal.elbowX, cal.elbowY, 0.010, cal.wristX, cal.wristY, 0.026, 0.032, 0.021);
    const wrist = sdTaperedCapsule(lx, py, pz, cal.wristX, cal.wristY, 0.026, cal.palmX, cal.palmY + 0.014, 0.030, 0.020, 0.022);
    const palm = sdEllipsoid(lx, py, pz, cal.palmX, cal.palmY, 0.030, 0.029, 0.033, 0.012);
    const thenar = sdEllipsoid(lx, py, pz, cal.palmX - 0.018, cal.palmY + 0.008, 0.036, 0.013, 0.019, 0.0105);
    let d = Math.min(deltoid, upperArm, bicep, forearm, wrist, palm, thenar);
    const fingers = getFingerDefs(1, persona);
    for (let f = 0; f < fingers.length; f++) {
      const fn = fingers[f];
      d = Math.min(
        d,
        sdTaperedCapsule(lx, py, pz, fn.base[0], fn.base[1], fn.base[2], fn.mid[0], fn.mid[1], fn.mid[2], fn.r0, fn.r1),
        sdTaperedCapsule(lx, py, pz, fn.mid[0], fn.mid[1], fn.mid[2], fn.knuckle[0], fn.knuckle[1], fn.knuckle[2], fn.r1, fn.r1 * 0.92),
        sdTaperedCapsule(lx, py, pz, fn.knuckle[0], fn.knuckle[1], fn.knuckle[2], fn.tip[0], fn.tip[1], fn.tip[2], fn.r1 * 0.92, fn.r2)
      );
    }
    return d;
  };

  const evalLegSide = (side: 1 | -1): number => {
    if (py > 0.98) return 10.0;
    const lx = px * side;
    if (lx < -0.05) return 10.0;
    const thigh = sdTaperedCapsule(lx, py, pz, cal.thighX, 0.865, 0.016, cal.kneeX, 0.490, 0.025, 0.079, 0.049);
    const quad = sdEllipsoid(lx, py, pz, (cal.thighX + cal.kneeX) * 0.5, 0.680, 0.038, 0.051, 0.125, 0.047);
    const knee = sdEllipsoid(lx, py, pz, cal.kneeX, 0.486, 0.036, 0.037, 0.042, 0.039);
    const shin = sdTaperedCapsule(lx, py, pz, cal.kneeX, 0.480, 0.020, cal.ankleX, 0.086, -0.016, 0.044, 0.027);
    const calfMed = sdEllipsoid(lx, py, pz, cal.ankleX - 0.016, 0.345, -0.014, 0.035, 0.105, 0.041);
    const calfLat = sdEllipsoid(lx, py, pz, cal.ankleX + 0.010, 0.356, -0.016, 0.033, 0.098, 0.039);
    const ankle = sdEllipsoid(lx, py, pz, cal.ankleX, 0.072, -0.018, 0.028, 0.034, 0.031);
    const heel = sdTaperedCapsule(lx, py, pz, cal.ankleX, 0.030, -0.052, cal.ankleX, 0.028, 0.024, 0.027, 0.029);
    const forefoot = sdTaperedCapsule(lx, py, pz, cal.ankleX, 0.024, 0.022, cal.ankleX + 0.001, 0.017, 0.100, 0.034, 0.031);
    return Math.min(thigh, quad, knee, shin, calfMed, calfLat, ankle, heel, forefoot);
  };

  return {
    core,
    leftArm: evalArmSide(1),
    rightArm: evalArmSide(-1),
    leftLeg: evalLegSide(1),
    rightLeg: evalLegSide(-1),
  };
}

function smoothstepRange(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1e-6));
  return t * t * (3 - 2 * t);
}

function computeSkinWeights(
  positions: Float32Array,
  segments: BoneSegment[],
  persona: PersonaId,
  opts?: { isSkirt?: boolean }
): { skinIndex: Uint16Array; skinWeight: Float32Array } {
  const cal = CALIBRATION[persona];
  const vCount = positions.length / 3;
  const skinIndex = new Uint16Array(vCount * 4);
  const skinWeight = new Float32Array(vCount * 4);
  const isSkirt = Boolean(opts?.isSkirt);

  const coreSegs = segments.filter((s) => s.region === 'core');
  const skirtCoreSegs = segments.filter((s) => s.isHips || s.isSpine);
  const leftArmSegs = segments.filter((s) => s.region === 'leftArm');
  const rightArmSegs = segments.filter((s) => s.region === 'rightArm');
  const leftLegSegs = segments.filter((s) => s.region === 'leftLeg');
  const rightLegSegs = segments.filter((s) => s.region === 'rightLeg');

  // Reusable accumulator per vertex (max ~30 bones in a single region pair)
  const boneAccum = new Float32Array(segments.length + 64);
  const topW = new Float32Array(4);
  const topB = new Int32Array(4);

  const addRegionWeights = (
    px: number,
    py: number,
    pz: number,
    segs: BoneSegment[],
    share: number,
    sharp: number,
    allowFingers: boolean,
    out: Float32Array,
    maxBoneIdxRef: { v: number }
  ) => {
    if (share <= 1e-4 || segs.length === 0) return;
    let lSum = 0;
    const localW: number[] = [];
    const localB: number[] = [];
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (seg.isFinger && !allowFingers) continue;
      const d = pointToSegDist(px, py, pz, seg) / seg.weightScale;
      const w = Math.pow(1 / Math.max(d, 0.008), sharp);
      localW.push(w);
      localB.push(seg.boneIndex);
      lSum += w;
    }
    if (lSum <= 1e-12) return;
    const scale = share / lSum;
    for (let i = 0; i < localB.length; i++) {
      const bi = localB[i];
      out[bi] += localW[i] * scale;
      if (bi > maxBoneIdxRef.v) maxBoneIdxRef.v = bi;
    }
  };

  for (let v = 0; v < vCount; v++) {
    const px = positions[v * 3];
    const py = positions[v * 3 + 1];
    const pz = positions[v * 3 + 2];

    boneAccum.fill(0);
    const maxRef = { v: 0 };

    if (isSkirt) {
      // Skirts bind strictly to pelvis, lower spine, and matching-side thigh (zero arm/hand/finger/shin pull)
      const sideLeg = px > 0.018 ? leftLegSegs.filter((s) => s.isThigh) : px < -0.018 ? rightLegSegs.filter((s) => s.isThigh) : [];
      const sideFactor = smoothstepRange(0.018, 0.075, Math.abs(px)) * smoothstepRange(0.95, 0.66, py);
      const legShare = sideLeg.length > 0 ? sideFactor * 0.68 : 0;
      addRegionWeights(px, py, pz, skirtCoreSegs, 1 - legShare, 3.2, false, boneAccum, maxRef);
      addRegionWeights(px, py, pz, sideLeg, legShare, 3.2, false, boneAccum, maxRef);
    } else {
      const pd = evalPartSignedDists(px, py, pz, persona);
      const isLeft = px >= 0;
      const armSegs = isLeft ? leftArmSegs : rightArmSegs;
      const legSegs = isLeft ? leftLegSegs : rightLegSegs;
      const dArm = isLeft ? pd.leftArm : pd.rightArm;
      const dLeg = isLeft ? pd.leftLeg : pd.rightLeg;

      // Zone 1: Upper torso / shoulders / head / neck (smooth C0 core <-> ownArm ramp at armpit & deltoid)
      if (py >= 1.14) {
        const distDiff = pd.core - dArm;
        // Blend smoothly between core and ownArm across shoulder/armpit; pure arm when well past armpit
        const armBlend = smoothstepRange(-0.036, 0.036, distDiff);
        const heightGate = smoothstepRange(1.14, 1.26, py);
        const sideGate = smoothstepRange(0.035, 0.095, Math.abs(px));
        const neckHeadCut = 1 - smoothstepRange(1.375, 1.445, py);
        // On lower upper-arm shaft well outside ribcage, keep arm fully autonomous
        const distalArm = smoothstepRange(0.012, 0.042, distDiff) * (1 - smoothstepRange(1.24, 1.32, py));
        const armShare = clamp01(Math.max(armBlend * heightGate * sideGate * neckHeadCut, distalArm));
        const coreShare = 1 - armShare;
        const jointCoreSegs = armShare > 0.02 ? coreSegs.filter((s) => !s.isHeadOrNeck) : coreSegs;
        const jointArmSegs = coreShare > 0.02 ? armSegs.filter((s) => s.isClavicle || s.isUpperArm) : armSegs;
        addRegionWeights(px, py, pz, jointCoreSegs, coreShare, 3.4, false, boneAccum, maxRef);
        addRegionWeights(px, py, pz, jointArmSegs, armShare, 3.4, false, boneAccum, maxRef);
      }
      // Zone 2: Waist / hips / legs & hanging arms (strict arm isolation + smooth core <-> ownLeg transition)
      else {
        const onArm = py >= 0.70 && dArm < pd.core && dArm < dLeg;
        if (onArm) {
          const isHandZone = py < cal.wristY + 0.012;
          const armSharp = isHandZone ? 6.2 : 4.2;
          addRegionWeights(px, py, pz, armSegs, 1.0, armSharp, isHandZone, boneAccum, maxRef);
        } else {
          // Smooth core <-> ownLeg transition all the way past the groin with zero cutoff at py=0.72
          const absX = Math.abs(px);
          const coreGate = smoothstepRange(0.68, 0.80, py);
          const legDistBlend = smoothstepRange(-0.055, 0.055, pd.core - dLeg);
          const heightFade = 1 - smoothstepRange(0.90, 1.02, py);
          const sideGate = smoothstepRange(0.018, 0.068, absX);
          const rawLegShare = clamp01(legDistBlend * sideGate * heightFade);
          const legShare = py < 0.68 ? 1.0 : coreGate * rawLegShare + (1 - coreGate);
          const coreShare = 1 - legShare;
          const legSharp = py < 0.44 || (py > 0.54 && py < 0.70) ? 4.4 : 3.2;
          addRegionWeights(px, py, pz, coreSegs, coreShare, 3.2, false, boneAccum, maxRef);
          addRegionWeights(px, py, pz, legSegs, legShare, legSharp, false, boneAccum, maxRef);
        }
      }
    }

    topW.fill(0);
    topB.fill(0);
    for (let bi = 0; bi <= maxRef.v; bi++) {
      const wt = boneAccum[bi];
      if (wt <= topW[3]) continue;
      let pos = 3;
      while (pos > 0 && wt > topW[pos - 1]) {
        topW[pos] = topW[pos - 1];
        topB[pos] = topB[pos - 1];
        pos--;
      }
      topW[pos] = wt;
      topB[pos] = bi;
    }

    let sum = 0;
    for (let k = 0; k < 4; k++) sum += topW[k];
    const base = v * 4;
    if (sum <= 1e-12) {
      skinIndex[base] = 0;
      skinWeight[base] = 1;
      for (let k = 1; k < 4; k++) {
        skinIndex[base + k] = 0;
        skinWeight[base + k] = 0;
      }
    } else {
      for (let k = 0; k < 4; k++) {
        skinIndex[base + k] = topB[k];
        skinWeight[base + k] = topW[k] / sum;
      }
    }
  }

  return { skinIndex, skinWeight };
}

function buildInsetGeometry(
  baseGeo: THREE.BufferGeometry,
  rawNormals: Float32Array,
  _segments: BoneSegment[],
  offsetMeters: number,
  persona: PersonaId
): THREE.BufferGeometry {
  const pos = baseGeo.attributes.position as THREE.BufferAttribute;
  const uv = baseGeo.attributes.uv as THREE.BufferAttribute;
  const posArr = new Float32Array(pos.count * 3);
  const handMinX = CALIBRATION[persona].palmX - 0.06;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const isHandOrFingers = Math.abs(px) > handMinX && py > 0.72 && py < 0.89;
    const isFootOrToes = py < 0.085;
    const localOffset = isHandOrFingers || isFootOrToes ? offsetMeters * 0.28 : offsetMeters;
    posArr[i * 3] = px + rawNormals[i * 3] * localOffset;
    posArr[i * 3 + 1] = py + rawNormals[i * 3 + 1] * localOffset;
    posArr[i * 3 + 2] = pos.getZ(i) + rawNormals[i * 3 + 2] * localOffset;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(rawNormals), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv.array), 2));
  geo.setIndex(baseGeo.index!.clone());
  // Mirror outer skin weights 1:1 so internal muscle layer always moves identically with skin
  const baseSkinIdx = baseGeo.attributes.skinIndex as THREE.BufferAttribute;
  const baseSkinW = baseGeo.attributes.skinWeight as THREE.BufferAttribute;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(baseSkinIdx.array as Uint16Array), 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(baseSkinW.array as Float32Array), 4));
  return geo;
}

function buildPleatedSkirtGeometry(
  segments: BoneSegment[],
  persona: PersonaId,
  opts: {
    yTop: number; yBot: number;
    rxTop: number; rzTop: number;
    rxBot: number; rzBot: number;
    pleats: number; pleatDepth: number;
  }
): THREE.BufferGeometry {
  const radSegs = 64;
  const hSegs = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= hSegs; iy++) {
    const v = iy / hSegs;
    const y = opts.yTop + (opts.yBot - opts.yTop) * v;
    const flare = Math.pow(v, 0.86);
    const rx = opts.rxTop + (opts.rxBot - opts.rxTop) * flare;
    const rz = opts.rzTop + (opts.rzBot - opts.rzTop) * flare;
    const depth = opts.pleatDepth * Math.min(1, v * 1.4);
    for (let ix = 0; ix <= radSegs; ix++) {
      const u = ix / radSegs;
      const a = u * Math.PI * 2;
      const pleat = opts.pleats > 0 ? Math.sin(a * opts.pleats) * depth : Math.sin(a * 4) * depth * 0.35;
      positions.push(Math.cos(a) * (rx + pleat), y, Math.sin(a) * (rz + pleat) + 0.012);
      uvs.push(u, v);
    }
  }
  const stride = radSegs + 1;
  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < radSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const posArr = new Float32Array(positions);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const { skinIndex, skinWeight } = computeSkinWeights(posArr, segments, persona, { isSkirt: true });
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  return geo;
}

// ---------- Volumetric Multi-Layer 3D Hair Cards, Roots, Parting & Flyaways ----------

function buildHairStrands(
  headBone: THREE.Bone,
  hairTex: THREE.CanvasTexture | null,
  persona: PersonaId
): SkinnedCharacterRig['hairLocks'] {
  const isReal = persona === 'real';
  const locks: SkinnedCharacterRig['hairLocks'] = [];

  const makeRibbonGeo = (
    wTop: number,
    wBot: number,
    len: number,
    curveBack: number,
    curveOut: number,
    cupDepth = 0.012
  ) => {
    const segs = 14;
    const g = new THREE.PlaneGeometry(1, len, 4, segs);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const t = (len * 0.5 - ly) / len;
      const w = wTop * (1 - t * 0.22) + wBot * t;
      const cup = -Math.abs(lx) * cupDepth * (1.2 - t * 0.45);
      pos.setX(i, lx * w + Math.sin(t * Math.PI * 0.85) * curveOut);
      pos.setZ(i, -Math.sin(t * Math.PI * 0.72) * curveBack + cup);
    }
    g.translate(0, -len * 0.5, 0);
    g.computeVertexNormals();
    return g;
  };

  // Both personas have top of cranium SDF at headBone.y + 0.210m (real: 1.700-1.490, azazel: 1.682-1.472)
  const yOff = 0.044;
  // Rich obsidian-raven base with deep amethyst streaks matching Azazel's reference sheets (no bright lilac slabs)
  const azazelTints = [0x0f0817, 0x160c22, 0x221036, 0x3b1866, 0x582496, 0x190d28, 0x6b2bb5, 0x1e0f2e];
  // Rich dark espresso brunette matching Elena's photographed sleek hair
  const realTints = [0x261a14, 0x2e2018, 0x35251c, 0x3d2a20, 0x463026, 0x2a1d16, 0x422d23, 0x32231b];
  const palette = isReal ? realTints : azazelTints;

  interface StrandSpec {
    x: number;
    y: number;
    z: number;
    wTop: number;
    wBot: number;
    len: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    curveBack: number;
    curveOut: number;
    tier: 'crown' | 'inner' | 'mid' | 'flyaway';
    tintIdx: number;
  }

  const specs: StrandSpec[] = [];

  // 1. Crown / Center-Parting Coverage (positioned ABOVE headBone.y + 0.210m skull top to prevent bare scalp poke-through)
  for (let side = -1; side <= 1; side += 2) {
    specs.push({
      x: side * 0.018,
      y: 0.172 + yOff,
      z: -0.004,
      wTop: 0.088,
      wBot: 0.068,
      len: 0.195,
      rotX: -0.22,
      rotY: side * 0.48,
      rotZ: side * 0.30,
      curveBack: -0.026,
      curveOut: side * 0.028,
      tier: 'crown',
      tintIdx: 0,
    });
    specs.push({
      x: side * 0.024,
      y: 0.170 + yOff,
      z: -0.042,
      wTop: 0.098,
      wBot: 0.082,
      len: 0.26,
      rotX: 0.32,
      rotY: side * 0.34,
      rotZ: side * 0.22,
      curveBack: 0.032,
      curveOut: side * 0.024,
      tier: 'crown',
      tintIdx: 1,
    });
  }

  // 2. Inner Volume Under-Layer (10 darker self-shadowing cascades behind crown & ears)
  const backAngles = [-0.62, -0.45, -0.30, -0.15, 0.0, 0.15, 0.30, 0.45, 0.62];
  backAngles.forEach((ang, i) => {
    const absA = Math.abs(ang);
    specs.push({
      x: Math.sin(ang) * 0.078,
      y: 0.118 + yOff - absA * 0.020,
      z: -Math.cos(ang) * 0.082 - 0.008,
      wTop: 0.078,
      wBot: 0.054,
      len: (isReal ? 0.37 : 0.43) - absA * 0.05,
      rotX: 0.14 + (1 - absA) * 0.06,
      rotY: -ang * 1.15,
      rotZ: -ang * 0.16,
      curveBack: 0.038,
      curveOut: Math.sin(ang) * 0.016,
      tier: 'inner',
      tintIdx: i % 2,
    });
  });

  // 3. Mid-Layer Textured Cascades & Face-Framing Temple Locks (14 curved overlapping strand fans)
  for (let i = 0; i < 10; i++) {
    const ang = -0.82 + (i / 9) * 1.64;
    const absA = Math.abs(ang);
    specs.push({
      x: Math.sin(ang) * 0.088,
      y: 0.126 + yOff - absA * 0.018,
      z: -Math.cos(ang) * 0.090 - 0.010,
      wTop: 0.070,
      wBot: 0.046,
      len: (isReal ? 0.39 : 0.45) - absA * 0.06,
      rotX: 0.17 + (1 - absA) * 0.05,
      rotY: -ang * 1.12,
      rotZ: -ang * 0.18,
      curveBack: 0.048,
      curveOut: Math.sin(ang) * 0.020,
      tier: 'mid',
      tintIdx: 2 + (i % 5),
    });
  }
  for (let side = -1; side <= 1; side += 2) {
    specs.push({
      x: side * 0.074,
      y: 0.104 + yOff,
      z: -0.012,
      wTop: 0.044,
      wBot: 0.024,
      len: isReal ? 0.25 : 0.32,
      rotX: 0.02,
      rotY: side * 0.96,
      rotZ: side * 0.08,
      curveBack: -0.014,
      curveOut: side * 0.014,
      tier: 'mid',
      tintIdx: 3,
    });
    specs.push({
      x: side * 0.064,
      y: 0.118 + yOff,
      z: -0.008,
      wTop: 0.034,
      wBot: 0.018,
      len: isReal ? 0.19 : 0.26,
      rotX: -0.06,
      rotY: side * 1.18,
      rotZ: side * 0.06,
      curveBack: -0.018,
      curveOut: side * 0.012,
      tier: 'mid',
      tintIdx: 6,
    });
  }

  // 4. Subtle temple framing strands (keep foreheads clear so photographed hairlines & brows stay crisp)
  for (let side = -1; side <= 1; side += 2) {
    specs.push({
      x: side * 0.068,
      y: 0.094 + yOff,
      z: 0.002,
      wTop: 0.018,
      wBot: 0.007,
      len: isReal ? 0.115 : 0.145,
      rotX: -0.04,
      rotY: side * 1.24,
      rotZ: side * 0.10,
      curveBack: -0.016,
      curveOut: side * 0.012,
      tier: 'flyaway',
      tintIdx: isReal ? 7 : 4,
    });
  }

  specs.forEach((sc, idx) => {
    const isInner = sc.tier === 'inner' || sc.tier === 'crown';
    const isFlyaway = sc.tier === 'flyaway';
    const geo = makeRibbonGeo(
      sc.wTop,
      sc.wBot,
      sc.len,
      sc.curveBack,
      sc.curveOut,
      sc.tier === 'crown' ? 0.016 : 0.011
    );
    const mat = new THREE.MeshPhysicalMaterial({
      color: palette[sc.tintIdx % palette.length],
      map: hairTex,
      // Alpha-tested solid Z-buffered cutouts for crown/inner/mid: zero glass-helmet halo or see-through side panels
      alphaTest: isInner ? 0.44 : isFlyaway ? 0.34 : 0.38,
      transparent: isFlyaway,
      opacity: isFlyaway ? 0.56 : 1.0,
      roughness: isReal ? (isInner ? 0.76 : 0.66) : 0.46,
      metalness: 0.0,
      specularIntensity: isReal ? 0.15 : 0.42,
      envMapIntensity: isReal ? 0.16 : 0.52,
      sheen: isReal ? 0.04 : 0.32,
      sheenColor: new THREE.Color(isReal ? 0x523626 : 0xc084fc),
      sheenRoughness: 0.68,
      depthWrite: !isFlyaway,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(sc.x, sc.y, sc.z);
    m.rotation.set(sc.rotX, sc.rotY, sc.rotZ);
    m.renderOrder = isInner ? 4 : 5;
    m.userData.isFlyaway = isFlyaway;
    m.userData.baseOpacity = mat.opacity;
    headBone.add(m);
    locks.push({
      mesh: m,
      baseRotX: sc.rotX,
      baseRotZ: sc.rotZ,
      phase: idx * 0.47,
      curX: 0,
      velX: 0,
      curZ: 0,
      velZ: 0,
      isFlyaway,
    });
  });

  return locks;
}

// ---------- Optical Cornea Catchlight, Wet Lower Tear Meniscus, Individual Lashes & Directional Brows ----------

function buildEyeCorneasAndLashes(
  joints: RigJoints,
  textures: CharacterPbrTextures,
  persona: PersonaId
) {
  const isReal = persona === 'real';
  const cal = CALIBRATION[persona];
  const corneas: THREE.Mesh[] = [];
  const upperLashes: THREE.Mesh[] = [];
  const lowerLashes: THREE.Mesh[] = [];
  const tearLines: THREE.Mesh[] = [];
  const brows: THREE.Mesh[] = [];

  const corneaGeo = new THREE.SphereGeometry(0.0078, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  corneaGeo.rotateX(Math.PI * 0.5);
  corneaGeo.scale(0.95, 0.72, 0.36);

  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0x050508,
    roughness: 0.025,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.38,
    envMapIntensity: 0.92,
    transparent: true,
    opacity: 0.010,
    depthWrite: false,
  });

  // Curved alpha-masked upper & lower individual lash fiber strips (never solid bands)
  const makeCurvedStrip = (width: number, height: number, archY: number, curveZ: number, flipU = false) => {
    const g = new THREE.PlaneGeometry(width, height, 10, 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const nx = x / (width * 0.5);
      const zCurve = -(nx * nx) * curveZ;
      const yCurve = (1 - nx * nx) * archY;
      pos.setY(i, y + yCurve);
      pos.setZ(i, zCurve);
      if (flipU) uv.setX(i, 1 - uv.getX(i));
    }
    g.computeVertexNormals();
    return g;
  };

  const upperLashGeoL = makeCurvedStrip(0.0225, 0.0074, 0.0014, 0.0046, false);
  const upperLashGeoR = makeCurvedStrip(0.0225, 0.0074, 0.0014, 0.0046, true);
  // Shift geometry pivot to lash base so blinking pitches tips cleanly downward
  upperLashGeoL.translate(0, 0.0028, 0);
  upperLashGeoR.translate(0, 0.0028, 0);

  const lowerLashGeoL = makeCurvedStrip(0.0190, 0.0046, -0.0010, 0.0042, false);
  const lowerLashGeoR = makeCurvedStrip(0.0190, 0.0046, -0.0010, 0.0042, true);
  lowerLashGeoL.translate(0, -0.0018, 0);
  lowerLashGeoR.translate(0, -0.0018, 0);

  const upperLashMat = new THREE.MeshStandardMaterial({
    color: isReal ? 0x0e0907 : 0x0e0818,
    alphaMap: textures.lashMap,
    alphaTest: 0.10,
    transparent: true,
    opacity: 0.98,
    roughness: 0.78,
    metalness: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const lowerLashMat = new THREE.MeshStandardMaterial({
    color: isReal ? 0x1a120d : 0x140b20,
    alphaMap: textures.lowerLashMap,
    alphaTest: 0.10,
    transparent: true,
    opacity: 0.80,
    roughness: 0.78,
    metalness: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Subtle wet lower eyelid tear meniscus arc
  const tearCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0086, 0.0006, -0.0030),
    new THREE.Vector3(-0.0042, -0.0004, -0.0008),
    new THREE.Vector3(0.0, -0.0007, 0.0),
    new THREE.Vector3(0.0042, -0.0004, -0.0008),
    new THREE.Vector3(0.0086, 0.0006, -0.0030),
  ]);
  const tearGeo = new THREE.TubeGeometry(tearCurve, 12, 0.00036, 6, false);
  const tearMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcc6c0,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.35,
    envMapIntensity: 0.95,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  // Individual directional eyebrow hair cards hugging left & right brow ridges
  const browGeoL = makeCurvedStrip(0.037, 0.0120, 0.0020, 0.0086, false);
  const browGeoR = makeCurvedStrip(0.037, 0.0120, 0.0020, 0.0086, true);
  const browMat = new THREE.MeshStandardMaterial({
    color: isReal ? 0x18100c : 0x120a1c,
    alphaMap: textures.browMap,
    alphaTest: 0.09,
    transparent: true,
    opacity: 0.95,
    roughness: 0.82,
    metalness: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const headLocalEyeY = cal.eyesY - cal.neckTopY;
  const eyeSides: Array<{ sign: 1 | -1; bone: THREE.Bone; idx: number }> = [
    { sign: 1, bone: joints.leftEye, idx: 0 },
    { sign: -1, bone: joints.rightEye, idx: 1 },
  ];

  eyeSides.forEach(({ sign, bone, idx }) => {
    // Both Elena and Azazel 21 now project ultra-crisp real portrait photographs containing true irises,
    // lashes, brows, and tear lines; hide floating 3D strips so zero white eye patches or double brows appear.
    const showOverlay = false;

    const cornea = new THREE.Mesh(corneaGeo, corneaMat);
    // Recessed naturally inside the orbital socket (no bulging dome!)
    cornea.position.set(idx === 0 ? -0.0038 : 0.0038, 0, 0.0034);
    cornea.renderOrder = 6;
    cornea.visible = showOverlay;
    bone.add(cornea);
    corneas.push(cornea);

    const ex = sign * cal.eyeHalfSep * 0.85;

    const uLash = new THREE.Mesh(idx === 0 ? upperLashGeoL : upperLashGeoR, upperLashMat);
    uLash.position.set(ex, headLocalEyeY + 0.0020, 0.0782);
    uLash.rotation.set(-0.26, sign * 0.16, 0);
    uLash.renderOrder = 6;
    uLash.visible = showOverlay;
    joints.head.add(uLash);
    upperLashes.push(uLash);

    const lLash = new THREE.Mesh(idx === 0 ? lowerLashGeoL : lowerLashGeoR, lowerLashMat);
    lLash.position.set(ex, headLocalEyeY - 0.0039, 0.0774);
    lLash.rotation.set(0.32, sign * 0.16, 0);
    lLash.renderOrder = 6;
    lLash.visible = showOverlay;
    joints.head.add(lLash);
    lowerLashes.push(lLash);

    const tear = new THREE.Mesh(tearGeo, tearMat);
    tear.position.set(ex, headLocalEyeY - 0.0033, 0.0778);
    tear.rotation.y = sign * 0.16;
    tear.renderOrder = 6;
    tear.visible = showOverlay;
    joints.head.add(tear);
    tearLines.push(tear);

    const brow = new THREE.Mesh(idx === 0 ? browGeoL : browGeoR, browMat);
    brow.position.set(sign * 0.0295, headLocalEyeY + 0.0188, 0.0802);
    brow.rotation.set(-0.14, sign * 0.24, sign * 0.04);
    brow.renderOrder = 6;
    brow.visible = showOverlay;
    joints.head.add(brow);
    brows.push(brow);
  });

  return {
    corneas,
    lashes: upperLashes,
    lowerLashes,
    tearLines,
    brows,
    dispose: () => {
      [...corneas, ...upperLashes, ...lowerLashes, ...tearLines, ...brows].forEach((m) =>
        m.parent?.remove(m)
      );
      corneaGeo.dispose();
      corneaMat.dispose();
      upperLashGeoL.dispose();
      upperLashGeoR.dispose();
      lowerLashGeoL.dispose();
      lowerLashGeoR.dispose();
      upperLashMat.dispose();
      lowerLashMat.dispose();
      tearGeo.dispose();
      tearMat.dispose();
      browGeoL.dispose();
      browGeoR.dispose();
      browMat.dispose();
    },
  };
}

// ---------- 10 Anatomical Fingernails (Lunula, Cuticle & Translucent Free Edge) ----------

function buildFingernails(
  joints: RigJoints,
  textures: CharacterPbrTextures,
  persona: PersonaId
) {
  const nailGeo = new THREE.PlaneGeometry(0.0068, 0.0092, 4, 2);
  const pos = nailGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const nx = x / 0.0034;
    pos.setZ(i, -(nx * nx) * 0.0014);
  }
  nailGeo.computeVertexNormals();

  const nailMat = new THREE.MeshPhysicalMaterial({
    map: textures.nailMap,
    roughness: 0.24,
    metalness: 0.0,
    clearcoat: 0.58,
    clearcoatRoughness: 0.16,
    transparent: true,
    opacity: 0.96,
    alphaTest: 0.12,
    depthWrite: true,
    side: THREE.FrontSide,
  });

  const nails: THREE.Mesh[] = [];
  const attachSide = (side: 1 | -1, chains: THREE.Bone[][]) => {
    const defs = getFingerDefs(side, persona);
    chains.forEach((chain, fIdx) => {
      const fd = defs[fIdx];
      const distalBone = chain[2];
      const dx = fd.tip[0] - fd.knuckle[0];
      const dy = fd.tip[1] - fd.knuckle[1];
      const dz = fd.tip[2] - fd.knuckle[2];
      const nail = new THREE.Mesh(nailGeo, nailMat);
      const scaleW = fIdx === 0 ? 1.18 : fIdx === 4 ? 0.78 : fIdx === 2 ? 0.96 : 0.90;
      const scaleL = fIdx === 0 ? 1.08 : fIdx === 4 ? 0.76 : 0.92;
      nail.scale.set(scaleW, scaleL, 1);
      if (fIdx === 0) {
        // Thumb nail sits on the radial/dorsal bevel facing slightly outward & back
        nail.position.set(dx * 0.58 - side * fd.r2 * 0.85, dy * 0.58, dz * 0.58 - fd.r2 * 0.45);
        nail.rotation.set(Math.PI, side * 0.95, 0);
      } else {
        // Fingers: +z is palmar in SDF, -z is dorsal nail bed
        nail.position.set(dx * 0.58, dy * 0.58, dz * 0.58 - fd.r2 * 0.96);
        nail.rotation.set(0, Math.PI, 0);
      }
      nail.renderOrder = 4;
      distalBone.add(nail);
      nails.push(nail);
    });
  };

  attachSide(1, joints.leftFingers);
  attachSide(-1, joints.rightFingers);

  return {
    nails,
    dispose: () => {
      nails.forEach((n) => n.parent?.remove(n));
      nailGeo.dispose();
      nailMat.dispose();
    },
  };
}

// ---------- Internal Anatomical Skeleton & Breathing Lungs Layer ----------

function buildInternalSkeletonGroup(joints: RigJoints): THREE.Group {
  const root = new THREE.Group();
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xeae2d2,
    emissive: 0x2a1f36,
    emissiveIntensity: 0.18,
    roughness: 0.58,
    metalness: 0.04,
    transparent: true,
    opacity: 0,
  });

  const addBoneRod = (parent: THREE.Bone, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number) => {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    if (len < 0.005) return;
    const g = new THREE.CylinderGeometry(r1, r0, len, 10);
    const m = new THREE.Mesh(g, boneMat);
    m.position.copy(from).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(m);
  };

  for (let i = 0; i < 6; i++) {
    const ry = -0.04 + i * 0.032;
    const rw = 0.088 + Math.sin((i / 5) * Math.PI) * 0.018;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(rw, 0.007, 6, 22, Math.PI * 1.72), boneMat);
    rib.position.set(0, ry, 0.0);
    rib.rotation.x = Math.PI * 0.5;
    rib.rotation.z = -Math.PI * 0.36;
    rib.scale.set(1, 0.72, 1);
    joints.chest.add(rib);
  }
  addBoneRod(joints.chest, new THREE.Vector3(0, -0.05, 0.068), new THREE.Vector3(0, 0.13, 0.058), 0.009, 0.012);
  addBoneRod(joints.spine, new THREE.Vector3(0, -0.09, -0.035), new THREE.Vector3(0, 0.14, -0.038), 0.014, 0.012);
  addBoneRod(joints.neck, new THREE.Vector3(0, 0, -0.022), new THREE.Vector3(0, 0.095, -0.01), 0.011, 0.010);

  const pelvisRing = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.013, 8, 22), boneMat);
  pelvisRing.rotation.x = Math.PI * 0.46;
  pelvisRing.scale.set(1.22, 0.72, 0.85);
  joints.hips.add(pelvisRing);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 12), boneMat);
  skull.position.set(0, 0.092, -0.008);
  skull.scale.set(0.92, 1.08, 1.02);
  joints.head.add(skull);

  const pairs: Array<[THREE.Bone, THREE.Bone, number, number]> = [
    [joints.leftClavicle, joints.leftUpperArm, 0.009, 0.008],
    [joints.rightClavicle, joints.rightUpperArm, 0.009, 0.008],
    [joints.leftUpperArm, joints.leftForearm, 0.014, 0.012],
    [joints.rightUpperArm, joints.rightForearm, 0.014, 0.012],
    [joints.leftForearm, joints.leftHand, 0.011, 0.009],
    [joints.rightForearm, joints.rightHand, 0.011, 0.009],
    [joints.leftThigh, joints.leftShin, 0.018, 0.015],
    [joints.rightThigh, joints.rightShin, 0.018, 0.015],
    [joints.leftShin, joints.leftFoot, 0.014, 0.011],
    [joints.rightShin, joints.rightFoot, 0.014, 0.011],
    [joints.leftFoot, joints.leftToe, 0.010, 0.008],
    [joints.rightFoot, joints.rightToe, 0.010, 0.008],
  ];
  pairs.forEach(([parent, child, r0, r1]) => {
    addBoneRod(parent, new THREE.Vector3(0, 0, 0), child.position.clone(), r0, r1);
  });

  [...joints.leftFingers, ...joints.rightFingers].forEach((chain) => {
    addBoneRod(chain[0], new THREE.Vector3(0, 0, 0), chain[1].position.clone(), 0.0036, 0.0030);
    addBoneRod(chain[1], new THREE.Vector3(0, 0, 0), chain[2].position.clone(), 0.0030, 0.0024);
    addBoneRod(chain[2], new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.020, 0), 0.0024, 0.0018);
  });

  root.userData.boneMat = boneMat;
  return root;
}

function buildBreathLungsGroup(joints: RigJoints): THREE.Group {
  const g = new THREE.Group();
  const lungMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8b4fe,
    emissive: 0xa855f7,
    emissiveIntensity: 0.9,
    roughness: 0.35,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const leftLung = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), lungMat);
  leftLung.position.set(0.048, 0.055, 0.006);
  leftLung.scale.set(0.88, 1.48, 0.85);
  joints.chest.add(leftLung);

  const rightLung = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), lungMat);
  rightLung.position.set(-0.048, 0.055, 0.006);
  rightLung.scale.set(0.88, 1.48, 0.85);
  joints.chest.add(rightLung);

  const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.14, 10), lungMat);
  trachea.position.set(0, 0.17, 0.002);
  joints.chest.add(trachea);

  const heart = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 14, 10),
    new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  heart.position.set(0.018, 0.06, 0.028);
  joints.chest.add(heart);

  g.userData.lungMat = lungMat;
  g.userData.leftLung = leftLung;
  g.userData.rightLung = rightLung;
  g.userData.heart = heart;
  return g;
}

function buildMetallicPomPom(colorHex: string): THREE.Group {
  const grp = new THREE.Group();
  const count = 52;
  const matA = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.78,
    roughness: 0.24,
    side: THREE.DoubleSide,
  });
  const matB = new THREE.MeshStandardMaterial({
    color: 0xf4f0ff,
    metalness: 0.88,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });
  const ribbonGeo = new THREE.PlaneGeometry(0.014, 0.13, 1, 2);
  ribbonGeo.translate(0, 0.065, 0);
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const m = new THREE.Mesh(ribbonGeo, i % 3 === 0 ? matB : matA);
    m.rotation.set(phi, theta, (i % 5) * 0.18);
    grp.add(m);
  }
  grp.userData.matA = matA;
  grp.userData.matB = matB;
  grp.userData.ribbonGeo = ribbonGeo;
  return grp;
}

function createFallbackTex(): THREE.DataTexture {
  const data = new Uint8Array([200, 152, 130, 0]);
  const t = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// ---------- Main Factory ----------

export interface SharedBodyTemplate {
  persona: PersonaId;
  geometry: THREE.BufferGeometry;
  rawNormals: Float32Array;
  muscleGeo: THREE.BufferGeometry;
  segments: BoneSegment[];
}

export function createSkinnedAzazelCharacter(
  textures: CharacterPbrTextures,
  hairTex: THREE.CanvasTexture | null = null,
  sharedTemplate?: SharedBodyTemplate,
  persona: PersonaId = 'azazel'
): SkinnedCharacterRig & { bodyTemplate: SharedBodyTemplate } {
  const activePersona = sharedTemplate ? sharedTemplate.persona : persona;
  const cal = CALIBRATION[activePersona];
  const isReal = activePersona === 'real';
  const root = new THREE.Group();

  let bodyGeo: THREE.BufferGeometry;
  let rawNormals: Float32Array;
  let muscleGeo: THREE.BufferGeometry;
  let bones: THREE.Bone[];
  let joints: RigJoints;
  let segments: BoneSegment[];
  const ownsBodyGeo = !sharedTemplate;

  if (sharedTemplate) {
    bodyGeo = sharedTemplate.geometry;
    rawNormals = sharedTemplate.rawNormals;
    muscleGeo = sharedTemplate.muscleGeo;
    const sk = buildSkeleton(activePersona);
    bones = sk.bones;
    joints = sk.joints;
    segments = sharedTemplate.segments;
  } else {
    const built = extractContinuousBodyGeometry(activePersona);
    bodyGeo = built.geometry;
    rawNormals = built.rawNormals;
    const sk = buildSkeleton(activePersona);
    bones = sk.bones;
    joints = sk.joints;
    segments = sk.segments;
    const posAttr = bodyGeo.attributes.position as THREE.BufferAttribute;
    const { skinIndex, skinWeight } = computeSkinWeights(
      posAttr.array as Float32Array,
      segments,
      activePersona
    );
    bodyGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
    bodyGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
    muscleGeo = buildInsetGeometry(bodyGeo, rawNormals, segments, -0.010, activePersona);
  }
  const bodyTemplate: SharedBodyTemplate = {
    persona: activePersona,
    geometry: bodyGeo,
    rawNormals,
    muscleGeo,
    segments,
  };
  const skeleton = new THREE.Skeleton(bones);

  const fallbackTex = createFallbackTex();
  const pxPerM = 696.0 / 1.70;
  const frontEyeCenterU = isReal ? 0.5 : 179.5 / 360.0;
  const eyeCenterV = (cal.eyesY * pxPerM + 20.0) / 756.0;
  const lipCenterV = (cal.lipsY * pxPerM + 20.0) / 756.0;
  const eyeHalfSepU = (cal.eyeHalfSep * pxPerM) / 360.0;

  const projUniforms = {
    uTexFront: { value: fallbackTex as THREE.Texture },
    uTexBack: { value: fallbackTex as THREE.Texture },
    uTexLeft: { value: fallbackTex as THREE.Texture },
    uTexRight: { value: fallbackTex as THREE.Texture },
    uTexFaceHiRes: { value: fallbackTex as THREE.Texture },
    uEyeIrisTex: {
      value: (isReal ? textures.eyeIrisNaturalMap : textures.eyeIrisVioletMap) as THREE.Texture,
    },
    uLipNormalMap: { value: textures.lipNormal as THREE.Texture },
    uRealismLevel: { value: 1.0 },
    uProjReady: { value: 0.0 },
    uFaceHiResReady: { value: 0.0 },
    uIsNaturalHuman: { value: isReal ? 1.0 : 0.0 },
    uIsDaylight: { value: isReal ? 1.0 : 0.0 },
    uBlink: { value: 0.0 },
    uMouthOpen: { value: 0.0 },
    uSmile: { value: 0.0 },
    uBrowLift: { value: 0.0 },
    uEyeOpen: { value: 0.0 },
    uBlushWarmth: { value: 0.0 },
    uGaze: { value: new THREE.Vector2(0, 0) },
    uBreathGlow: { value: 0.0 },
    uMoonRim: { value: isReal ? 0.14 : 0.24 },
    uEyeCenterY: { value: eyeCenterV },
    uEyeHalfU: { value: eyeHalfSepU },
    uFrontCx: { value: frontEyeCenterU },
    uLipCenterY: { value: lipCenterV },
    uEyesBindY: { value: cal.eyesY },
    uNoseBindY: { value: cal.noseTipY },
    uChinBindY: { value: cal.chinY },
    uHalfTorsoSep: { value: cal.shoulderX - 0.015 },
    uHandMinX: { value: cal.palmX - 0.075 },
  };

  const skinMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    normalMap: textures.skinNormal,
    normalScale: new THREE.Vector2(isReal ? 0.12 : 0.16, isReal ? 0.12 : 0.16),
    roughnessMap: textures.skinRoughness,
    roughness: isReal ? 0.78 : 0.74,
    metalness: 0.0,
    sheen: isReal ? 0.0 : 0.02,
    sheenRoughness: 0.80,
    sheenColor: new THREE.Color(0xffe1d4),
    clearcoat: 0.0,
    clearcoatRoughness: 0.62,
    envMapIntensity: isReal ? 0.22 : 0.26,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    side: THREE.FrontSide,
  });

  skinMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, projUniforms);

    shader.vertexShader =
      `varying vec3 vBindPos;\nvarying vec3 vBindNorm;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvBindPos = position;\nvBindNorm = normalize(normal);`
      );

    shader.fragmentShader =
      `
      uniform sampler2D uTexFront;
      uniform sampler2D uTexBack;
      uniform sampler2D uTexLeft;
      uniform sampler2D uTexRight;
      uniform sampler2D uTexFaceHiRes;
      uniform sampler2D uEyeIrisTex;
      uniform sampler2D uLipNormalMap;
      uniform float uRealismLevel;
      uniform float uProjReady;
      uniform float uFaceHiResReady;
      uniform float uIsNaturalHuman;
      uniform float uIsDaylight;
      uniform float uBlink;
      uniform float uMouthOpen;
      uniform float uSmile;
      uniform float uBrowLift;
      uniform float uEyeOpen;
      uniform float uBlushWarmth;
      uniform vec2 uGaze;
      uniform float uBreathGlow;
      uniform float uMoonRim;
      uniform float uEyeCenterY;
      uniform float uEyeHalfU;
      uniform float uFrontCx;
      uniform float uLipCenterY;
      uniform float uEyesBindY;
      uniform float uNoseBindY;
      uniform float uChinBindY;
      uniform float uHalfTorsoSep;
      uniform float uHandMinX;
      varying vec3 vBindPos;
      varying vec3 vBindNorm;

      vec4 sampleFrontWithEyeLife(
        vec2 uv,
        vec3 bindPos,
        vec3 bindNorm,
        out float eyeWetOut,
        out float lipMaskOut,
        out float innerLipWetOut,
        out vec2 lipUvOut
      ) {
        vec2 eyeR = vec2(uFrontCx - uEyeHalfU, uEyeCenterY);
        vec2 eyeL = vec2(uFrontCx + uEyeHalfU, uEyeCenterY);
        // Relaxed almond opening (never startled/wide)
        vec2 rad = vec2(0.0168, 0.0066);

        vec2 dR = (uv - eyeR) / rad;
        vec2 dL = (uv - eyeL) / rad;
        float r2R = dot(dR, dR);
        float r2L = dot(dL, dL);

        vec2 shiftedUv = uv;
        eyeWetOut = 0.0;

        if (r2R < 1.08 || r2L < 1.08) {
          float mR = 1.0 - smoothstep(0.28, 0.96, r2R);
          float mL = 1.0 - smoothstep(0.28, 0.96, r2L);
          float eyeM = max(mR, mL);
          shiftedUv -= uGaze * vec2(0.0028, 0.0014) * eyeM;
          eyeWetOut = eyeM * (1.0 - smoothstep(0.18, 0.88, uBlink));
        }

        vec2 lipD = (uv - vec2(uFrontCx, uLipCenterY)) / vec2(0.025, 0.0092);
        lipUvOut = lipD * 0.5 + 0.5;
        float lipR2 = dot(lipD, lipD);
        lipMaskOut = 1.0 - smoothstep(0.55, 1.15, lipR2);
        // Inner-lip wet mucosal band only (outer vermilion stays satin)
        innerLipWetOut = (1.0 - smoothstep(0.05, 0.44, lipD.y * lipD.y * 3.8 + lipD.x * lipD.x * 0.45));

        vec4 s = texture2D(uTexFront, shiftedUv);

        // Seamlessly project ultra-crisp 1024x1024 reference portrait over the front face & neck
        vec2 fUvBase = vec2((bindPos.x + 0.115) / 0.230, (bindPos.y - 1.41) / 0.280);
        if (uFaceHiResReady > 0.5 && bindPos.y > 1.415 && bindPos.y < 1.685 && bindPos.z > 0.0 && abs(bindPos.x) < 0.112) {
          vec2 fUv = fUvBase;

          // Expression blend: mouth-corner smile lift + gentle brow arch raise/furrow + Duchenne lower-lid soften
          float lipDyExpr = bindPos.y - ((uNoseBindY + uChinBindY) * 0.485);
          float cornerDist = abs(bindPos.x);
          float smileMask = exp(-(lipDyExpr * lipDyExpr) / 0.00048) * smoothstep(0.004, 0.022, cornerDist) * (1.0 - smoothstep(0.036, 0.068, cornerDist));
          fUv.y -= uSmile * smileMask * 0.014;
          fUv.x += sign(bindPos.x) * -uSmile * smileMask * 0.006;

          // Subtle brow lift/furrow over bilateral brow arches
          float browBand = exp(-((bindPos.y - (uEyesBindY + 0.023)) * (bindPos.y - (uEyesBindY + 0.023))) / 0.00018);
          float browSide = smoothstep(0.006, 0.020, cornerDist) * (1.0 - smoothstep(0.044, 0.065, cornerDist));
          fUv.y -= uBrowLift * browBand * browSide * 0.015;

          // Subtle eye aperture / Duchenne smile lower-lid crinkle
          if (r2R < 1.08 || r2L < 1.08) {
            float mR = 1.0 - smoothstep(0.28, 0.96, r2R);
            float mL = 1.0 - smoothstep(0.28, 0.96, r2L);
            float mEye = max(mR, mL);
            fUv -= uGaze * vec2(0.011, 0.0055) * mEye;
            vec2 eCenter = r2R < r2L ? eyeR : eyeL;
            float lowerLid = smoothstep(0.0, -0.85, (uv.y - eCenter.y) / rad.y) * mEye;
            fUv.y -= (max(0.0, uSmile) * 0.007 - uEyeOpen * 0.004) * lowerLid;
          }

          vec4 hi = texture2D(uTexFaceHiRes, clamp(fUv, vec2(0.002), vec2(0.998)));

          // Subtle physiological cheek blush warmth coupled to smile/warm expression + exhale breath
          float cheekDy = bindPos.y - (uEyesBindY - 0.028);
          float cheekDx = cornerDist - 0.036;
          float cheekMask = exp(-(cheekDx * cheekDx) / 0.00042 - (cheekDy * cheekDy) / 0.00038) * smoothstep(0.25, 0.65, bindNorm.z);
          hi.rgb = mix(hi.rgb, hi.rgb * vec3(1.08, 0.94, 0.93) + vec3(0.025, 0.004, 0.005), cheekMask * clamp(uBlushWarmth + uBreathGlow * 0.10, 0.0, 0.65));

          float faceGate = hi.a * smoothstep(0.005, 0.036, bindPos.z) * smoothstep(0.16, 0.52, bindNorm.z);
          s.rgb = mix(s.rgb, hi.rgb, faceGate);
        }

        // Real-time lip-sync mouth parting synced to Web Audio speech amplitude
        if (uMouthOpen > 0.01 && bindNorm.z > 0.25) {
          float lipDy = abs(lipD.y);
          float mouthWidth = 1.0 - smoothstep(0.25, 0.85, abs(lipD.x));
          float openHalfH = 0.06 + uMouthOpen * 0.42;
          float innerPart = (1.0 - smoothstep(openHalfH * 0.45, openHalfH, lipDy)) * mouthWidth;
          vec3 cavity = vec3(0.06, 0.022, 0.025);
          // Subtle soft upper tooth highlight on wider vowels
          float toothBand = (1.0 - smoothstep(0.02, openHalfH * 0.35, abs(lipD.y - openHalfH * 0.35))) * mouthWidth * smoothstep(0.28, 0.72, uMouthOpen);
          vec3 openCol = mix(cavity, vec3(0.62, 0.58, 0.55), toothBand * 0.42);
          s.rgb = mix(s.rgb, openCol, innerPart * clamp(uMouthOpen * 1.4, 0.0, 0.92));
        }

        if (r2R < 1.35 || r2L < 1.35) {
          vec2 eC = r2R < r2L ? eyeR : eyeL;
          vec2 p = (uv - eC) / rad;

          // Subtle live specular glint tracking gaze over real photographed irises (no white eye patch!)
          if (uBlink < 0.72) {
            vec2 gOff = uGaze * vec2(0.18, 0.11);
            vec2 c1 = p - (vec2(-0.14, 0.15) + gOff);
            float glint = exp(-dot(c1, c1) * 115.0);
            float openFade = 1.0 - smoothstep(0.22, 0.72, uBlink);
            vec3 gTint = uIsNaturalHuman > 0.5 ? vec3(0.95, 0.93, 0.90) : vec3(0.92, 0.84, 1.0);
            s.rgb += gTint * glint * (uIsNaturalHuman > 0.5 ? 0.14 : 0.24) * openFade * eyeWetOut;
          }

          if (uBlink > 0.01) {
            float arch = 1.0 - clamp(p.x * p.x, 0.0, 1.0);
            if (abs(p.x) < 1.15 && p.y > -1.08 && p.y < 1.25) {
              float lidEdgeY = mix(1.08, -0.98, uBlink) + (1.0 - arch) * -0.18;
              float lidMask = smoothstep(lidEdgeY - 0.14, lidEdgeY + 0.14, p.y) * (1.0 - smoothstep(0.72, 1.18, abs(p.x)));
              float dLash = (p.y - lidEdgeY) / 0.14;
              float lashLine = exp(-(dLash * dLash)) * (1.0 - smoothstep(0.65, 1.12, abs(p.x)));
              vec3 lidSkin = uFaceHiResReady > 0.5
                ? texture2D(uTexFaceHiRes, clamp(vec2(fUvBase.x, fUvBase.y + 0.048), vec2(0.002), vec2(0.998))).rgb
                : texture2D(uTexFront, vec2(eC.x, eC.y + 0.014)).rgb;
              lidSkin = mix(lidSkin, vec3(0.36, 0.20, 0.18), 0.14);
              s.rgb = mix(s.rgb, lidSkin, lidMask);
              s.rgb = mix(s.rgb, vec3(0.018, 0.011, 0.012), lashLine * 0.78 * clamp(uBlink * 1.8, 0.0, 1.0));
            }
          }
        }
        return s;
      }

      float computeAnatomicalAO(vec3 p, vec3 n) {
        float ax = abs(p.x);
        float ao = 1.0;
        // Persona-calibrated eye sockets, under-nose/nostril shadow & chin/jaw transition
        float eyeOrbitL = length((p.xy - vec2(0.031, uEyesBindY)) / vec2(0.022, 0.014));
        float eyeOrbitR = length((p.xy - vec2(-0.031, uEyesBindY)) / vec2(0.022, 0.014));
        float orbitRecess = smoothstep(0.0, 0.04, p.z) * (1.0 - smoothstep(0.45, 1.15, min(eyeOrbitL, eyeOrbitR)));
        ao *= 1.0 - orbitRecess * clamp(-n.y * 0.48 + 0.50, 0.0, 1.0) * 0.36;
        float underNose = smoothstep(uNoseBindY - 0.014, uNoseBindY - 0.004, p.y) * (1.0 - smoothstep(uNoseBindY + 0.002, uNoseBindY + 0.012, p.y)) * (1.0 - smoothstep(0.008, 0.023, ax)) * smoothstep(0.056, 0.086, p.z);
        ao *= 1.0 - underNose * clamp(-n.y * 0.72 + 0.34, 0.0, 1.0) * 0.38;
        float underChin = smoothstep(uChinBindY - 0.044, uChinBindY + 0.006, p.y) * (1.0 - smoothstep(uChinBindY + 0.020, uChinBindY + 0.068, p.y)) * (1.0 - smoothstep(0.025, 0.095, ax));
        ao *= 1.0 - underChin * clamp(-n.y * 0.65 + 0.38, 0.0, 1.0) * 0.36;
        float sternal = smoothstep(1.34, 1.37, p.y) * (1.0 - smoothstep(1.38, 1.42, p.y)) * (1.0 - smoothstep(0.01, 0.045, ax)) * smoothstep(0.2, 0.8, n.z);
        ao *= 1.0 - sternal * 0.24;
        float armpit = smoothstep(1.24, 1.32, p.y) * (1.0 - smoothstep(1.34, 1.42, p.y)) * smoothstep(0.09, 0.15, ax) * (1.0 - smoothstep(0.17, 0.23, ax));
        ao *= 1.0 - armpit * 0.36;
        float underBust = smoothstep(1.13, 1.18, p.y) * (1.0 - smoothstep(1.19, 1.24, p.y)) * smoothstep(0.0, 0.06, n.z) * (1.0 - smoothstep(0.08, 0.14, ax));
        ao *= 1.0 - underBust * clamp(-n.y * 0.8 + 0.2, 0.0, 1.0) * 0.20;
        float spineShade = smoothstep(0.92, 1.02, p.y) * (1.0 - smoothstep(1.30, 1.38, p.y)) * (1.0 - smoothstep(0.010, 0.038, ax)) * smoothstep(0.3, 0.85, -n.z);
        ao *= 1.0 - spineShade * 0.14;
        float gluteFold = smoothstep(0.75, 0.79, p.y) * (1.0 - smoothstep(0.80, 0.84, p.y)) * smoothstep(0.015, 0.05, ax) * (1.0 - smoothstep(0.09, 0.13, ax)) * smoothstep(0.2, 0.7, -n.z);
        ao *= 1.0 - gluteFold * 0.18;
        float innerLeg = smoothstep(0.12, 0.38, p.y) * (1.0 - smoothstep(0.72, 0.88, p.y)) * (1.0 - smoothstep(0.02, 0.080, ax));
        ao *= 1.0 - innerLeg * 0.20;
        float backKnee = smoothstep(0.45, 0.48, p.y) * (1.0 - smoothstep(0.49, 0.52, p.y)) * smoothstep(0.35, 0.85, -n.z);
        ao *= 1.0 - backKnee * 0.13;
        ao *= 0.89 + 0.11 * smoothstep(0.0, 0.28, p.y);
        return clamp(ao, 0.56, 1.0);
      }
      ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
          float azaEyeWet = 0.0;
          float azaLipMask = 0.0;
          float azaInnerLipWet = 0.0;
          vec2 azaLipUv = vec2(0.5);
          float azaSkinMask = 0.0;
          float azaHairMask = 0.0;

          if (uProjReady > 0.5) {
            float pxPerM = 696.0 / 1.70;
            float vY = (vBindPos.y * pxPerM + 20.0) / 756.0;
            float cF = uIsNaturalHuman > 0.5 ? 180.0 : 179.5;
            float cB = uIsNaturalHuman > 0.5 ? 180.0 : 181.6;
            float cL = uIsNaturalHuman > 0.5 ? 180.0 : 179.5;
            float cR = uIsNaturalHuman > 0.5 ? 180.0 : 180.5;

            vec2 uvF = vec2((vBindPos.x * pxPerM + cF) / 360.0, vY);
            vec2 uvB = vec2((-vBindPos.x * pxPerM + cB) / 360.0, vY);
            vec2 uvL = vec2((-vBindPos.z * pxPerM + cL) / 360.0, vY);
            vec2 uvR = vec2((vBindPos.z * pxPerM + cR) / 360.0, vY);

            vec3 n = normalize(vBindNorm);
            float ax = abs(vBindPos.x);

            float wF_raw = pow(max(0.0001, n.z + (uIsNaturalHuman > 0.5 ? 0.26 : 0.16)), 2.0);
            float wB_raw = pow(max(0.0001, -n.z + (uIsNaturalHuman > 0.5 ? 0.26 : 0.16)), 2.0);
            float wL_raw = pow(max(0.0001, n.x + 0.10), 2.2);
            float wR_raw = pow(max(0.0001, -n.x + 0.10), 2.2);

            float isFrontFace = smoothstep(1.44, 1.49, vBindPos.y) * smoothstep(0.012, 0.042, vBindPos.z) * (1.0 - smoothstep(0.055, 0.085, ax)) * smoothstep(0.25, 0.60, n.z);
            wL_raw *= (1.0 - isFrontFace * 0.98);
            wR_raw *= (1.0 - isFrontFace * 0.98);

            // Cleanly prevent hanging-arm pixels in side profiles from projecting over torso, waist & shorts
            float torsoMaxX = uIsNaturalHuman > 0.5
              ? mix(0.164, 0.138, smoothstep(0.92, 1.24, vBindPos.y))
              : uHalfTorsoSep;
            float isMidTorso = smoothstep(0.70, 0.77, vBindPos.y) * (1.0 - smoothstep(1.33, 1.39, vBindPos.y)) * (1.0 - smoothstep(torsoMaxX - 0.012, torsoMaxX + 0.018, ax));
            wL_raw *= (1.0 - isMidTorso * 0.97);
            wR_raw *= (1.0 - isMidTorso * 0.97);

            float armMinX = uIsNaturalHuman > 0.5 ? torsoMaxX : uHalfTorsoSep;
            float onLeftArm = smoothstep(armMinX - 0.008, armMinX + 0.025, vBindPos.x) * smoothstep(0.70, 0.78, vBindPos.y) * (1.0 - smoothstep(1.38, 1.44, vBindPos.y));
            wR_raw *= (1.0 - onLeftArm);
            wL_raw *= mix(1.0, smoothstep(-0.28, 0.30, n.x), onLeftArm);

            float onRightArm = (1.0 - smoothstep(-(armMinX + 0.025), -(armMinX - 0.008), vBindPos.x)) * smoothstep(0.70, 0.78, vBindPos.y) * (1.0 - smoothstep(1.38, 1.44, vBindPos.y));
            wL_raw *= (1.0 - onRightArm);
            wR_raw *= mix(1.0, smoothstep(-0.28, 0.30, -n.x), onRightArm);

            float isInnerLeg = (1.0 - smoothstep(0.76, 0.92, vBindPos.y)) * (1.0 - smoothstep(0.11, 0.16, ax)) * smoothstep(0.0, 0.35, -sign(vBindPos.x) * n.x);
            wL_raw *= (1.0 - isInnerLeg * 0.94);
            wR_raw *= (1.0 - isInnerLeg * 0.94);

            float rawEyeWet = 0.0;
            float rawLipMask = 0.0;
            float rawInnerLipWet = 0.0;
            vec2 rawLipUv = vec2(0.5);
            vec4 sF = sampleFrontWithEyeLife(uvF, vBindPos, n, rawEyeWet, rawLipMask, rawInnerLipWet, rawLipUv);
            vec4 sB = texture2D(uTexBack, uvB);
            vec4 sL = texture2D(uTexLeft, uvL);
            vec4 sR = texture2D(uTexRight, uvR);

            float wF = wF_raw * smoothstep(0.22, 0.85, sF.a);
            float wB = wB_raw * smoothstep(0.22, 0.85, sB.a);
            float wL = wL_raw * smoothstep(0.22, 0.85, sL.a);
            float wR = wR_raw * smoothstep(0.22, 0.85, sR.a);

            float rawSum = wF_raw + wB_raw + wL_raw + wR_raw;
            vec3 dilatedFallback = rawSum > 0.0001
              ? (sF.rgb * wF_raw + sB.rgb * wB_raw + sL.rgb * wL_raw + sR.rgb * wR_raw) / rawSum
              : (vBindPos.y > 1.61 ? vec3(0.04, 0.025, 0.02) : vec3(0.56, 0.32, 0.24));

            float wSum = wF + wB + wL + wR;
            if (wSum > 0.001) {
              vec3 projCol = (sF.rgb * wF + sB.rgb * wB + sL.rgb * wL + sR.rgb * wR) / wSum;
              diffuseColor.rgb = mix(dilatedFallback, projCol, smoothstep(0.001, 0.16, wSum));
              float frontRatio = clamp(wF / wSum, 0.0, 1.0);
              azaEyeWet = rawEyeWet * smoothstep(0.35, 0.78, frontRatio);
              float lipFront = smoothstep(0.35, 0.78, frontRatio);
              azaLipMask = rawLipMask * lipFront;
              azaInnerLipWet = rawInnerLipWet * lipFront;
              azaLipUv = rawLipUv;
            } else {
              diffuseColor.rgb = dilatedFallback;
            }

            vec3 dc = diffuseColor.rgb;
            float lum = dot(dc, vec3(0.2126, 0.7152, 0.0722));
            float warmRB = (dc.r - dc.b) / max(0.04, dc.r + dc.b);
            azaSkinMask = smoothstep(0.10, 0.34, warmRB) * smoothstep(0.08, 0.24, lum) * (1.0 - azaEyeWet);
            float onHeadOrBackHair = smoothstep(1.32, 1.48, vBindPos.y);
            azaHairMask = clamp(onHeadOrBackHair, 0.0, 1.0) * (1.0 - smoothstep(0.07, 0.20, lum)) * (1.0 - azaSkinMask);

            float lipPigment = smoothstep(0.16, 0.44, warmRB) * smoothstep(0.03, 0.20, dc.r - dc.g);
            azaLipMask *= lipPigment;
            azaInnerLipWet *= lipPigment;
            // Preserve Elena's real photographed skin tone, blush, and lips without crushing or painting over them
            if (uIsNaturalHuman > 0.5) {
              vec3 gentleSkin = pow(max(diffuseColor.rgb, vec3(0.0001)), vec3(1.03));
              diffuseColor.rgb = mix(diffuseColor.rgb, gentleSkin, azaSkinMask * 0.65);
            }
            float rawAO = computeAnatomicalAO(vBindPos, n);
            diffuseColor.rgb *= uIsNaturalHuman > 0.5 ? mix(1.0, rawAO, 0.30) : mix(1.0, rawAO, 0.36);
            // Keep natural dark hair depth without crushing photographed strands
            diffuseColor.rgb *= mix(1.0, uIsNaturalHuman > 0.5 ? 0.72 : 0.66, azaHairMask * uIsDaylight * (uIsNaturalHuman > 0.5 ? 1.0 : 0.6));
          } else {
            diffuseColor.rgb = vBindPos.y > 1.61 ? vec3(0.03, 0.02, 0.016) : vec3(0.52, 0.30, 0.22);
          }
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          if (uProjReady > 0.5) {
            // Preserve micro-pore & specular-breakup variation from textures.skinRoughness
            float poreR = roughnessFactor;
            // Matte natural skin: T-zone gently satin (0.56) vs matte cheeks/shoulders/arms (0.78)
            float noseBridge = smoothstep(1.532, 1.588, vBindPos.y) * (1.0 - smoothstep(1.594, 1.612, vBindPos.y)) * (1.0 - smoothstep(0.008, 0.022, abs(vBindPos.x))) * smoothstep(0.35, 0.85, vBindNorm.z);
            float forehead = smoothstep(1.595, 1.635, vBindPos.y) * (1.0 - smoothstep(0.022, 0.052, abs(vBindPos.x))) * smoothstep(0.25, 0.8, vBindNorm.z);
            float chinZone = smoothstep(1.465, 1.495, vBindPos.y) * (1.0 - smoothstep(0.012, 0.028, abs(vBindPos.x))) * smoothstep(0.35, 0.85, vBindNorm.z);
            float tZone = clamp(noseBridge * 0.90 + forehead * 0.65 + chinZone * 0.50, 0.0, 1.0);
            float clavicleSheen = smoothstep(1.34, 1.41, vBindPos.y) * (1.0 - smoothstep(1.42, 1.47, vBindPos.y)) * smoothstep(0.25, 0.75, vBindNorm.y);
            float zoneBaseR = mix(0.79, 0.56, clamp(tZone + clavicleSheen * 0.30, 0.0, 1.0));
            // Pore breakup prevents uniform plastic sheen across cheeks/forehead/arms
            float skinR = clamp(zoneBaseR * (0.82 + 0.36 * poreR), 0.50, 0.94);
            // Woven athletic cloth base stays matte (0.91), never smooth plastic
            float targetR = mix(0.91, skinR, azaSkinMask);
            targetR = mix(targetR, uIsNaturalHuman > 0.5 ? 0.68 : 0.44, azaHairMask);
            // Outer lip satin (0.48), inner wet lip only (0.20)
            targetR = mix(targetR, 0.48, azaLipMask);
            targetR = mix(targetR, 0.20, azaInnerLipWet);
            targetR = mix(targetR, 0.07, azaEyeWet);
            roughnessFactor = clamp(targetR, 0.07, 0.96);
          }
          `
        )
        .replace(
          '#include <normal_fragment_begin>',
          `
          #include <normal_fragment_begin>
          vec3 azaGeomNormal = normal;
          `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #include <normal_fragment_maps>
          if (uProjReady > 0.5) {
            float scaleBoost = 0.50 + 0.50 * uRealismLevel;
            float isFabric = (1.0 - azaSkinMask) * (1.0 - azaHairMask) * (1.0 - azaEyeWet);
            float poreAmt = clamp(azaSkinMask * 0.96 + isFabric * 0.32, 0.0, 1.0) * (1.0 - azaEyeWet) * (1.0 - azaLipMask * 0.80) * scaleBoost;
            normal = normalize(mix(azaGeomNormal, normal, poreAmt));
            // Subtle woven fabric rib normal on top/clothing (much softer on Elena's photographed activewear)
            if (isFabric > 0.15) {
              float fabScale = uIsNaturalHuman > 0.5 ? 0.32 : 1.0;
              float rib = sin(vBindPos.y * 420.0 + sin(vBindPos.x * 160.0) * 0.8) * 0.045 * fabScale;
              float weft = sin(vBindPos.x * 380.0) * 0.032 * fabScale;
              normal = normalize(normal + vec3(weft, rib, 0.0) * isFabric * scaleBoost);
            }
            if (azaLipMask > 0.02) {
              float lipNScale = uIsNaturalHuman > 0.5 ? 0.10 : 1.0;
              vec3 lipN = texture2D(uLipNormalMap, clamp(azaLipUv, vec2(0.02), vec2(0.98))).xyz * 2.0 - 1.0;
              normal = normalize(normal + vec3(lipN.x * 0.42, lipN.y * 0.20, 0.0) * azaLipMask * scaleBoost * lipNScale);
            }
          }
          `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          vec3 vNorm = normalize(normal);
          vec3 vDir = normalize(vViewPosition);
          float ndv = clamp(abs(dot(vNorm, vDir)), 0.0, 1.0);
          float rim = pow(max(0.0001, 1.0 - ndv), 3.6);

          vec3 keyDirV = normalize(vec3(-0.52, 0.64, 0.56));
          vec3 rimDirV = normalize(vec3(0.56, 0.42, -0.71));
          float ndl = dot(vNorm, keyDirV);

          float dTerm = (ndl + 0.08) * 3.0;
          float termBand = exp(-(dTerm * dTerm));
          float backWrap = clamp(-ndl * 0.5 + 0.28, 0.0, 1.0) * pow(max(0.0001, 1.0 - ndv), 2.1);
          // Restrained thin-anatomy scatter (ears, nose tip, fingers) — subtle warmth, never emissive
          float earZone = smoothstep(0.062, 0.074, abs(vBindPos.x)) * smoothstep(1.52, 1.56, vBindPos.y) * (1.0 - smoothstep(1.59, 1.62, vBindPos.y));
          float noseZone = (1.0 - smoothstep(0.008, 0.018, abs(vBindPos.x))) * smoothstep(1.52, 1.536, vBindPos.y) * (1.0 - smoothstep(1.555, 1.575, vBindPos.y)) * smoothstep(0.075, 0.095, vBindPos.z);
          float fingerZone = smoothstep(uHandMinX, uHandMinX + 0.06, abs(vBindPos.x)) * (1.0 - smoothstep(0.82, 0.87, vBindPos.y));
          float thinBoost = 1.0 + clamp(earZone * 1.15 + noseZone * 0.65 + fingerZone * 0.65, 0.0, 1.2) * uRealismLevel;

          vec3 sssTint = uIsNaturalHuman > 0.5 ? vec3(0.88, 0.18, 0.10) : vec3(0.96, 0.22, 0.14);
          float sssWeight = uIsNaturalHuman > 0.5 ? 0.014 : 0.024;
          vec3 skinSSS = diffuseColor.rgb * sssTint * (termBand * sssWeight + backWrap * (sssWeight * 0.36) * thinBoost) * azaSkinMask * (1.0 + 0.06 * uBreathGlow);

          // Tiny restrained vellus peach-fuzz scatter (no glowing white halo on shoulders/arms)
          float peachRim = pow(max(0.0001, 1.0 - ndv), 5.0) * clamp(dot(vNorm, keyDirV) * 0.5 + 0.5, 0.0, 1.0);
          float fuzzAmt = uIsNaturalHuman > 0.5 ? 0.004 : 0.005;
          vec3 peachFuzz = vec3(0.82, 0.66, 0.56) * peachRim * fuzzAmt * azaSkinMask * (1.0 - azaLipMask) * uRealismLevel;

          float h1 = max(0.0001, abs(dot(vNorm, normalize(keyDirV + vDir))));
          float h2 = max(0.0001, abs(dot(vNorm, normalize(rimDirV + vDir))));
          vec3 hairHiCol = uIsNaturalHuman > 0.5 ? vec3(0.24, 0.16, 0.11) : vec3(0.46, 0.26, 0.78);
          vec3 hairHighlight = hairHiCol * (pow(h1, 28.0) * 0.08 + pow(h2, 18.0) * 0.08) * azaHairMask;

          float e1 = max(0.0001, dot(vNorm, normalize(keyDirV + vDir)));
          float e2 = max(0.0001, dot(vNorm, normalize(vec3(0.42, 0.32, 0.85) + vDir)));
          vec3 eyeC2 = uIsNaturalHuman > 0.5 ? vec3(0.90, 0.89, 0.88) : vec3(0.80, 0.68, 1.0);
          float eyeCatchScale = uIsNaturalHuman > 0.5 ? 0.18 : 1.0;
          vec3 eyeCatch = (vec3(0.95, 0.94, 0.92) * pow(e1, 220.0) * 0.32 + eyeC2 * pow(e2, 140.0) * 0.12) * azaEyeWet * eyeCatchScale;

          float rimMask = 0.35 + 0.65 * clamp(dot(vNorm, rimDirV) * 0.5 + 0.5, 0.0, 1.0);
          vec3 studioRim = mix(vec3(0.20, 0.20, 0.20), vec3(0.28, 0.22, 0.18), azaHairMask);
          vec3 moonRim = mix(vec3(0.24, 0.14, 0.38), vec3(0.44, 0.26, 0.72), azaHairMask);
          vec3 edgeCol = mix(moonRim, studioRim, max(uIsNaturalHuman, uIsDaylight)) * rim * uMoonRim * rimMask;

          totalEmissiveRadiance += skinSSS + peachFuzz + hairHighlight + eyeCatch + edgeCol;
          `
        );
  };
  skinMaterial.customProgramCacheKey = () => `human_multiview_skinned_v11_${activePersona}`;

  const skinMesh = new THREE.SkinnedMesh(bodyGeo, skinMaterial);
  skinMesh.name = isReal ? 'ElenaContinuousSkin' : 'AzazelContinuousSkin';
  skinMesh.userData.projUniforms = projUniforms;
  skinMesh.castShadow = true;
  skinMesh.receiveShadow = true;
  skinMesh.add(joints.hips);
  skinMesh.bind(skeleton);
  skinMesh.renderOrder = 3;
  root.add(skinMesh);

  // Optical 3D cornea catchlight, wet lower tear meniscus, individual tapered lashes & directional brow hairs
  const eyeRig = buildEyeCorneasAndLashes(joints, textures, activePersona);

  // 10 anatomical fingernails on distal phalanges
  const nailRig = buildFingernails(joints, textures, activePersona);

  // Volumetric multi-layer 3D hair cards with parting crown, darker inner volume & outer flyaways
  const hairLocks = buildHairStrands(joints.head, hairTex, activePersona);

  // Internal Anatomy Layers Nested Underneath Skin
  const muscleMaterial = new THREE.MeshStandardMaterial({
    map: textures.muscleMap,
    normalMap: textures.muscleNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.52,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
    depthWrite: true,
  });
  const muscleMesh = new THREE.SkinnedMesh(muscleGeo, muscleMaterial);
  muscleMesh.name = 'InternalMuscleLayer';
  muscleMesh.bind(skeleton);
  muscleMesh.visible = false;
  muscleMesh.renderOrder = 2;
  root.add(muscleMesh);

  const skeletonGroup = buildInternalSkeletonGroup(joints);
  skeletonGroup.visible = false;

  const breathGroup = buildBreathLungsGroup(joints);
  breathGroup.visible = false;

  const skeletonHelper = new THREE.SkeletonHelper(skinMesh);
  skeletonHelper.visible = false;
  root.add(skeletonHelper);

  const leftPom = buildMetallicPomPom('#622096');
  leftPom.position.set(0.014, -0.088, 0.018);
  leftPom.visible = false;
  joints.leftHand.add(leftPom);

  const rightPom = buildMetallicPomPom('#622096');
  rightPom.position.set(-0.014, -0.088, 0.018);
  rightPom.visible = false;
  joints.rightHand.add(rightPom);

  const garmentMeshes: THREE.Object3D[] = [];
  const trackedNeckGems: THREE.Object3D[] = [];
  const disposeGarments = () => {
    garmentMeshes.forEach((m) => {
      root.remove(m);
      if (m instanceof THREE.Mesh) {
        m.geometry.dispose();
        const mat = m.material as THREE.Material;
        if ('map' in mat && mat.map instanceof THREE.Texture) mat.map.dispose();
        mat.dispose();
      }
    });
    garmentMeshes.length = 0;
    trackedNeckGems.forEach((g) => {
      joints.neck.remove(g);
      if (g instanceof THREE.Mesh) {
        g.geometry.dispose();
        (g.material as THREE.Material).dispose();
      }
    });
    trackedNeckGems.length = 0;
  };

  const addPleatedSkirtLayer = (colorHex: string, trimHex: string, isCheer: boolean, isWrap: boolean) => {
    const skGeo = buildPleatedSkirtGeometry(segments, activePersona, {
      yTop: isWrap ? 0.96 : 0.985,
      yBot: isWrap ? 0.56 : isCheer ? 0.65 : 0.64,
      rxTop: 0.158,
      rzTop: 0.116,
      rxBot: isWrap ? 0.224 : isCheer ? 0.264 : 0.238,
      rzBot: isWrap ? 0.170 : isCheer ? 0.200 : 0.180,
      pleats: isCheer ? 18 : isWrap ? 6 : 12,
      pleatDepth: isCheer ? 0.014 : 0.008,
    });

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 256);
    if (isWrap) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, 'rgba(28, 20, 42, 0.92)');
      grad.addColorStop(0.55, 'rgba(34, 24, 52, 0.72)');
      grad.addColorStop(1, 'rgba(20, 14, 30, 0.34)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = 'rgba(216, 180, 254, 0.32)';
      ctx.fillRect(0, 224, 512, 10);
    } else {
      ctx.fillStyle = colorHex;
      ctx.fillRect(0, 0, 512, 256);
      if (isCheer) {
        for (let i = 0; i < 18; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.16)';
          ctx.fillRect((i / 18) * 512, 0, 512 / 36, 256);
        }
        ctx.fillStyle = '#F6F3FF';
        ctx.fillRect(0, 198, 512, 16);
        ctx.fillStyle = trimHex;
        ctx.fillRect(0, 222, 512, 10);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: isCheer ? 0.54 : 0.65,
      sheen: 0.45,
      transparent: isWrap,
      depthWrite: !isWrap,
      side: THREE.DoubleSide,
    });
    const skMesh = new THREE.SkinnedMesh(skGeo, mat);
    skMesh.castShadow = !isWrap;
    skMesh.receiveShadow = true;
    skMesh.bind(skeleton);
    skMesh.renderOrder = 5;
    root.add(skMesh);
    garmentMeshes.push(skMesh);
  };

  const setProjectedTextures = (
    texSet: ProjectedOutfitTextures,
    faceHiRes?: THREE.Texture | null
  ) => {
    projUniforms.uTexFront.value = texSet.front;
    projUniforms.uTexBack.value = texSet.back;
    projUniforms.uTexLeft.value = texSet.left;
    projUniforms.uTexRight.value = texSet.right;
    projUniforms.uProjReady.value = 1.0;
    if (faceHiRes !== undefined) {
      projUniforms.uTexFaceHiRes.value = faceHiRes ?? fallbackTex;
      projUniforms.uFaceHiResReady.value = faceHiRes ? 1.0 : 0.0;
    }
  };

  const setFaceHiResTexture = (tex: THREE.Texture | null) => {
    projUniforms.uTexFaceHiRes.value = tex ?? fallbackTex;
    projUniforms.uFaceHiResReady.value = tex ? 1.0 : 0.0;
  };

  const setLightingMood = (isDaylight: boolean) => {
    projUniforms.uIsDaylight.value = isDaylight ? 1.0 : 0.0;
    projUniforms.uMoonRim.value = isDaylight ? 0.0 : isReal ? 0.06 : 0.28;
  };

  const applyOutfit = (outfit: OutfitState) => {
    disposeGarments();
    const pal = findFabricPalette(outfit.fabric);
    const isCheer = outfit.swimsuit.startsWith('cheer-');

    if (isCheer) {
      addPleatedSkirtLayer(pal.baseHex, pal.hiHex, true, false);
    } else if (outfit.swimsuit === 'swim-dress') {
      addPleatedSkirtLayer(pal.baseHex, pal.hiHex, false, false);
    }
    if (outfit.skirt && !isCheer && outfit.swimsuit !== 'swim-dress') {
      addPleatedSkirtLayer('#241A33', pal.hiHex, false, true);
    }

    if (outfit.choker) {
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.011, 0),
        new THREE.MeshPhysicalMaterial({
          color: 0xc084fc,
          emissive: 0x7e22ce,
          emissiveIntensity: 0.9,
          roughness: 0.08,
          metalness: 0.3,
        })
      );
      gem.position.set(0, -0.012, 0.056);
      joints.neck.add(gem);
      trackedNeckGems.push(gem);
    }

    leftPom.visible = outfit.pomPoms;
    rightPom.visible = outfit.pomPoms;
    (leftPom.userData.matA as THREE.MeshStandardMaterial).color.set(pal.baseHex);
    (rightPom.userData.matA as THREE.MeshStandardMaterial).color.set(pal.baseHex);
  };

  let curRealismQuality: RealismQuality = 'photo';
  const setRealismQuality = (quality: RealismQuality) => {
    curRealismQuality = quality;
    const isPhoto = quality === 'photo';
    projUniforms.uRealismLevel.value = isPhoto ? 1.0 : 0.42;
    const ns = (isReal ? 0.12 : 0.16) * (isPhoto ? 1.0 : 0.55);
    skinMaterial.normalScale.set(ns, ns);
    hairLocks.forEach((lk) => {
      if (lk.isFlyaway) {
        lk.mesh.visible = isPhoto && curSkinAlpha > 0.72;
      }
    });
  };

  let curOpacityOpaque = true;
  let curSkinAlpha = 1.0;
  const setSkinOpacity = (alpha: number) => {
    const a = THREE.MathUtils.clamp(alpha, 0.14, 1.0);
    curSkinAlpha = a;
    skinMaterial.opacity = a;
    const shouldBeOpaque = a >= 0.985;
    if (shouldBeOpaque !== curOpacityOpaque) {
      curOpacityOpaque = shouldBeOpaque;
      skinMaterial.transparent = !shouldBeOpaque;
      skinMaterial.depthWrite = shouldBeOpaque;
      skinMaterial.needsUpdate = true;
    }
    eyeRig.corneas.forEach((c) => {
      (c.material as THREE.MeshPhysicalMaterial).opacity = 0;
      c.visible = false;
    });
    const showDetails = a > 0.72;
    [...eyeRig.lashes, ...eyeRig.lowerLashes, ...eyeRig.tearLines, ...eyeRig.brows].forEach((m) => {
      m.visible = false;
    });
    nailRig.nails.forEach((n) => {
      n.visible = showDetails;
    });
    hairLocks.forEach((lk) => {
      const mat = lk.mesh.material as THREE.MeshPhysicalMaterial;
      const baseOp = typeof lk.mesh.userData.baseOpacity === 'number' ? lk.mesh.userData.baseOpacity : 1.0;
      const targetOp = baseOp * a;
      mat.opacity = targetOp;
      const shouldAlphaBlend = lk.isFlyaway || a < 0.985;
      if (mat.transparent !== shouldAlphaBlend) {
        mat.transparent = shouldAlphaBlend;
        mat.depthWrite = !shouldAlphaBlend;
        mat.needsUpdate = true;
      }
      if (lk.isFlyaway) {
        lk.mesh.visible = curRealismQuality === 'photo' && showDetails;
      }
    });
    garmentMeshes.forEach((m) => {
      if (m instanceof THREE.Mesh) {
        const mat = m.material as THREE.MeshPhysicalMaterial;
        mat.opacity = a;
        if (a < 0.985) {
          mat.transparent = true;
          mat.depthWrite = false;
        }
      }
    });
  };

  const setAnatomyVisibility = (opts: {
    muscle: number;
    skeleton: number;
    breath: number;
    breathPhase: number;
    showRig: boolean;
  }) => {
    muscleMaterial.opacity = opts.muscle;
    muscleMesh.visible = opts.muscle > 0.01;

    const bMat = skeletonGroup.userData.boneMat as THREE.MeshStandardMaterial;
    bMat.opacity = opts.skeleton;
    skeletonGroup.visible = opts.skeleton > 0.01;
    joints.hips.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material === bMat) o.visible = opts.skeleton > 0.01;
    });

    const lMat = breathGroup.userData.lungMat as THREE.MeshPhysicalMaterial;
    const heart = breathGroup.userData.heart as THREE.Mesh;
    const ll = breathGroup.userData.leftLung as THREE.Mesh;
    const rl = breathGroup.userData.rightLung as THREE.Mesh;
    lMat.opacity = opts.breath * (0.34 + opts.breathPhase * 0.42);
    (heart.material as THREE.MeshBasicMaterial).opacity =
      opts.breath * (0.55 + Math.sin(opts.breathPhase * Math.PI * 2) * 0.25);
    const lScale = 1 + opts.breathPhase * 0.16;
    ll.scale.set(0.88 * lScale, 1.48 * lScale, 0.85 * lScale);
    rl.scale.set(0.88 * lScale, 1.48 * lScale, 0.85 * lScale);
    const showBreath = opts.breath > 0.01;
    ll.visible = showBreath;
    rl.visible = showBreath;
    heart.visible = showBreath;
    joints.chest.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material === lMat) o.visible = showBreath;
    });

    skeletonHelper.visible = opts.showRig;
  };

  const jointHandles = new Map<PoseableJointId, THREE.Mesh>();
  const handleGeo = new THREE.SphereGeometry(0.034, 14, 12);
  const handleBaseMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.72,
    depthTest: false,
  });
  const handleHoverMat = new THREE.MeshBasicMaterial({
    color: 0xf5d0fe,
    transparent: true,
    opacity: 0.92,
    depthTest: false,
  });
  const handleActiveMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.98,
    depthTest: false,
  });

  POSEABLE_JOINT_IDS.forEach((jid) => {
    const bone = joints[jid];
    const orb = new THREE.Mesh(handleGeo, handleBaseMat);
    orb.userData.jointId = jid;
    orb.renderOrder = 25;
    orb.visible = false;
    if (jid === 'head') orb.position.set(0, 0.12, 0.02);
    bone.add(orb);
    jointHandles.set(jid, orb);
  });

  const setJointHandlesVisible = (
    visible: boolean,
    activeId: PoseableJointId | null = null,
    hoveredId: PoseableJointId | null = null
  ) => {
    jointHandles.forEach((orb, jid) => {
      orb.visible = visible;
      if (jid === activeId) {
        orb.material = handleActiveMat;
        orb.scale.setScalar(1.38);
      } else if (jid === hoveredId) {
        orb.material = handleHoverMat;
        orb.scale.setScalar(1.22);
      } else {
        orb.material = handleBaseMat;
        orb.scale.setScalar(1.0);
      }
    });
  };

  const restHipsY = joints.hips.position.y;
  const restLClavX = joints.leftClavicle.position.x;
  const restRClavX = joints.rightClavicle.position.x;
  const restLArmX = joints.leftUpperArm.position.x;
  const restRArmX = joints.rightUpperArm.position.x;
  const restLThighX = joints.leftThigh.position.x;
  const restRThighX = joints.rightThigh.position.x;
  let walkPhase = 0;
  let walkBlend = 0;
  let danceBlend = 0;
  let cheerBlend = 0;
  let curSmile = 0;
  let curBrowLift = 0;
  let curEyeOpen = 0;
  let curBlush = 0;

  const smoothStep01 = (x: number) => {
    const t = clamp01(x);
    return t * t * (3 - 2 * t);
  };

  const updateLife: SkinnedCharacterRig['updateLife'] = ({
    elapsed,
    dt,
    pose,
    isMoving,
    isRunning,
    isAutoRoaming,
    moveSpeed = 0,
    isInWater,
    isRaining,
    isWindy,
    mirrorMode,
    gazeX,
    gazeY,
    blink,
    breathWave,
    breathAmp,
    weightShift,
    moveLagX,
    moveLagZ,
    mouthOpen = 0,
    expression = 'auto',
    proportions = DEFAULT_BODY_PROPORTIONS,
    facialControls = DEFAULT_FACIAL_CONTROLS,
    handControls = DEFAULT_HAND_CONTROLS,
    manualJoints,
    poseEditMode,
  }) => {
    const propH = THREE.MathUtils.clamp(proportions.height, 0.86, 1.14);
    const propShoulder = THREE.MathUtils.clamp(proportions.shoulderWidth, 0.84, 1.20);
    const propWaist = THREE.MathUtils.clamp(proportions.waistWidth, 0.80, 1.22);
    const propHip = THREE.MathUtils.clamp(proportions.hipWidth, 0.84, 1.22);
    const propLimb = THREE.MathUtils.clamp(proportions.limbLength, 0.88, 1.14);
    const propHead = THREE.MathUtils.clamp(proportions.headScale, 0.88, 1.15);

    // Pin ground-plane pivot at soles while scaling overall stature
    root.scale.setScalar(propH);

    const wantWalk = (pose === 'stride' || isMoving) && !poseEditMode;
    const wantDance = pose === 'dance' && !wantWalk && !poseEditMode;
    const wantCheer = pose === 'cheer' && !wantWalk && !poseEditMode;
    const isBreathe = pose === 'breathe';
    const isCurious = pose === 'curious' || pose === 'mirror' || mirrorMode;
    const hasManual = manualJoints && Object.keys(manualJoints).length > 0;

    // Smooth cross-fades across Walk, Dance, Cheer, and Idle stances (zero snapping!)
    walkBlend = THREE.MathUtils.damp(walkBlend, wantWalk ? 1 : 0, wantWalk ? 6.5 : 5.5, dt);
    danceBlend = THREE.MathUtils.damp(danceBlend, wantDance ? 1 : 0, wantDance ? 5.2 : 6.0, dt);
    cheerBlend = THREE.MathUtils.damp(cheerBlend, wantCheer ? 1 : 0, wantCheer ? 6.0 : 6.0, dt);

    const cadence = isMoving
      ? Math.max(3.6, Math.min(11.4, (moveSpeed > 0.1 ? moveSpeed : isRunning ? 4.4 : 2.5) * 2.55))
      : isRunning
      ? 10.2
      : isAutoRoaming
      ? 5.6
      : 6.4;
    if (walkBlend > 0.01) {
      walkPhase += cadence * dt;
    }

    const wb = walkBlend;
    const db = danceBlend;
    const cb = cheerBlend;
    const actMix = clamp01(wb + db + cb);
    const idleMix = Math.max(0, 1 - actMix);
    const ws = (poseEditMode ? 0 : hasManual ? weightShift * 0.18 : weightShift) * idleMix;
    const br = breathWave * breathAmp;
    // Phase-shifted diaphragm lead so abdomen/lower ribs expand slightly ahead of upper chest/clavicles
    const brLead = (breathWave * 0.85 + Math.cos(elapsed * 2.02) * 0.25) * breathAmp;

    // --- A. Expressive Human Dance Choreography (~118 BPM multi-phrase groove) ---
    const dBeat = elapsed * 6.18;
    const dHalf = dBeat * 0.5;
    const dPhrase = (dBeat * 0.25) % 4.0;
    const dPhraseA = smoothStep01(1 - Math.abs(dPhrase - 0.8) * 1.1);
    const dPhraseB = smoothStep01(1 - Math.abs(dPhrase - 2.3) * 1.1);
    const dSway = Math.sin(dHalf);
    const dBounce = (0.5 - 0.5 * Math.cos(dBeat * 2.0)) * 0.028;
    const dStepL = Math.max(0, Math.sin(dHalf));
    const dStepR = Math.max(0, -Math.sin(dHalf));

    // --- B. Energetic Cheerleading Routine (8-count crisp hits + Spirit Hop!) ---
    const cCount = (elapsed * 1.25) % 8.0;
    const segW = (a: number, b: number) =>
      smoothStep01((cCount - a) / 0.24) * (1 - smoothStep01((cCount - b) / 0.24));
    const wHighV = segW(0.0, 1.5) + segW(7.1, 8.2);
    const wClap = segW(1.5, 3.0);
    const wTouch = segW(3.0, 4.5);
    const wDiag = segW(4.5, 6.2);
    const wLowV = segW(6.2, 7.1);
    const cBounce = Math.abs(Math.sin(cCount * Math.PI)) * 0.022;
    const hopProgress = clamp01((cCount - 6.55) / 0.85);
    const hopWave = hopProgress > 0 && hopProgress < 1 ? Math.sin(hopProgress * Math.PI) : 0;
    const cheerHopY = hopWave * 0.24;

    // --- 1. Natural 6-DOF Human Pelvis, Proportions & Contrapposto Spine ---
    const limbLift = (propLimb - 1.0) * 0.84;
    const pelvisDropWalk = (0.022 + 0.018 * Math.cos(walkPhase * 2)) * wb;
    const runAmp = isRunning ? 1.32 : isAutoRoaming ? 0.84 : 1.0;
    const lateralShiftWalk = Math.sin(walkPhase) * 0.024 * wb;

    const pelvisX =
      lateralShiftWalk +
      dSway * 0.044 * db +
      (wDiag * 0.028 - wHighV * 0.008) * cb;
    const pelvisY =
      restHipsY +
      limbLift -
      pelvisDropWalk -
      0.006 * Math.abs(ws) -
      dBounce * db +
      (cheerHopY - cBounce * (1 - hopWave)) * cb;
    const pelvisRotX =
      0.042 * wb * runAmp +
      (0.04 + Math.sin(dBeat) * 0.045) * db +
      (0.03 * wLowV - 0.03 * wTouch) * cb +
      0.010 * idleMix;
    const pelvisRotY =
      Math.sin(walkPhase) * 0.115 * wb * runAmp +
      dSway * 0.18 * db +
      wDiag * -0.16 * cb +
      ws * 0.075 * idleMix;
    const pelvisRotZ =
      -Math.sin(walkPhase) * 0.052 * wb -
      dSway * 0.105 * db -
      wDiag * 0.06 * cb +
      ws * 0.055 * idleMix;

    joints.hips.position.set(pelvisX, pelvisY, 0.014);
    joints.hips.rotation.set(pelvisRotX, pelvisRotY, pelvisRotZ);

    const speedLean = Math.min(0.08, (isRunning ? 0.075 : 0.032) * wb);
    joints.spine.rotation.set(
      0.012 + brLead * -0.024 + speedLean * 0.45 + (-0.03 + Math.sin(dBeat) * 0.045) * db + (-0.04 * (wHighV + wTouch)) * cb,
      -Math.sin(walkPhase) * 0.075 * wb - dSway * 0.15 * db + wDiag * 0.14 * cb - ws * 0.055 * idleMix,
      Math.sin(walkPhase) * 0.025 * wb + dSway * 0.055 * db - ws * 0.04 * idleMix
    );
    const spineScaleX = propWaist * (1 + brLead * 0.012);
    const spineScaleZ = (0.52 + 0.48 * propWaist) * (1 + brLead * 0.022);
    joints.spine.scale.set(spineScaleX, 1.0, spineScaleZ);

    joints.chest.rotation.set(
      -0.016 + br * -0.032 + speedLean * 0.55 + (-0.04 + Math.cos(dBeat) * 0.04) * db + (-0.08 * (wHighV + wTouch) + 0.04 * wClap) * cb,
      -Math.sin(walkPhase) * 0.065 * wb - dSway * 0.16 * db + wDiag * 0.14 * cb,
      Math.sin(walkPhase) * 0.02 * wb + dSway * 0.05 * db - ws * 0.02 * idleMix
    );
    const chestScaleX = ((0.65 + 0.35 * propShoulder) / Math.max(0.55, spineScaleX)) * (1 + br * 0.028);
    const chestScaleZ = ((0.75 + 0.25 * propWaist) / Math.max(0.55, spineScaleZ)) * (1 + br * 0.040);
    joints.chest.scale.set(chestScaleX, 1 + br * 0.014, chestScaleZ);

    joints.upperChest.rotation.set(br * -0.020, 0, 0);
    const totalTorsoX = Math.max(0.55, spineScaleX * chestScaleX);
    joints.upperChest.scale.set(propShoulder / totalTorsoX, 1.0, 1.0 / Math.max(0.55, spineScaleZ * chestScaleZ));

    // Compensate clavicle X scale cleanly so rotated upper arms remain shear-free
    const invShoulder = 1.0 / Math.max(0.55, propShoulder);
    joints.leftClavicle.scale.set(invShoulder, 1.0, 1.0);
    joints.rightClavicle.scale.set(invShoulder, 1.0, 1.0);
    joints.leftClavicle.position.x = restLClavX * (0.4 + 0.6 * propShoulder);
    joints.rightClavicle.position.x = restRClavX * (0.4 + 0.6 * propShoulder);
    joints.leftUpperArm.position.x = restLArmX * propShoulder;
    joints.rightUpperArm.position.x = restRArmX * propShoulder;
    joints.leftUpperArm.scale.set(1.0, propLimb, 1.0);
    joints.rightUpperArm.scale.set(1.0, propLimb, 1.0);
    joints.leftHand.scale.set(1.0, 1.0 / propLimb, 1.0);
    joints.rightHand.scale.set(1.0, 1.0 / propLimb, 1.0);

    joints.neck.scale.set(invShoulder, 1.0, 1.0);
    joints.head.scale.setScalar(propHead);

    joints.leftClavicle.rotation.z = br * 0.034 + Math.sin(walkPhase) * 0.028 * wb + Math.sin(dBeat) * 0.045 * db + (wHighV + wTouch) * 0.08 * cb;
    joints.rightClavicle.rotation.z = -br * 0.034 + Math.sin(walkPhase) * 0.028 * wb + Math.sin(dBeat) * 0.045 * db - (wHighV + wTouch) * 0.08 * cb;

    // --- 2. Head Stabilization + Breath Exhale Nod + Dance Groove / Cheer Lift + Gaze & Facial Controls ---
    const isManualFace = facialControls.mode === 'manual';
    const effGazeX = isManualFace ? facialControls.gazeX : gazeX;
    const effGazeY = isManualFace ? facialControls.gazeY : gazeY;

    const headYaw = poseEditMode
      ? effGazeX * 0.08
      : THREE.MathUtils.clamp(
          (isManualFace ? effGazeX * 0.08 : effGazeX * 0.30) +
            (isCurious ? Math.sin(elapsed * 0.72) * 0.14 : 0) +
            Math.sin(walkPhase) * 0.095 * wb +
            dSway * 0.14 * db +
            wDiag * -0.14 * cb,
          -0.48,
          0.48
        );
    const headPitch = poseEditMode
      ? -effGazeY * 0.06
      : THREE.MathUtils.clamp(
          (isManualFace ? -effGazeY * 0.05 : -effGazeY * 0.20) +
            br * (isBreathe ? -0.075 : -0.016) * idleMix -
            speedLean * 0.4 +
            (Math.sin(dBeat) * 0.05 - 0.03) * db -
            (0.08 * (wHighV + wTouch) + 0.04 * hopWave) * cb,
          -0.30,
          0.28
        );
    const headRoll = -ws * 0.022 + dSway * 0.07 * db + wDiag * 0.05 * cb;
    joints.neck.rotation.set(headPitch * 0.38, headYaw * 0.38, headRoll * 0.45);
    joints.head.rotation.set(headPitch * 0.62, headYaw * 0.62, headYaw * 0.06 + headRoll * 0.55);

    // Subtle physiological ocular micro-tremor layered atop discrete saccades (softened when pinned in Manual mode)
    const tremorScale = isManualFace ? 0.2 : 1.0;
    const tremorX = (Math.sin(elapsed * 2.9) * Math.sin(elapsed * 0.47) + Math.sin(elapsed * 7.3) * 0.18) * 0.032 * tremorScale;
    const tremorY = (Math.cos(elapsed * 3.3) * Math.sin(elapsed * 0.59) + Math.cos(elapsed * 6.9) * 0.18) * 0.024 * tremorScale;
    const liveGazeX = THREE.MathUtils.clamp(effGazeX + tremorX, -1, 1);
    const liveGazeY = THREE.MathUtils.clamp(effGazeY + tremorY, -1, 1);

    const clampedMouth = THREE.MathUtils.clamp(
      isManualFace ? Math.max(facialControls.jaw, mouthOpen) : mouthOpen,
      0,
      1
    );
    // Smooth expression target blending (manual facial sliders, named expression, or autonomous mood)
    let tgtSmile = 0.0;
    let tgtBrow = 0.0;
    let tgtEyeOpen = 0.0;
    let tgtBlush = 0.08;
    const talkLift = clampedMouth > 0.04 ? Math.min(0.45, clampedMouth * 0.9) : 0;
    if (isManualFace) {
      tgtSmile = THREE.MathUtils.clamp(facialControls.lips, -0.65, 1.0);
      tgtBrow = THREE.MathUtils.clamp(facialControls.brow + talkLift * 0.15, -1.0, 1.0);
      tgtEyeOpen = facialControls.brow * 0.22;
      tgtBlush = 0.10 + Math.max(0, tgtSmile) * 0.26;
    } else if (expression === 'neutral') {
      tgtSmile = 0.0;
      tgtBrow = 0.0;
      tgtEyeOpen = 0.0;
      tgtBlush = 0.05;
    } else if (expression === 'warm') {
      tgtSmile = 0.78;
      tgtBrow = 0.25 + talkLift * 0.2;
      tgtEyeOpen = -0.15;
      tgtBlush = 0.38;
    } else if (expression === 'calm') {
      tgtSmile = 0.18;
      tgtBrow = -0.05;
      tgtEyeOpen = -0.35;
      tgtBlush = 0.16;
    } else if (expression === 'curious') {
      tgtSmile = 0.22;
      tgtBrow = 0.65 + talkLift * 0.2;
      tgtEyeOpen = 0.35;
      tgtBlush = 0.18;
    } else if (expression === 'focused') {
      tgtSmile = -0.08;
      tgtBrow = -0.45;
      tgtEyeOpen = -0.20;
      tgtBlush = 0.10;
    } else {
      // Auto mood blending coupled to live pose + gentle organic drift + speech
      const drift = Math.sin(elapsed * 0.28) * 0.12;
      tgtSmile = Math.max(0, 0.18 + drift + cb * 0.65 + db * 0.50 + talkLift * 0.22);
      tgtBrow = (isCurious ? 0.38 : 0.06) + Math.sin(elapsed * 0.42) * 0.12 + talkLift * 0.35 + cb * 0.25;
      tgtEyeOpen = (isBreathe ? -0.25 : 0.0) + (isCurious ? 0.20 : 0.0);
      tgtBlush = 0.10 + cb * 0.24 + db * 0.20 + talkLift * 0.18 + Math.max(0, br) * 0.06;
    }
    const faceDamp = isManualFace ? 12.0 : 3.8;
    curSmile = THREE.MathUtils.damp(curSmile, tgtSmile, faceDamp, dt);
    curBrowLift = THREE.MathUtils.damp(curBrowLift, tgtBrow, faceDamp + 0.5, dt);
    curEyeOpen = THREE.MathUtils.damp(curEyeOpen, tgtEyeOpen, faceDamp + 0.8, dt);
    curBlush = THREE.MathUtils.damp(curBlush, tgtBlush, 3.0, dt);

    joints.jaw.rotation.x = 0.008 + Math.max(0, br) * 0.020 + clampedMouth * 0.165;
    joints.leftEye.rotation.set(-liveGazeY * 0.26, liveGazeX * 0.36, 0);
    joints.rightEye.rotation.set(-liveGazeY * 0.26, liveGazeX * 0.36, 0);

    const clampedBlink = THREE.MathUtils.clamp(
      isManualFace ? facialControls.blink : blink + Math.max(0, -curEyeOpen) * 0.18,
      0,
      1
    );
    eyeRig.lashes.forEach((lash) => {
      lash.rotation.x = -0.24 + clampedBlink * 0.92;
    });

    projUniforms.uBlink.value = clampedBlink;
    projUniforms.uMouthOpen.value = clampedMouth;
    projUniforms.uSmile.value = curSmile;
    projUniforms.uBrowLift.value = curBrowLift;
    projUniforms.uEyeOpen.value = curEyeOpen;
    projUniforms.uBlushWarmth.value = curBlush;
    projUniforms.uGaze.value.set(liveGazeX, liveGazeY);
    projUniforms.uBreathGlow.value = breathWave * 0.5 + 0.5;

    // --- 3. Arms: Idle / Walk Swing + Fluid Dance + Crisp Cheer Hits ---
    const armPhaseL = Math.sin(walkPhase);
    const armPhaseR = -armPhaseL;
    const armSwingAmp = (isRunning ? 0.54 : 0.31) * wb;
    const idleSway = poseEditMode ? 0 : Math.sin(elapsed * 0.85) * 0.018 * idleMix;

    const armDrop = isBreathe
      ? cal.armDropBase * 0.6 + br * -0.025
      : isCurious
      ? cal.armDropBase * 0.8
      : cal.armDropBase;

    // Dance arms (fluid phrases blending overhead sway + chest groove)
    const dArmLX = (-0.42 + Math.sin(dBeat) * 0.34 - dPhraseA * 0.55) * db;
    const dArmRX = (-0.42 - Math.sin(dBeat) * 0.34 - dPhraseB * 0.55) * db;
    const dArmLZ = (0.48 + dPhraseA * 1.15 + Math.cos(dHalf) * 0.28) * db;
    const dArmRZ = (-0.48 - dPhraseB * 1.15 + Math.cos(dHalf) * 0.28) * db;
    const dElbL = (-0.78 - dPhraseB * 0.52 + Math.sin(dBeat) * 0.22) * db;
    const dElbR = (-0.78 - dPhraseA * 0.52 - Math.sin(dBeat) * 0.22) * db;

    // Cheer arms (sharp High-V, Clap, Touchdown, Diagonal, Low-V)
    const cArmLX = (-0.14 * wHighV - 0.68 * wClap - 0.08 * wTouch - 0.14 * wDiag - 0.20 * wLowV) * cb;
    const cArmRX = (-0.14 * wHighV - 0.68 * wClap - 0.08 * wTouch - 0.55 * wDiag - 0.20 * wLowV) * cb;
    const cArmLZ = (2.38 * wHighV + 0.18 * wClap + 2.92 * wTouch + 2.40 * wDiag + 0.72 * wLowV) * cb;
    const cArmRZ = (-2.38 * wHighV - 0.18 * wClap - 2.92 * wTouch + 0.35 * wDiag - 0.72 * wLowV) * cb;
    const cElbL = (-0.06 * (wHighV + wTouch + wDiag + wLowV) - 1.42 * wClap) * cb;
    const cElbR = (-0.06 * (wHighV + wTouch + wLowV) - 1.42 * wClap - 0.58 * wDiag) * cb;

    joints.leftUpperArm.rotation.set(
      armPhaseL * armSwingAmp + idleSway + dArmLX + cArmLX + br * -0.010 * idleMix,
      0.04 + 0.42 * wClap * cb,
      -armDrop * (1 - cb * 0.9 - db * 0.85) + dArmLZ + cArmLZ + br * 0.014 * idleMix
    );
    joints.rightUpperArm.rotation.set(
      armPhaseR * armSwingAmp - idleSway + dArmRX + cArmRX + br * -0.010 * idleMix,
      -0.04 - 0.42 * wClap * cb,
      armDrop * (1 - cb * 0.9 - db * 0.85) + dArmRZ + cArmRZ - br * 0.014 * idleMix
    );

    // Subtle conversational arm/hand lift while speaking so idle doesn't freeze stiff
    const talkAmp = clampedMouth > 0.04 ? Math.min(1, clampedMouth * 2.2) * idleMix : 0;
    const talkArmL = talkAmp * (-0.16 + Math.sin(elapsed * 4.2) * 0.06);
    const talkArmR = talkAmp * (-0.12 + Math.cos(elapsed * 3.8) * 0.05);
    const talkElbL = talkAmp * (-0.28 + Math.cos(elapsed * 4.8) * 0.08);
    const talkElbR = talkAmp * (-0.24 + Math.sin(elapsed * 4.5) * 0.07);

    const baseElbow = isCurious ? -0.26 : -0.18;
    const walkElbL = -0.24 - Math.max(0, -armPhaseL) * (isRunning ? 0.58 : 0.28) - Math.max(0, armPhaseL) * 0.09;
    const walkElbR = -0.24 - Math.max(0, -armPhaseR) * (isRunning ? 0.58 : 0.28) - Math.max(0, armPhaseR) * 0.09;
    joints.leftForearm.rotation.set(
      baseElbow * idleMix + walkElbL * wb + dElbL + cElbL + talkElbL,
      -0.12 - 0.48 * wClap * cb,
      -0.38 * wClap * cb
    );
    joints.rightForearm.rotation.set(
      baseElbow * idleMix + walkElbR * wb + dElbR + cElbR + talkElbR,
      0.12 + 0.48 * wClap * cb,
      0.38 * wClap * cb
    );

    const danceWristL = Math.sin(dBeat * 1.0) * 0.24 * db;
    const danceWristR = Math.cos(dBeat * 1.0) * 0.24 * db;
    joints.leftHand.rotation.set(
      (poseEditMode ? 0 : Math.sin(elapsed * 1.1) * 0.055 + talkArmL * 0.5) + danceWristL,
      0.22 * db + (poseEditMode ? 0 : Math.sin(elapsed * 0.72) * 0.06 * idleMix),
      -0.06 + 0.16 * Math.cos(dHalf) * db
    );
    joints.rightHand.rotation.set(
      (poseEditMode ? 0 : Math.cos(elapsed * 1.05) * 0.055 + talkArmR * 0.5) + danceWristR,
      -0.22 * db - (poseEditMode ? 0 : Math.cos(elapsed * 0.68) * 0.06 * idleMix),
      0.06 - 0.16 * Math.cos(dHalf) * db
    );

    // Pom-poms shake crisply on Cheer & Dance beats when worn
    const pomShake = (cb * 0.16 + db * 0.07) * Math.sin(elapsed * 26);
    leftPom.rotation.set(pomShake, Math.cos(elapsed * 19) * 0.12 * cb, pomShake * 0.7);
    rightPom.rotation.set(-pomShake, -Math.cos(elapsed * 19) * 0.12 * cb, -pomShake * 0.7);

    // --- 4. Articulated 30-Bone Hands: Preset/Individual Digit Curls & Splay ---
    const isManualHands = handControls.preset !== 'relaxed';
    const fingerSplayBase = [0.06, 0.045, 0.01, -0.025, -0.06];
    const spreadAmp = 0.35 + handControls.spread * 1.35;
    const fingerBreathe = br * 0.07 + wb * 0.12 + cb * (wClap > 0.3 ? -0.18 : 0.28) + talkAmp * 0.12;
    const animateHand = (
      handChains: THREE.Bone[][],
      sign: 1 | -1,
      digitTargets: readonly [number, number, number, number, number]
    ) => {
      for (let f = 0; f < 5; f++) {
        const waveFinger = isManualHands ? 0 : db * Math.sin(dBeat - f * 0.45) * 0.14;
        const idleBreath = isManualHands
          ? br * 0.015 + Math.sin(elapsed * 1.1 + f * 0.5) * 0.01
          : fingerBreathe + Math.sin(elapsed * 1.3 + f * 0.55) * 0.04;
        const targetCurl = THREE.MathUtils.clamp(digitTargets[f], 0, 1.05);
        const curl = Math.max(0.01, targetCurl * (isManualHands ? 1.25 : 1.0) + idleBreath + waveFinger);
        const [b1, b2, b3] = handChains[f];
        if (f === 0) {
          b1.rotation.set(curl * 0.34, 0, -sign * (curl * 0.48 + fingerSplayBase[0] * spreadAmp));
          b2.rotation.set(curl * 0.44, 0, -sign * curl * 0.36);
          b3.rotation.set(curl * 0.34, 0, -sign * curl * 0.25);
        } else {
          b1.rotation.set(curl * 0.54, 0, sign * fingerSplayBase[f] * spreadAmp);
          b2.rotation.set(curl * 0.74, 0, 0);
          b3.rotation.set(curl * 0.52, 0, 0);
        }
      }
    };
    animateHand(joints.leftFingers, 1, handControls.leftDigits);
    animateHand(joints.rightFingers, -1, handControls.rightDigits);

    // --- 5. Authentic Biomechanical 2-Peak Human Leg Stride + Dance Steps + Cheer Bounce/Hop ---
    const evalLeg = (ph: number, sideSign: 1 | -1) => {
      const amp = (isRunning ? 0.58 : isAutoRoaming ? 0.36 : 0.44) * wb;
      const hipX = (-Math.sin(ph) * 0.94 - Math.sin(ph * 2) * 0.11) * amp;
      const stanceLoad = Math.pow(Math.max(0, Math.sin(ph - 0.15)), 1.5) * 0.22;
      const swingFlex = Math.pow(Math.max(0, -Math.cos(ph - 0.38)), 1.35) * (isRunning ? 1.15 : 0.86);
      const kneeX = (0.04 + stanceLoad + swingFlex) * wb;
      const pushOff = Math.pow(Math.max(0, -Math.sin(ph + 0.55)), 1.6) * 0.36;
      const heelStrike = Math.pow(Math.max(0, Math.sin(ph - 0.32)), 1.8) * -0.18;
      const footX = (pushOff + heelStrike) * wb - hipX * 0.18;
      const toeX = Math.max(0, -pushOff * 1.15) * wb;
      const hipZ = sideSign * (0.014 * wb);
      return { hipX, hipZ, kneeX, footX, toeX };
    };

    const L = evalLeg(walkPhase, 1);
    const R = evalLeg(walkPhase + Math.PI, -1);

    // Dance step-touch legs & rhythmic knee grooves
    const dThighLX = (-0.10 - dStepL * 0.22 - dBounce * 3.0) * db;
    const dThighRX = (-0.10 - dStepR * 0.22 - dBounce * 3.0) * db;
    const dKneeL = (0.16 + dStepL * 0.38 + dBounce * 5.5) * db;
    const dKneeR = (0.16 + dStepR * 0.38 + dBounce * 5.5) * db;
    const dFootL = (-0.08 + dStepL * 0.24) * db;
    const dFootR = (-0.08 + dStepR * 0.24) * db;

    // Cheer stance + jump tuck
    const cStanceZ = (0.10 * (wHighV + wLowV + wDiag) + 0.04 * (wClap + wTouch)) * cb;
    const cHopKnee = (hopWave * 0.42 + cBounce * 6.5) * cb;
    const cHopHip = (-hopWave * 0.22 - cBounce * 3.2) * cb;
    const cHopFoot = (hopWave * 0.45 - cBounce * 2.5) * cb;

    const idleThighL = 0.008 * idleMix;
    const idleThighR = -0.012 * idleMix;
    const idleKneeL = Math.max(0, -ws) * 0.06 * idleMix;
    const idleKneeR = Math.max(0, ws) * 0.06 * idleMix;

    const hipScaleXZ = 0.45 + 0.55 * propHip;
    const invHipXZ = 1.0 / Math.max(0.55, hipScaleXZ);
    joints.leftThigh.position.x = restLThighX * (0.45 + 0.55 * propHip);
    joints.rightThigh.position.x = restRThighX * (0.45 + 0.55 * propHip);
    joints.leftThigh.scale.set(hipScaleXZ, propLimb, hipScaleXZ);
    joints.rightThigh.scale.set(hipScaleXZ, propLimb, hipScaleXZ);
    joints.leftShin.scale.set(invHipXZ, 1.0, invHipXZ);
    joints.rightShin.scale.set(invHipXZ, 1.0, invHipXZ);
    joints.leftFoot.scale.set(1.0, 1.0 / propLimb, 1.0);
    joints.rightFoot.scale.set(1.0, 1.0 / propLimb, 1.0);

    joints.leftThigh.rotation.set(
      L.hipX + idleThighL + dThighLX + cHopHip,
      0.02 * idleMix + 0.06 * db,
      L.hipZ - ws * 0.032 * idleMix + dStepL * 0.09 * db + cStanceZ
    );
    joints.rightThigh.rotation.set(
      R.hipX + idleThighR + dThighRX + cHopHip,
      -0.02 * idleMix - 0.06 * db,
      R.hipZ - ws * 0.032 * idleMix - dStepR * 0.09 * db - cStanceZ
    );
    joints.leftShin.rotation.set(L.kneeX + idleKneeL + dKneeL + cHopKnee, 0, 0);
    joints.rightShin.rotation.set(R.kneeX + idleKneeR + dKneeR + cHopKnee, 0, 0);
    joints.leftFoot.rotation.set(L.footX + dFootL + cHopFoot, 0, 0);
    joints.rightFoot.rotation.set(R.footX + dFootR + cHopFoot, 0, 0);
    joints.leftToe.rotation.set(L.toeX - dStepL * 0.16 * db, 0, 0);
    joints.rightToe.rotation.set(R.toeX - dStepR * 0.16 * db, 0, 0);

    // --- 5b. Layer User-Posed / Preset Euler Offsets ---
    if (manualJoints) {
      for (const jid of POSEABLE_JOINT_IDS) {
        const off = manualJoints[jid];
        if (!off) continue;
        const b = joints[jid];
        const legWeight =
          isMoving &&
          (jid === 'leftThigh' ||
            jid === 'rightThigh' ||
            jid === 'leftShin' ||
            jid === 'rightShin' ||
            jid === 'leftFoot' ||
            jid === 'rightFoot')
            ? 0.25
            : 1.0;
        b.rotation.x += off.x * legWeight;
        b.rotation.y += off.y * legWeight;
        b.rotation.z += off.z * legWeight;
      }
    }

    // --- 6. Spring-Damped Flowing Feathered Hair Strands ---
    const gAmp = isWindy ? 0.16 : 0.038 + db * 0.04 + cb * 0.06;
    const gFreq = isWindy ? 4.8 : db > 0.2 ? 3.2 : cb > 0.2 ? 3.8 : 2.0;
    hairLocks.forEach((lk) => {
      const targetZ =
        Math.sin(elapsed * gFreq + lk.phase) * gAmp +
        THREE.MathUtils.clamp(moveLagX, -0.32, 0.32) -
        dSway * 0.08 * db;
      const targetX =
        Math.cos(elapsed * gFreq * 0.8 + lk.phase) * gAmp * 0.5 +
        Math.min(0.24, Math.abs(moveLagZ) * 0.6) +
        wb * 0.10 +
        hopWave * 0.22 * cb +
        br * 0.012;
      lk.velZ += ((targetZ - lk.curZ) * 34 - lk.velZ * 6.2) * dt;
      lk.curZ += lk.velZ * dt;
      lk.velX += ((targetX - lk.curX) * 30 - lk.velX * 5.8) * dt;
      lk.curX += lk.velX * dt;
      lk.mesh.rotation.z = lk.baseRotZ + lk.curZ;
      lk.mesh.rotation.x = lk.baseRotX + lk.curX;
    });

    // --- 7. Live Skin Wetness / Rain Sheen ---
    const targetClearcoat = isInWater || isRaining ? 0.54 : isReal ? 0.0 : 0.06;
    skinMaterial.clearcoat = THREE.MathUtils.damp(skinMaterial.clearcoat, targetClearcoat, 2.2, dt);
    skinMaterial.clearcoatRoughness = isInWater || isRaining ? 0.20 : 0.56;
  };

  const copyPoseFrom = (source: SkinnedCharacterRig) => {
    root.scale.copy(source.root.scale);
    joints.hips.position.copy(source.joints.hips.position);
    for (let i = 0; i < skeleton.bones.length; i++) {
      const srcRot = source.skeleton.bones[i].rotation;
      skeleton.bones[i].position.copy(source.skeleton.bones[i].position);
      skeleton.bones[i].rotation.set(srcRot.x, srcRot.y, srcRot.z);
      skeleton.bones[i].scale.copy(source.skeleton.bones[i].scale);
    }
    for (let i = 0; i < hairLocks.length; i++) {
      hairLocks[i].mesh.rotation.copy(source.hairLocks[i].mesh.rotation);
    }
    const srcU = source.skinMesh.userData.projUniforms as typeof projUniforms | undefined;
    if (srcU) {
      projUniforms.uBlink.value = srcU.uBlink.value;
      projUniforms.uMouthOpen.value = srcU.uMouthOpen.value;
      projUniforms.uSmile.value = srcU.uSmile.value;
      projUniforms.uBrowLift.value = srcU.uBrowLift.value;
      projUniforms.uEyeOpen.value = srcU.uEyeOpen.value;
      projUniforms.uBlushWarmth.value = srcU.uBlushWarmth.value;
      projUniforms.uGaze.value.copy(srcU.uGaze.value);
      projUniforms.uBreathGlow.value = srcU.uBreathGlow.value;
      projUniforms.uIsDaylight.value = srcU.uIsDaylight.value;
      projUniforms.uMoonRim.value = srcU.uMoonRim.value;
    }
  };

  setAnatomyVisibility({ muscle: 0, skeleton: 0, breath: 0, breathPhase: 0.5, showRig: false });

  return {
    persona: activePersona,
    root,
    skeleton,
    boneCount: skeleton.bones.length,
    fingerBoneCount: joints.leftFingers.length * 3 + joints.rightFingers.length * 3,
    joints,
    skinMesh,
    skinMaterial,
    muscleMesh,
    muscleMaterial,
    skeletonGroup,
    breathGroup,
    skeletonHelper,
    leftPom,
    rightPom,
    hairLocks,
    garmentMeshes,
    jointHandles,
    setJointHandlesVisible,
    setProjectedTextures,
    setFaceHiResTexture,
    setLightingMood,
    setRealismQuality,
    applyOutfit,
    setSkinOpacity,
    setAnatomyVisibility,
    updateLife,
    copyPoseFrom,
    bodyTemplate,
    dispose: () => {
      disposeGarments();
      eyeRig.dispose();
      nailRig.dispose();
      jointHandles.forEach((orb) => orb.parent?.remove(orb));
      handleGeo.dispose();
      handleBaseMat.dispose();
      handleHoverMat.dispose();
      handleActiveMat.dispose();
      fallbackTex.dispose();
      if (ownsBodyGeo) bodyGeo.dispose();
      skinMaterial.dispose();
      if (ownsBodyGeo) muscleGeo.dispose();
      muscleMaterial.dispose();
      hairLocks.forEach((l) => {
        l.mesh.geometry.dispose();
        (l.mesh.material as THREE.Material).dispose();
      });
      [leftPom, rightPom].forEach((p) => {
        (p.userData.ribbonGeo as THREE.BufferGeometry).dispose();
        (p.userData.matA as THREE.Material).dispose();
        (p.userData.matB as THREE.Material).dispose();
      });
      skeletonHelper.dispose();
      skeleton.dispose();
    },
  };
}

export function computeFacingView(
  facingAngle: number,
  camX: number,
  camZ: number,
  charX: number,
  charZ: number
): FacingView {
  let vx = camX - charX;
  let vz = camZ - charZ;
  const len = Math.hypot(vx, vz) || 1;
  vx /= len;
  vz /= len;
  const fx = Math.sin(facingAngle);
  const fz = Math.cos(facingAngle);
  const dotFront = fx * vx + fz * vz;
  const dotRight = fx * vz - fz * vx;
  if (dotFront > 0.55) return 'front';
  if (dotFront < -0.55) return 'back';
  return dotRight >= 0 ? 'right' : 'left';
}
