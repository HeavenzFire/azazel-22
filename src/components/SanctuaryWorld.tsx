import React, { useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  AnatomyLayers,
  BodyProportions,
  BodyTransform,
  CameraAnglePreset,
  CameraFocusId,
  CameraModeId,
  ExpressionId,
  FacialControls,
  HandControls,
  JointEulerOffset,
  JointPoseMap,
  LandmarkId,
  OutfitState,
  PerformanceMetrics,
  PersonaId,
  PoseableJointId,
  PoseId,
  RealismQuality,
  RigStats,
  TimeOfDayId,
  WeatherId,
  WorldSnapshot,
} from '../types/world';
import { cloneJointMap, POSEABLE_JOINT_IDS } from '../data/posePresets';
import {
  groundHeightAt,
  LANDMARKS,
  SANCTUARY_RADIUS,
  TIME_CONFIGS,
} from '../data/worldConfig';
import { createCharacterPbrTextures } from '../utils/skinTextures';
import {
  buildFaceHiResTexture,
  buildProjectedOutfitTextures,
  createHairStrandTexture,
  loadTurnaroundBaseViews,
  ProjectedOutfitTextures,
  TurnaroundBaseViews,
} from '../utils/turnaroundProjection';
import {
  computeFacingView,
  createSkinnedAzazelCharacter,
  SkinnedCharacterRig,
} from '../utils/skinnedCharacter';
import {
  buildSanctuary,
  createContactShadowTexture,
  createSoftGlowTexture,
} from '../utils/sanctuaryProps';
import { SanctuaryAudio } from '../utils/sanctuaryAudio';

export interface CustomModelInfo {
  name: string;
  animations: string[];
  meshCount: number;
}

export interface SanctuaryWorldHandle {
  walkToLandmark: (id: LandmarkId) => void;
  resetPosition: () => void;
  jump: () => void;
  turnBy: (deltaDeg: number) => void;
  setCameraAngle: (angle: CameraAnglePreset) => void;
  setTouchMove: (dx: number, dz: number) => void;
  zoomBy: (factor: number) => void;
  focusBodyRegion: (region: CameraFocusId) => void;
  loadGlbFile: (file: File) => Promise<void>;
  clearCustomModel: () => void;
  playCustomAnimation: (nameOrIndex: string | number) => void;
  setMouthOpen: (level: number) => void;
  captureFaceCropCanvas: () => HTMLCanvasElement | null;
  captureSnapshotPng: () => string | null;
  exportGlb: (filename?: string) => Promise<void>;
}

interface SanctuaryWorldProps {
  persona: PersonaId;
  realismQuality: RealismQuality;
  weather: WeatherId;
  timeOfDay: TimeOfDayId;
  cameraMode: CameraModeId;
  outfit: OutfitState;
  pose: PoseId;
  expression?: ExpressionId;
  anatomyLayers: AnatomyLayers;
  autonomous: boolean;
  mirrorMode: boolean;
  soundEnabled: boolean;
  poseEditMode: boolean;
  manualJoints: JointPoseMap;
  bodyTransform: BodyTransform;
  proportions?: BodyProportions;
  facialControls?: FacialControls;
  handControls?: HandControls;
  walkActive: boolean;
  onJointPoseChange?: (next: JointPoseMap) => void;
  onActiveJointChange?: (id: PoseableJointId | null) => void;
  onBodyTransformChange?: (next: BodyTransform) => void;
  onSnapshot: (snapshot: WorldSnapshot) => void;
  onMetrics?: (m: Omit<PerformanceMetrics, 'chatLatencyMs' | 'ttsLatencyMs' | 'transcribeLatencyMs'>) => void;
  onRigStats?: (stats: RigStats) => void;
  onLoaded: (ready: boolean, error?: string) => void;
  onCustomModelLoaded?: (info: CustomModelInfo) => void;
  onCustomModelError?: (message: string) => void;
  onGlbDragActive?: (active: boolean) => void;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _headWorld = new THREE.Vector3();
const _clearColSave = new THREE.Color();
const _dummy = new THREE.Object3D();
const _skyTop = new THREE.Color();
const _skyHorizon = new THREE.Color();
const _fogColor = new THREE.Color();
const _keyColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _rimColor = new THREE.Color();
const _moonColor = new THREE.Color();
const _moonHalo = new THREE.Color();
const _auraColor = new THREE.Color();

const PORTRAIT_LENS_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uNear: { value: 0.08 },
    uFar: { value: 160.0 },
    uFocusDist: { value: 2.85 },
    uDofStrength: { value: 0.45 },
    uBgDim: { value: 0.0 },
    uGrainStrength: { value: 0.013 },
    uVignette: { value: 0.09 },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocusDist;
    uniform float uDofStrength;
    uniform float uBgDim;
    uniform float uGrainStrength;
    uniform float uVignette;
    uniform float uTime;
    varying vec2 vUv;

