import {
  VoiceArchitecture,
  VoiceArchitectureAdapters,
} from './VoiceProviderTypes';
import {
  DeviceSpeechRecognitionProvider,
  DeviceSpeechSynthesisProvider,
} from './DeviceVoiceAdapter';
import {
  NvidiaSpeechRecognitionProvider,
  NvidiaSpeechSynthesisProvider,
} from './NvidiaVoiceAdapter';

export function getVoiceAdapters(architecture: VoiceArchitecture): VoiceArchitectureAdapters {
  switch (architecture) {
    case 'nvidia':
      return {
        architecture: 'nvidia',
        asr: new NvidiaSpeechRecognitionProvider(),
        tts: new NvidiaSpeechSynthesisProvider(),
      };
    case 'atlas':
      // Atlas Cloud Architecture: uses standard cascaded adapters
      return {
        architecture: 'atlas',
        asr: new DeviceSpeechRecognitionProvider(),
        tts: new DeviceSpeechSynthesisProvider(),
      };
    case 'device':
    default:
      return {
        architecture: 'device',
        asr: new DeviceSpeechRecognitionProvider(),
        tts: new DeviceSpeechSynthesisProvider(),
      };
  }
}
