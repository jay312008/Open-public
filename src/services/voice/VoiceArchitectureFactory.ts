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
import {
  AtlasSpeechRecognitionProvider,
  AtlasSpeechSynthesisProvider,
} from './AtlasVoiceAdapter';

export function getVoiceAdapters(architecture: VoiceArchitecture): VoiceArchitectureAdapters {
  switch (architecture) {
    case 'nvidia':
      return {
        architecture: 'nvidia',
        asr: new NvidiaSpeechRecognitionProvider(),
        tts: new NvidiaSpeechSynthesisProvider(),
      };
    case 'atlas':
      return {
        architecture: 'atlas',
        asr: new AtlasSpeechRecognitionProvider(),
        tts: new AtlasSpeechSynthesisProvider(),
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
