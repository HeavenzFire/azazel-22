import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookmarkPlus,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  FlipHorizontal2,
  Flame,
  Footprints,
  Image as ImageIcon,
  MessageSquare,
  Move3d,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trees,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
  ZoomIn,
  ZoomOut,
  Upload,
} from 'lucide-react';
import { SanctuaryWorld, SanctuaryWorldHandle, CustomModelInfo } from './components/SanctuaryWorld';
import { ReferenceSheetModal } from './components/ReferenceSheetModal';
import { StudioDrawer, StudioDrawerTab } from './components/StudioDrawer';
import {
  LANDMARKS,
  PERSONA_PROFILES,
  POSE_OPTIONS,
  TIME_CONFIGS,
  WEATHER_OPTIONS,
} from './data/worldConfig';
import {
  BUILT_IN_POSE_PRESETS,
  cloneJointMap,
  DEFAULT_BODY_PROPORTIONS,
  DEFAULT_FACIAL_CONTROLS,
  DEFAULT_HAND_CONTROLS,
  JOINT_LABELS,
  loadSavedPoses,
  NEUTRAL_BODY_TRANSFORM,
  persistSavedPoses,
  POSEABLE_JOINT_IDS,
} from './data/posePresets';
import { CHEER_OPTIONS, FABRIC_PALETTES, SWIMSUIT_OPTIONS } from './utils/wardrobe';
import {
  AnatomyLayers,
  BodyProportions,
  BodyTransform,
  CameraAnglePreset,
  CameraFocusId,
  CameraModeId,
  CharacterCheckpoint,
  ChatMessage,
  ExpressionId,
  FacialControls,
  HandControls,
  IdentityReport,
  JointPoseMap,
  LandmarkId,
  MemoryFact,
  OutfitState,
  PerformanceMetrics,
  PersonaId,
  PoseableJointId,
  PoseId,
  RealismQuality,
  RigStats,
  SavedPose,
  TimeOfDayId,
  VoiceSettings,
  WeatherId,
  WorldSnapshot,
} from './types/world';
import {
  extractFirstPortraitData,
  processPortraitPixels,
  SOURCE_SHEET_URL,
} from './utils/chromaKey';
import { REAL_WOMAN_PORTRAIT_URL } from './utils/turnaroundProjection';
import { evaluateIdentityGate, extractReferenceFaceCrop } from './utils/identityLock';
import {
  loadChatHistory,
  loadCheckpoints,
  loadMemories,
  loadVoiceSettings,
  saveChatHistory,
  saveCheckpoints,
  saveMemories,
  saveVoiceSettings,
} from './utils/memoryStore';
import { MicRecordingHandle, startMicRecording, voiceEngine } from './utils/voiceEngine';
import { downloadDataUrl, downloadJson, readCheckpointJsonFile } from './utils/exportUtils';

const INITIAL_OUTFIT: OutfitState = {
  fabric: 'charcoal',
  swimsuit: 'none',
  choker: false,
  jacket: false,
  skirt: false,
  boots: false,
  pomPoms: false,
};

const INITIAL_ANATOMY: AnatomyLayers = {
  muscle: false,
  skeleton: false,
  energy: false,
  skinOpacity: 1.0,
  showRig: false,
};

const INITIAL_SNAPSHOT: WorldSnapshot = {
  x: 0,
  z: 5.2,
  speed: 0,
  isMoving: false,
  isRunning: false,
  isInWater: false,
  facingView: 'front',
  activeLandmark: null,
  surface: 'moss',
  calmLevel: 58,
  warmthLevel: 62,
  discoveryCount: 0,
  discovered: [],
  feeling: 'Curiously quiet',
  sensation: 'Still evening air holding the warmth of fading dusk against bare skin.',
  thought: 'Every path outward circles back toward the water.',
  locationName: 'Sanctuary Meadow',
  breathPhase: 0.5,
  isBlinking: false,
  isAutonomousRoaming: false,
  activityLabel: 'Breathing quietly',
};

const LANDMARK_ICON: Record<LandmarkId, typeof Waves> = {
  pool: Waves,
  hearth: Flame,
  arch: Sparkles,
  grove: Trees,
};

const WEATHER_ICON: Record<WeatherId, typeof Sun> = {
  clear: Sun,
  rain: CloudRain,
  fireflies: Sparkles,
  wind: Wind,
};

