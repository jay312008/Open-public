/**
 * MollyCharacter — Reusable Animated Character Component
 * ------------------------------------------------------------
 * Animates the official Molly character (preserving her exact face,
 * glasses, headphones, green sprout cap, cream jacket & backpack) using
 * smooth react-native-reanimated transforms + lightweight SVG overlays
 * (paws, celebration confetti, surprise marks, ground shadow).
 *
 * Respects reduced-motion accessibility settings and cleans up all
 * animations on unmount.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Image, StyleSheet, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import {
  CompanionAssets,
  CompanionId,
  CompanionMood,
  CompanionReactionAssets,
} from '@/constants/assets';

const MOLLY_3D_WAVE = require('../../../assets/images/molly/molly_wave.webp');
const MOLLY_3D_IDLE = require('../../../assets/images/molly/molly_idle.webp');
const MOLLY_3D_WALK = require('../../../assets/images/molly/molly_walk.webp');

export type MollyAnimationState =
  | 'idle'
  | 'wave'
  | 'greet'
  | 'look'
  | 'walkRight'
  | 'walkLeft'
  | 'surprised'
  | 'happy'
  | 'celebrate'
  | 'nod'
  | 'clap'
  | 'thumbsUp'
  | 'reassure'
  | 'concerned';

interface MollyCharacterProps {
  state?: MollyAnimationState;
  size?: number;
  companionId?: CompanionId;
  showShadow?: boolean;
  /** Optional facing override: 1 = right/default, -1 = left */
  facing?: 1 | -1;
}

function mapStateToMood(state: MollyAnimationState): CompanionMood {
  switch (state) {
    case 'celebrate':
      return 'celebrate';
    case 'happy':
    case 'greet':
    case 'wave':
    case 'nod':
    case 'clap':
    case 'thumbsUp':
      return 'happy';
    case 'reassure':
    case 'concerned':
      return 'encourage';
    case 'surprised':
    case 'look':
      return 'thinking';
    default:
      return 'default';
  }
}

function getMolly3DClip(state: MollyAnimationState): number | null {
  switch (state) {
    case 'wave':
    case 'greet':
    case 'surprised':
      return MOLLY_3D_WAVE;
    case 'walkRight':
    case 'walkLeft':
      return MOLLY_3D_WALK;
    case 'idle':
    case 'look':
    case 'nod':
      return MOLLY_3D_IDLE;
    default:
      return null;
  }
}

export function useMollyAnimation(initial: MollyAnimationState = 'idle') {
  const [state, setState] = useState<MollyAnimationState>(initial);
  const transitionTo = (next: MollyAnimationState) => setState(next);
  return { state, setState: transitionTo };
}

