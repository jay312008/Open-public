import { playSound, SoundEvent } from '@/services/sound/SoundManager';

export type GameSoundKind =
  | 'tap'
  | 'select'
  | 'correct'
  | 'incorrect'
  | 'streak'
  | 'word_found'
  | 'start'
  | 'complete'
  | 'tick'
  | 'hint'
  | 'lab_effect'
  | 'achievement';

const SOUND_MAP: Record<GameSoundKind, SoundEvent> = {
  tap: 'tap',
  select: 'select',
  correct: 'correct',
  incorrect: 'incorrect',
  streak: 'streak',
  word_found: 'step_complete',
  start: 'quiz_start',
  complete: 'quiz_complete',
  tick: 'highlight',
  hint: 'reveal',
  lab_effect: 'experiment_start',
  achievement: 'achievement',
};

/**
 * Plays a short, throttled game sound effect through Learning More's central SoundManager.
 * Automatically respects mute toggle, phone silent switch, and overlap cooldowns.
 */
export function playGameSound(kind: GameSoundKind): void {
  try {
    playSound(SOUND_MAP[kind]);
  } catch {
    // Games remain 100% playable if audio is unavailable
  }
}
