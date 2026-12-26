import { LandmarkDef, PersonaId, PoseId, TimeOfDayId, WorldTimeConfig, WorldWeatherConfig } from '../types/world';

export const SANCTUARY_RADIUS = 19;

export const PERSONA_PROFILES: Record<
  PersonaId,
  { id: PersonaId; name: string; label: string; subtitle: string }
> = {
  real: {
    id: 'real',
    name: 'Elena',
    label: 'Real Woman',
    subtitle: 'High-Fidelity Photoreal Human',
  },
  azazel: {
    id: 'azazel',
    name: 'Azazel 21',
    label: 'Azazel 21',
    subtitle: 'Violet-Eyed Sanctuary Twin',
  },
};

export const POSE_OPTIONS: Array<{ id: PoseId; label: string; note: string }> = [
  { id: 'relaxed', label: 'Relaxed', note: 'Soft breath & natural weight shift' },
  { id: 'breathe', label: 'Deep Breath', note: 'Expansive chest & calm pause' },
  { id: 'curious', label: 'Look Around', note: 'Shifting gaze & attentive poise' },
  { id: 'stride', label: 'Walk Cycle', note: 'Biomechanical human gait & hair trail' },
  { id: 'dance', label: 'Dance', note: 'Rhythmic hip sway, rib isolation & fluid arms' },
  { id: 'cheer', label: 'Cheer', note: 'High-V, Touchdown, Diagonal hits & spirit hop' },
  { id: 'mirror', label: 'Mirror Poise', note: 'Turns toward her reflection' },
];

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'pool',
    name: 'Moonwell Pool',
    x: 0,
    z: 0,
    radius: 3.4,
    accentHex: '#C4B5FD',
    feeling: 'Still & reflective',
    sensation: 'Cool shallow water reflecting overhead light across dark basalt stones.',
    thought: 'Every step widens a ring across the quiet mirror.',
  },
  {
    id: 'hearth',
    name: 'Ember Brazier',
    x: 7.4,
    z: 4.8,
    radius: 3.6,
    accentHex: '#F59E0B',
    feeling: 'Warm & grounded',
    sensation: 'Radiant firelight warming her collarbones and shoulders.',
    thought: 'The stone stays warm long after sunset.',
  },
  {
    id: 'arch',
    name: 'Triquetra Arch',
    x: 0,
    z: -9.5,
    radius: 4.0,
    accentHex: '#C084FC',
    feeling: 'Resonant & awake',
    sensation: 'Quiet air moving softly around the carved stone archway.',
    thought: 'Calm stillness right at the water edge.',
  },
  {
    id: 'grove',
    name: 'Night-Bloom Grove',
    x: -8.6,
    z: -1.4,
    radius: 4.2,
    accentHex: '#A78BFA',
    feeling: 'Soft & sheltered',
    sensation: 'Gentle breeze brushing stray hair across her cheek while leaves drift past.',
    thought: 'Listening to leaves move is enough for right now.',
  },
];

export const WEATHER_OPTIONS: WorldWeatherConfig[] = [
  { id: 'clear', label: 'Clear', sensationNote: 'Crisp natural air' },
  { id: 'rain', label: 'Rain', sensationNote: 'Cool steady droplets' },
  { id: 'fireflies', label: 'Fireflies', sensationNote: 'Glowing warm drift' },
  { id: 'wind', label: 'Mist & Wind', sensationNote: 'Moving cool breeze' },
];

export const TIME_CONFIGS: Record<TimeOfDayId, WorldTimeConfig> = {
  studio: {
    id: 'studio',
    label: 'Daylight',
    skyTop: 0x2c425b,
    skyHorizon: 0x768fa8,
    fogColor: 0x5c728a,
    fogDensity: 0.013,
    keyColor: 0xfff2e6,
    keyIntensity: 1.80,
    hemiSky: 0xcbd5e1,
    hemiGround: 0x2b221c,
    hemiIntensity: 0.86,
    rimColor: 0xdfe6ed,
    rimIntensity: 0.55,
    moonColor: 0xf4eee5,
    moonHalo: 0x8da4ba,
    exposure: 0.96,
    baseWarmth: 72,
  },
  dusk: {
    id: 'dusk',
    label: 'Purple Moon',
    skyTop: 0x0e081f,
    skyHorizon: 0x3b1f61,
    fogColor: 0x22123a,
    fogDensity: 0.02,
    keyColor: 0xe6c8ff,
    keyIntensity: 2.1,
    hemiSky: 0x9b72cf,
    hemiGround: 0x1d112d,
    hemiIntensity: 1.15,
    rimColor: 0xc084fc,
    rimIntensity: 1.55,
    moonColor: 0xd8b4fe,
    moonHalo: 0x9333ea,
    exposure: 1.14,
    baseWarmth: 62,
  },
  midnight: {
    id: 'midnight',
    label: 'Deep Violet',
    skyTop: 0x06040f,
    skyHorizon: 0x1f1138,
    fogColor: 0x120a24,
    fogDensity: 0.024,
    keyColor: 0xc4b5fd,
    keyIntensity: 1.75,
    hemiSky: 0x6d47ab,
    hemiGround: 0x0d0818,
    hemiIntensity: 0.96,
    rimColor: 0xa855f7,
    rimIntensity: 1.8,
    moonColor: 0xc084fc,
    moonHalo: 0x7e22ce,
    exposure: 1.1,
    baseWarmth: 40,
  },
  dawn: {
    id: 'dawn',
    label: 'Lavender Dawn',
    skyTop: 0x231942,
    skyHorizon: 0x7f4f85,
    fogColor: 0x4c2f5c,
    fogDensity: 0.017,
    keyColor: 0xffd8e4,
    keyIntensity: 2.4,
    hemiSky: 0xd4a4dc,
    hemiGround: 0x291a36,
    hemiIntensity: 1.24,
    rimColor: 0xf0abfc,
    rimIntensity: 1.2,
    moonColor: 0xf5d0fe,
    moonHalo: 0xc026d3,
    exposure: 1.16,
    baseWarmth: 74,
  },
};

export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist < 2.95) {
    return -0.09;
  }
  const basinBlend = Math.min(1, Math.max(0, (dist - 2.95) / 1.4));
  const softBasin = basinBlend * basinBlend * (3 - 2 * basinBlend);

  const gentleRipple =
    Math.sin(x * 0.17) * Math.cos(z * 0.17) * 0.12 +
    Math.sin(x * 0.09 - z * 0.11) * 0.09;

  const rimT = Math.max(0, (dist - 16) / 28);
  const rimHills =
    rimT * rimT * 11.5 * (0.78 + 0.22 * Math.sin(Math.atan2(z, x) * 5 + 0.8));

  const flatCenterScale = Math.min(1, Math.max(0, (dist - 5) / 8));
  return -0.09 * (1 - softBasin) + gentleRipple * flatCenterScale * softBasin + rimHills;
}