export const MollyCharacter = React.memo(function MollyCharacter({
  state = 'idle',
  size = 120,
  companionId = 'molly',
  showShadow = true,
  facing,
}: MollyCharacterProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => mounted && setReducedMotion(!!v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setReducedMotion(!!v));
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  const translateY = useSharedValue(0);
  const translateX = useSharedValue(0);
  const rotateDeg = useSharedValue(0);
  const scaleX = useSharedValue(1);
  const scaleY = useSharedValue(1);
  const waveDeg = useSharedValue(0);
  const particleProgress = useSharedValue(0);
  const shadowScale = useSharedValue(1);

  const flipDir: 1 | -1 = facing ?? (state === 'walkLeft' ? -1 : 1);
  const mood = useMemo(() => mapStateToMood(state), [state]);
  const molly3DSource = useMemo(
    () => (companionId === 'molly' && !reducedMotion ? getMolly3DClip(state) : null),
    [companionId, reducedMotion, state]
  );
  const imageSource = useMemo(
    () => CompanionReactionAssets[companionId]?.[mood] ?? CompanionAssets[companionId] ?? CompanionAssets.molly,
    [companionId, mood]
  );

  useEffect(() => {
    cancelAnimation(translateY);
    cancelAnimation(translateX);
    cancelAnimation(rotateDeg);
    cancelAnimation(scaleX);
    cancelAnimation(scaleY);
    cancelAnimation(waveDeg);
    cancelAnimation(particleProgress);
    cancelAnimation(shadowScale);

    if (reducedMotion) {
      translateY.value = withTiming(0, { duration: 180 });
      translateX.value = withTiming(0, { duration: 180 });
      rotateDeg.value = withTiming(0, { duration: 180 });
      scaleX.value = withTiming(1, { duration: 180 });
      scaleY.value = withTiming(1, { duration: 180 });
      shadowScale.value = withTiming(1, { duration: 180 });
      return;
    }

    const ease = Easing.inOut(Easing.sin);

    switch (state) {
      case 'idle': {
        translateX.value = withTiming(0, { duration: 240 });
        translateY.value = withRepeat(
          withSequence(
            withTiming(-3, { duration: 1200, easing: ease }),
            withTiming(0, { duration: 1200, easing: ease })
          ),
          -1,
          true
        );
        scaleY.value = withRepeat(
          withSequence(
            withTiming(1.03, { duration: 1200, easing: ease }),
            withTiming(0.985, { duration: 1200, easing: ease })
          ),
          -1,
          true
        );
        scaleX.value = withTiming(1, { duration: 260 });
        rotateDeg.value = withRepeat(
          withSequence(
            withTiming(-1.8, { duration: 1600, easing: ease }),
            withTiming(1.8, { duration: 1600, easing: ease })
          ),
          -1,
          true
        );
        shadowScale.value = withRepeat(
          withSequence(withTiming(0.94, { duration: 1200 }), withTiming(1, { duration: 1200 })),
          -1,
          true
        );
        break;
      }

      case 'look': {
        translateX.value = withTiming(0, { duration: 220 });
        translateY.value = withSpring(-4, { damping: 14, stiffness: 180 });
        scaleX.value = withSpring(1.06, { damping: 14, stiffness: 180 });
        scaleY.value = withSpring(1.06, { damping: 14, stiffness: 180 });
        rotateDeg.value = withSequence(
          withTiming(-4, { duration: 280, easing: ease }),
          withTiming(3, { duration: 360, easing: ease }),
          withTiming(0, { duration: 300, easing: ease })
        );
        shadowScale.value = withTiming(1.05, { duration: 260 });
        break;
      }

      case 'wave':
      case 'greet': {
        translateX.value = withTiming(0, { duration: 200 });
        translateY.value = withRepeat(
          withSequence(
            withTiming(-6, { duration: 380, easing: ease }),
            withTiming(0, { duration: 380, easing: ease })
          ),
          -1,
          true
        );
        rotateDeg.value = withRepeat(
          withSequence(
            withTiming(-5, { duration: 340, easing: ease }),
            withTiming(5, { duration: 340, easing: ease })
          ),
          -1,
          true
        );
        scaleX.value = withSpring(1.02, { damping: 12 });
        scaleY.value = withSpring(1.02, { damping: 12 });
        waveDeg.value = withRepeat(
          withSequence(
            withTiming(-28, { duration: 200, easing: ease }),
            withTiming(22, { duration: 200, easing: ease })
          ),
          -1,
          true
        );
        shadowScale.value = withRepeat(
          withSequence(withTiming(0.88, { duration: 380 }), withTiming(1, { duration: 380 })),
          -1,
          true
        );
        break;
      }

      case 'walkRight':
      case 'walkLeft': {
        // Coordinated walk cycle: double-frequency vertical bob + alternating step tilt + slight forward lean
        const lean = state === 'walkRight' ? 5 : -5;
        translateX.value = withTiming(0, { duration: 150 });
        translateY.value = withRepeat(
          withSequence(
            withTiming(-9, { duration: 170, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 170, easing: Easing.in(Easing.quad) })
          ),
          -1,
          false
        );
        rotateDeg.value = withRepeat(
          withSequence(
            withTiming(lean + 6, { duration: 170, easing: ease }),
            withTiming(lean - 6, { duration: 170, easing: ease })
          ),
          -1,
          true
        );
        scaleY.value = withRepeat(
          withSequence(
            withTiming(1.05, { duration: 170 }),
            withTiming(0.94, { duration: 170 })
          ),
          -1,
          false
        );
        scaleX.value = withRepeat(
          withSequence(
            withTiming(0.96, { duration: 170 }),
            withTiming(1.05, { duration: 170 })
          ),
          -1,
          false
        );
        shadowScale.value = withRepeat(
          withSequence(withTiming(0.8, { duration: 170 }), withTiming(1.05, { duration: 170 })),
          -1,
          false
        );
        break;
      }

      case 'surprised': {
        translateX.value = withTiming(0, { duration: 150 });
        translateY.value = withSequence(
          withTiming(-16, { duration: 160, easing: Easing.out(Easing.back(2)) }),
          withSpring(0, { damping: 9, stiffness: 220 })
        );
        scaleX.value = withSequence(
          withTiming(0.9, { duration: 120 }),
          withSpring(1.08, { damping: 10 }),
          withTiming(1, { duration: 240 })
        );
        scaleY.value = withSequence(
          withTiming(1.14, { duration: 120 }),
          withSpring(0.95, { damping: 10 }),
          withTiming(1, { duration: 240 })
        );
        rotateDeg.value = withSequence(
          withTiming(-7, { duration: 130 }),
          withTiming(7, { duration: 160 }),
          withTiming(0, { duration: 200 })
        );
        particleProgress.value = 0;
        particleProgress.value = withTiming(1, { duration: 750, easing: Easing.out(Easing.quad) });
        shadowScale.value = withSequence(
          withTiming(0.72, { duration: 160 }),
          withSpring(1, { damping: 10 })
        );
        break;
      }

      case 'celebrate': {
        translateY.value = withRepeat(
          withSequence(
            withTiming(-15, { duration: 260, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 260, easing: Easing.in(Easing.quad) }),
            withTiming(-9, { duration: 200, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) })
          ),
          -1,
          false
        );
        rotateDeg.value = withRepeat(
          withSequence(
            withTiming(-9, { duration: 260, easing: ease }),
            withTiming(9, { duration: 260, easing: ease })
          ),
          -1,
          true
        );
        scaleY.value = withRepeat(
          withSequence(
            withTiming(1.08, { duration: 260 }),
            withTiming(0.93, { duration: 260 })
          ),
          -1,
          false
        );
        scaleX.value = withRepeat(
          withSequence(
            withTiming(0.95, { duration: 260 }),
            withTiming(1.06, { duration: 260 })
          ),
          -1,
          false
        );
        particleProgress.value = 0;
        particleProgress.value = withRepeat(
          withSequence(
            withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }),
            withDelay(200, withTiming(0, { duration: 1 }))
          ),
          -1,
          false
        );
        shadowScale.value = withRepeat(
          withSequence(withTiming(0.72, { duration: 260 }), withTiming(1.06, { duration: 260 })),
          -1,
          false
        );
        break;
      }

      case 'happy':
      case 'clap':
      case 'thumbsUp': {
        translateX.value = withTiming(0, { duration: 200 });
        translateY.value = withRepeat(
          withSequence(
            withTiming(-8, { duration: 320, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 320, easing: Easing.in(Easing.quad) })
          ),
          -1,
          false
        );
        rotateDeg.value = withRepeat(
          withSequence(
            withTiming(-4, { duration: 320, easing: ease }),
            withTiming(4, { duration: 320, easing: ease })
          ),
          -1,
          true
        );
        scaleX.value = withTiming(1.02, { duration: 240 });
        scaleY.value = withTiming(1.02, { duration: 240 });
        waveDeg.value = withRepeat(
          withSequence(
            withTiming(-12, { duration: 220 }),
            withTiming(10, { duration: 220 })
          ),
          -1,
          true
        );
        shadowScale.value = withRepeat(
          withSequence(withTiming(0.84, { duration: 320 }), withTiming(1, { duration: 320 })),
          -1,
          false
        );
        break;
      }

      case 'nod': {
        translateX.value = withTiming(0, { duration: 180 });
        translateY.value = withRepeat(
          withSequence(
            withTiming(4, { duration: 240, easing: ease }),
            withTiming(-2, { duration: 240, easing: ease })
          ),
          3,
          false
        );
        rotateDeg.value = withRepeat(
          withSequence(
            withTiming(5, { duration: 240, easing: ease }),
            withTiming(-2, { duration: 240, easing: ease })
          ),
          3,
          false
        );
        scaleX.value = withTiming(1, { duration: 200 });
        scaleY.value = withTiming(1, { duration: 200 });
        break;
      }

      case 'reassure':
      case 'concerned': {
        translateX.value = withTiming(0, { duration: 220 });
        translateY.value = withRepeat(
          withSequence(
            withTiming(-2, { duration: 1000, easing: ease }),
            withTiming(1, { duration: 1000, easing: ease })
          ),
          -1,
          true
        );
        rotateDeg.value = withRepeat(
          withSequence(
            withTiming(state === 'concerned' ? -6 : -3, { duration: 1000, easing: ease }),
            withTiming(state === 'concerned' ? -2 : 3, { duration: 1000, easing: ease })
          ),
          -1,
          true
        );
        scaleX.value = withTiming(1, { duration: 260 });
        scaleY.value = withTiming(1, { duration: 260 });
        shadowScale.value = withTiming(0.96, { duration: 300 });
        break;
      }
    }

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(translateX);
      cancelAnimation(rotateDeg);
      cancelAnimation(scaleX);
      cancelAnimation(scaleY);
      cancelAnimation(waveDeg);
      cancelAnimation(particleProgress);
      cancelAnimation(shadowScale);
    };
  }, [state, reducedMotion, translateY, translateX, rotateDeg, scaleX, scaleY, waveDeg, particleProgress, shadowScale]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotateDeg.value}deg` },
      { scaleX: scaleX.value * flipDir },
      { scaleY: scaleY.value },
    ],
  }));

  const waveStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${waveDeg.value}deg` }],
  }));

  const particleStyle = useAnimatedStyle(() => ({
    opacity: state === 'celebrate' || state === 'surprised' ? Math.max(0, 1 - particleProgress.value * 0.7) : 0,
    transform: [{ translateY: -particleProgress.value * 16 }, { scale: 0.8 + particleProgress.value * 0.35 }],
  }));

  const shadowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: shadowScale.value }],
  }));

  const showWavePaw = !reducedMotion && !molly3DSource && (state === 'wave' || state === 'greet');
  const showThumbsPaw = !reducedMotion && state === 'thumbsUp';
  const showParticles = !reducedMotion && (state === 'celebrate' || state === 'surprised');

  return (
    <View style={[styles.root, { width: size, height: size + (showShadow ? 14 : 0) }]}>
      {showParticles && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, particleStyle]}>
          <Svg width={size} height={size} viewBox="0 0 120 120">
            {state === 'celebrate' ? (
              <>
                <Circle cx="18" cy="24" r="4" fill="#F5B400" />
                <Rect x="96" y="18" width="7" height="7" rx="2" fill="#4ADE80" transform="rotate(25 99 21)" />
                <Circle cx="104" cy="48" r="3.5" fill="#F97316" />
                <Rect x="14" y="50" width="6" height="6" rx="1.5" fill="#8B5CF6" transform="rotate(-20 17 53)" />
                <Circle cx="60" cy="10" r="3.5" fill="#38BDF8" />
                <Path d="M34 14 L36 19 L41 20 L36 22 L34 27 L32 22 L27 20 L32 19 Z" fill="#F5B400" />
                <Path d="M84 12 L86 16 L90 17 L86 19 L84 23 L82 19 L78 17 L82 16 Z" fill="#F5B400" />
              </>
            ) : (
              <>
                {/* Surprised yellow exclamation marks matching Molly's signature yellow */}
                <Rect x="94" y="10" width="6" height="16" rx="3" fill="#F5B400" transform="rotate(14 97 18)" />
                <Circle cx="93" cy="32" r="3.2" fill="#F5B400" />
                <Rect x="106" y="18" width="5" height="12" rx="2.5" fill="#F5B400" transform="rotate(28 108 24)" />
              </>
            )}
          </Svg>
        </Animated.View>
      )}

      <Animated.View style={[{ width: size, height: size }, bodyStyle]}>
        {molly3DSource ? (
          <ExpoImage source={molly3DSource} style={{ width: size, height: size }} contentFit="contain" autoplay />
        ) : (
          <Image source={imageSource} style={{ width: size, height: size }} resizeMode="contain" />
        )}

        {showWavePaw && (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                right: -size * 0.06,
                top: size * 0.36,
                width: size * 0.32,
                height: size * 0.32,
              },
              waveStyle,
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 40 40">
              {/* Cream sleeve cuff + green band + Molly's dark brown paw */}
              <Rect x="6" y="24" width="14" height="10" rx="5" fill="#FFF7EB" stroke="#6CC417" strokeWidth="2.5" />
              <Circle cx="20" cy="18" r="9" fill="#5A3F2E" />
              <Ellipse cx="15" cy="11" rx="2.6" ry="4.2" fill="#5A3F2E" transform="rotate(-18 15 11)" />
              <Ellipse cx="20" cy="9" rx="2.6" ry="4.6" fill="#5A3F2E" />
              <Ellipse cx="25" cy="11" rx="2.6" ry="4.2" fill="#5A3F2E" transform="rotate(18 25 11)" />
            </Svg>
          </Animated.View>
        )}

        {showThumbsPaw && (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                right: -size * 0.04,
                bottom: size * 0.14,
                width: size * 0.3,
                height: size * 0.3,
              },
              waveStyle,
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 40 40">
              <Rect x="8" y="24" width="13" height="9" rx="4" fill="#FFF7EB" stroke="#6CC417" strokeWidth="2.5" />
              <Circle cx="21" cy="22" r="8" fill="#5A3F2E" />
              <Rect x="18" y="6" width="6" height="13" rx="3" fill="#5A3F2E" />
            </Svg>
          </Animated.View>
        )}
      </Animated.View>

      {showShadow && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.shadow,
            {
              width: size * 0.56,
              height: 9,
              borderRadius: 999,
            },
            shadowAnimStyle,
          ]}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'visible',
  },
  shadow: {
    marginTop: 2,
    backgroundColor: 'rgba(15, 23, 42, 0.14)',
  },
});

export default MollyCharacter;