    float sampleLinearDist(vec2 uv) {
      float fragCoordZ = unpackRGBAToDepth(texture2D(tDepth, clamp(uv, vec2(0.001), vec2(0.999))));
      float viewZ = perspectiveDepthToViewZ(fragCoordZ, uNear, uFar);
      return -viewZ;
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      if (uDofStrength > 0.01) {
        float centerDist = sampleLinearDist(vUv);
        // Strictly blur background behind subject focus plane (never soften face/eyes/hair!)
        float coc = smoothstep(0.24, 3.2, centerDist - uFocusDist) * uDofStrength;
        if (coc > 0.015) {
          vec2 texel = (1.0 / max(uResolution, vec2(1.0))) * (1.2 + coc * 6.8);
          vec2 poisson[12];
          poisson[0] = vec2(-0.326, -0.406);
          poisson[1] = vec2(-0.840, -0.074);
          poisson[2] = vec2(-0.696, 0.457);
          poisson[3] = vec2(-0.203, 0.621);
          poisson[4] = vec2(0.962, -0.195);
          poisson[5] = vec2(0.473, -0.480);
          poisson[6] = vec2(0.519, 0.767);
          poisson[7] = vec2(0.185, -0.893);
          poisson[8] = vec2(0.507, 0.064);
          poisson[9] = vec2(0.896, 0.412);
          poisson[10] = vec2(-0.322, -0.933);
          poisson[11] = vec2(-0.792, -0.598);

          vec3 acc = col;
          float wSum = 1.0;
          for (int i = 0; i < 12; i++) {
            vec2 tapUv = vUv + poisson[i] * texel;
            float tapDist = sampleLinearDist(tapUv);
            // Reject foreground subject samples so face/hair never bleed into background bokeh
            float bgGate = smoothstep(0.10, 0.42, tapDist - uFocusDist);
            vec3 tapCol = texture2D(tDiffuse, clamp(tapUv, vec2(0.001), vec2(0.999))).rgb;
            acc += tapCol * bgGate;
            wSum += bgGate;
          }
          vec3 blurred = acc / max(wSum, 0.001);
          // Slightly darker, softer backdrop bokeh so face/hair gain clean photographic contrast
          blurred *= (1.0 - clamp(coc, 0.0, 1.0) * uBgDim);
          col = mix(col, blurred, clamp(coc, 0.0, 0.96));
        }
      }

      // Gentle optical lens vignette
      vec2 centered = vUv * 2.0 - 1.0;
      float vig = 1.0 - smoothstep(0.48, 1.42, length(centered)) * uVignette;
      col *= vig;

      // Ultra-fine natural silver film grain (luma-only, no chromatic aberration)
      float grain = (hash12(vUv * uResolution + fract(uTime * 19.73) * 127.1) - 0.5) * uGrainStrength;
      col = max(vec3(0.0), col + vec3(grain));

      gl_FragColor = vec4(col, base.a);
    }
  `,
};

interface RippleItem {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

export const SanctuaryWorld = React.forwardRef<SanctuaryWorldHandle, SanctuaryWorldProps>(
  function SanctuaryWorld(
    {
      persona,
      realismQuality,
      weather,
      timeOfDay,
      cameraMode,
      outfit,
      pose,
      expression = 'auto',
      anatomyLayers,
      autonomous,
      mirrorMode,
      soundEnabled,
      poseEditMode,
      manualJoints,
      bodyTransform,
      proportions,
      facialControls,
      handControls,
      walkActive,
      onJointPoseChange,
      onActiveJointChange,
      onBodyTransformChange,
      onSnapshot,
      onMetrics,
      onRigStats,
      onLoaded,
      onCustomModelLoaded,
      onCustomModelError,
      onGlbDragActive,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const propsRef = useRef({
      persona,
      realismQuality,
      weather,
      timeOfDay,
      cameraMode,
      outfit,
      pose,
      expression,
      anatomyLayers,
      autonomous,
      mirrorMode,
      soundEnabled,
      poseEditMode,
      manualJoints,
      bodyTransform,
      proportions,
      facialControls,
      handControls,
      walkActive,
      onJointPoseChange,
      onActiveJointChange,
      onBodyTransformChange,
      onSnapshot,
      onMetrics,
      onRigStats,
      onLoaded,
      onCustomModelLoaded,
      onCustomModelError,
      onGlbDragActive,
    });
    propsRef.current = {
      persona,
      realismQuality,
      weather,
      timeOfDay,
      cameraMode,
      outfit,
      pose,
      expression,
      anatomyLayers,
      autonomous,
      mirrorMode,
      soundEnabled,
      poseEditMode,
      manualJoints,
      bodyTransform,
      proportions,
      facialControls,
      handControls,
      walkActive,
      onJointPoseChange,
      onActiveJointChange,
      onBodyTransformChange,
      onSnapshot,
      onMetrics,
      onRigStats,
      onLoaded,
      onCustomModelLoaded,
      onCustomModelError,
      onGlbDragActive,
    };

    const activeJointsRef = useRef<JointPoseMap>(cloneJointMap(manualJoints));
    const lastPropJointsRef = useRef<JointPoseMap>(manualJoints);
    if (lastPropJointsRef.current !== manualJoints) {
      lastPropJointsRef.current = manualJoints;
      activeJointsRef.current = cloneJointMap(manualJoints);
    }

    const audioRef = useRef<SanctuaryAudio | null>(null);
    const mainRigRef = useRef<SkinnedCharacterRig | null>(null);
    const mirrorRigRef = useRef<SkinnedCharacterRig | null>(null);
    const baseViewsRef = useRef<TurnaroundBaseViews | null>(null);
    const projectedTexRef = useRef<ProjectedOutfitTextures | null>(null);
    const faceHiResTexRef = useRef<THREE.Texture | null>(null);
    const hairTexRef = useRef<THREE.CanvasTexture | null>(null);
    const loadPersonaRigRef = useRef<((targetPersona: PersonaId) => void) | null>(null);
    const loadedPersonaRef = useRef<PersonaId>(persona);
    const buildVersionRef = useRef<number>(0);
    const maxAnisoRef = useRef<number>(4);

    const stateRef = useRef({
      x: 0,
      y: 0,
      z: 5.2,
      vy: 0,
      grounded: true,
      facingAngle: 0,
      moveTarget: null as { x: number; z: number } | null,
      touchX: 0,
      touchZ: 0,
      stepTimer: 0,
      calm: 58,
      warmth: 62,
      discovered: new Set<LandmarkId>(),
      cameraTransition: null as {
        dist: number;
        targetYOffset: number;
        heightOffset: number;
        rotateToFront?: boolean;
        mirrorSideOffset?: number;
        azimuthRel?: number;
        polarAngle?: number;
      } | null,
      activeFocusRegion: 'full' as CameraFocusId,
      lastPropYaw: bodyTransform.yaw,
      yawSyncTimer: 0,
      zoomScalePending: 1,
      pointerNdcX: 0,
      pointerNdcY: 0,
      breathClock: 0,
      blinkCooldown: 1.0,
      blinkTimer: -1,
      doubleBlinkQueued: false,
      saccadeCooldown: 1.1,
      saccadeTargetX: 0,
      saccadeTargetY: 0,
      gazeX: 0,
      gazeY: 0,
      hairVelLagX: 0,
      hairVelLagZ: 0,
      weightShift: 0,
      skinAlpha: 1.0,
      muscleAlpha: 0,
      skeletonAlpha: 0,
      energyAlpha: 0,
      autoPauseUntil: 0,
      autoNextDecisionAt: 3.4,
      autoTargetLandmark: null as LandmarkId | null,
      isAutoRoaming: false,
      activityLabel: 'Breathing quietly',
      prevMirrorMode: false,
      mirrorPlacedPos: { x: 0, z: 3.2 },
      mirrorYaw: 0,
      prevBreathWave: 0,
      breathMistTimer: 0,
    });

    const mouthOpenRef = useRef<number>(0);

    const captureActionsRef = useRef<{
      captureFaceCropCanvas: () => HTMLCanvasElement | null;
      captureSnapshotPng: () => string | null;
      exportGlb: (filename?: string) => Promise<void>;
    } | null>(null);

    const glbLoaderActionsRef = useRef<{
      loadGlbFile: (f: File) => Promise<void>;
      clearCustomModel: () => void;
      playCustomAnimation: (idxOrName: string | number) => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      walkToLandmark: (id: LandmarkId) => {
        const lm = LANDMARKS.find((l) => l.id === id);
        if (!lm) return;
        const offsetX = id === 'hearth' ? -1.85 : id === 'arch' ? 0 : id === 'grove' ? 1.2 : 0;
        const offsetZ = id === 'hearth' ? 1.35 : id === 'arch' ? 2.1 : id === 'pool' ? 1.45 : 1.3;
        stateRef.current.moveTarget = { x: lm.x + offsetX, z: lm.z + offsetZ };
      },
      resetPosition: () => {
        stateRef.current.x = 0;
        stateRef.current.z = 5.2;
        stateRef.current.y = groundHeightAt(0, 5.2);
        stateRef.current.vy = 0;
        stateRef.current.grounded = true;
        stateRef.current.facingAngle = 0;
        stateRef.current.moveTarget = null;
        stateRef.current.activeFocusRegion = 'full';
        stateRef.current.cameraTransition = {
          dist: 3.95,
          targetYOffset: 0.62,
          heightOffset: 1.02,
          rotateToFront: true,
        };
      },
      jump: () => {
        if (stateRef.current.grounded) {
          stateRef.current.vy = 4.5;
          stateRef.current.grounded = false;
        }
      },
      turnBy: (deltaDeg: number) => {
        const s = stateRef.current;
        s.facingAngle += (deltaDeg * Math.PI) / 180;
        let deg = (s.facingAngle * 180) / Math.PI;
        while (deg > 180) deg -= 360;
        while (deg < -180) deg += 360;
        const rounded = Math.round(deg);
        s.lastPropYaw = rounded;
        propsRef.current.onBodyTransformChange?.({
          ...propsRef.current.bodyTransform,
          yaw: rounded,
        });
      },
      setCameraAngle: (angle: CameraAnglePreset) => {
        const presets: Record<CameraAnglePreset, { dist: number; azimuthRel: number; polarAngle: number; targetYOffset: number }> = {
          front: { dist: 3.95, azimuthRel: 0, polarAngle: Math.PI * 0.46, targetYOffset: 0.62 },
          left: { dist: 3.95, azimuthRel: -Math.PI * 0.5, polarAngle: Math.PI * 0.46, targetYOffset: 0.62 },
          right: { dist: 3.95, azimuthRel: Math.PI * 0.5, polarAngle: Math.PI * 0.46, targetYOffset: 0.62 },
          back: { dist: 3.95, azimuthRel: Math.PI, polarAngle: Math.PI * 0.46, targetYOffset: 0.62 },
          top: { dist: 3.95, azimuthRel: 0, polarAngle: 0.14, targetYOffset: 0.80 },
          low: { dist: 3.95, azimuthRel: 0.12, polarAngle: Math.PI * 0.72, targetYOffset: 0.60 },
        };
        const p = presets[angle];
        stateRef.current.activeFocusRegion = 'full';
        stateRef.current.cameraTransition = {
          dist: p.dist,
          targetYOffset: p.targetYOffset,
          heightOffset: 0,
          azimuthRel: p.azimuthRel,
          polarAngle: p.polarAngle,
        };
      },
      setTouchMove: (dx: number, dz: number) => {
        stateRef.current.touchX = dx;
        stateRef.current.touchZ = dz;
        if (Math.hypot(dx, dz) > 0.08) {
          stateRef.current.moveTarget = null;
        }
      },
      zoomBy: (factor: number) => {
        stateRef.current.cameraTransition = null;
        stateRef.current.activeFocusRegion = 'full';
        stateRef.current.zoomScalePending *= factor;
      },
      focusBodyRegion: (region: CameraFocusId) => {
        const s = stateRef.current;
        s.activeFocusRegion = region;
        const isReal = propsRef.current.persona === 'real';
        if (region === 'face') {
          // Pause roaming/walk and face straight toward the camera while inspecting the portrait
          s.moveTarget = null;
          s.isAutoRoaming = false;
          s.facingAngle = 0;
          s.lastPropYaw = 0;
          propsRef.current.onBodyTransformChange?.({
            ...propsRef.current.bodyTransform,
            yaw: 0,
          });
          // ~100mm-equiv portrait lens (20 deg vFOV) at 1.90m: vertical span 0.67m (1.105m..1.775m)
          // Full crown/hairline, eyes (upper third), nose, lips, chin, neck & tops of shoulders stay above console
          s.cameraTransition = {
            dist: 1.90,
            targetYOffset: isReal ? 1.44 : 1.42,
            heightOffset: isReal ? 1.50 : 1.48,
            rotateToFront: true,
          };
        } else if (region === 'tattoo') {
          // Mid-telephoto lens (26 deg vFOV) at 2.90m: vertical span 1.34m (0.46m..1.80m)
          // Full head down to waist clearly visible above the console
          s.cameraTransition = {
            dist: 2.90,
            targetYOffset: isReal ? 1.13 : 1.11,
            heightOffset: isReal ? 1.22 : 1.20,
            rotateToFront: true,
          };
        } else {
          s.cameraTransition = {
            dist: 3.95,
            targetYOffset: 0.62,
            heightOffset: 1.02,
          };
        }
      },
      loadGlbFile: async (file: File) => {
        await glbLoaderActionsRef.current?.loadGlbFile(file);
      },
      clearCustomModel: () => {
        glbLoaderActionsRef.current?.clearCustomModel();
      },
      playCustomAnimation: (nameOrIndex: string | number) => {
        glbLoaderActionsRef.current?.playCustomAnimation(nameOrIndex);
      },
      setMouthOpen: (level: number) => {
        mouthOpenRef.current = Math.max(0, Math.min(1, level));
      },
      captureFaceCropCanvas: () => captureActionsRef.current?.captureFaceCropCanvas() ?? null,
      captureSnapshotPng: () => captureActionsRef.current?.captureSnapshotPng() ?? null,
      exportGlb: async (filename?: string) => {
        if (!captureActionsRef.current) {
          throw new Error('3D studio is still initializing.');
        }
        await captureActionsRef.current.exportGlb(filename);
      },
    }));

    useEffect(() => {
      if (!audioRef.current) {
        audioRef.current = new SanctuaryAudio();
      }
      if (soundEnabled) {
        audioRef.current.start();
      } else {
        audioRef.current.stop();
      }
    }, [soundEnabled]);

    useEffect(() => {
      if (cameraMode === 'close') {
        stateRef.current.cameraTransition = {
          dist: 1.55,
          targetYOffset: 1.24,
          heightOffset: 1.34,
        };
      } else if (cameraMode === 'scenic') {
        stateRef.current.cameraTransition = {
          dist: 9.8,
          targetYOffset: 1.0,
          heightOffset: 3.8,
        };
      } else {
        stateRef.current.cameraTransition = {
          dist: 3.95,
          targetYOffset: 0.62,
          heightOffset: 1.02,
        };
      }
    }, [cameraMode]);

    // Update fitted 3D skirts, pom-poms & photorealistic 4-view projected outfit textures live
    useEffect(() => {
      mainRigRef.current?.applyOutfit(outfit);
      mirrorRigRef.current?.applyOutfit(outfit);
      if (baseViewsRef.current && baseViewsRef.current.persona === persona) {
        const nextTex = buildProjectedOutfitTextures(
          baseViewsRef.current,
          outfit,
          maxAnisoRef.current
        );
        const prevTex = projectedTexRef.current;
        projectedTexRef.current = nextTex;
        mainRigRef.current?.setProjectedTextures(nextTex);
        mirrorRigRef.current?.setProjectedTextures(nextTex);
        prevTex?.dispose();
      }
    }, [outfit, persona]);

    // Switch seamlessly between Real Woman (Elena) and Azazel 21 3D SkinnedMesh personas
    useEffect(() => {
      if (loadedPersonaRef.current === persona) return;
      loadedPersonaRef.current = persona;
      loadPersonaRigRef.current?.(persona);
    }, [persona]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = TIME_CONFIGS[propsRef.current.timeOfDay].exposure;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const initTime = TIME_CONFIGS[propsRef.current.timeOfDay];
      scene.background = new THREE.Color(initTime.fogColor);
      scene.fog = new THREE.FogExp2(initTime.fogColor, initTime.fogDensity);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      // GPU-only HDR MSAA photographic pipeline: Render -> subtle Bloom -> Portrait DOF/Grain/Vignette -> ACES Output
      let composer: EffectComposer | null = null;
      let composerRT: THREE.WebGLRenderTarget | null = null;
      let depthRT: THREE.WebGLRenderTarget | null = null;
      let depthMaterial: THREE.MeshDepthMaterial | null = null;
      let bloomPass: UnrealBloomPass | null = null;
      let lensPass: ShaderPass | null = null;
      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
      }

      // 50mm-equivalent default lens (34 deg vertical FOV), narrows smoothly to ~85mm (23 deg) on Face portraits
      const camera = new THREE.PerspectiveCamera(34, width / height, 0.08, 160);
      const startY = groundHeightAt(0, 5.2);
      camera.position.set(0.32, startY + 1.02, 5.2 + 3.95);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.065;
      controls.enablePan = true;
      controls.screenSpacePanning = true;
      controls.panSpeed = 0.7;
      controls.zoomSpeed = 1.05;
      controls.minDistance = 0.54;
      controls.maxDistance = 24.0;
      controls.minPolarAngle = 0.01;
      controls.maxPolarAngle = Math.PI - 0.01;
      controls.target.set(0, startY + 0.62, 5.2);

      controls.addEventListener('start', () => {
        stateRef.current.cameraTransition = null;
        stateRef.current.activeFocusRegion = 'full';
      });

      const hemiLight = new THREE.HemisphereLight(
        initTime.hemiSky,
        initTime.hemiGround,
        initTime.hemiIntensity
      );
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(initTime.keyColor, initTime.keyIntensity);
      keyLight.position.set(-8, 14, 11);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = isSoftwareGl ? 1024 : 2048;
      keyLight.shadow.mapSize.height = isSoftwareGl ? 1024 : 2048;
      keyLight.shadow.radius = 3.5;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -14;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.022;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(initTime.rimColor, initTime.rimIntensity * 1.15);
      rimLight.position.set(7, 8, -12);
      scene.add(rimLight);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      maxAnisoRef.current = maxAniso;
      const sanctuary = buildSanctuary(scene, maxAniso);

      // Build seamless procedural PBR skin normal, roughness, muscle, fabric & iris maps
      const charTextures = createCharacterPbrTextures(maxAniso);

      const charGroup = new THREE.Group();
      const bodyPivot = new THREE.Group();
      bodyPivot.position.set(0, 0.90, 0);
      charGroup.add(bodyPivot);

      const customGlbGroup = new THREE.Group();
      const customMirrorGlbGroup = new THREE.Group();
      bodyPivot.add(customGlbGroup);

      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath('/draco/');
      const gltfLoader = new GLTFLoader();
      gltfLoader.setDRACOLoader(dracoLoader);

      let customMixer: THREE.AnimationMixer | null = null;
      let customActions: THREE.AnimationAction[] = [];
      let customMirrorMixer: THREE.AnimationMixer | null = null;
      let customMirrorActions: THREE.AnimationAction[] = [];
      let customClips: THREE.AnimationClip[] = [];

      const disposeGroupMeshes = (group: THREE.Group) => {
        while (group.children.length > 0) {
          const obj = group.children[0];
          group.remove(obj);
          obj.traverse?.((c) => {
            if ((c as THREE.Mesh).isMesh) {
              const m = c as THREE.Mesh;
              m.geometry?.dispose();
              if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
              else m.material?.dispose();
            }
          });
        }
      };

      const clearCustomGlb = () => {
        disposeGroupMeshes(customGlbGroup);
        disposeGroupMeshes(customMirrorGlbGroup);
        if (customMixer) {
          customMixer.stopAllAction();
          customMixer = null;
        }
        if (customMirrorMixer) {
          customMirrorMixer.stopAllAction();
          customMirrorMixer = null;
        }
        customActions = [];
        customMirrorActions = [];
        customClips = [];
        if (mainRigRef.current) {
          mainRigRef.current.root.visible = true;
        }
        if (mirrorRigRef.current) {
          mirrorRigRef.current.root.visible = true;
        }
      };

      const switchCustomAnimation = (nameOrIdx: string | number) => {
        if (!customMixer || customActions.length === 0) return;
        customActions.forEach((act) => act.fadeOut(0.3));
        customMirrorActions.forEach((act) => act.fadeOut(0.3));
        let idx = 0;
        if (typeof nameOrIdx === 'number') {
          idx = ((nameOrIdx % customActions.length) + customActions.length) % customActions.length;
        } else {
          const found = customClips.findIndex((c) => c.name === nameOrIdx);
          idx = found >= 0 ? found : 0;
        }
        const targetAct = customActions[idx];
        const mirrorAct = customMirrorActions[idx];
        if (targetAct) targetAct.reset().fadeIn(0.3).play();
        if (mirrorAct) mirrorAct.reset().fadeIn(0.3).play();
      };

      const loadModelFromBuffer = (buffer: ArrayBuffer, name: string) => {
        gltfLoader.parse(
          buffer,
          '',
          (gltf) => {
            clearCustomGlb();
            customClips = gltf.animations || [];

            const box = new THREE.Box3().setFromObject(gltf.scene);
            const size = new THREE.Vector3();
            box.getSize(size);
            const center = new THREE.Vector3();
            box.getCenter(center);
            const height = size.y > 0.05 ? size.y : Math.max(size.x, size.z, 1.0);
            const targetHeight = 1.72;
            const scale = targetHeight / height;
            gltf.scene.scale.setScalar(scale);
            gltf.scene.position.set(-center.x * scale, -box.min.y * scale - 0.90, -center.z * scale);

            let meshCount = 0;
            gltf.scene.traverse((c) => {
              if ((c as THREE.Mesh).isMesh) {
                meshCount++;
                c.castShadow = !isSoftwareGl;
                c.receiveShadow = true;
                const m = c as THREE.Mesh;
                if (m.material) {
                  const mats = Array.isArray(m.material) ? m.material : [m.material];
                  mats.forEach((mat) => {
                    mat.needsUpdate = true;
                    if ('envMapIntensity' in mat) {
                      (mat as THREE.MeshStandardMaterial).envMapIntensity = 1.25;
                    }
                  });
                }
              }
            });

            customGlbGroup.add(gltf.scene);
            const mirrorClone = SkeletonUtils.clone(gltf.scene);
            customMirrorGlbGroup.add(mirrorClone);

            if (mainRigRef.current) {
              mainRigRef.current.root.visible = false;
            }
            if (mirrorRigRef.current) {
              mirrorRigRef.current.root.visible = false;
            }

            if (gltf.animations.length > 0) {
              customMixer = new THREE.AnimationMixer(gltf.scene);
              customActions = gltf.animations.map((clip) => customMixer!.clipAction(clip));
              customMirrorMixer = new THREE.AnimationMixer(mirrorClone);
              customMirrorActions = gltf.animations.map((clip) => customMirrorMixer!.clipAction(clip));
              if (customActions.length > 0) {
                customActions[0].play();
                customMirrorActions[0]?.play();
              }
            }

            propsRef.current.onCustomModelLoaded?.({
              name,
              animations: gltf.animations.map((a) => a.name || 'Animation'),
              meshCount,
            });
          },
          (err) => {
            const msg = err instanceof Error ? err.message : 'Unable to parse .GLB / .GLTF file.';
            propsRef.current.onCustomModelError?.(msg);
          }
        );
      };

      glbLoaderActionsRef.current = {
        loadGlbFile: async (file: File) => {
          const buf = await file.arrayBuffer();
          loadModelFromBuffer(buf, file.name);
        },
        clearCustomModel: () => {
          clearCustomGlb();
        },
        playCustomAnimation: (nameOrIdx: string | number) => {
          switchCustomAnimation(nameOrIdx);
        },
      };

      stateRef.current.y = startY;
      charGroup.position.set(stateRef.current.x, stateRef.current.y, stateRef.current.z);
      scene.add(charGroup);

      // Sculptural 3-point photographic portrait rig around her continuous 3D form:
      // 1) Cool rim light positioned BEHIND & OPPOSITE to carve hair & shoulders
      const charFeelLight = new THREE.PointLight(0xdbeafe, 1.35, 5.4, 1.75);
      charFeelLight.position.set(0.95, 1.58, -0.92);
      charGroup.add(charFeelLight);

      // 2) Warm soft 3/4 key bounce for natural cheekbone/collarbone shadow modeling (not flat front!)
      const charWarmFill = new THREE.PointLight(0xffe6d8, 1.45, 4.6, 1.7);
      charWarmFill.position.set(-0.98, 1.66, 0.88);
      charGroup.add(charWarmFill);

      // 3) GPU-only wide portrait softbox area lights for authentic natural skin & corneal highlights
      let keySoftbox: THREE.RectAreaLight | null = null;
      let moonSoftbox: THREE.RectAreaLight | null = null;
      if (!isSoftwareGl) {
        keySoftbox = new THREE.RectAreaLight(0xfff5ec, 2.7, 1.45, 1.85);
        keySoftbox.position.set(-1.35, 1.75, 1.65);
        charGroup.add(keySoftbox);

        moonSoftbox = new THREE.RectAreaLight(0xdbeafe, 1.25, 1.25, 2.0);
        moonSoftbox.position.set(1.45, 1.65, -1.35);
        charGroup.add(moonSoftbox);

        charGroup.updateMatrixWorld(true);
        keySoftbox.lookAt(stateRef.current.x, startY + 1.25, stateRef.current.z);
        moonSoftbox.lookAt(stateRef.current.x, startY + 1.25, stateRef.current.z);
      }

      // Standing Obsidian & Amethyst Mirror with synchronized live 3D SkinnedMesh reflection twin
      const mirrorGroup = new THREE.Group();
      mirrorGroup.visible = false;
      scene.add(mirrorGroup);

      const mirrorFrameMat = new THREE.MeshStandardMaterial({
        color: 0x1e162e,
        roughness: 0.34,
        metalness: 0.68,
      });
      const mirrorTrimMat = new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.5,
      });
      const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xd8b4fe,
        roughness: 0.08,
        metalness: 0.85,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mirrorBackMat = new THREE.MeshBasicMaterial({
        color: 0x0b0716,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const mW = 1.24;
      const mH = 2.08;
      const mirrorBackGeo = new THREE.PlaneGeometry(mW, mH);
      const mirrorBack = new THREE.Mesh(mirrorBackGeo, mirrorBackMat);
      mirrorBack.position.set(0, mH * 0.5 + 0.08, -0.45);
      mirrorGroup.add(mirrorBack);

      const mirrorPostGeo = new THREE.BoxGeometry(0.08, mH + 0.1, 0.1);
      const mirrorLeftPost = new THREE.Mesh(mirrorPostGeo, mirrorFrameMat);
      mirrorLeftPost.position.set(-mW * 0.5 - 0.04, mH * 0.5 + 0.08, 0);
      mirrorGroup.add(mirrorLeftPost);
      const mirrorRightPost = new THREE.Mesh(mirrorPostGeo, mirrorFrameMat);
      mirrorRightPost.position.set(mW * 0.5 + 0.04, mH * 0.5 + 0.08, 0);
      mirrorGroup.add(mirrorRightPost);

      const mirrorBaseGeo = new THREE.BoxGeometry(mW + 0.28, 0.11, 0.26);
      const mirrorBase = new THREE.Mesh(mirrorBaseGeo, mirrorFrameMat);
      mirrorBase.position.set(0, 0.055, 0);
      mirrorGroup.add(mirrorBase);

      const mirrorArchGeo = new THREE.TorusGeometry(mW * 0.5 + 0.04, 0.045, 10, 28, Math.PI);
      const mirrorArch = new THREE.Mesh(mirrorArchGeo, mirrorTrimMat);
      mirrorArch.position.set(0, mH + 0.1, 0);
      mirrorGroup.add(mirrorArch);

      const mirrorGlassGeo = new THREE.PlaneGeometry(mW, mH);
      const mirrorGlass = new THREE.Mesh(mirrorGlassGeo, mirrorGlassMat);
      mirrorGlass.position.set(0, mH * 0.5 + 0.08, 0.02);
      mirrorGlass.renderOrder = 6;
      mirrorGroup.add(mirrorGlass);

      const mirrorTwinRoot = new THREE.Group();
      mirrorTwinRoot.position.set(0, 0.08, -0.22);
      const mirrorBodyPivot = new THREE.Group();
      mirrorBodyPivot.position.set(0, 0.90, 0);
      mirrorBodyPivot.add(customMirrorGlbGroup);
      mirrorTwinRoot.add(mirrorBodyPivot);
      mirrorGroup.add(mirrorTwinRoot);

      // Ground contact shadow & subtle sanctuary ring
      const shadowTex = createContactShadowTexture();
      const contactShadowGeo = new THREE.PlaneGeometry(1.18, 1.18);
      contactShadowGeo.rotateX(-Math.PI / 2);
      const contactShadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
      scene.add(contactShadow);

      const auraGeo = new THREE.RingGeometry(0.42, 0.49, 36);
      auraGeo.rotateX(-Math.PI / 2);
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const auraRing = new THREE.Mesh(auraGeo, auraMat);
      scene.add(auraRing);

      const markerGeo = new THREE.RingGeometry(0.22, 0.31, 32);
      markerGeo.rotateX(-Math.PI / 2);
      const markerMat = new THREE.MeshBasicMaterial({
        color: 0xe9d5ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const targetMarker = new THREE.Mesh(markerGeo, markerMat);
      scene.add(targetMarker);

      // Ripples, floating fireflies/motes, rain & exhale breath mist
      const ripples: RippleItem[] = [];
      const rippleGeo = new THREE.RingGeometry(0.18, 0.25, 28);
      rippleGeo.rotateX(-Math.PI / 2);
      const spawnRipple = (rx: number, rz: number, colorHex: number, endScale = 2.4, maxAge = 1.1) => {
        if (ripples.length > 18) {
          const old = ripples.shift();
          if (old) {
            scene.remove(old.mesh);
            (old.mesh.material as THREE.Material).dispose();
          }
        }
        const m = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(rippleGeo, m);
        const ry = Math.hypot(rx, rz) < 3.25 ? 0.032 : groundHeightAt(rx, rz) + 0.04;
        mesh.position.set(rx, ry, rz);
        scene.add(mesh);
        ripples.push({ mesh, age: 0, maxAge, startScale: 0.45, endScale });
      };

      const glowTex = createSoftGlowTexture();
      const moteCount = 130;
      const motePos = new Float32Array(moteCount * 3);
      const moteBase: Array<{ x: number; y: number; z: number; phase: number; speed: number }> = [];
      for (let i = 0; i < moteCount; i++) {
        const x = (Math.random() - 0.5) * 30;
        const y = 0.5 + Math.random() * 6.5;
        const z = (Math.random() - 0.5) * 30;
        motePos[i * 3] = x;
        motePos[i * 3 + 1] = y;
        motePos[i * 3 + 2] = z;
        moteBase.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.35 + Math.random() * 0.6 });
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      const moteMat = new THREE.PointsMaterial({
        map: glowTex,
        color: 0xd8b4fe,
        size: 0.34,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const motes = new THREE.Points(moteGeo, moteMat);
      scene.add(motes);

      const rainCount = 420;
      const rainPos = new Float32Array(rainCount * 6);
      const rainDrops: Array<{ x: number; y: number; z: number; speed: number }> = [];
      for (let i = 0; i < rainCount; i++) {
        rainDrops.push({
          x: (Math.random() - 0.5) * 28,
          y: Math.random() * 14,
          z: (Math.random() - 0.5) * 28,
          speed: 12 + Math.random() * 5,
        });
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
      const rainMat = new THREE.LineBasicMaterial({
        color: 0xbdd7ff,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
      const rainLines = new THREE.LineSegments(rainGeo, rainMat);
      rainLines.visible = false;
      scene.add(rainLines);

      interface BreathPuff {
        sprite: THREE.Sprite;
        age: number;
        maxAge: number;
        vx: number;
        vy: number;
        vz: number;
        strength: number;
      }
      const breathPuffs: BreathPuff[] = [];
      const spawnBreathMist = (worldX: number, worldY: number, worldZ: number, yaw: number, strength: number) => {
        if (breathPuffs.length > 8) return;
        const m = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xe9ddff,
          transparent: true,
          opacity: 0.18 * strength,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(m);
        const fx = Math.sin(yaw);
        const fz = Math.cos(yaw);
        sp.position.set(worldX + fx * 0.12, worldY, worldZ + fz * 0.12);
        sp.scale.setScalar(0.06);
        scene.add(sp);
        breathPuffs.push({
          sprite: sp,
          age: 0,
          maxAge: 1.5 + Math.random() * 0.35,
          vx: fx * (0.12 + Math.random() * 0.04) + (Math.random() - 0.5) * 0.03,
          vy: 0.08 + Math.random() * 0.04,
          vz: fz * (0.12 + Math.random() * 0.04) + (Math.random() - 0.5) * 0.03,
          strength,
        });
      };

      let disposed = false;

      // Build and swap continuous 3D SkinnedMesh + load 4-view turnaround & 1024x1024 DSLR face texture
      const loadAndSwapPersona = (targetPersona: PersonaId) => {
        buildVersionRef.current += 1;
        const buildId = buildVersionRef.current;

        const prevMain = mainRigRef.current;
        const prevMirror = mirrorRigRef.current;
        const prevHair = hairTexRef.current;
        const prevProj = projectedTexRef.current;
        const prevFace = faceHiResTexRef.current;

        mainRigRef.current = null;
        mirrorRigRef.current = null;
        hairTexRef.current = null;
        projectedTexRef.current = null;
        faceHiResTexRef.current = null;
        baseViewsRef.current = null;

        if (prevMain) bodyPivot.remove(prevMain.root);
        if (prevMirror) mirrorBodyPivot.remove(prevMirror.root);
        prevMain?.dispose();
        prevMirror?.dispose();
        prevHair?.dispose();
        prevProj?.dispose();
        prevFace?.dispose();

        const nextHairTex = createHairStrandTexture(maxAniso, targetPersona);
        hairTexRef.current = nextHairTex;

        try {
          const nextMain = createSkinnedAzazelCharacter(
            charTextures,
            nextHairTex,
            undefined,
            targetPersona
          );
          nextMain.applyOutfit(propsRef.current.outfit);
          nextMain.setLightingMood(propsRef.current.timeOfDay === 'studio');
          nextMain.setRealismQuality(propsRef.current.realismQuality);
          nextMain.root.position.set(0, -0.90, 0);
          nextMain.root.visible = customGlbGroup.children.length === 0;
          bodyPivot.add(nextMain.root);
          mainRigRef.current = nextMain;
          propsRef.current.onRigStats?.({
            boneCount: nextMain.boneCount,
            fingerBoneCount: nextMain.fingerBoneCount,
            draggableJointCount: POSEABLE_JOINT_IDS.length,
          });

          const nextMirror = createSkinnedAzazelCharacter(
            charTextures,
            nextHairTex,
            nextMain.bodyTemplate,
            targetPersona
          );
          nextMirror.applyOutfit(propsRef.current.outfit);
          nextMirror.setLightingMood(propsRef.current.timeOfDay === 'studio');
          nextMirror.setRealismQuality(propsRef.current.realismQuality);
          nextMirror.root.position.set(0, -0.90, 0);
          nextMirror.root.visible = customGlbGroup.children.length === 0;
          mirrorBodyPivot.add(nextMirror.root);
          mirrorRigRef.current = nextMirror;

          loadTurnaroundBaseViews(targetPersona)
            .then(async (views) => {
              if (disposed || buildVersionRef.current !== buildId) return;
              baseViewsRef.current = views;
              const texSet = buildProjectedOutfitTextures(views, propsRef.current.outfit, maxAniso);
              const oldProj = projectedTexRef.current;
              projectedTexRef.current = texSet;
              nextMain.setProjectedTextures(texSet);
              nextMirror.setProjectedTextures(texSet);
              oldProj?.dispose();

              try {
                const hiRes = await buildFaceHiResTexture(targetPersona, views, maxAniso);
                if (disposed || buildVersionRef.current !== buildId) {
                  hiRes.dispose();
                  return;
                }
                const oldHi = faceHiResTexRef.current;
                faceHiResTexRef.current = hiRes;
                nextMain.setFaceHiResTexture(hiRes);
                nextMirror.setFaceHiResTexture(hiRes);
                oldHi?.dispose();
              } catch {
                // Keep crisp 4-view turnaround face if portrait crop fails
              }
              propsRef.current.onLoaded(true);
            })
            .catch(() => {
              if (!disposed && buildVersionRef.current === buildId) {
                propsRef.current.onLoaded(true);
              }
            });
        } catch (err) {
          propsRef.current.onLoaded(
            false,
            err instanceof Error ? err.message : 'Unable to construct continuous skinned mesh.'
          );
        }
      };

      loadPersonaRigRef.current = loadAndSwapPersona;
      loadedPersonaRef.current = propsRef.current.persona;
      loadAndSwapPersona(propsRef.current.persona);

      const keys = new Set<string>();
      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          if (document.activeElement === document.body || document.activeElement === renderer.domElement) {
            e.preventDefault();
          }
        }
        keys.add(e.code);
        if (e.code === 'Space' && stateRef.current.grounded) {
          stateRef.current.vy = 4.5;
          stateRef.current.grounded = false;
        }
      };
      const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const findJointIdForObject = (rig: SkinnedCharacterRig, obj: THREE.Object3D): PoseableJointId | null => {
        for (const [id, mesh] of rig.jointHandles.entries()) {
          if (mesh === obj) return id;
        }
        return null;
      };
      let downPos = { x: 0, y: 0 };
      let hoveredJoint: PoseableJointId | null = null;
      let dragState: {
        id: PoseableJointId;
        pointerId: number;
        startX: number;
        startY: number;
        startEuler: JointEulerOffset;
      } | null = null;

      const updatePointerNdc = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        return true;
      };

      const onPointerDown = (e: PointerEvent) => {
        downPos = { x: e.clientX, y: e.clientY };
        const activeRig = mainRigRef.current;
        if (e.button === 0 && propsRef.current.poseEditMode && activeRig && updatePointerNdc(e)) {
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(Array.from(activeRig.jointHandles.values()), false);
          if (hits.length > 0) {
            const hitId = findJointIdForObject(activeRig, hits[0].object);
            if (hitId) {
              const curEuler = activeJointsRef.current[hitId] ?? { x: 0, y: 0, z: 0 };
              dragState = {
                id: hitId,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                startEuler: { x: curEuler.x, y: curEuler.y, z: curEuler.z },
              };
              controls.enabled = false;
              try {
                renderer.domElement.setPointerCapture(e.pointerId);
              } catch {
                // ignore capture errors
              }
              renderer.domElement.style.cursor = 'grabbing';
              propsRef.current.onActiveJointChange?.(hitId);
              e.stopPropagation();
            }
          }
        }
      };

      const finishDrag = (e?: PointerEvent) => {
        if (!dragState) return;
        const pid = dragState.pointerId;
        dragState = null;
        controls.enabled = true;
        try {
          if (e) renderer.domElement.releasePointerCapture(pid);
        } catch {
          // ignore
        }
        renderer.domElement.style.cursor = hoveredJoint ? 'grab' : 'auto';
        propsRef.current.onActiveJointChange?.(hoveredJoint);
      };

      const onPointerUp = (e: PointerEvent) => {
        if (dragState && e.pointerId === dragState.pointerId) {
          finishDrag(e);
          return;
        }
        if (e.button !== 0 || propsRef.current.poseEditMode) return;
        if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
        if (!updatePointerNdc(e)) return;
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(groundPlane, _vecA)) {
          if (Math.hypot(_vecA.x, _vecA.z) <= SANCTUARY_RADIUS - 0.8) {
            stateRef.current.moveTarget = { x: _vecA.x, z: _vecA.z };
            spawnRipple(_vecA.x, _vecA.z, 0xd8b4fe, 1.8, 0.75);
          }
        }
      };

      const onPointerCancel = (e: PointerEvent) => {
        if (dragState && e.pointerId === dragState.pointerId) {
          finishDrag(e);
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!updatePointerNdc(e)) return;
        stateRef.current.pointerNdcX = pointer.x;
        stateRef.current.pointerNdcY = pointer.y;

        if (dragState) {
          const dx = e.clientX - dragState.startX;
          const dy = e.clientY - dragState.startY;
          const clampAng = (v: number) => Math.max(-2.8, Math.min(2.8, v));
          const updated: JointEulerOffset = e.shiftKey
            ? {
                x: dragState.startEuler.x,
                y: clampAng(dragState.startEuler.y + dx * 0.013),
                z: dragState.startEuler.z,
              }
            : {
                x: clampAng(dragState.startEuler.x + dy * 0.012),
                y: dragState.startEuler.y,
                z: clampAng(dragState.startEuler.z + dx * 0.012),
              };
          const nextMap: JointPoseMap = {
            ...activeJointsRef.current,
            [dragState.id]: updated,
          };
          activeJointsRef.current = nextMap;
          propsRef.current.onJointPoseChange?.(nextMap);
          return;
        }

        const activeRig = mainRigRef.current;
        if (propsRef.current.poseEditMode && activeRig) {
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(Array.from(activeRig.jointHandles.values()), false);
          const nextHover = hits.length > 0 ? findJointIdForObject(activeRig, hits[0].object) : null;
          if (nextHover !== hoveredJoint) {
            hoveredJoint = nextHover;
            renderer.domElement.style.cursor = nextHover ? 'grab' : 'auto';
            propsRef.current.onActiveJointChange?.(nextHover);
          }
        } else if (hoveredJoint !== null) {
          hoveredJoint = null;
          renderer.domElement.style.cursor = 'auto';
        }
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerCancel);

      const onDragOver = (e: DragEvent) => {
        if (e.dataTransfer?.types.includes('Files')) {
          e.preventDefault();
          propsRef.current.onGlbDragActive?.(true);
        }
      };
      const onDragLeave = (e: DragEvent) => {
        if (e.relatedTarget === null) {
          propsRef.current.onGlbDragActive?.(false);
        }
      };
      const onDrop = (e: DragEvent) => {
        e.preventDefault();
        propsRef.current.onGlbDragActive?.(false);
        const file = e.dataTransfer?.files?.[0];
        if (!file) return;
        if (file.name.toLowerCase().endsWith('.glb') || file.name.toLowerCase().endsWith('.gltf') || file.type.includes('gltf')) {
          file.arrayBuffer().then((buf) => {
            loadModelFromBuffer(buf, file.name);
          });
        } else {
          propsRef.current.onCustomModelError?.('Please drop a .glb or .gltf 3D humanoid file.');
        }
      };
      renderer.domElement.addEventListener('dragover', onDragOver);
      renderer.domElement.addEventListener('dragleave', onDragLeave);
      renderer.domElement.addEventListener('drop', onDrop);

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (composer) composer.setSize(w, h);
        if (bloomPass) bloomPass.resolution.set(w, h);
        if (depthRT) {
          depthRT.setSize(Math.max(2, Math.floor(w * 0.5)), Math.max(2, Math.floor(h * 0.5)));
        }
        if (lensPass) {
          lensPass.uniforms.uResolution.value.set(w, h);
        }
      };
      window.addEventListener('resize', onResize);

      let frameId = 0;
      let lastTime = performance.now();
      let elapsed = 0;
      let snapshotTimer = 0;
      let metricsTimer = 0;
      let metricsFrames = 0;
      let metricsMsAccum = 0;
      let rainRippleTimer = 0;

      const renderOnceForCapture = () => {
        if (composer && lensPass && depthRT && depthMaterial) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
      };

      captureActionsRef.current = {
        captureFaceCropCanvas: () => {
          const rig = mainRigRef.current;
          if (!rig) return null;
          renderOnceForCapture();
          const dom = renderer.domElement;
          const dw = dom.width;
          const dh = dom.height;
          if (dw < 4 || dh < 4) return null;

          // Project tight hairline-to-chin, ear-to-ear face box matching extractReferenceFaceCrop 1:1
          rig.root.updateMatrixWorld(true);
          const headPos = new THREE.Vector3();
          rig.joints.head.getWorldPosition(headPos);
          const topPt = headPos.clone().add(new THREE.Vector3(0, 0.195, 0.02)).project(camera);
          const botPt = headPos.clone().add(new THREE.Vector3(0, -0.045, 0.02)).project(camera);
          const leftPt = headPos.clone().add(new THREE.Vector3(-0.118, 0.075, 0.02)).project(camera);
          const rightPt = headPos.clone().add(new THREE.Vector3(0.118, 0.075, 0.02)).project(camera);

          const toPxX = (nx: number) => (nx * 0.5 + 0.5) * dw;
          const toPxY = (ny: number) => (-ny * 0.5 + 0.5) * dh;

          const minX = Math.min(toPxX(leftPt.x), toPxX(rightPt.x));
          const maxX = Math.max(toPxX(leftPt.x), toPxX(rightPt.x));
          const minY = Math.min(toPxY(topPt.y), toPxY(botPt.y));
          const maxY = Math.max(toPxY(topPt.y), toPxY(botPt.y));

          const cx = (minX + maxX) * 0.5;
          const cy = (minY + maxY) * 0.5;
          const side = Math.max(64, Math.min(Math.min(dw, dh), Math.max(maxX - minX, maxY - minY) * 1.06));
          const sx = Math.max(0, Math.min(dw - side, cx - side * 0.5));
          const sy = Math.max(0, Math.min(dh - side, cy - side * 0.5));

          const out = document.createElement('canvas');
          out.width = 256;
          out.height = 256;
          const ctx = out.getContext('2d');
          if (!ctx) return null;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(dom, sx, sy, side, side, 0, 0, 256, 256);
          return out;
        },
        captureSnapshotPng: () => {
          renderOnceForCapture();
          return renderer.domElement.toDataURL('image/png');
        },
        exportGlb: async (filename?: string) => {
          const exportRoot = customGlbGroup.children.length > 0 ? customGlbGroup : mainRigRef.current?.root;
          if (!exportRoot) {
            throw new Error('No character mesh loaded to export.');
          }
          const exporter = new GLTFExporter();
          await new Promise<void>((resolve, reject) => {
            exporter.parse(
              exportRoot,
              (result) => {
                if (result instanceof ArrayBuffer) {
                  const blob = new Blob([result], { type: 'model/gltf-binary' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = filename || `${propsRef.current.persona}-character.glb`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  setTimeout(() => URL.revokeObjectURL(url), 1500);
                  resolve();
                } else {
                  reject(new Error('GLTFExporter did not return binary GLB output.'));
                }
              },
              (err) => reject(err instanceof Error ? err : new Error(String(err))),
              { binary: true, onlyVisible: true }
            );
          });
        },
      };

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
        if (!sync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        gl.flush();
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
        const pr = Math.min(window.devicePixelRatio, 2);
        composerRT = new THREE.WebGLRenderTarget(
          Math.max(1, Math.floor(width * pr)),
          Math.max(1, Math.floor(height * pr)),
          {
            type: THREE.HalfFloatType,
            samples: 4,
          }
        );
        // Single-sample half-res RGBA depth target avoids WebGL2 MSAA DepthTexture errors in Helium/Chromium
        depthRT = new THREE.WebGLRenderTarget(
          Math.max(2, Math.floor(width * 0.5)),
          Math.max(2, Math.floor(height * 0.5)),
          {
            minFilter: THREE.NearestFilter,
            magFilter: THREE.NearestFilter,
            format: THREE.RGBAFormat,
            type: THREE.UnsignedByteType,
            depthBuffer: true,
          }
        );
        depthMaterial = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
        });

        composer = new EffectComposer(renderer, composerRT);
        composer.setPixelRatio(pr);
        composer.setSize(width, height);
        const renderPass = new RenderPass(scene, camera);
        bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.0, 0.16, 1.35);
        lensPass = new ShaderPass(PORTRAIT_LENS_SHADER);
        lensPass.uniforms.tDepth.value = depthRT.texture;
        lensPass.uniforms.uResolution.value.set(width, height);
        lensPass.uniforms.uNear.value = camera.near;
        lensPass.uniforms.uFar.value = camera.far;
        const outputPass = new OutputPass();
        composer.addPass(renderPass);
        composer.addPass(bloomPass);
        composer.addPass(lensPass);
        composer.addPass(outputPass);
      }

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        const curWeather = propsRef.current.weather;
        const curTime = TIME_CONFIGS[propsRef.current.timeOfDay];
        const curOutfit = propsRef.current.outfit;
        const curPose = propsRef.current.pose;
        const curLayers = propsRef.current.anatomyLayers;
        const curAuto = propsRef.current.autonomous;
        const curMirror = propsRef.current.mirrorMode;
        const s = stateRef.current;

        if (curMirror !== s.prevMirrorMode) {
          s.prevMirrorMode = curMirror;
          if (curMirror) {
            const camAng = Math.atan2(camera.position.x - s.x, camera.position.z - s.z);
            const mDist = 1.78;
            s.mirrorPlacedPos.x = s.x + Math.sin(camAng - 0.5) * mDist;
            s.mirrorPlacedPos.z = s.z + Math.cos(camAng - 0.5) * mDist;
            s.mirrorYaw = Math.atan2(s.x - s.mirrorPlacedPos.x, s.z - s.mirrorPlacedPos.z);
            const my = groundHeightAt(s.mirrorPlacedPos.x, s.mirrorPlacedPos.z);
            mirrorGroup.position.set(s.mirrorPlacedPos.x, my, s.mirrorPlacedPos.z);
            mirrorGroup.rotation.y = s.mirrorYaw;
            mirrorGroup.visible = true;
            s.moveTarget = null;
            s.facingAngle = Math.atan2(s.mirrorPlacedPos.x - s.x, s.mirrorPlacedPos.z - s.z);
            s.cameraTransition = {
              dist: 2.95,
              targetYOffset: 0.98,
              heightOffset: 1.24,
              mirrorSideOffset: 0.68,
            };
          } else {
            mirrorGroup.visible = false;
          }
        }

        // Smooth sky/lighting atmosphere interpolation
        _skyTop.setHex(curTime.skyTop);
        _skyHorizon.setHex(curTime.skyHorizon);
        _fogColor.setHex(curTime.fogColor);
        _keyColor.setHex(curTime.keyColor);
        _hemiSky.setHex(curTime.hemiSky);
        _hemiGround.setHex(curTime.hemiGround);
        _rimColor.setHex(curTime.rimColor);
        _moonColor.setHex(curTime.moonColor);
        _moonHalo.setHex(curTime.moonHalo);

        sanctuary.skyMaterial.uniforms.topColor.value.lerp(_skyTop, dt * 2.2);
        sanctuary.skyMaterial.uniforms.horizonColor.value.lerp(_skyHorizon, dt * 2.2);
        (sanctuary.moonMesh.material as THREE.MeshBasicMaterial).color.lerp(_moonColor, dt * 2.2);
        sanctuary.moonHaloMat.color.lerp(_moonHalo, dt * 2.2);
        sanctuary.moonMistGroup.rotation.y += dt * (curWeather === 'wind' ? 0.085 : 0.025);
        sanctuary.moonMistGroup.children.forEach((m, idx) => {
          m.position.y = 0.28 + idx * 0.22 + Math.sin(elapsed * 0.55 + idx * 1.4) * 0.08;
        });

        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.lerp(_fogColor, dt * 2.2);
          const weatherFogBoost = curWeather === 'wind' ? 0.011 : curWeather === 'rain' ? 0.006 : 0;
          scene.fog.density = THREE.MathUtils.damp(scene.fog.density, curTime.fogDensity + weatherFogBoost, 2.2, dt);
        }
        (scene.background as THREE.Color).lerp(_fogColor, dt * 2.2);
        keyLight.color.lerp(_keyColor, dt * 2.2);
        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, curTime.keyIntensity, 2.2, dt);
        hemiLight.color.lerp(_hemiSky, dt * 2.2);
        hemiLight.groundColor.lerp(_hemiGround, dt * 2.2);
        hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, curTime.hemiIntensity, 2.2, dt);
        rimLight.color.lerp(_rimColor, dt * 2.2);
        rimLight.intensity = THREE.MathUtils.damp(rimLight.intensity, curTime.rimIntensity * 1.15, 2.2, dt);
        renderer.toneMappingExposure = THREE.MathUtils.damp(renderer.toneMappingExposure, curTime.exposure, 2.0, dt);

        // Movement input + Q/E turning + Walk button + autonomous roaming
        const curPoseEdit = propsRef.current.poseEditMode;
        const curWalkActive = propsRef.current.walkActive;
        const bt = propsRef.current.bodyTransform;
        if (bt.yaw !== s.lastPropYaw) {
          s.lastPropYaw = bt.yaw;
          s.facingAngle = (bt.yaw * Math.PI) / 180;
        }

        let turnDir = 0;
        if (keys.has('KeyQ')) turnDir += 1;
        if (keys.has('KeyE')) turnDir -= 1;
        if (turnDir !== 0) {
          s.facingAngle += turnDir * 2.15 * dt;
          s.yawSyncTimer += dt;
          if (s.yawSyncTimer >= 0.08) {
            s.yawSyncTimer = 0;
            let deg = (s.facingAngle * 180) / Math.PI;
            while (deg > 180) deg -= 360;
            while (deg < -180) deg += 360;
            const rounded = Math.round(deg);
            s.lastPropYaw = rounded;
            propsRef.current.onBodyTransformChange?.({ ...bt, yaw: rounded });
          }
        }

        let inputForward = 0;
        let inputRight = 0;
        if (!curPoseEdit) {
          if (keys.has('KeyW') || keys.has('ArrowUp')) inputForward += 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) inputForward -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) inputRight += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) inputRight -= 1;
        }

        if (Math.hypot(s.touchX, s.touchZ) > 0.08) {
          inputRight = s.touchX;
          inputForward = -s.touchZ;
        } else if (curWalkActive && !curPoseEdit && Math.abs(inputForward) < 0.05 && Math.abs(inputRight) < 0.05) {
          inputForward = 0.72;
        }

        const hasManualInput = Math.abs(inputForward) > 0.05 || Math.abs(inputRight) > 0.05;
        if (hasManualInput) {
          s.moveTarget = null;
          s.isAutoRoaming = false;
          s.autoPauseUntil = elapsed + 7.5;
        }

        if (curAuto && s.activeFocusRegion !== 'face' && !curPoseEdit && !curMirror && curPose !== 'mirror' && curPose !== 'dance' && curPose !== 'cheer' && !hasManualInput && !s.moveTarget && elapsed >= s.autoPauseUntil) {
          if (elapsed >= s.autoNextDecisionAt) {
            const poolBias = curWeather === 'rain' || propsRef.current.timeOfDay === 'midnight'
              ? (['hearth', 'hearth', 'arch', 'pool', 'grove'] as LandmarkId[])
              : (['pool', 'grove', 'hearth', 'arch'] as LandmarkId[]);
            const pick = poolBias[Math.floor(Math.random() * poolBias.length)];
            const lm = LANDMARKS.find((l) => l.id === pick);
            if (lm) {
              const ang = Math.random() * Math.PI * 2;
              const rOff = pick === 'hearth' ? 1.9 : pick === 'arch' ? 2.2 : 1.5;
              s.moveTarget = {
                x: THREE.MathUtils.clamp(lm.x + Math.cos(ang) * rOff, -14, 14),
                z: THREE.MathUtils.clamp(lm.z + Math.sin(ang) * rOff, -14, 14),
              };
              s.autoTargetLandmark = pick;
              s.isAutoRoaming = true;
              s.activityLabel =
                pick === 'hearth'
                  ? 'Strolling toward the Ember Brazier'
                  : pick === 'pool'
                  ? 'Drifting toward the Moonwell Pool'
                  : pick === 'arch'
                  ? 'Walking to the Triquetra Arch'
                  : 'Wandering into Night-Bloom Grove';
            }
            s.autoNextDecisionAt = elapsed + 7.5 + Math.random() * 5.0;
          }
        }

        let moveX = 0;
        let moveZ = 0;
        let isRunning = keys.has('ShiftLeft') || keys.has('ShiftRight');

        if (hasManualInput) {
          _vecA.set(s.x - camera.position.x, 0, s.z - camera.position.z);
          if (_vecA.lengthSq() < 0.0001) _vecA.set(0, 0, -1);
          _vecA.normalize();
          _vecB.set(-_vecA.z, 0, _vecA.x);
          moveX = _vecA.x * inputForward + _vecB.x * inputRight;
          moveZ = _vecA.z * inputForward + _vecB.z * inputRight;
          const mLen = Math.hypot(moveX, moveZ);
          if (mLen > 0.001) {
            moveX /= mLen;
            moveZ /= mLen;
          }
          s.activityLabel = isRunning ? 'Moving swiftly' : 'Exploring sanctuary';
        } else if (s.moveTarget) {
          const dx = s.moveTarget.x - s.x;
          const dz = s.moveTarget.z - s.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.24) {
            s.moveTarget = null;
            if (s.isAutoRoaming) {
              s.isAutoRoaming = false;
              s.autoNextDecisionAt = elapsed + 4.8 + Math.random() * 4.5;
              s.activityLabel =
                s.autoTargetLandmark === 'hearth'
                  ? 'Warming by the fire'
                  : s.autoTargetLandmark === 'pool'
                  ? 'Watching Moonwell ripples'
                  : s.autoTargetLandmark === 'arch'
                  ? 'Listening to the amethyst hum'
                  : s.autoTargetLandmark === 'grove'
                  ? 'Feeling petals brush past'
                  : 'Breathing quietly';
            }
          } else {
            moveX = dx / dist;
            moveZ = dz / dist;
            if (!s.isAutoRoaming && dist > 6.5) isRunning = true;
          }
        } else if (curMirror || curPose === 'mirror') {
          s.activityLabel = 'Studying her reflection';
        } else if (curPose === 'dance') {
          s.activityLabel = 'Dancing freely in rhythm';
        } else if (curPose === 'cheer') {
          s.activityLabel = 'Performing cheer routine';
        } else if (curPose === 'breathe') {
          s.activityLabel = 'Deep calming breath';
        } else if (curPose === 'curious') {
          s.activityLabel = 'Gazing around the sanctuary';
        } else if (curPose === 'stride') {
          s.activityLabel = 'Poised studio stance';
        }

        const speedGoal = Math.hypot(moveX, moveZ) > 0.05
          ? (isRunning ? 4.6 : s.isAutoRoaming ? 1.8 : 2.8)
          : 0;
        let nextX = s.x + moveX * speedGoal * dt;
        let nextZ = s.z + moveZ * speedGoal * dt;

        const rad = Math.hypot(nextX, nextZ);
        if (rad > SANCTUARY_RADIUS - 1.1) {
          const scale = (SANCTUARY_RADIUS - 1.1) / rad;
          nextX *= scale;
          nextZ *= scale;
        }
        for (let i = 0; i < sanctuary.colliders.length; i++) {
          const col = sanctuary.colliders[i];
          const dx = nextX - col.x;
          const dz = nextZ - col.z;
          const d = Math.hypot(dx, dz);
          const minDist = col.r + 0.35;
          if (d < minDist && d > 0.0001) {
            nextX = col.x + (dx / d) * minDist;
            nextZ = col.z + (dz / d) * minDist;
          }
        }

        const prevX = s.x;
        const prevY = s.y;
        const prevZ = s.z;
        s.x = nextX;
        s.z = nextZ;

        if (speedGoal > 0.1) {
          const targetYaw = Math.atan2(moveX, moveZ);
          let diff = targetYaw - s.facingAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          s.facingAngle += diff * (1 - Math.exp(-9.5 * dt));
        } else if (s.activeFocusRegion === 'face' && Math.abs(s.facingAngle) > 0.002 && !curPoseEdit) {
          let diff = -s.facingAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          s.facingAngle += diff * (1 - Math.exp(-8.0 * dt));
        }

        const groundY = groundHeightAt(s.x, s.z);
        if (!s.grounded) {
          s.vy -= 12.6 * dt;
          s.y += s.vy * dt;
          if (s.y <= groundY) {
            s.y = groundY;
            s.vy = 0;
            s.grounded = true;
            const landingInWater = Math.hypot(s.x, s.z) < 3.25;
            spawnRipple(s.x, s.z, landingInWater ? 0xbfdbfe : 0xd8b4fe, 2.5, 0.9);
            audioRef.current?.playFootstep(landingInWater ? 'water' : 'stone');
          }
        } else {
          s.y = THREE.MathUtils.damp(s.y, groundY, 16, dt);
        }

        const actualSpeed = Math.hypot(s.x - prevX, s.z - prevZ) / dt;
        const isMoving = actualSpeed > 0.22 && s.grounded;
        const isInWater = Math.hypot(s.x, s.z) < 3.22;
        const onStone = sanctuary.steppingStones.some((st) => Math.hypot(s.x - st.x, s.z - st.z) < st.r);
        const surface: 'stone' | 'water' | 'moss' = isInWater ? 'water' : onStone ? 'stone' : 'moss';

        if (isMoving) {
          s.stepTimer += dt * (isRunning ? 1.55 : 1.0);
          if (s.stepTimer >= 0.44) {
            s.stepTimer = 0;
            audioRef.current?.playFootstep(surface);
            spawnRipple(s.x, s.z, isInWater ? 0x93c5fd : 0xc4b5fd, isInWater ? 2.8 : 1.15, isInWater ? 1.25 : 0.65);
          }
        } else {
          s.stepTimer = 0.2;
        }

        let activeLandmark: LandmarkId | null = null;
        let distHearth = 99;
        let distArch = 99;
        for (const lm of LANDMARKS) {
          const d = Math.hypot(s.x - lm.x, s.z - lm.z);
          if (lm.id === 'hearth') distHearth = d;
          if (lm.id === 'arch') distArch = d;
          if (d <= lm.radius) {
            activeLandmark = lm.id;
            if (!s.discovered.has(lm.id)) {
              s.discovered.add(lm.id);
              audioRef.current?.playDiscoveryChime();
            }
          }
        }

        audioRef.current?.update({ weather: curWeather, activeLandmark, distHearth, distArch });

        const targetWarmth = Math.min(
          100,
          Math.max(
            12,
            curTime.baseWarmth +
              (curOutfit.jacket ? 12 : 0) +
              (curOutfit.boots ? 5 : 0) +
              Math.max(0, 1 - distHearth / 9.5) * 44 -
              (curWeather === 'rain' ? 16 : 0) -
              (curWeather === 'wind' ? 10 : 0) -
              (isInWater && !curOutfit.boots ? 12 : 0)
          )
        );
        s.warmth = THREE.MathUtils.damp(s.warmth, targetWarmth, 1.5, dt);

        const targetCalm = Math.min(
          100,
          Math.max(
            20,
            52 +
              (activeLandmark === 'grove'
                ? 38
                : activeLandmark === 'pool'
                ? 30
                : activeLandmark === 'hearth'
                ? 22
                : activeLandmark === 'arch'
                ? 18
                : 0) +
              (curWeather === 'fireflies' ? 14 : curWeather === 'clear' ? 8 : 0) -
              (isRunning ? 14 : 0)
          )
        );
        s.calm = THREE.MathUtils.damp(s.calm, targetCalm, 1.2, dt);

        // --- Live Breathing, Blink, Gaze, Contrapposto & 52-Bone Rig Animation ---
        const isBreathePose = curPose === 'breathe';
        const isCuriousPose = curPose === 'curious' || curPose === 'mirror';
        const targetBreathRate = isBreathePose ? 1.24 : isMoving || curPose === 'stride' ? 2.75 : 2.02;
        const targetBreathAmp = isBreathePose ? 1.95 : isMoving || curPose === 'stride' ? 1.35 : 1.05;
        s.breathClock += dt * targetBreathRate;
        const rawWave = Math.sin(s.breathClock - 0.16 * Math.sin(s.breathClock * 2.0));
        const breathNorm = rawWave * 0.5 + 0.5;

        // Stochastic blinking (asymmetric close-fast/open-ease 210ms + 32% natural double-blink)
        let blinkVal = 0;
        if (s.blinkTimer >= 0) {
          s.blinkTimer += dt;
          const dur = 0.21;
          if (s.blinkTimer >= dur) {
            s.blinkTimer = -1;
            if (s.doubleBlinkQueued) {
              s.doubleBlinkQueued = false;
              s.blinkCooldown = 0.19;
            } else {
              s.blinkCooldown = 2.0 + Math.random() * 2.1;
            }
          } else {
            const p = s.blinkTimer / dur;
            blinkVal = p < 0.34 ? Math.sin((p / 0.34) * (Math.PI * 0.5)) : Math.cos(((p - 0.34) / 0.66) * (Math.PI * 0.5));
          }
        } else {
          s.blinkCooldown -= dt;
          if (s.blinkCooldown <= 0) {
            s.blinkTimer = 0;
            if (!s.doubleBlinkQueued && Math.random() < 0.32) {
              s.doubleBlinkQueued = true;
            }
          }
        }

        // Discrete fixation-jump saccades every 1.1-2.7s blended with subtle pointer tracking
        s.saccadeCooldown -= dt;
        if (s.saccadeCooldown <= 0) {
          s.saccadeCooldown = 1.1 + Math.random() * 1.6;
          s.saccadeTargetX = (Math.random() * 2 - 1) * (isCuriousPose ? 0.42 : 0.28);
          s.saccadeTargetY = (Math.random() * 2 - 1) * (isCuriousPose ? 0.22 : 0.14);
        }
        const isFaceInspect = s.activeFocusRegion === 'face';
        const gazeGoalX = THREE.MathUtils.clamp(
          s.pointerNdcX * (isFaceInspect ? 0.26 : 0.48) + s.saccadeTargetX,
          -1,
          1
        );
        const gazeGoalY = THREE.MathUtils.clamp(
          s.pointerNdcY * (isFaceInspect ? 0.18 : 0.35) + s.saccadeTargetY,
          -1,
          1
        );
        s.gazeX = THREE.MathUtils.damp(s.gazeX, gazeGoalX, isCuriousPose ? 10.5 : 8.5, dt);
        s.gazeY = THREE.MathUtils.damp(s.gazeY, gazeGoalY, isCuriousPose ? 10.5 : 8.5, dt);

        const weightGoal = isMoving
          ? Math.sin(elapsed * 7.8) * 0.32
          : Math.sin(elapsed * (curMirror ? 0.52 : 0.36)) * (curMirror ? 0.9 : 0.72);
        s.weightShift = THREE.MathUtils.damp(s.weightShift, weightGoal, 2.8, dt);

        const moveLagX = ((s.x - prevX) / Math.max(dt, 0.008)) * 0.085 + (curWeather === 'wind' ? 0.22 : 0);
        const moveLagZ = ((s.z - prevZ) / Math.max(dt, 0.008)) * 0.085;
        s.hairVelLagX = THREE.MathUtils.damp(s.hairVelLagX, moveLagX, 6.5, dt);
        s.hairVelLagZ = THREE.MathUtils.damp(s.hairVelLagZ, moveLagZ, 6.5, dt);

        // Exhale breath mist wisps in cool evening/night air
        const isNightChill = propsRef.current.timeOfDay === 'midnight' || curWeather === 'rain' ? 1.0 : propsRef.current.timeOfDay === 'dusk' ? 0.55 : 0.2;
        if (s.prevBreathWave > 0.22 && rawWave <= 0.22 && s.breathMistTimer <= 0) {
          s.breathMistTimer = 1.65;
          spawnBreathMist(s.x, s.y + 1.52, s.z, s.facingAngle, isNightChill);
        }
        s.breathMistTimer = Math.max(0, s.breathMistTimer - dt);
        s.prevBreathWave = rawWave;

        const pitchRad = (bt.pitch * Math.PI) / 180;
        const rollRad = (bt.roll * Math.PI) / 180;
        const groundClearance = 0.06 * (1 - Math.abs(Math.cos(pitchRad) * Math.cos(rollRad)));
        charGroup.position.set(s.x, s.y, s.z);
        charGroup.rotation.y = s.facingAngle;
        bodyPivot.position.y = 0.90 + groundClearance;
        bodyPivot.rotation.set(pitchRad, 0, rollRad);

        const mainRig = mainRigRef.current;
        const mirrorRig = mirrorRigRef.current;
        const isDaylight = curTime.id === 'studio';

        if (customMixer) {
          customMixer.update(dt);
        }
        if (customMirrorMixer) {
          customMirrorMixer.update(dt);
        }

        const curQuality = propsRef.current.realismQuality;
        if (mainRig) {
          mainRig.setLightingMood(isDaylight);
          mainRig.setRealismQuality(curQuality);
          mainRig.setJointHandlesVisible(curPoseEdit, dragState?.id ?? null, hoveredJoint);

          mainRig.updateLife({
            elapsed,
            dt,
            pose: curPose,
            isMoving,
            isRunning,
            isAutoRoaming: s.isAutoRoaming,
            moveSpeed: actualSpeed,
            isInWater,
            isRaining: curWeather === 'rain',
            isWindy: curWeather === 'wind',
            mirrorMode: curMirror,
            gazeX: s.gazeX,
            gazeY: s.gazeY,
            blink: blinkVal,
            breathWave: rawWave,
            breathAmp: targetBreathAmp,
            weightShift: s.weightShift,
            moveLagX: s.hairVelLagX,
            moveLagZ: s.hairVelLagZ,
            manualJoints: activeJointsRef.current,
            poseEditMode: curPoseEdit,
            mouthOpen: mouthOpenRef.current,
            expression: propsRef.current.expression,
            proportions: propsRef.current.proportions,
            facialControls: propsRef.current.facialControls,
            handControls: propsRef.current.handControls,
          });

          // Smooth skin translucency & nested 3D internal anatomy layers (muscle, skeleton, breath lungs)
          s.skinAlpha = THREE.MathUtils.damp(s.skinAlpha, THREE.MathUtils.clamp(curLayers.skinOpacity, 0.16, 1.0), 6.5, dt);
          s.muscleAlpha = THREE.MathUtils.damp(s.muscleAlpha, curLayers.muscle ? 0.92 : 0, 7.5, dt);
          s.skeletonAlpha = THREE.MathUtils.damp(s.skeletonAlpha, curLayers.skeleton ? 0.95 : 0, 7.5, dt);
          s.energyAlpha = THREE.MathUtils.damp(s.energyAlpha, curLayers.energy ? 1.0 : 0, 7.5, dt);

          mainRig.setSkinOpacity(s.skinAlpha);
          mainRig.setAnatomyVisibility({
            muscle: s.muscleAlpha,
            skeleton: s.skeletonAlpha,
            breath: s.energyAlpha,
            breathPhase: breathNorm,
            showRig: Boolean(curLayers.showRig),
          });

          // Synchronize live 3D Mirror Mode reflection twin (pose, fingers, hair, tilt, roll, blink, gaze, breath)
          if (mirrorGroup.visible && mirrorRig) {
            mirrorRig.setLightingMood(isDaylight);
            mirrorRig.setRealismQuality(curQuality);
            mirrorBodyPivot.position.y = bodyPivot.position.y;
            mirrorBodyPivot.rotation.set(pitchRad, 0, -rollRad);
            mirrorRig.copyPoseFrom(mainRig);
            mirrorRig.setSkinOpacity(s.skinAlpha);
            mirrorRig.setAnatomyVisibility({
              muscle: s.muscleAlpha,
              skeleton: s.skeletonAlpha,
              breath: s.energyAlpha,
              breathPhase: breathNorm,
              showRig: Boolean(curLayers.showRig),
            });
          }
        }

        // Warm Ember Brazier firelight wrap + controlled natural studio Daylight modeling (no glow/wash)
        const hearthProximity = Math.max(0, 1 - distHearth / 9.0);
        charWarmFill.intensity =
          (isDaylight ? 0.58 : 1.05) + hearthProximity * 1.35 + Math.sin(elapsed * 14) * hearthProximity * 0.18;
        charWarmFill.color.setHex(hearthProximity > 0.2 ? 0xffb36b : isDaylight ? 0xffe8d6 : 0xffe6d8);

        if (keySoftbox && moonSoftbox) {
          keySoftbox.intensity = THREE.MathUtils.damp(keySoftbox.intensity, isDaylight ? 1.45 : 1.95, 3.0, dt);
          keySoftbox.color.setHex(isDaylight ? 0xfff2e6 : 0xfff0e6);
          moonSoftbox.intensity = THREE.MathUtils.damp(moonSoftbox.intensity, isDaylight ? 0.55 : 1.25, 3.0, dt);
          moonSoftbox.color.setHex(isDaylight ? 0xd8dee6 : 0xb896e8);
        }

        const shadowScale = Math.max(0.55, 1 - (s.y - groundY) * 0.25);
        contactShadow.position.set(s.x, Math.max(groundY, isInWater ? 0.018 : groundY) + 0.02, s.z);
        contactShadow.scale.setScalar(shadowScale);

        auraRing.position.set(s.x, Math.max(groundY, isInWater ? 0.022 : groundY) + 0.028, s.z);
        const targetAuraHex = isDaylight
          ? 0xe8e2da
          : activeLandmark === 'hearth'
          ? 0xf59e0b
          : activeLandmark === 'pool'
          ? 0x93c5fd
          : activeLandmark === 'arch'
          ? 0xc084fc
          : activeLandmark === 'grove'
          ? 0xa78bfa
          : 0x9d7ce6;
        _auraColor.setHex(targetAuraHex);
        auraMat.color.lerp(_auraColor, dt * 3);
        charFeelLight.color.lerp(_auraColor, dt * 3);
        charFeelLight.intensity = THREE.MathUtils.damp(charFeelLight.intensity, isDaylight ? 0.52 : 1.45, 3.0, dt);
        auraMat.opacity = isDaylight ? 0.0 : activeLandmark ? 0.22 + Math.sin(elapsed * 2.6) * 0.05 : 0.08;

        if (s.moveTarget) {
          const ty = Math.hypot(s.moveTarget.x, s.moveTarget.z) < 3.25 ? 0.032 : groundHeightAt(s.moveTarget.x, s.moveTarget.z) + 0.035;
          targetMarker.position.set(s.moveTarget.x, ty, s.moveTarget.z);
          markerMat.opacity = 0.45 + Math.sin(elapsed * 6) * 0.15;
          targetMarker.scale.setScalar(0.92 + Math.sin(elapsed * 5) * 0.12);
        } else {
          markerMat.opacity = THREE.MathUtils.damp(markerMat.opacity, 0, 8, dt);
        }

        // Camera follow & transitions
        const dxCam = s.x - prevX;
        const dyCam = s.y - prevY;
        const dzCam = s.z - prevZ;
        if (Math.abs(dxCam) > 0.0001 || Math.abs(dyCam) > 0.0001 || Math.abs(dzCam) > 0.0001) {
          controls.target.x += dxCam;
          controls.target.y += dyCam;
          controls.target.z += dzCam;
          camera.position.x += dxCam;
          camera.position.y += dyCam;
          camera.position.z += dzCam;
        }

        const targetClamp = mirrorGroup.visible ? 1.45 : 1.1;
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, s.y + 0.02, s.y + 2.2);
        controls.target.x = THREE.MathUtils.clamp(controls.target.x, s.x - targetClamp, s.x + targetClamp);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, s.z - targetClamp, s.z + targetClamp);

        if (Math.abs(s.zoomScalePending - 1) > 0.001) {
          _vecB.copy(camera.position).sub(controls.target);
          const curDist = _vecB.length();
          _vecB.setLength(THREE.MathUtils.clamp(curDist * s.zoomScalePending, controls.minDistance, controls.maxDistance));
          camera.position.copy(controls.target).add(_vecB);
          s.zoomScalePending = 1;
        }

        if (s.cameraTransition) {
          const tr = s.cameraTransition;
          if (tr.mirrorSideOffset && mirrorGroup.visible) {
            const mx = (s.x + s.mirrorPlacedPos.x) * 0.5;
            const mz = (s.z + s.mirrorPlacedPos.z) * 0.5;
            const dx = s.mirrorPlacedPos.x - s.x;
            const dz = s.mirrorPlacedPos.z - s.z;
            const len = Math.max(0.01, Math.hypot(dx, dz));
            const perpX = dz / len;
            const perpZ = -dx / len;
            _camGoal.set(
              mx + perpX * tr.dist + (dx / len) * -0.5,
              s.y + tr.heightOffset,
              mz + perpZ * tr.dist + (dz / len) * -0.5
            );
            _targetGoal.set(mx, s.y + tr.targetYOffset, mz);
          } else if (tr.azimuthRel !== undefined && tr.polarAngle !== undefined) {
            const theta = s.facingAngle + tr.azimuthRel;
            const sinP = Math.sin(tr.polarAngle);
            const cosP = Math.cos(tr.polarAngle);
            const centerY = s.y + tr.targetYOffset + groundClearance * 0.5;
            _targetGoal.set(s.x, centerY, s.z);
            _camGoal.set(
              s.x + Math.sin(theta) * sinP * tr.dist,
              Math.max(groundY + 0.14, centerY + cosP * tr.dist),
              s.z + Math.cos(theta) * sinP * tr.dist
            );
          } else {
            if (tr.rotateToFront) {
              _vecA.set(Math.sin(s.facingAngle), 0, Math.cos(s.facingAngle)).normalize();
            } else {
              _vecA.set(camera.position.x - s.x, 0, camera.position.z - s.z);
              if (_vecA.lengthSq() < 0.01) _vecA.set(0, 0, 1);
              _vecA.normalize();
            }
            _camGoal.set(s.x + _vecA.x * tr.dist, s.y + tr.heightOffset, s.z + _vecA.z * tr.dist);
            _targetGoal.set(s.x, s.y + tr.targetYOffset, s.z);
          }
          camera.position.lerp(_camGoal, 1 - Math.exp(-4.2 * dt));
          controls.target.lerp(_targetGoal, 1 - Math.exp(-5.0 * dt));
          if (camera.position.distanceTo(_camGoal) < 0.03 && controls.target.distanceTo(_targetGoal) < 0.03) {
            s.cameraTransition = null;
          }
        }
        controls.update();

        // Prevent camera from ever clipping inside the cranium / upper scalp
        if (mainRig) {
          mainRig.joints.head.getWorldPosition(_headWorld);
          _headWorld.y += 0.05;
        } else {
          _headWorld.set(s.x, s.y + 1.56, s.z);
        }
        const minHeadSphere = 0.42;
        if (camera.position.distanceTo(_headWorld) < minHeadSphere) {
          _vecB.copy(camera.position).sub(_headWorld);
          if (_vecB.lengthSq() < 1e-5) {
            _vecB.set(Math.sin(s.facingAngle), 0.1, Math.cos(s.facingAngle));
          }
          _vecB.normalize().multiplyScalar(minHeadSphere);
          camera.position.copy(_headWorld).add(_vecB);
        }

        // Dynamic photographic focal length (~100mm portrait on Face, ~68mm on Torso, ~50mm on Body)
        const camDist = camera.position.distanceTo(controls.target);
        const isHeadClose =
          s.activeFocusRegion === 'face' ||
          (camDist < 1.38 && controls.target.y - s.y > 1.32);
        const desiredFov = isHeadClose
          ? 20
          : propsRef.current.cameraMode === 'scenic'
          ? 40
          : s.activeFocusRegion === 'tattoo' || (camDist < 1.75 && controls.target.y - s.y > 1.0)
          ? 26
          : 34;
        const nextFov = THREE.MathUtils.damp(camera.fov, desiredFov, 5.2, dt);
        if (Math.abs(nextFov - camera.fov) > 0.015) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }

        // Environment animation (hearth, arch, grass, petals, ripples, mist, fireflies, rain)
        const flicker = Math.sin(elapsed * 14) * 0.08 + Math.sin(elapsed * 23) * 0.05;
        sanctuary.hearthFlame.scale.set(1 + flicker * 0.5, 1 + flicker * 1.4, 1 + flicker * 0.5);
        sanctuary.hearthLight.intensity = 15.5 + flicker * 12;

        sanctuary.archTriquetra.rotation.y = elapsed * 0.42;
        sanctuary.archTriquetra.position.y = 2.75 + Math.sin(elapsed * 1.6) * 0.14;
        sanctuary.archLight.intensity = 13 + Math.sin(elapsed * 1.8) * 2.5;
        sanctuary.archShards.forEach((sh, idx) => {
          const a = elapsed * 0.5 + (idx / sanctuary.archShards.length) * Math.PI * 2;
          sh.position.set(Math.cos(a) * 1.15, 2.65 + Math.sin(elapsed * 1.4 + idx) * 0.35, Math.sin(a) * 0.72);
          sh.rotation.y = elapsed * 0.8 + idx;
        });

        const windAmp = curWeather === 'wind' ? 0.36 : curWeather === 'rain' ? 0.18 : 0.1;
        const windSpeed = curWeather === 'wind' ? 3.8 : 1.7;
        for (let i = 0; i < sanctuary.grassData.length; i++) {
          const g = sanctuary.grassData[i];
          _dummy.position.set(g.x, g.y - 0.02, g.z);
          const sway = Math.sin(elapsed * windSpeed + g.phase + g.x * 0.25) * windAmp;
          _dummy.rotation.set(sway, g.rotY, sway * 0.6);
          _dummy.scale.set(g.scale, g.scale, g.scale);
          _dummy.updateMatrix();
          sanctuary.grassInstanced.setMatrixAt(i, _dummy.matrix);
        }
        sanctuary.grassInstanced.instanceMatrix.needsUpdate = true;

        sanctuary.petalsGroup.children.forEach((p) => {
          const u = p.userData as { speed: number; phase: number; baseX: number; baseZ: number };
          const driftX = curWeather === 'wind' ? 1.8 : 0.45;
          p.position.y -= u.speed * dt * (curWeather === 'wind' ? 1.4 : 0.65);
          p.position.x = u.baseX + Math.sin(elapsed * 0.9 + u.phase) * driftX;
          p.position.z = u.baseZ + Math.cos(elapsed * 0.7 + u.phase) * 0.35;
          p.rotation.x += dt * 1.1;
          p.rotation.z += dt * 0.8;
          if (p.position.y < 0.25) p.position.y = 4.6;
        });

        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.age += dt;
          if (r.age >= r.maxAge) {
            scene.remove(r.mesh);
            (r.mesh.material as THREE.Material).dispose();
            ripples.splice(i, 1);
            continue;
          }
          const t = r.age / r.maxAge;
          r.mesh.scale.setScalar(r.startScale + (r.endScale - r.startScale) * (1 - Math.pow(1 - t, 2)));
          (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.55;
        }

        for (let i = breathPuffs.length - 1; i >= 0; i--) {
          const bp = breathPuffs[i];
          bp.age += dt;
          if (bp.age >= bp.maxAge) {
            scene.remove(bp.sprite);
            bp.sprite.material.dispose();
            breathPuffs.splice(i, 1);
            continue;
          }
          const t = bp.age / bp.maxAge;
          bp.sprite.position.x += (bp.vx + (curWeather === 'wind' ? 0.45 : 0.04)) * dt;
          bp.sprite.position.y += bp.vy * dt;
          bp.sprite.position.z += bp.vz * dt;
          bp.sprite.scale.setScalar(0.06 + t * 0.24);
          bp.sprite.material.opacity = Math.sin(t * Math.PI) * 0.2 * bp.strength;
        }

        const mArr = moteGeo.attributes.position.array as Float32Array;
        const showFireflies = curWeather === 'fireflies';
        moteMat.color.setHex(showFireflies ? 0xfcd34d : 0xd8b4fe);
        moteMat.size = showFireflies ? 0.42 : curWeather === 'wind' ? 0.22 : 0.26;
        moteMat.opacity = showFireflies ? 0.88 : curWeather === 'rain' ? 0.24 : 0.48;
        for (let i = 0; i < moteCount; i++) {
          const b = moteBase[i];
          if (curWeather === 'wind') {
            b.x += dt * (2.6 + b.speed * 1.8);
            if (b.x > 16) b.x = -16;
          }
          mArr[i * 3] = b.x + Math.sin(elapsed * b.speed + b.phase) * 0.6;
          mArr[i * 3 + 1] = b.y + Math.cos(elapsed * b.speed * 0.85 + b.phase) * 0.45;
          mArr[i * 3 + 2] = b.z + Math.sin(elapsed * b.speed * 0.6 + b.phase) * 0.55;
        }
        moteGeo.attributes.position.needsUpdate = true;

        rainLines.visible = curWeather === 'rain';
        if (curWeather === 'rain') {
          const rArr = rainGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < rainCount; i++) {
            const d = rainDrops[i];
            d.y -= d.speed * dt;
            d.x += dt * 0.8;
            if (d.y < 0) {
              d.y = 13.5 + Math.random() * 2;
              d.x = (Math.random() - 0.5) * 28;
              d.z = (Math.random() - 0.5) * 28;
            }
            const o = i * 6;
            rArr[o] = d.x;
            rArr[o + 1] = d.y;
            rArr[o + 2] = d.z;
            rArr[o + 3] = d.x + 0.04;
            rArr[o + 4] = d.y - 0.52;
            rArr[o + 5] = d.z;
          }
          rainGeo.attributes.position.needsUpdate = true;

          rainRippleTimer += dt;
          if (rainRippleTimer > 0.24) {
            rainRippleTimer = 0;
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * 2.9;
            spawnRipple(Math.cos(a) * r, Math.sin(a) * r, 0x93c5fd, 1.3, 0.72);
          }
        }

        snapshotTimer += dt;
        if (snapshotTimer >= 0.14) {
          snapshotTimer = 0;
          const lm = activeLandmark ? LANDMARKS.find((l) => l.id === activeLandmark) : null;
          const facingView = computeFacingView(s.facingAngle, camera.position.x, camera.position.z, s.x, s.z);
          propsRef.current.onSnapshot({
            x: s.x,
            z: s.z,
            speed: actualSpeed,
            isMoving,
            isRunning,
            isInWater,
            facingView,
            activeLandmark,
            surface,
            calmLevel: Math.round(s.calm),
            warmthLevel: Math.round(s.warmth),
            discoveryCount: s.discovered.size,
            discovered: Array.from(s.discovered),
            feeling: lm ? lm.feeling : 'Curiously quiet',
            sensation: lm
              ? lm.sensation
              : curWeather === 'rain'
              ? 'Cool air and steady rain gliding along her shoulders and wrists.'
              : curTime.id === 'studio'
              ? 'Crisp natural daylight revealing subtle skin tone, pores, and balanced posture.'
              : 'Still evening air holding soft warmth across continuous skin.',
            thought: lm ? lm.thought : 'Every path outward circles back toward the water.',
            locationName: lm ? lm.name : 'Sanctuary Meadow',
            breathPhase: breathNorm,
            isBlinking: s.blinkTimer >= 0,
            isAutonomousRoaming: s.isAutoRoaming,
            activityLabel: s.activityLabel,
          });
        }

        if (composer && lensPass && depthRT && depthMaterial) {
          const isPhoto = curQuality === 'photo';
          const camFocusDist = camera.position.distanceTo(controls.target);
          const portraitFactor = isHeadClose ? 0.92 : camFocusDist < 1.9 ? 0.68 : 0.34;
          const dofStrength = (isPhoto ? 1.0 : 0.35) * portraitFactor;

          lensPass.uniforms.uFocusDist.value = camFocusDist;
          lensPass.uniforms.uDofStrength.value = dofStrength;
          lensPass.uniforms.uBgDim.value = isPhoto ? (isHeadClose ? 0.36 : 0.22) : 0.10;
          lensPass.uniforms.uGrainStrength.value = isPhoto ? 0.012 : 0.004;
          lensPass.uniforms.uVignette.value = isPhoto ? (isHeadClose ? 0.14 : 0.09) : 0.04;
          lensPass.uniforms.uTime.value = elapsed;

          if (dofStrength > 0.01) {
            renderer.getClearColor(_clearColSave);
            const prevClearAlpha = renderer.getClearAlpha();
            scene.overrideMaterial = depthMaterial;
            renderer.setRenderTarget(depthRT);
            renderer.setClearColor(0xffffff, 1);
            renderer.clear();
            renderer.render(scene, camera);
            renderer.setRenderTarget(null);
            renderer.setClearColor(_clearColSave, prevClearAlpha);
            scene.overrideMaterial = null;
          }
          composer.render();
        } else if (composer) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
        metricsFrames += 1;
        metricsMsAccum += dt * 1000;
        metricsTimer += dt;
        if (metricsTimer >= 0.8) {
          const avgMs = metricsFrames > 0 ? metricsMsAccum / metricsFrames : 16.7;
          const fps = avgMs > 0.1 ? Math.round(1000 / avgMs) : 0;
          propsRef.current.onMetrics?.({
            fps,
            frameMs: Math.round(avgMs * 10) / 10,
            drawCalls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
          });
          metricsTimer = 0;
          metricsFrames = 0;
          metricsMsAccum = 0;
        }
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      tick();

      return () => {
        disposed = true;
        buildVersionRef.current += 1;
        loadPersonaRigRef.current = null;
        const activeMain = mainRigRef.current;
        const activeMirror = mirrorRigRef.current;
        mainRigRef.current = null;
        mirrorRigRef.current = null;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
        renderer.domElement.removeEventListener('dragover', onDragOver);
        renderer.domElement.removeEventListener('dragleave', onDragLeave);
        renderer.domElement.removeEventListener('drop', onDrop);
        renderer.domElement.style.cursor = 'auto';
        glbLoaderActionsRef.current = null;
        captureActionsRef.current = null;
        clearCustomGlb();
        dracoLoader.dispose();
        controls.dispose();
        activeMain?.dispose();
        activeMirror?.dispose();
        projectedTexRef.current?.dispose();
        projectedTexRef.current = null;
        faceHiResTexRef.current?.dispose();
        faceHiResTexRef.current = null;
        baseViewsRef.current = null;
        hairTexRef.current?.dispose();
        hairTexRef.current = null;
        charTextures.dispose();
        sanctuary.disposables.forEach((d) => d.dispose());
        mirrorFrameMat.dispose();
        mirrorTrimMat.dispose();
        mirrorGlassMat.dispose();
        mirrorBackMat.dispose();
        mirrorBackGeo.dispose();
        mirrorPostGeo.dispose();
        mirrorBaseGeo.dispose();
        mirrorArchGeo.dispose();
        mirrorGlassGeo.dispose();
        contactShadowGeo.dispose();
        contactShadowMat.dispose();
        shadowTex.dispose();
        auraGeo.dispose();
        auraMat.dispose();
        markerGeo.dispose();
        markerMat.dispose();
        rippleGeo.dispose();
        glowTex.dispose();
        moteGeo.dispose();
        moteMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        breathPuffs.forEach((bp) => {
          scene.remove(bp.sprite);
          bp.sprite.material.dispose();
        });
        bloomPass?.dispose();
        lensPass?.dispose();
        depthMaterial?.dispose();
        depthRT?.dispose();
        composer?.dispose();
        composerRT?.dispose();
        envTex.dispose();
        renderer.dispose();
        if (container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    return (
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full overflow-hidden bg-[#120F21]"
        aria-label="Interactive 3D sanctuary with continuous skinned mesh, 55-bone rig with 30 articulated finger bones, layered clothes, and anatomy under skin"
      />
    );
  }
);
