import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { LeoPoseAssets, MollyPoseAssets } from '@/constants/assets';
import type { MascotState } from './mollyCanvasEngine';

export const MASCOT_STATES: MascotState[] = ['walk', 'run', 'fly', 'happy', 'wave'];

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
 * Animated Companion Mascot powered by the actual generated 3D-illustrated pose artwork
 * (MollyPoseAssets / LeoPoseAssets) with spring physics, squash & stretch, hover/stride motion,
 * dynamic ground shadow, and cursor parallax tracking across Web, Android, and iOS.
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

  const bounce = useRef(new Animated.Value(0)).current;
  const scaleY = useRef(new Animated.Value(1)).current;
  const scaleX = useRef(new Animated.Value(1)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const ptrX = useRef(new Animated.Value(0)).current;
  const ptrY = useRef(new Animated.Value(0)).current;

  const poseSource =
    character === 'leo'
      ? activeState === 'run'
        ? LeoPoseAssets.run
        : activeState === 'fly'
          ? LeoPoseAssets.fly
          : activeState === 'happy'
            ? LeoPoseAssets.happy
            : activeState === 'wave'
              ? LeoPoseAssets.wave
              : LeoPoseAssets.idle
      : activeState === 'run'
        ? MollyPoseAssets.run
        : activeState === 'fly'
          ? MollyPoseAssets.fly
          : activeState === 'happy'
            ? MollyPoseAssets.happy
            : activeState === 'walk'
              ? MollyPoseAssets.walk
              : MollyPoseAssets.wave;

  // Spring pop + state-specific continuous loop
  useEffect(() => {
    bounce.stopAnimation();
    scaleY.stopAnimation();
    scaleX.stopAnimation();
    tilt.stopAnimation();

    // Spring pop on every state transition
    scaleY.setValue(0.84);
    scaleX.setValue(1.16);
    Animated.parallel([
      Animated.spring(scaleY, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
      Animated.spring(scaleX, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
    ]).start();

    let loop: Animated.CompositeAnimation;
    if (activeState === 'run') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(bounce, { toValue: -8, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 6, duration: 180, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(bounce, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 2, duration: 180, useNativeDriver: true }),
          ]),
        ])
      );
    } else if (activeState === 'fly') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(bounce, { toValue: -14, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 5, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(bounce, { toValue: -4, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -2, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ])
      );
    } else if (activeState === 'happy') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(bounce, { toValue: -12, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(bounce, { toValue: 0, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ])
      );
    } else if (activeState === 'walk') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(bounce, { toValue: -5, duration: 320, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -3, duration: 320, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(bounce, { toValue: 0, duration: 320, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 3, duration: 320, useNativeDriver: true }),
          ]),
        ])
      );
    } else {
      // wave
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(bounce, { toValue: -4, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -2.5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(bounce, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 2.5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ])
      );
    }
    loop.start();
    return () => loop.stop();
  }, [activeState, bounce, scaleX, scaleY, tilt]);

  // Cursor / pointer tracking parallax on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 10;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 6;
      ptrX.setValue(nx);
      ptrY.setValue(ny);
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [ptrX, ptrY]);

  const rotateStr = tilt.interpolate({
    inputRange: [-15, 15],
    outputRange: ['-15deg', '15deg'],
  });
  const shadowScale = bounce.interpolate({
    inputRange: [-16, 0],
    outputRange: [0.68, 1],
    extrapolate: 'clamp',
  });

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
        accessibilityLabel={`Animated ${character} mascot (${activeState}). Tap to change pose.`}
        style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      >
        {/* Dynamic ground shadow */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: 4,
            width: size * 0.58,
            height: size * 0.11,
            borderRadius: size,
            backgroundColor: 'rgba(15, 23, 42, 0.22)',
            transform: [{ scaleX: shadowScale }],
          }}
        />
        <Animated.View
          style={{
            width: size,
            height: size,
            transform: [
              { translateX: ptrX },
              { translateY: Animated.add(bounce, ptrY) },
              { rotate: rotateStr },
              { scaleX },
              { scaleY },
            ],
          }}
        >
          <Image source={poseSource} resizeMode="contain" style={{ width: size, height: size }} />
        </Animated.View>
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
