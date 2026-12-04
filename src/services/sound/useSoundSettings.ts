import { useEffect, useState } from 'react';
import { getSoundSettings, SoundSettings, subscribeSoundSettings, updateSoundSettings } from './SoundManager';

/** React hook for reading / changing sound-effect settings. */
export function useSoundSettings(): [SoundSettings, (patch: Partial<SoundSettings>) => Promise<void>] {
  const [s, setS] = useState<SoundSettings>(getSoundSettings());
  useEffect(() => subscribeSoundSettings(setS), []);
  return [s, updateSoundSettings];
}
