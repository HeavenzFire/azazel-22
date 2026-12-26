import { CharacterCheckpoint } from '../types/world';

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function readCheckpointJsonFile(file: File): Promise<CharacterCheckpoint> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<CharacterCheckpoint>;
  if (!parsed || (parsed.persona !== 'real' && parsed.persona !== 'azazel') || !parsed.outfit) {
    throw new Error('Invalid character checkpoint JSON file.');
  }
  return {
    id: parsed.id || `imp-${Date.now()}`,
    name: parsed.name || file.name.replace(/\.json$/i, ''),
    createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
    persona: parsed.persona,
    outfit: parsed.outfit,
    pose: parsed.pose || 'relaxed',
    expression: parsed.expression || 'auto',
    timeOfDay: parsed.timeOfDay || 'studio',
    weather: parsed.weather || 'clear',
    realismQuality: parsed.realismQuality || 'photo',
    manualJoints: parsed.manualJoints || {},
    bodyTransform: parsed.bodyTransform || { yaw: 0, pitch: 0, roll: 0 },
    proportions: parsed.proportions,
    facialControls: parsed.facialControls,
    handControls: parsed.handControls,
    voiceSettings: parsed.voiceSettings || {
      enabled: true,
      voice: parsed.persona === 'azazel' ? 'Kore' : 'Zephyr',
      style: 'Calm, natural conversational voice',
      rate: 1.0,
    },
    identityScore: typeof parsed.identityScore === 'number' ? parsed.identityScore : null,
    memories: Array.isArray(parsed.memories) ? parsed.memories : [],
    chatCount: typeof parsed.chatCount === 'number' ? parsed.chatCount : 0,
  };
}