export default function App() {
  const worldRef = useRef<SanctuaryWorldHandle | null>(null);

  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<WorldSnapshot>(INITIAL_SNAPSHOT);

  const [persona, setPersona] = useState<PersonaId>('real');
  const [outfit, setOutfit] = useState<OutfitState>(INITIAL_OUTFIT);
  const [pose, setPose] = useState<PoseId>('relaxed');
  const [expression, setExpression] = useState<ExpressionId>('auto');
  const [anatomyLayers, setAnatomyLayers] = useState<AnatomyLayers>(INITIAL_ANATOMY);
  const [autonomous, setAutonomous] = useState(true);
  const [mirrorMode, setMirrorMode] = useState(false);
  const [weather, setWeather] = useState<WeatherId>('clear');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayId>('studio');
  const [cameraMode, setCameraMode] = useState<CameraModeId>('follow');
  const [bodyFocus, setBodyFocus] = useState<CameraFocusId>('full');
  const [realismQuality, setRealismQuality] = useState<RealismQuality>('photo');
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [dockOpen, setDockOpen] = useState(true);
  const [posePanelOpen, setPosePanelOpen] = useState(false);
  const [sheetsOpen, setSheetsOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioDrawerTab>('kernel');

  const [proportions, setProportions] = useState<BodyProportions>(() => ({ ...DEFAULT_BODY_PROPORTIONS }));
  const [facialControls, setFacialControls] = useState<FacialControls>(() => ({ ...DEFAULT_FACIAL_CONTROLS }));
  const [handControls, setHandControls] = useState<HandControls>(() => ({
    ...DEFAULT_HAND_CONTROLS,
    leftDigits: [...DEFAULT_HAND_CONTROLS.leftDigits],
    rightDigits: [...DEFAULT_HAND_CONTROLS.rightDigits],
  }));
  const [rigStats, setRigStats] = useState<RigStats>({
    boneCount: 55,
    fingerBoneCount: 30,
    draggableJointCount: POSEABLE_JOINT_IDS.length,
  });

  const [identityReport, setIdentityReport] = useState<IdentityReport | null>(null);
  const [identityBusy, setIdentityBusy] = useState(false);
  const [refCropUrl, setRefCropUrl] = useState<string | null>(null);
  const [liveCropUrl, setLiveCropUrl] = useState<string | null>(null);

  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    fps: 0,
    frameMs: 0,
    drawCalls: 0,
    triangles: 0,
    chatLatencyMs: null,
    ttsLatencyMs: null,
    transcribeLatencyMs: null,
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory('real'));
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => loadVoiceSettings('real'));
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mouthLevel, setMouthLevel] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [memories, setMemories] = useState<MemoryFact[]>(() => loadMemories('real'));
  const [checkpoints, setCheckpoints] = useState<CharacterCheckpoint[]>(() => loadCheckpoints());

  const micHandleRef = useRef<MicRecordingHandle | null>(null);

  const [poseEditMode, setPoseEditMode] = useState(false);
  const [manualJoints, setManualJoints] = useState<JointPoseMap>({});
  const [bodyTransform, setBodyTransform] = useState<BodyTransform>(NEUTRAL_BODY_TRANSFORM);
  const [walkActive, setWalkActive] = useState(false);
  const [activeJoint, setActiveJoint] = useState<PoseableJointId | null>(null);
  const [savedPoses, setSavedPoses] = useState<SavedPose[]>(() => loadSavedPoses());
  const [poseNameInput, setPoseNameInput] = useState('');
  const [activePresetId, setActivePresetId] = useState<string>('preset-neutral');

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [customModel, setCustomModel] = useState<CustomModelInfo | null>(null);
  const [customModelError, setCustomModelError] = useState<string | null>(null);
  const [activeCustomAnim, setActiveCustomAnim] = useState<string>('');
  const [isGlbDragging, setIsGlbDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savedBeforeFaceRef = useRef<{
    autonomous: boolean;
    walkActive: boolean;
    dockOpen: boolean;
  } | null>(null);

  const handleCustomModelLoaded = useCallback((info: CustomModelInfo) => {
    setCustomModelError(null);
    setCustomModel(info);
    if (info.animations.length > 0) {
      setActiveCustomAnim(info.animations[0]);
    }
  }, []);

  const handleCustomModelError = useCallback((message: string) => {
    setCustomModelError(message);
  }, []);

  const handleGlbFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCustomModelError(null);
      await worldRef.current?.loadGlbFile(file);
      e.target.value = '';
    }
  };

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const { rawImageData } = extractFirstPortraitData(img);
        const keyed = processPortraitPixels(
          rawImageData,
          {
            enabled: true,
            sensitivity: 0.34,
            feather: 0.14,
            despill: 0.86,
            edgeTrim: 0.45,
            matteTolerance: 36,
            matteEdgeSoftness: 10,
            shadowCutoff: 0.55,
          },
          {
            contrast: 1.04,
            violetBoost: 0.32,
            monochromeNoir: false,
            rimGlow: 0.4,
          }
        );
        const c = document.createElement('canvas');
        c.width = 160;
        c.height = 160;
        const temp = document.createElement('canvas');
        temp.width = keyed.width;
        temp.height = keyed.height;
        const tctx = temp.getContext('2d');
        const ctx = c.getContext('2d');
        if (tctx && ctx) {
          tctx.putImageData(keyed, 0, 0);
          ctx.drawImage(temp, 160, 80, 490, 490, 0, 0, 160, 160);
          setAvatarUrl(c.toDataURL('image/png'));
        }
      } catch {
        // graceful fallback
      }
    };
    img.src = SOURCE_SHEET_URL;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLoaded = useCallback((isReady: boolean, err?: string) => {
    setReady(isReady);
    if (err) setLoadError(err);
  }, []);

  const handleSnapshot = useCallback((next: WorldSnapshot) => {
    setSnapshot(next);
  }, []);

  const handleMetrics = useCallback(
    (m: Omit<PerformanceMetrics, 'chatLatencyMs' | 'ttsLatencyMs' | 'transcribeLatencyMs'>) => {
      setMetrics((prev) => ({
        ...prev,
        fps: m.fps,
        frameMs: m.frameMs,
        drawCalls: m.drawCalls,
        triangles: m.triangles,
      }));
    },
    []
  );

  // Switch stored chat/memory/voice state cleanly when persona changes
  useEffect(() => {
    voiceEngine.stop();
    setIsSpeaking(false);
    setMouthLevel(0);
    worldRef.current?.setMouthOpen(0);
    setMessages(loadChatHistory(persona));
    setMemories(loadMemories(persona));
    setVoiceSettings(loadVoiceSettings(persona));
    setChatError(null);
    setIdentityReport(null);
  }, [persona]);

  useEffect(() => {
    return () => {
      voiceEngine.stop();
      micHandleRef.current?.cancel();
    };
  }, []);

  const verifyIdentityNow = useCallback(async (targetPersona: PersonaId) => {
    setIdentityBusy(true);
    try {
      const refCanvas = await extractReferenceFaceCrop(targetPersona);
      setRefCropUrl(refCanvas.toDataURL('image/png'));
      const liveCanvas = worldRef.current?.captureFaceCropCanvas();
      if (!liveCanvas) return;
      setLiveCropUrl(liveCanvas.toDataURL('image/png'));
      const report = await evaluateIdentityGate(
        targetPersona,
        liveCanvas,
        customModel ? `Custom GLB: ${customModel.name}` : 'Live WebGL Face Crop'
      );
      setIdentityReport(report);
    } catch {
      // keep previous state cleanly
    } finally {
      setIdentityBusy(false);
    }
  }, [customModel]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      void verifyIdentityNow(persona);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [ready, persona, verifyIdentityNow]);

  const handleVoiceSettingsChange = useCallback(
    (next: VoiceSettings) => {
      setVoiceSettings(next);
      saveVoiceSettings(persona, next);
      if (!next.enabled) {
        voiceEngine.stop();
        setIsSpeaking(false);
        setMouthLevel(0);
        worldRef.current?.setMouthOpen(0);
      }
    },
    [persona]
  );

  const handleStopSpeaking = useCallback(() => {
    voiceEngine.stop();
    setIsSpeaking(false);
    setMouthLevel(0);
    worldRef.current?.setMouthOpen(0);
  }, []);

  const speakWithTts = useCallback(
    async (text: string, settings: VoiceSettings) => {
      try {
        const res = await fetch('/api/voice/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voice: settings.voice,
            style: settings.style,
          }),
        });
        const data = (await res.json()) as { audioBase64?: string; latencyMs?: number; error?: string };
        if (!res.ok || !data.audioBase64) {
          setChatError(data.error || `Voice synthesis failed (HTTP ${res.status}).`);
          return;
        }
        if (typeof data.latencyMs === 'number') {
          setMetrics((prev) => ({ ...prev, ttsLatencyMs: data.latencyMs ?? null }));
        }
        await voiceEngine.playWavBase64(data.audioBase64, settings.rate, {
          onStart: () => setIsSpeaking(true),
          onMouthLevel: (lvl) => {
            setMouthLevel(lvl);
            worldRef.current?.setMouthOpen(lvl);
          },
          onEnd: () => {
            setIsSpeaking(false);
            setMouthLevel(0);
            worldRef.current?.setMouthOpen(0);
          },
          onError: (msg) => {
            setIsSpeaking(false);
            setMouthLevel(0);
            worldRef.current?.setMouthOpen(0);
            setChatError(msg);
          },
        });
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to reach TTS server.');
      }
    },
    []
  );

  const handleSendMessage = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || chatBusy) return;
      setChatError(null);
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: clean,
        timestamp: Date.now(),
      };
      const nextHistory = [...messages, userMsg].slice(-50);
      setMessages(nextHistory);
      saveChatHistory(persona, nextHistory);
      setChatBusy(true);

      try {
        const res = await fetch('/api/mind/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            persona,
            message: clean,
            history: nextHistory.slice(-12).map((m) => ({ role: m.role, text: m.text })),
            memories: memories.map((f) => f.text),
            context: {
              location: snapshot.locationName,
              pose,
              weather,
              timeOfDay,
            },
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          mood?: string;
          thought?: string;
          memoryUpdates?: string[];
          latencyMs?: number;
          error?: string;
        };
        if (!res.ok || !data.reply) {
          setChatError(data.error || `Chat request failed (HTTP ${res.status}).`);
          return;
        }
        if (typeof data.latencyMs === 'number') {
          setMetrics((prev) => ({ ...prev, chatLatencyMs: data.latencyMs ?? null }));
        }
        const replyMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          mood: data.mood,
          timestamp: Date.now(),
          latencyMs: data.latencyMs,
        };
        const updatedMsgs = [...nextHistory, replyMsg].slice(-50);
        setMessages(updatedMsgs);
        saveChatHistory(persona, updatedMsgs);

        if (Array.isArray(data.memoryUpdates) && data.memoryUpdates.length > 0) {
          const existing = new Set(memories.map((m) => m.text.toLowerCase()));
          const additions: MemoryFact[] = data.memoryUpdates
            .filter((t) => typeof t === 'string' && t.trim() && !existing.has(t.trim().toLowerCase()))
            .map((t, idx) => ({
              id: `mem-${Date.now()}-${idx}`,
              text: t.trim(),
              createdAt: Date.now(),
              source: 'auto',
            }));
          if (additions.length > 0) {
            const nextMems = [...additions, ...memories].slice(0, 60);
            setMemories(nextMems);
            saveMemories(persona, nextMems);
          }
        }

        if (voiceSettings.enabled) {
          void speakWithTts(data.reply, voiceSettings);
        }
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to reach chat server.');
      } finally {
        setChatBusy(false);
      }
    },
    [chatBusy, memories, messages, persona, pose, snapshot.locationName, speakWithTts, timeOfDay, voiceSettings, weather]
  );

  const handleToggleRecord = useCallback(async () => {
    setChatError(null);
    if (isRecording && micHandleRef.current) {
      setIsRecording(false);
      setIsTranscribing(true);
      try {
        const { audioBase64, mimeType } = await micHandleRef.current.stop();
        micHandleRef.current = null;
        const res = await fetch('/api/voice/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audioBase64, mimeType }),
        });
        const data = (await res.json()) as { text?: string; latencyMs?: number; error?: string };
        if (!res.ok) {
          setChatError(data.error || `Transcription failed (HTTP ${res.status}).`);
          return;
        }
        if (typeof data.latencyMs === 'number') {
          setMetrics((prev) => ({ ...prev, transcribeLatencyMs: data.latencyMs ?? null }));
        }
        if (data.text && data.text.trim()) {
          void handleSendMessage(data.text.trim());
        } else {
          setChatError('No speech detected in recording.');
        }
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to transcribe audio.');
      } finally {
        setIsTranscribing(false);
      }
      return;
    }

    try {
      const handle = await startMicRecording();
      micHandleRef.current = handle;
      setIsRecording(true);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Microphone permission denied.');
    }
  }, [handleSendMessage, isRecording]);

  const handleAddMemory = useCallback(
    (text: string) => {
      const fact: MemoryFact = {
        id: `mem-${Date.now()}`,
        text: text.trim(),
        createdAt: Date.now(),
        source: 'user',
      };
      const next = [fact, ...memories].slice(0, 60);
      setMemories(next);
      saveMemories(persona, next);
    },
    [memories, persona]
  );

  const handleDeleteMemory = useCallback(
    (id: string) => {
      const next = memories.filter((m) => m.id !== id);
      setMemories(next);
      saveMemories(persona, next);
    },
    [memories, persona]
  );

  const handleClearMemories = useCallback(() => {
    setMemories([]);
    saveMemories(persona, []);
  }, [persona]);

  const handleClearChat = useCallback(() => {
    setMessages([]);
    saveChatHistory(persona, []);
  }, [persona]);

  const buildCurrentCheckpoint = useCallback(
    (name: string): CharacterCheckpoint => ({
      id: `cp-${Date.now()}`,
      name,
      createdAt: Date.now(),
      persona,
      outfit: { ...outfit },
      pose,
      expression,
      timeOfDay,
      weather,
      realismQuality,
      manualJoints: cloneJointMap(manualJoints),
      bodyTransform: { ...bodyTransform },
      proportions: { ...proportions },
      facialControls: { ...facialControls },
      handControls: {
        ...handControls,
        leftDigits: [...handControls.leftDigits],
        rightDigits: [...handControls.rightDigits],
      },
      voiceSettings: { ...voiceSettings },
      identityScore: identityReport?.overallScore ?? null,
      memories: [...memories],
      chatCount: messages.length,
    }),
    [bodyTransform, expression, facialControls, handControls, identityReport?.overallScore, manualJoints, memories, messages.length, outfit, persona, pose, proportions, realismQuality, timeOfDay, voiceSettings, weather]
  );

  const handleSaveCheckpoint = useCallback(
    (name: string) => {
      const cp = buildCurrentCheckpoint(name);
      const next = [cp, ...checkpoints].slice(0, 24);
      setCheckpoints(next);
      saveCheckpoints(next);
    },
    [buildCurrentCheckpoint, checkpoints]
  );

  const handleRestoreCheckpoint = useCallback((cp: CharacterCheckpoint) => {
    setPersona(cp.persona);
    setOutfit({ ...cp.outfit });
    setPose(cp.pose);
    setExpression(cp.expression || 'auto');
    setTimeOfDay(cp.timeOfDay);
    setWeather(cp.weather);
    setRealismQuality(cp.realismQuality);
    setManualJoints(cloneJointMap(cp.manualJoints));
    setBodyTransform({ ...cp.bodyTransform });
    setProportions(cp.proportions ? { ...cp.proportions } : { ...DEFAULT_BODY_PROPORTIONS });
    setFacialControls(cp.facialControls ? { ...cp.facialControls } : { ...DEFAULT_FACIAL_CONTROLS });
    setHandControls(
      cp.handControls
        ? {
            ...cp.handControls,
            leftDigits: [...cp.handControls.leftDigits],
            rightDigits: [...cp.handControls.rightDigits],
          }
        : {
            ...DEFAULT_HAND_CONTROLS,
            leftDigits: [...DEFAULT_HAND_CONTROLS.leftDigits],
            rightDigits: [...DEFAULT_HAND_CONTROLS.rightDigits],
          }
    );
    setVoiceSettings({ ...cp.voiceSettings });
    saveVoiceSettings(cp.persona, cp.voiceSettings);
    setMemories([...cp.memories]);
    saveMemories(cp.persona, cp.memories);
  }, []);

  const handleDeleteCheckpoint = useCallback(
    (id: string) => {
      const next = checkpoints.filter((c) => c.id !== id);
      setCheckpoints(next);
      saveCheckpoints(next);
    },
    [checkpoints]
  );

  const handleExportGlb = useCallback(async () => {
    await worldRef.current?.exportGlb(`${persona}-gate4.glb`);
  }, [persona]);

  const handleExportPng = useCallback(() => {
    const url = worldRef.current?.captureSnapshotPng();
    if (url) downloadDataUrl(url, `${persona}-portrait.png`);
  }, [persona]);

  const handleExportJson = useCallback(() => {
    const cp = buildCurrentCheckpoint(`${PERSONA_PROFILES[persona].label} Snapshot`);
    downloadJson(cp, `${persona}-checkpoint.json`);
  }, [buildCurrentCheckpoint, persona]);

  const handleImportJson = useCallback(
    async (file: File) => {
      const cp = await readCheckpointJsonFile(file);
      handleRestoreCheckpoint(cp);
      const next = [cp, ...checkpoints].slice(0, 24);
      setCheckpoints(next);
      saveCheckpoints(next);
    },
    [checkpoints, handleRestoreCheckpoint]
  );

  const handleSelectFocus = (region: CameraFocusId) => {
    if (region === 'face') {
      if (!savedBeforeFaceRef.current) {
        savedBeforeFaceRef.current = { autonomous, walkActive, dockOpen };
      }
      setAutonomous(false);
      setWalkActive(false);
      setDockOpen(false);
    } else if (savedBeforeFaceRef.current) {
      const prev = savedBeforeFaceRef.current;
      savedBeforeFaceRef.current = null;
      setAutonomous(prev.autonomous);
      setWalkActive(prev.walkActive);
      setDockOpen(prev.dockOpen);
    }
    setBodyFocus(region);
    worldRef.current?.focusBodyRegion(region);
  };

  const handleJointPoseChange = useCallback((next: JointPoseMap) => {
    setManualJoints(next);
    setActivePresetId('');
  }, []);

  const handleActiveJointChange = useCallback((id: PoseableJointId | null) => {
    setActiveJoint(id);
  }, []);

  const handleBodyTransformChange = useCallback((next: BodyTransform) => {
    setBodyTransform(next);
  }, []);

  const applySavedOrPresetPose = (item: SavedPose) => {
    setManualJoints(cloneJointMap(item.joints));
    setBodyTransform({ ...item.bodyTransform });
    setActivePresetId(item.id);
    setWalkActive(false);
    if (item.id !== 'preset-neutral') {
      setPose('relaxed');
      setMirrorMode(false);
      if (!poseEditMode) {
        setAutonomous(false);
      }
    }
  };

  const handleSaveCurrentPose = (customName?: string) => {
    const trimmed = (customName ?? poseNameInput).trim();
    const label = trimmed || `Pose ${savedPoses.length + 1}`;
    const entry: SavedPose = {
      id: `saved-${Date.now()}`,
      name: label,
      joints: cloneJointMap(manualJoints),
      bodyTransform: { ...bodyTransform },
    };
    const next = [entry, ...savedPoses].slice(0, 24);
    setSavedPoses(next);
    persistSavedPoses(next);
    setActivePresetId(entry.id);
    if (customName === undefined) {
      setPoseNameInput('');
    }
  };

  const handleDeleteSavedPose = (id: string) => {
    const next = savedPoses.filter((p) => p.id !== id);
    setSavedPoses(next);
    persistSavedPoses(next);
    if (activePresetId === id) setActivePresetId('');
  };

  const handleResetPoseAndAngles = () => {
    setManualJoints({});
    setBodyTransform({ ...NEUTRAL_BODY_TRANSFORM });
    setActivePresetId('preset-neutral');
  };

  const toggleWearable = (key: 'choker' | 'jacket' | 'skirt' | 'boots' | 'pomPoms') => {
    setOutfit((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleLayer = (key: 'muscle' | 'skeleton' | 'energy') => {
    setAnatomyLayers((prev) => {
      const nextVal = !prev[key];
      // When revealing an anatomy layer under skin while skin is 100% opaque, gently dip skin opacity so it's immediately visible
      const nextSkin = nextVal && prev.skinOpacity > 0.92 ? 0.56 : prev.skinOpacity;
      return { ...prev, [key]: nextVal, skinOpacity: nextSkin };
    });
  };

  const hasAnyLayer =
    outfit.choker || outfit.jacket || outfit.skirt || outfit.boots || outfit.pomPoms;
  const hasResettableOutfit = hasAnyLayer || outfit.swimsuit !== 'none';

  const handleSelectPersona = (nextPersona: PersonaId) => {
    if (nextPersona === persona) return;
    setPersona(nextPersona);
    if (nextPersona === 'real' && (timeOfDay === 'dusk' || timeOfDay === 'midnight')) {
      setTimeOfDay('studio');
      if (weather === 'fireflies') setWeather('clear');
    } else if (nextPersona === 'azazel' && timeOfDay === 'studio') {
      setTimeOfDay('dusk');
      if (weather === 'clear') setWeather('fireflies');
    }
  };

  const activeProfile = PERSONA_PROFILES[persona];
  const activePortraitSrc = persona === 'real' ? REAL_WOMAN_PORTRAIT_URL : avatarUrl;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#120F21] text-[#F4F2F8] select-none">
      <SanctuaryWorld
        ref={worldRef}
        persona={persona}
        realismQuality={realismQuality}
        weather={weather}
        timeOfDay={timeOfDay}
        cameraMode={cameraMode}
        outfit={outfit}
        pose={pose}
        expression={expression}
        anatomyLayers={anatomyLayers}
        autonomous={autonomous}
        mirrorMode={mirrorMode}
        soundEnabled={soundEnabled}
        poseEditMode={poseEditMode}
        manualJoints={manualJoints}
        bodyTransform={bodyTransform}
        proportions={proportions}
        facialControls={facialControls}
        handControls={handControls}
        walkActive={walkActive}
        onJointPoseChange={handleJointPoseChange}
        onActiveJointChange={handleActiveJointChange}
        onBodyTransformChange={handleBodyTransformChange}
        onSnapshot={handleSnapshot}
        onMetrics={handleMetrics}
        onRigStats={setRigStats}
        onLoaded={handleLoaded}
        onCustomModelLoaded={handleCustomModelLoaded}
        onCustomModelError={handleCustomModelError}
        onGlbDragActive={setIsGlbDragging}
      />

      {customModelError && (
        <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 flex items-center gap-2 rounded-lg border border-red-400/50 bg-[#1B1120]/95 px-3 py-1.5 text-xs text-red-100 shadow-lg">
          <span>{customModelError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setCustomModelError(null)}
            className="rounded p-0.5 text-red-200 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {isGlbDragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#0E0B18]/80 backdrop-blur-xs border-2 border-dashed border-purple-400">
          <div className="max-w-md rounded-2xl border border-white/20 bg-[#161224] p-8 text-center space-y-3 shadow-2xl">
            <Upload className="mx-auto h-12 w-12 text-purple-300 animate-bounce" />
            <h2 className="font-display text-2xl font-semibold text-white">Drop .GLB / .GLTF Character</h2>
            <p className="text-xs text-zinc-300">
              Instantly loads any 3D humanoid model (ReadyPlayerMe, Mixamo, VRoid, Metahuman GLB) with studio lighting, mirror reflection &amp; orbit controls.
            </p>
          </div>
        </div>
      )}

      {!ready && !loadError && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#0E0B18]">
          <div className="text-center space-y-2">
            <p className="font-display text-3xl font-semibold tracking-tight text-white">
              {activeProfile.name}
            </p>
            <p className="text-xs text-zinc-400">
              Building continuous skinned mesh, DSLR facial projection &amp; {rigStats.boneCount}-bone rig…
            </p>
          </div>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0E0B18] p-6">
          <div className="max-w-sm rounded-xl border border-white/15 bg-[#161224] p-6 text-center space-y-2">
            <p className="text-sm font-medium text-white">Unable to open sanctuary</p>
            <p className="text-xs text-zinc-400">{loadError}</p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Presence Identity & Persistent AI Disclosure */}
      <div className="pointer-events-none fixed top-4 left-4 z-20 flex flex-col items-start gap-1.5 max-w-[460px]">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-purple-300/35 bg-[#1E1630]">
            {activePortraitSrc ? (
              <img
                src={activePortraitSrc}
                alt={`${activeProfile.name} portrait`}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="h-full w-full bg-[#241B3A]" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-display text-2xl font-semibold leading-none tracking-tight text-[#F4F2F8] drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
                {customModel ? customModel.name : activeProfile.name}
              </h1>
              <span className="text-xs text-purple-200/90 truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
                {customModel ? `GLB Humanoid (${customModel.meshCount} meshes)` : snapshot.locationName}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-200/95 font-mono tabular-nums drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
              <span className="font-sans text-zinc-100">{snapshot.activityLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{snapshot.breathPhase > 0.5 ? 'Inhale' : 'Exhale'}</span>
              <span aria-hidden="true">·</span>
              <span>Warmth {snapshot.warmthLevel}%</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded border border-white/18 bg-[#0E0B18]/80 px-2 py-0.5 text-[10px] font-medium tracking-wide text-zinc-100 shadow-sm backdrop-blur-xs">
            AI-generated fictional character — not a real person
          </div>
          <button
            type="button"
            onClick={() => {
              setStudioTab('identity');
              setStudioOpen(true);
            }}
            title="Open Identity Gate & Studio metrics"
            className={`pointer-events-auto inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-mono font-medium tabular-nums shadow-sm backdrop-blur-xs transition-colors cursor-pointer ${
              identityReport?.status === 'PASS'
                ? 'border-emerald-400/50 bg-emerald-950/75 text-emerald-100'
                : identityReport?.status === 'WARN'
                ? 'border-amber-400/50 bg-amber-950/75 text-amber-100'
                : identityReport?.status === 'REJECT'
                ? 'border-rose-400/50 bg-rose-950/75 text-rose-100'
                : 'border-white/20 bg-[#0E0B18]/80 text-zinc-200 hover:text-white'
            }`}
          >
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            <span>
              {identityReport
                ? `ID ${identityReport.overallScore.toFixed(1)}% ${identityReport.status}`
                : identityBusy
                ? 'ID checking…'
                : 'ID Gate'}
            </span>
          </button>
          <div
            title="Live WebGL render speed and frame time"
            className="inline-flex items-center rounded border border-white/16 bg-[#0E0B18]/80 px-1.5 py-0.5 text-[10px] font-mono font-medium tabular-nums text-zinc-200 shadow-sm backdrop-blur-xs"
          >
            {metrics.fps > 0 ? `${metrics.fps} FPS · ${metrics.frameMs}ms` : 'FPS …'}
          </div>
        </div>
      </div>

      {/* Quiet Top-Right Sensory Caption */}
      <div className="pointer-events-none fixed top-5 right-5 z-20 hidden md:block max-w-xs text-right">
        <p className="text-xs leading-relaxed text-zinc-200/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
          {snapshot.sensation}
        </p>
        <p className="mt-1 font-display text-sm italic text-purple-200/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
          “{snapshot.thought}”
        </p>
      </div>

      {/* Contextual Drag-Joints Hint (only visible while Drag Joints is active) */}
      {poseEditMode && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-purple-400/50 bg-[#0E0B18]/92 px-3 py-1 text-[11px] font-medium text-purple-100 whitespace-nowrap">
          {activeJoint
            ? `Dragging / Hovering: ${JOINT_LABELS[activeJoint]} · Drag to bend · Shift+Drag to twist`
            : 'Pose Edit On · Drag any amethyst joint orb · Shift+Drag to twist · Drag background to orbit 360°'}
        </div>
      )}

      {/* Touch D-Pad for Mobile */}
      <div className="fixed bottom-32 left-4 z-20 grid grid-cols-3 gap-1 md:hidden">
        <div />
        <button
          type="button"
          aria-label="Move forward"
          onPointerDown={() => worldRef.current?.setTouchMove(0, -1)}
          onPointerUp={() => worldRef.current?.setTouchMove(0, 0)}
          onPointerCancel={() => worldRef.current?.setTouchMove(0, 0)}
          className="h-10 w-10 rounded-lg border border-white/20 bg-[#0E0B18]/85 text-xs text-white"
        >
          ▲
        </button>
        <div />
        <button
          type="button"
          aria-label="Move left"
          onPointerDown={() => worldRef.current?.setTouchMove(-1, 0)}
          onPointerUp={() => worldRef.current?.setTouchMove(0, 0)}
          onPointerCancel={() => worldRef.current?.setTouchMove(0, 0)}
          className="h-10 w-10 rounded-lg border border-white/20 bg-[#0E0B18]/85 text-xs text-white"
        >
          ◀
        </button>
        <button
          type="button"
          aria-label="Move back"
          onPointerDown={() => worldRef.current?.setTouchMove(0, 1)}
          onPointerUp={() => worldRef.current?.setTouchMove(0, 0)}
          onPointerCancel={() => worldRef.current?.setTouchMove(0, 0)}
          className="h-10 w-10 rounded-lg border border-white/20 bg-[#0E0B18]/85 text-xs text-white"
        >
          ▼
        </button>
        <button
          type="button"
          aria-label="Move right"
          onPointerDown={() => worldRef.current?.setTouchMove(1, 0)}
          onPointerUp={() => worldRef.current?.setTouchMove(0, 0)}
          onPointerCancel={() => worldRef.current?.setTouchMove(0, 0)}
          className="h-10 w-10 rounded-lg border border-white/20 bg-[#0E0B18]/85 text-xs text-white"
        >
          ▶
        </button>
      </div>

      {/* Unified Collapsible Live Emulation Console (No Siloed Tabs) */}
      <div className="fixed bottom-3 left-1/2 z-20 -translate-x-1/2 flex flex-col items-center w-[min(1120px,96vw)]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/15 bg-[#0E0B18]/92 px-3 py-1 text-[11px] font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hide Console (H)</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show Console (H)</span>
            </>
          )}
        </button>

        {dockOpen && (
          <div className="w-full rounded-xl border border-white/15 bg-[#0E0B18]/94 px-3 py-2 shadow-2xl space-y-2">
            {/* Row 1: Persona Switch, Autonomous Life, Mirror Mode, Movement & Pose Edit, Framing & Zoom */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-0.5 rounded-lg bg-[#171226] p-0.5 border border-white/10">
                  {(['real', 'azazel'] as PersonaId[]).map((pid) => {
                    const active = !customModel && persona === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (customModel) {
                            worldRef.current?.clearCustomModel();
                            setCustomModel(null);
                          }
                          handleSelectPersona(pid);
                        }}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-purple-600/80 text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {PERSONA_PROFILES[pid].label}
                      </button>
                    );
                  })}
                  {customModel && (
                    <div className="inline-flex items-center gap-1 rounded-md bg-emerald-600/85 px-2 py-1 text-[11px] font-medium text-white shadow-xs">
                      <span className="truncate max-w-[100px]" title={customModel.name}>
                        GLB: {customModel.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          worldRef.current?.clearCustomModel();
                          setCustomModel(null);
                        }}
                        className="ml-0.5 rounded text-white/80 hover:text-white cursor-pointer"
                        title="Unload GLB (return to procedural model)"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Import external 3D humanoid character (.glb or .gltf from Mixamo, ReadyPlayerMe, VRoid, Metahuman)"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/50 bg-purple-500/20 px-2.5 py-1 text-[11px] font-medium text-purple-100 hover:bg-purple-500/35 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import GLB</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".glb,.gltf"
                  className="hidden"
                  onChange={handleGlbFileInput}
                />

                {customModel && customModel.animations.length > 0 && (
                  <div className="flex items-center gap-1 bg-[#171226] border border-white/10 rounded-lg px-2 py-0.5">
                    <span className="text-[10px] text-zinc-400">Clip:</span>
                    <select
                      value={activeCustomAnim}
                      onChange={(e) => {
                        setActiveCustomAnim(e.target.value);
                        worldRef.current?.playCustomAnimation(e.target.value);
                      }}
                      className="bg-transparent text-[11px] text-purple-100 outline-none cursor-pointer"
                    >
                      {customModel.animations.map((anim, idx) => (
                        <option key={`${anim}-${idx}`} value={anim} className="bg-[#161224] text-white">
                          {anim}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  aria-pressed={autonomous}
                  onClick={() => setAutonomous((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    autonomous
                      ? 'border-purple-400/70 bg-purple-500/25 text-purple-100'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{autonomous ? 'Auto Roam On' : 'Auto Roam Off'}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={mirrorMode}
                  onClick={() => {
                    const next = !mirrorMode;
                    setMirrorMode(next);
                    if (next) setPose('mirror');
                    else if (pose === 'mirror') setPose('relaxed');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    mirrorMode
                      ? 'border-purple-400/70 bg-purple-500/25 text-purple-100'
                      : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mirror Mode</span>
                </button>

                <button
                  type="button"
                  aria-pressed={poseEditMode}
                  onClick={() => {
                    const next = !poseEditMode;
                    setPoseEditMode(next);
                    if (next) {
                      setWalkActive(false);
                      setAutonomous(false);
                      setPosePanelOpen(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    poseEditMode
                      ? 'border-purple-400/80 bg-purple-600/35 text-white'
                      : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <Move3d className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Drag Joints</span>
                </button>

                <button
                  type="button"
                  aria-pressed={posePanelOpen}
                  onClick={() => setPosePanelOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    posePanelOpen
                      ? 'border-purple-400/60 bg-purple-500/22 text-purple-100'
                      : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                  <span>Pose &amp; Angles</span>
                </button>

                <span className="hidden sm:inline h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />

                <button
                  type="button"
                  aria-pressed={walkActive}
                  onClick={() => {
                    const next = !walkActive;
                    setWalkActive(next);
                    if (next) {
                      setPoseEditMode(false);
                      if (pose === 'dance' || pose === 'cheer' || pose === 'mirror') {
                        setPose('relaxed');
                        setMirrorMode(false);
                      }
                      if (activePresetId !== 'preset-neutral') {
                        setManualJoints({});
                        setBodyTransform({ ...NEUTRAL_BODY_TRANSFORM });
                        setActivePresetId('preset-neutral');
                      }
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    walkActive
                      ? 'border-purple-400/60 bg-purple-500/22 text-purple-100'
                      : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:text-white'
                  }`}
                >
                  <Footprints className="h-3 w-3" aria-hidden="true" />
                  <span>Walk</span>
                </button>
                <button
                  type="button"
                  title="Turn left (Q)"
                  aria-label="Turn left"
                  onClick={() => worldRef.current?.turnBy(30)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title="Turn right (E)"
                  aria-label="Turn right"
                  onClick={() => worldRef.current?.turnBy(-30)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title="Jump (Space)"
                  onClick={() => worldRef.current?.jump()}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                  <span>Jump</span>
                </button>

                <span className="hidden xl:inline h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />

                {POSE_OPTIONS.map((p) => {
                  const active = pose === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      title={p.note}
                      aria-pressed={active}
                      onClick={() => {
                        setPose(p.id);
                        if (p.id === 'mirror') {
                          setMirrorMode(true);
                        } else if (mirrorMode) {
                          setMirrorMode(false);
                        }
                        if (p.id === 'dance' || p.id === 'cheer' || p.id === 'stride' || p.id === 'relaxed') {
                          setPoseEditMode(false);
                        }
                        if (p.id === 'dance' || p.id === 'cheer') {
                          setWalkActive(false);
                          if (activePresetId !== 'preset-neutral') {
                            setManualJoints({});
                            setBodyTransform({ ...NEUTRAL_BODY_TRANSFORM });
                            setActivePresetId('preset-neutral');
                          }
                        }
                      }}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-purple-400/60 bg-purple-500/20 text-purple-100'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <div
                  className="flex items-center gap-0.5 rounded-lg bg-[#171226] p-0.5 border border-white/8"
                  title="Realism quality: Photo enables multi-scale pores, flyaway strands, background DOF blur and fine grain"
                >
                  <span className="px-1.5 text-[10px] text-zinc-400 whitespace-nowrap">Realism</span>
                  {(
                    [
                      ['photo', 'Photo'],
                      ['balanced', 'Lite'],
                    ] as Array<[RealismQuality, string]>
                  ).map(([qid, label]) => (
                    <button
                      key={qid}
                      type="button"
                      aria-pressed={realismQuality === qid}
                      onClick={() => setRealismQuality(qid)}
                      className={`rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        realismQuality === qid
                          ? 'bg-purple-600/80 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-0.5 rounded-lg bg-[#171226] p-0.5 border border-white/8">
                  {(
                    [
                      ['full', 'Body'],
                      ['tattoo', 'Torso'],
                      ['face', 'Face'],
                    ] as Array<[CameraFocusId, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectFocus(id)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        bodyFocus === id
                          ? 'bg-purple-600/80 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  aria-label="Zoom in closer"
                  onClick={() => worldRef.current?.zoomBy(0.76)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => worldRef.current?.zoomBy(1.3)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  aria-pressed={soundEnabled}
                  aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                    soundEnabled
                      ? 'border-purple-400/60 bg-purple-500/20 text-purple-100'
                      : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:text-white'
                  }`}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSheetsOpen(true)}
                  aria-label="Open reference sheets"
                  title="Reference Sheets"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleExportPng}
                  aria-label="Export PNG portrait snapshot"
                  title="Export PNG Snapshot"
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2 text-[11px] font-medium text-zinc-100 hover:bg-white/[0.12] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  aria-pressed={studioOpen && studioTab === 'kernel'}
                  onClick={() => {
                    if (studioOpen && studioTab === 'kernel') {
                      setStudioOpen(false);
                    } else {
                      setStudioTab('kernel');
                      setStudioOpen(true);
                    }
                  }}
                  title="Universal Human Avatar Kernel: Proportions, Facial Controls, Fingers, Anatomy & 360°"
                  className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    studioOpen && studioTab === 'kernel'
                      ? 'border-purple-400/70 bg-purple-600/35 text-white'
                      : 'border-white/15 bg-white/[0.05] text-zinc-100 hover:bg-white/[0.12]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kernel</span>
                </button>
                <button
                  type="button"
                  aria-pressed={studioOpen && studioTab !== 'kernel'}
                  onClick={() => {
                    if (studioOpen && studioTab !== 'kernel') {
                      setStudioOpen(false);
                    } else {
                      if (studioTab === 'kernel') setStudioTab('mind');
                      setStudioOpen(true);
                    }
                  }}
                  title="Identity Gate, Voice/Mind, Memory, Checkpoints, Export & FPS"
                  className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    studioOpen && studioTab !== 'kernel'
                      ? 'border-purple-400/70 bg-purple-600/35 text-white'
                      : 'border-white/15 bg-white/[0.05] text-zinc-100 hover:bg-white/[0.12]'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Studio</span>
                </button>
              </div>
            </div>

            {/* Expression Blending Strip */}
            <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/8">
              <span className="text-[11px] text-zinc-400 mr-1 whitespace-nowrap">Expression</span>
              {(
                [
                  ['auto', 'Auto'],
                  ['neutral', 'Neutral'],
                  ['warm', 'Warm'],
                  ['calm', 'Calm'],
                  ['curious', 'Curious'],
                  ['focused', 'Focused'],
                ] as Array<[ExpressionId, string]>
              ).map(([eid, label]) => {
                const active = expression === eid;
                return (
                  <button
                    key={eid}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setExpression(eid)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-purple-400/60 bg-purple-500/22 text-purple-100'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Expandable Pose & Angles Row (inside unified console, no siloed tabs) */}
            {posePanelOpen && (
              <div className="pt-1.5 border-t border-white/10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Whole-body Rotate / Tilt / Roll */}
                  <div className="flex flex-wrap items-center gap-3">
                    {(
                      [
                        ['yaw', 'Yaw', -180, 180],
                        ['pitch', 'Tilt', -180, 180],
                        ['roll', 'Roll', -180, 180],
                      ] as Array<[keyof BodyTransform, string, number, number]>
                    ).map(([key, label, minV, maxV]) => (
                      <label
                        key={key}
                        className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 whitespace-nowrap"
                      >
                        <span className="text-zinc-400">{label}</span>
                        <input
                          type="range"
                          min={minV}
                          max={maxV}
                          step={1}
                          value={bodyTransform[key]}
                          onChange={(e) =>
                            setBodyTransform((prev) => ({
                              ...prev,
                              [key]: parseInt(e.target.value, 10),
                            }))
                          }
                          className="studio-slider w-20"
                          aria-label={`Whole body ${label}`}
                        />
                        <span className="font-mono tabular-nums text-[10px] text-purple-200 w-9 text-right">
                          {bodyTransform[key]}°
                        </span>
                      </label>
                    ))}
                    <button
                      type="button"
                      onClick={handleResetPoseAndAngles}
                      className="rounded-md border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.1] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Reset Pose
                    </button>
                  </div>

                  {/* Quick 360° Camera Angle Presets */}
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[11px] text-zinc-400 mr-0.5 whitespace-nowrap">360°</span>
                    {(
                      [
                        ['front', 'Front'],
                        ['left', 'Left'],
                        ['right', 'Right'],
                        ['back', 'Back'],
                        ['top', 'Top'],
                        ['low', 'Low'],
                      ] as Array<[CameraAnglePreset, string]>
                    ).map(([angle, label]) => (
                      <button
                        key={angle}
                        type="button"
                        onClick={() => worldRef.current?.setCameraAngle(angle)}
                        className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-zinc-300 hover:bg-purple-500/20 hover:border-purple-400/50 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Built-in Pose Presets + Save Pose + User Saved Poses */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[11px] text-zinc-400 mr-0.5 whitespace-nowrap">Presets</span>
                    {BUILT_IN_POSE_PRESETS.map((preset) => {
                      const active = activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applySavedOrPresetPose(preset)}
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-purple-400/60 bg-purple-500/25 text-purple-100'
                              : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:text-white'
                          }`}
                        >
                          {preset.name}
                        </button>
                      );
                    })}
                    {savedPoses.map((saved) => {
                      const active = activePresetId === saved.id;
                      return (
                        <span
                          key={saved.id}
                          className={`inline-flex items-center gap-0.5 rounded-md border pl-2 pr-1 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                            active
                              ? 'border-purple-400/70 bg-purple-600/28 text-purple-50'
                              : 'border-purple-300/25 bg-purple-500/10 text-purple-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => applySavedOrPresetPose(saved)}
                            className="cursor-pointer hover:text-white"
                          >
                            {saved.name}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete saved pose ${saved.name}`}
                            onClick={() => handleDeleteSavedPose(saved.id)}
                            className="ml-0.5 rounded p-0.5 text-purple-200/70 hover:bg-white/10 hover:text-white cursor-pointer"
                          >
                            <X className="h-2.5 w-2.5" aria-hidden="true" />
                          </button>
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={poseNameInput}
                      onChange={(e) => setPoseNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveCurrentPose();
                      }}
                      placeholder="Pose name…"
                      aria-label="Name for saved pose"
                      className="w-28 rounded-md border border-white/15 bg-[#171226] px-2 py-0.5 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-purple-400/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCurrentPose()}
                      className="inline-flex items-center gap-1 rounded-md border border-purple-400/50 bg-purple-500/20 px-2 py-0.5 text-[11px] font-medium text-purple-100 hover:bg-purple-500/35 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
                      <span>Save Pose</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Row 2: Skin Translucency & Anatomy Under-Layers + Clothes as Layers */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/8">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 text-[11px] text-zinc-300 whitespace-nowrap">
                  <span className="text-zinc-400">Skin</span>
                  <input
                    type="range"
                    min={0.22}
                    max={1}
                    step={0.02}
                    value={anatomyLayers.skinOpacity}
                    onChange={(e) =>
                      setAnatomyLayers((prev) => ({
                        ...prev,
                        skinOpacity: parseFloat(e.target.value),
                      }))
                    }
                    className="studio-slider w-20"
                    aria-label="Skin opacity to reveal anatomy layers underneath"
                  />
                  <span className="font-mono tabular-nums text-[10px] text-purple-200 w-7 text-right">
                    {Math.round(anatomyLayers.skinOpacity * 100)}%
                  </span>
                </label>

                {(
                  [
                    ['muscle', 'Muscle'],
                    ['skeleton', 'Skeleton'],
                    ['energy', 'Breath'],
                  ] as Array<['muscle' | 'skeleton' | 'energy', string]>
                ).map(([key, label]) => {
                  const on = anatomyLayers[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleLayer(key)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        on
                          ? 'border-purple-400/60 bg-purple-500/22 text-purple-100'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={Boolean(anatomyLayers.showRig)}
                  title={`Show or hide the ${rigStats.boneCount}-bone articulated skeleton rig with ${rigStats.fingerBoneCount} finger bones`}
                  onClick={() =>
                    setAnatomyLayers((prev) => ({
                      ...prev,
                      showRig: !prev.showRig,
                    }))
                  }
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    anatomyLayers.showRig
                      ? 'border-purple-400/60 bg-purple-500/22 text-purple-100'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Rig
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-1 mr-1">
                  {FABRIC_PALETTES.map((pal) => {
                    const active = outfit.fabric === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        title={`Fabric: ${pal.label}`}
                        aria-label={`Set outfit fabric to ${pal.label}`}
                        onClick={() => setOutfit((prev) => ({ ...prev, fabric: pal.id }))}
                        className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                          active
                            ? 'border-purple-300 scale-110 ring-2 ring-purple-400/40'
                            : 'border-white/25 hover:scale-105'
                        }`}
                        style={{ backgroundColor: pal.swatch }}
                      />
                    );
                  })}
                </div>

                {(
                  [
                    ['choker', 'Choker'],
                    ['jacket', 'Jacket'],
                    ['skirt', 'Wrap Skirt'],
                    ['boots', 'Boots'],
                    ['pomPoms', 'Pom-Poms'],
                  ] as Array<['choker' | 'jacket' | 'skirt' | 'boots' | 'pomPoms', string]>
                ).map(([key, label]) => {
                  const worn = outfit[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={worn}
                      onClick={() => toggleWearable(key)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        worn
                          ? 'border-purple-400/60 bg-purple-500/22 text-purple-100'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}

                {hasResettableOutfit && (
                  <button
                    type="button"
                    onClick={() =>
                      setOutfit((prev) => ({
                        ...prev,
                        swimsuit: 'none',
                        choker: false,
                        jacket: false,
                        skirt: false,
                        boots: false,
                        pomPoms: false,
                      }))
                    }
                    className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Base Only
                  </button>
                )}
              </div>
            </div>

            {/* Swimsuits & Cheer Wear Style Selector */}
            <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-white/8">
              <span className="text-[11px] text-zinc-400 mr-1 whitespace-nowrap">Swim</span>
              {SWIMSUIT_OPTIONS.map((opt) => {
                const active = outfit.swimsuit === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.note}
                    aria-pressed={active}
                    onClick={() =>
                      setOutfit((prev) => ({
                        ...prev,
                        swimsuit: opt.id,
                        skirt: opt.id === 'swim-dress' ? false : prev.skirt,
                      }))
                    }
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-purple-400/60 bg-purple-500/22 text-purple-100'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}

              <span className="hidden sm:inline h-3.5 w-px bg-white/10 mx-1" aria-hidden="true" />

              <span className="text-[11px] text-zinc-400 mr-1 whitespace-nowrap">Cheer</span>
              {CHEER_OPTIONS.map((opt) => {
                const active = outfit.swimsuit === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.note}
                    aria-pressed={active}
                    onClick={() =>
                      setOutfit((prev) => ({
                        ...prev,
                        swimsuit: opt.id,
                        skirt: false,
                      }))
                    }
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-purple-400/60 bg-purple-500/22 text-purple-100'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}

              <button
                type="button"
                title="Equip full cheer uniform with pom-poms"
                aria-pressed={outfit.swimsuit === 'cheer-shell-pleat' && outfit.pomPoms}
                onClick={() => {
                  const isCheerKit = outfit.swimsuit === 'cheer-shell-pleat' && outfit.pomPoms;
                  setOutfit((prev) =>
                    isCheerKit
                      ? { ...prev, swimsuit: 'none', pomPoms: false, boots: false }
                      : { ...prev, swimsuit: 'cheer-shell-pleat', skirt: false, pomPoms: true, boots: true }
                  );
                }}
                className={`ml-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  outfit.swimsuit === 'cheer-shell-pleat' && outfit.pomPoms
                    ? 'border-purple-400/70 bg-purple-600/30 text-white'
                    : 'border-white/15 bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1]'
                }`}
              >
                Cheer Kit
              </button>
            </div>

            {/* Row 3: Sanctuary Places, Weather & Purple-Moon Light */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/8">
              <div className="flex flex-wrap items-center gap-1">
                {LANDMARKS.map((lm) => {
                  const Icon = LANDMARK_ICON[lm.id];
                  const isHere = snapshot.activeLandmark === lm.id;
                  return (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => {
                        setMirrorMode(false);
                        worldRef.current?.walkToLandmark(lm.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isHere
                          ? 'border-purple-400/60 bg-purple-500/20 text-purple-100'
                          : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      <span>{lm.name.replace('Night-Bloom ', '')}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setMirrorMode(false);
                    setWalkActive(false);
                    setBodyTransform({ ...NEUTRAL_BODY_TRANSFORM });
                    worldRef.current?.resetPosition();
                  }}
                  aria-label="Recenter character"
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Center</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {WEATHER_OPTIONS.map((w) => {
                  const Icon = WEATHER_ICON[w.id];
                  const active = weather === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWeather(w.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-purple-400/60 bg-purple-500/20 text-purple-100'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      <span>{w.label === 'Mist & Wind' ? 'Wind' : w.label}</span>
                    </button>
                  );
                })}

                <span className="hidden sm:inline h-3.5 w-px bg-white/10 mx-0.5" aria-hidden="true" />

                {(['studio', 'dawn', 'dusk', 'midnight'] as TimeOfDayId[]).map((tod) => (
                  <button
                    key={tod}
                    type="button"
                    onClick={() => setTimeOfDay(tod)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      timeOfDay === tod
                        ? 'border-purple-400/60 bg-purple-500/20 text-purple-100'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {tod === 'dawn' ? 'Dawn' : TIME_CONFIGS[tod].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <ReferenceSheetModal open={sheetsOpen} onClose={() => setSheetsOpen(false)} />

      <StudioDrawer
        open={studioOpen}
        activeTab={studioTab}
        onTabChange={setStudioTab}
        onClose={() => setStudioOpen(false)}
        persona={persona}
        personaName={activeProfile.name}
        identityReport={identityReport}
        identityBusy={identityBusy}
        refCropUrl={refCropUrl}
        liveCropUrl={liveCropUrl}
        onVerifyIdentity={() => {
          void verifyIdentityNow(persona);
        }}
        metrics={metrics}
        rigStats={rigStats}
        anatomyLayers={anatomyLayers}
        onAnatomyChange={setAnatomyLayers}
        onToggleAnatomyLayer={toggleLayer}
        poseEditMode={poseEditMode}
        onTogglePoseEditMode={() => {
          const next = !poseEditMode;
          setPoseEditMode(next);
          if (next) {
            setWalkActive(false);
            setAutonomous(false);
          }
        }}
        proportions={proportions}
        onProportionsChange={setProportions}
        expression={expression}
        onExpressionChange={setExpression}
        facialControls={facialControls}
        onFacialControlsChange={setFacialControls}
        handControls={handControls}
        onHandControlsChange={setHandControls}
        bodyTransform={bodyTransform}
        onBodyTransformChange={setBodyTransform}
        onCameraAngle={(ang) => worldRef.current?.setCameraAngle(ang)}
        savedPoses={savedPoses}
        activePresetId={activePresetId}
        onApplySavedPose={applySavedOrPresetPose}
        onSaveCurrentPose={(name) => handleSaveCurrentPose(name)}
        onDeleteSavedPose={handleDeleteSavedPose}
        onResetPoseAndAngles={handleResetPoseAndAngles}
        onTriggerGlbImport={() => fileInputRef.current?.click()}
        messages={messages}
        chatBusy={chatBusy}
        chatError={chatError}
        onSendMessage={(txt) => {
          void handleSendMessage(txt);
        }}
        onClearChat={handleClearChat}
        voiceSettings={voiceSettings}
        onVoiceSettingsChange={handleVoiceSettingsChange}
        isSpeaking={isSpeaking}
        mouthLevel={mouthLevel}
        onStopSpeaking={handleStopSpeaking}
        isRecording={isRecording}
        isTranscribing={isTranscribing}
        onToggleRecord={() => {
          void handleToggleRecord();
        }}
        memories={memories}
        onAddMemory={handleAddMemory}
        onDeleteMemory={handleDeleteMemory}
        onClearMemories={handleClearMemories}
        checkpoints={checkpoints}
        onSaveCheckpoint={handleSaveCheckpoint}
        onRestoreCheckpoint={handleRestoreCheckpoint}
        onDeleteCheckpoint={handleDeleteCheckpoint}
        onExportGlb={handleExportGlb}
        onExportPng={handleExportPng}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
      />
    </div>
  );
}
