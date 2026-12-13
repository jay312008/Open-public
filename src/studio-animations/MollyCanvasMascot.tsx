import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '@/theme/ThemeContext';
import {
  buildMollyCanvasHtml,
  MASCOT_STATES,
  MascotController,
  MascotState,
  mountMollyCanvas,
} from './mollyCanvasEngine';
import { mountLeoCanvas } from './leoCanvasEngine';

export interface MollyCanvasMascotProps {
  character?: 'molly' | 'leo';
  size?: number;
  initialState?: MascotState;
  state?: MascotState;
  showControls?: boolean;
  tapToCycle?: boolean;
  onStateChange?: (next: MascotState) => void;
}

/**
 * Cross-platform Pure Canvas 2D Animated Companion Mascot (Universal Visual Studio integration).
 * - Web: native HTML5 <canvas> with 60fps requestAnimationFrame, 2nd-order spring physics, & window cursor eye tracking.
 * - Android / iOS: transparent WebView Canvas running the exact same pure Canvas 2D engine with touch eye tracking.
 */
export function MollyCanvasMascot({
  character = 'molly',
  size = 128,
  initialState = 'wave',
  state: controlledState,
  showControls = false,
  tapToCycle = true,
  onStateChange,
}: MollyCanvasMascotProps) {
  const { colors } = useTheme();
  const [internalState, setInternalState] = useState<MascotState>(initialState);
  const activeState = controlledState ?? internalState;

  const canvasRef = useRef<any>(null);
  const controllerRef = useRef<MascotController | null>(null);
  const webViewRef = useRef<any>(null);

  const html = useMemo(() => buildMollyCanvasHtml(initialState, size), [initialState, size]);

  // Web native <canvas> mount + global cursor eye tracking
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = canvasRef.current as HTMLCanvasElement | null;
    if (!el) return;
    const ctrl =
      character === 'leo'
        ? mountLeoCanvas(el, activeState)
        : mountMollyCanvas(el, activeState);
    controllerRef.current = ctrl;

    const handleMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width * 1.4));
      const ny = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height * 1.4));
      ctrl.setPointer(nx, ny);
    };
    window.addEventListener('pointermove', handleMove);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      ctrl.destroy();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character]);

  // Sync state changes to Web canvas or Native WebView
  useEffect(() => {
    if (Platform.OS === 'web') {
      controllerRef.current?.setState(activeState);
    } else if (webViewRef.current) {
      webViewRef.current.injectJavaScript(
        `window.setMascotState && window.setMascotState(${JSON.stringify(activeState)}); true;`
      );
    }
  }, [activeState]);

  const selectState = (next: MascotState) => {
    if (controlledState === undefined) setInternalState(next);
    onStateChange?.(next);
  };

  const cycleNextState = () => {
    if (!tapToCycle) return;
    const idx = MASCOT_STATES.indexOf(activeState);
    selectState(MASCOT_STATES[(idx + 1) % MASCOT_STATES.length]);
  };

  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable
        onPress={cycleNextState}
        accessibilityLabel={`Animated ${character} mascot (${activeState}). Tap to change animation.`}
        style={{ width: size, height: size }}
      >
        {Platform.OS === 'web' ? (
          // @ts-ignore — native DOM <canvas> on react-native-web
          <canvas
            ref={canvasRef}
            style={{ width: size, height: size, display: 'block', cursor: tapToCycle ? 'pointer' : 'default' }}
          />
        ) : (
          <WebView
            ref={webViewRef}
            source={{ html }}
            style={{ width: size, height: size, backgroundColor: 'transparent' }}
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            javaScriptEnabled
            originWhitelist={['*']}
          />
        )}
      </Pressable>

      {showControls && (
        <View style={styles.controlsRow}>
          {MASCOT_STATES.map((st) => {
            const active = activeState === st;
            return (
              <Pressable
                key={st}
                onPress={() => selectState(st)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.mintDark : colors.surfaceMuted,
                    borderColor: active ? colors.brandGreen : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#FFFFFF' : colors.textSecondary,
                    fontSize: 11,
                    fontWeight: '800',
                    textTransform: 'capitalize',
                  }}
                >
                  {st}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
});
