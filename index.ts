import { Platform } from 'react-native';

// Must be registered at the top-level entry point BEFORE expo-router/entry
// so Android's Headless JS widget service can render Home Screen widgets
// even when the main app UI is closed!
if (Platform.OS === 'android') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { registerWidgetTaskHandler } = require('react-native-android-widget');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { widgetTaskHandler } = require('./src/widgets/widget-task-handler');
    registerWidgetTaskHandler(widgetTaskHandler);
  } catch {
    // Non-fatal in Expo Go / environments without native widget bridge
  }
}

import 'expo-router/entry';
