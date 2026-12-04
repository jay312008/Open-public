/**
 * MollyOnboardingIntro
 * ------------------------------------------------------------
 * Full-screen animated welcome sequence powered by Molly's real 3D
 * transparent animated WebP clips (chroma-keyed from the official
 * Molly onboarding videos):
 *   - Scene 1: Molly walks in from the left edge using her real 3D
 *              walking cycle, stops in the center, says "Hey there! I'm Molly."
 *              then "I'm here to make learning easier, clearer and more fun."
 *   - Scene 2: Molly smiles wide and waves happily (`molly_wave.webp`).
 *   - Scene 3 & 4: Molly turns into her 3D walking cycle (`molly_walk.webp`)
 *              and walks smoothly all the way past the right edge (no fade).
 *   - Scene 5: Molly walks back in from the left edge, pauses, reacts
 *              surprised ("Oh! You're still here?") and waves again.
 *   - Scene 6: Seamless continuous loop until the user taps
 *              "Let's Get Started" or "Skip".
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { MollyCharacter } from './MollyCharacter';
import { useTheme } from '@/theme/ThemeContext';
import { playSound } from '@/services/sound/SoundManager';

const MOLLY_WAVE_ANIM = require('../../../assets/images/molly/molly_wave.webp');
const MOLLY_IDLE_ANIM = require('../../../assets/images/molly/molly_idle.webp');
const MOLLY_WALK_ANIM = require('../../../assets/images/molly/molly_walk.webp');

type IntroClip = 'walk' | 'wave' | 'idle' | 'surprised';

interface MollyOnboardingIntroProps {
  onContinue: () => void;
  onSkip: () => void;
}

const MOLLY_SIZE = 224;

export function MollyOnboardingIntro({ onContinue, onSkip }: MollyOnboardingIntroProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const stageW = Math.max(320, width);
  const offRight = stageW / 2 + MOLLY_SIZE * 0.72;
  const offLeft = -(stageW / 2 + MOLLY_SIZE * 0.72);

  const [clip, setClip] = useState<IntroClip>('walk');
  const [headline, setHeadline] = useState("Hey there! I'm Molly.");
  const [subline, setSubline] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);

  const posX = useSharedValue(offLeft);
  const hopY = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => mounted && setReducedMotion(!!v))
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const clearAll = () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      cancelAnimation(posX);
      cancelAnimation(hopY);
      cancelAnimation(textOpacity);
    };

    const schedule = (fn: () => void, ms: number) => {
      const t = setTimeout(fn, ms);
      timersRef.current.push(t);
    };

    if (reducedMotion) {
      posX.value = 0;
      hopY.value = 0;
      textOpacity.value = 1;
      setClip('idle');
      setHeadline("Hey there! I'm Molly.");
      setSubline("I'm here to make learning easier, clearer and more fun.");
      return clearAll;
    }

    let cancelled = false;
    const setCaption = (h: string, s: string) => {
      textOpacity.value = withTiming(0, { duration: 150 });
      schedule(() => {
        if (cancelled) return;
        setHeadline(h);
        setSubline(s);
        textOpacity.value = withTiming(1, { duration: 320 });
      }, 160);
    };

    // Scene 1: Molly walks in from left using real 3D walk cycle
    playSound('welcome');
    posX.value = offLeft;
    setClip('walk');
    posX.value = withTiming(0, { duration: 1700, easing: Easing.out(Easing.cubic) });

    // Scene 2: Arrives center, waves & introduces herself
    schedule(() => {
      if (cancelled) return;
      setClip('wave');
      playSound('greeting');
      setCaption("Hey there! I'm Molly.", '');
    }, 1700);

    schedule(() => {
      if (cancelled) return;
      setCaption("Hey there! I'm Molly.", "I'm here to make learning easier, clearer and more fun.");
    }, 3000);

    schedule(() => {
      if (cancelled) return;
      setClip('idle');
    }, 5200);

    // Seamless walk-off / opposite-edge re-entry loop (Scenes 3, 4, 5, 6)
    const runWalkLoop = (firstLoop: boolean) => {
      if (cancelled) return;

      // Scene 3 & 4: Walk smoothly all the way past the right edge (no opacity fade!)
      setClip('walk');
      playSound('whoosh');
      posX.value = withTiming(offRight, { duration: 2200, easing: Easing.inOut(Easing.sin) });

      // Scene 5: Re-enter from opposite (left) edge
      schedule(() => {
        if (cancelled) return;
        posX.value = offLeft;
        setClip('walk');
        posX.value = withTiming(0, { duration: 1950, easing: Easing.out(Easing.cubic) });
      }, 2450);

      // Pause, surprised hop, "Oh! You're still here?"
      schedule(() => {
        if (cancelled) return;
        setClip('surprised');
        playSound('greeting');
        hopY.value = withSequence(
          withTiming(-18, { duration: 160, easing: Easing.out(Easing.quad) }),
          withSpring(0, { damping: 9, stiffness: 220 })
        );
        if (firstLoop) {
          setCaption("Oh! You're still here?", "Awesome — let's set up your personal study space!");
        } else {
          setCaption('Ready whenever you are!', "Tap Let's Get Started and we'll jump right in.");
        }
      }, 4450);

      // Friendly wave after surprise
      schedule(() => {
        if (cancelled) return;
        setClip('wave');
      }, 5450);

      // Settle into smiling idle
      schedule(() => {
        if (cancelled) return;
        setClip('idle');
      }, 7800);

      // Scene 6: Loop seamlessly
      schedule(() => {
        runWalkLoop(false);
      }, 9800);
    };

    schedule(() => {
      runWalkLoop(true);
    }, 6600);

    return () => {
      cancelled = true;
      clearAll();
    };
  }, [reducedMotion, offLeft, offRight, posX, hopY, textOpacity]);

  const mollyTrackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: posX.value }, { translateY: hopY.value }],
  }));

  const captionStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  return (
    <View style={styles.root}>
      {/* Top Skip bar */}
      <View style={styles.topBar}>
        <View style={[styles.badge, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}>
          <Ionicons name="sparkles" size={14} color={colors.mintDark} />
          <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '800' }}>Meet Molly</Text>
        </View>
        <AnimatedPressable
          onPress={() => {
            playSound('tap');
            onSkip();
          }}
          style={[styles.skipBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          accessibilityLabel="Skip introduction"
        >
          <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '800' }}>Skip</Text>
          <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
        </AnimatedPressable>
      </View>

      {/* Center Stage: full-width overflow-visible track so Molly walks cleanly beyond edges */}
      <View style={styles.stageWrap}>
        <View style={[styles.groundLine, { backgroundColor: colors.border }]} />
        <Animated.View style={[styles.mollyTrack, mollyTrackStyle]}>
          {reducedMotion ? (
            <MollyCharacter state="idle" size={168} companionId="molly" showShadow />
          ) : (
            <View style={{ width: MOLLY_SIZE, height: MOLLY_SIZE, alignItems: 'center', justifyContent: 'center' }}>
              {/* All 3 transparent 3D WebP layers stay mounted to guarantee zero-flicker transitions */}
              <ExpoImage
                source={MOLLY_WALK_ANIM}
                style={[styles.animLayer, { opacity: clip === 'walk' ? 1 : 0 }]}
                contentFit="contain"
                autoplay
              />
              <ExpoImage
                source={MOLLY_WAVE_ANIM}
                style={[styles.animLayer, { opacity: clip === 'wave' || clip === 'surprised' ? 1 : 0 }]}
                contentFit="contain"
                autoplay
              />
              <ExpoImage
                source={MOLLY_IDLE_ANIM}
                style={[styles.animLayer, { opacity: clip === 'idle' ? 1 : 0 }]}
                contentFit="contain"
                autoplay
              />

              {/* Playful yellow exclamation marks on surprised beat */}
              {clip === 'surprised' && (
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <Svg width={MOLLY_SIZE} height={MOLLY_SIZE} viewBox="0 0 120 120">
                    <Rect x="90" y="10" width="5.5" height="15" rx="2.75" fill="#F5B400" transform="rotate(14 93 18)" />
                    <Circle cx="89" cy="31" r="3" fill="#F5B400" />
                    <Rect x="102" y="18" width="4.5" height="11" rx="2.25" fill="#F5B400" transform="rotate(28 104 23)" />
                  </Svg>
                </View>
              )}

              {/* Subtle soft floor shadow */}
              <View style={styles.floorShadow} />
            </View>
          )}
        </Animated.View>
      </View>

      {/* Speech Card */}
      <Animated.View
        style={[
          styles.speechCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
          captionStyle,
        ]}
      >
        <Text style={[styles.headline, { color: colors.text }]}>{headline}</Text>
        {subline ? (
          <Text style={[styles.subline, { color: colors.textSecondary }]}>{subline}</Text>
        ) : null}
      </Animated.View>

      {/* Bottom Primary CTA — user never has to wait for the animation */}
      <View style={styles.footer}>
        <AnimatedPressable
          onPress={() => {
            playSound('select');
            onContinue();
          }}
          style={[styles.cta, { backgroundColor: colors.coral }]}
        >
          <Text style={styles.ctaText}>Let&apos;s Get Started</Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </AnimatedPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  stageWrap: {
    width: '100%',
    height: 256,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  mollyTrack: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  animLayer: {
    position: 'absolute',
    width: MOLLY_SIZE,
    height: MOLLY_SIZE,
  },
  floorShadow: {
    position: 'absolute',
    bottom: 14,
    width: MOLLY_SIZE * 0.44,
    height: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.13)',
  },
  groundLine: {
    position: 'absolute',
    bottom: 24,
    left: 28,
    right: 28,
    height: 2,
    borderRadius: 2,
    opacity: 0.45,
  },
  speechCard: {
    marginHorizontal: 24,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 18,
    minHeight: 108,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  headline: {
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
  },
  subline: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 10,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
});

export default MollyOnboardingIntro;
