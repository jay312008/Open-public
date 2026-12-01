import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): State {
    const msg =
      error instanceof Error ? error.message : 'An unexpected rendering issue occurred.';
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: unknown) {
    console.error('[LearnyMol ErrorBoundary]', error);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <View style={styles.card}>
            <View style={styles.iconCircle}>
              <Ionicons name="refresh-circle" size={38} color="#FF6B4A" />
            </View>
            <Text style={styles.title}>Something hiccuped</Text>
            <Text style={styles.sub}>
              LearnyMol caught a display error so the screen won&apos;t go blank. Tap below to continue right where you left off.
            </Text>
            {!!this.state.message && (
              <Text style={styles.detail} numberOfLines={3}>
                {this.state.message}
              </Text>
            )}
            <AnimatedPressable onPress={this.handleReset} style={styles.btn}>
              <Ionicons name="refresh" size={16} color="#FFFFFF" />
              <Text style={styles.btnText}>Recover Screen</Text>
            </AnimatedPressable>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF6F4',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#F3D8D3',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFECE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '900', color: '#1E2430' },
  sub: { fontSize: 13.5, color: '#5A6475', textAlign: 'center', lineHeight: 20 },
  detail: {
    fontSize: 11.5,
    color: '#94A3B8',
    textAlign: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    width: '100%',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF6B4A',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    marginTop: 4,
  },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
