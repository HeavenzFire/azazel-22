import {
  CharacterCheckpoint,
  ChatMessage,
  MemoryFact,
  PersonaId,
  VoiceSettings,
} from '../types/world';

const STORAGE_VERSION = 'v1';

const memoriesKey = (persona: PersonaId) => `studio_memories_${STORAGE_VERSION}_${persona}`;
const chatKey = (persona: PersonaId) => `studio_chat_${STORAGE_VERSION}_${persona}`;
const voiceKey = (persona: PersonaId) => `studio_voice_${STORAGE_VERSION}_${persona}`;
const checkpointsKey = `studio_checkpoints_${STORAGE_VERSION}`;

export function defaultVoiceSettings(persona: PersonaId): VoiceSettings {
  return persona === 'azazel'
    ? {
        enabled: true,
        voice: 'Kore',
        style: 'Calm, poised, slightly enigmatic adult woman speaking naturally',
        rate: 0.98,
      }
    : {
        enabled: true,
        voice: 'Zephyr',
        style: 'Warm, relaxed, articulate adult woman in natural conversation',
        rate: 1.0,
      };
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadMemories(persona: PersonaId): MemoryFact[] {
  const parsed = safeParse<MemoryFact[]>(localStorage.getItem(memoriesKey(persona)), []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveMemories(persona: PersonaId, facts: MemoryFact[]): void {
  try {
    localStorage.setItem(memoriesKey(persona), JSON.stringify(facts.slice(0, 60)));
  } catch {
    // storage quota guard
  }
}

export function loadChatHistory(persona: PersonaId): ChatMessage[] {
  const parsed = safeParse<ChatMessage[]>(localStorage.getItem(chatKey(persona)), []);
  return Array.isArray(parsed) ? parsed.slice(-50) : [];
}

export function saveChatHistory(persona: PersonaId, messages: ChatMessage[]): void {
  try {
    localStorage.setItem(chatKey(persona), JSON.stringify(messages.slice(-50)));
  } catch {
    // storage quota guard
  }
}

export function loadVoiceSettings(persona: PersonaId): VoiceSettings {
  const fallback = defaultVoiceSettings(persona);
  const parsed = safeParse<Partial<VoiceSettings>>(localStorage.getItem(voiceKey(persona)), {});
  return {
    enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : fallback.enabled,
    voice: parsed.voice ?? fallback.voice,
    style: typeof parsed.style === 'string' && parsed.style.trim() ? parsed.style : fallback.style,
    rate: typeof parsed.rate === 'number' ? Math.max(0.75, Math.min(1.35, parsed.rate)) : fallback.rate,
  };
}

export function saveVoiceSettings(persona: PersonaId, settings: VoiceSettings): void {
  try {
    localStorage.setItem(voiceKey(persona), JSON.stringify(settings));
  } catch {
    // storage quota guard
  }
}

export function loadCheckpoints(): CharacterCheckpoint[] {
  const parsed = safeParse<CharacterCheckpoint[]>(localStorage.getItem(checkpointsKey), []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveCheckpoints(list: CharacterCheckpoint[]): void {
  try {
    localStorage.setItem(checkpointsKey, JSON.stringify(list.slice(0, 24)));
  } catch {
    // storage quota guard
  }
}
