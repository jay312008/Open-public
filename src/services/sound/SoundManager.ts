/**
 * LearnyMol Sound Manager
 * ------------------------------------------------------------
 * One central place for every short UI sound effect in the app.
 * Components never touch audio APIs directly — they call
 * `playSound('correct')` and this module decides whether (and how loudly)
 * the sound should play, based on the student's settings.
 *
 * Rules enforced here:
 *  - Sound effects can be switched off entirely, or just the celebration sounds.
 *  - Master volume is user-adjustable (0..1).
 *  - Respects the iOS silent switch (playsInSilentMode: false).
 *  - Mixes with other audio and ducks itself while Molly is speaking,
 *    so effects never talk over the teacher.
 *  - Per-event cooldown + global throttle prevents overlap and tap spam.
 *  - Players are created lazily and reused; `disposeSounds()` frees them.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, AudioPlayer } from 'expo-audio';

export type SoundEvent =
  | 'tap'
  | 'select'
  | 'correct'
  | 'incorrect'
  | 'streak'
  | 'quiz_start'
  | 'quiz_complete'
  | 'celebrate'
  | 'welcome'
  | 'whoosh'
  | 'greeting'
  | 'lesson_start'
  | 'step_complete'
  | 'highlight'
  | 'reveal'
  | 'diagram'
  | 'experiment_start'
  | 'measure'
  | 'save'
  | 'achievement';

const SOURCES: Record<SoundEvent, number> = {
  tap: require('../../../assets/sounds/tap.wav'),
  select: require('../../../assets/sounds/select.wav'),
  correct: require('../../../assets/sounds/correct.wav'),
  incorrect: require('../../../assets/sounds/incorrect.wav'),
  streak: require('../../../assets/sounds/streak.wav'),
  quiz_start: require('../../../assets/sounds/quiz_start.wav'),
  quiz_complete: require('../../../assets/sounds/quiz_complete.wav'),
  celebrate: require('../../../assets/sounds/celebrate.wav'),
  welcome: require('../../../assets/sounds/welcome.wav'),
  whoosh: require('../../../assets/sounds/whoosh.wav'),
  greeting: require('../../../assets/sounds/greeting.wav'),
  lesson_start: require('../../../assets/sounds/lesson_start.wav'),
  step_complete: require('../../../assets/sounds/step_complete.wav'),
  highlight: require('../../../assets/sounds/highlight.wav'),
  reveal: require('../../../assets/sounds/reveal.wav'),
  diagram: require('../../../assets/sounds/diagram.wav'),
  experiment_start: require('../../../assets/sounds/experiment_start.wav'),
  measure: require('../../../assets/sounds/measure.wav'),
  save: require('../../../assets/sounds/save.wav'),
  achievement: require('../../../assets/sounds/achievement.wav'),
};

/** Celebratory sounds — can be disabled separately by the student. */
const CELEBRATORY: SoundEvent[] = ['celebrate', 'streak', 'achievement', 'quiz_complete'];

/** Relative loudness per event so subtle feedback stays subtle. */
const EVENT_GAIN: Partial<Record<SoundEvent, number>> = {
  tap: 0.5,
  select: 0.6,
  highlight: 0.55,
  step_complete: 0.6,
  whoosh: 0.6,
  measure: 0.6,
};

/** Minimum ms between two plays of the same event. */
const EVENT_COOLDOWN_MS = 180;
/** Minimum ms between ANY two effects (prevents stacking). */
const GLOBAL_GAP_MS = 70;

export interface SoundSettings {
  enabled: boolean;
  volume: number; // 0..1
  celebrations: boolean;
}

const SETTINGS_KEY = '@learnymol_sound_settings_v1';
const DEFAULT_SETTINGS: SoundSettings = { enabled: true, volume: 0.7, celebrations: true };

let settings: SoundSettings = { ...DEFAULT_SETTINGS };
let loaded = false;
let audioModeSet = false;
let speechActive = false;
let lastGlobalPlay = 0;
const lastEventPlay: Partial<Record<SoundEvent, number>> = {};
const players: Partial<Record<SoundEvent, AudioPlayer>> = {};
const listeners = new Set<(s: SoundSettings) => void>();

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (raw) settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // keep defaults
  }
  listeners.forEach((l) => l(settings));
}
void ensureLoaded();

async function ensureAudioMode() {
  if (audioModeSet || Platform.OS === 'web') return;
  audioModeSet = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: false, // respect the device mute switch
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
    } as any);
  } catch {
    // non-fatal
  }
}

function getPlayer(event: SoundEvent): AudioPlayer | null {
  try {
    if (!players[event]) players[event] = createAudioPlayer(SOURCES[event]);
    return players[event] ?? null;
  } catch {
    return null;
  }
}

/** Play a short sound effect. Safe to call from anywhere; never throws. */
export function playSound(event: SoundEvent) {
  if (!settings.enabled || settings.volume <= 0) return;
  if (!settings.celebrations && CELEBRATORY.includes(event)) return;
  const now = Date.now();
  if (now - lastGlobalPlay < GLOBAL_GAP_MS) return;
  if (now - (lastEventPlay[event] ?? 0) < EVENT_COOLDOWN_MS) return;
  lastGlobalPlay = now;
  lastEventPlay[event] = now;

  void ensureAudioMode();
  const player = getPlayer(event);
  if (!player) return;
  try {
    const duck = speechActive ? 0.35 : 1;
    player.volume = Math.max(0, Math.min(1, settings.volume * (EVENT_GAIN[event] ?? 1) * duck));
    player.seekTo(0);
    player.play();
  } catch {
    // ignore playback errors (e.g. autoplay restrictions on web)
  }
}

/** Tell the manager when Molly's voice is speaking so effects are ducked. */
export function setSpeechActive(active: boolean) {
  speechActive = active;
}

export function getSoundSettings(): SoundSettings {
  return settings;
}

export async function updateSoundSettings(patch: Partial<SoundSettings>) {
  await ensureLoaded();
  settings = { ...settings, ...patch, volume: Math.max(0, Math.min(1, patch.volume ?? settings.volume)) };
  listeners.forEach((l) => l(settings));
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function subscribeSoundSettings(listener: (s: SoundSettings) => void) {
  listeners.add(listener);
  void ensureLoaded().then(() => listener(settings));
  return () => {
    listeners.delete(listener);
  };
}

/** Free all native audio players (e.g. on app background / low memory). */
export function disposeSounds() {
  (Object.keys(players) as SoundEvent[]).forEach((k) => {
    try {
      players[k]?.remove();
    } catch {}
    delete players[k];
  });
}
