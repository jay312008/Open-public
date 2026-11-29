import { formatSpeechForMath } from '../src/services/voice/MathPronunciationHelper';
import { getVoiceAdapters } from '../src/services/voice/VoiceArchitectureFactory';

let fail = 0;
const ok = (n: string, c: boolean) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fail++;
};

// 1. Math pronunciation
const s1 = formatSpeechForMath('x² + 5x + 6 = 0');
ok('1. x² pronounced as x squared', s1.includes('x squared'));

const s2 = formatSpeechForMath('c = √(a² + b²)');
ok('2. Square root pronounced clearly', s2.includes('square root of'));

const s3 = formatSpeechForMath('R = 6 Ω');
ok('3. Ohms pronounced clearly', s3.includes('6 ohms'));

const s4 = formatSpeechForMath('g = 9.81 m/s²');
ok('4. m/s² pronounced clearly', s4.includes('meters per second squared'));

const s5 = formatSpeechForMath('(x + 2)(x + 3) = 0');
ok('5. Bracket products pronounced as quantities', s5.includes('the quantity x + 2, times the quantity x + 3'));

// 2. Voice Architecture Adapters
const dev = getVoiceAdapters('device');
ok('6. Device architecture returns valid adapters', dev.architecture === 'device' && typeof dev.asr.start === 'function' && typeof dev.tts.speak === 'function');

const nvd = getVoiceAdapters('nvidia');
ok('7. NVIDIA architecture returns valid adapters', nvd.architecture === 'nvidia' && typeof nvd.asr.start === 'function' && typeof nvd.tts.speak === 'function');

const atl = getVoiceAdapters('atlas');
ok('8. Atlas architecture returns valid adapters', atl.architecture === 'atlas' && typeof atl.asr.start === 'function' && typeof atl.tts.speak === 'function');

console.log(`\nVoice Tests Summary: ${fail === 0 ? 'ALL PASS' : fail + ' FAILED'}`);
process.exit(fail ? 1 : 0);
