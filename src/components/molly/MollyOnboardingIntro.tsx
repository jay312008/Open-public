/**
 * MollyOnboardingIntro
 * ------------------------------------------------------------
 * Full-screen animated welcome sequence introducing Molly on first launch:
 *   Scene 1: Molly walks in, looks at the user, says "Hey there! I'm Molly."
 *            then "I'm here to make learning easier, clearer and more fun."
 *   Scene 2: Molly waves happily.
 *   Scene 3 & 4: Molly turns and walks smoothly all the way past the right edge
 *                (true off-screen translation, no opacity fade).
 *   Scene 5: Molly re-enters from the left edge, pauses, reacts surprised
 *            ("Oh! You're still here?") and gives another friendly greeting.
 *   Scene 6: Seamless continuous walk-off / re-enter loop until the user taps
 *            "Let's Get Started" or "Skip".
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { MollyCharacter, MollyAnimationState } from './MollyCharacter';
import { useTheme } from '@/theme/ThemeContext';
import { playSound } from '@/services/sound/SoundManager';

interface MollyOnboardingIntroProps {
  onContinue: () => void;
  onSkip: () => void;
}

const MOLLY_SIZE = 168;

export function MollyOnboardingIntro({ onContinue, onSkip }: MollyOnboardingIntroProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const stageW = Math.max(320, width);
  const offRight = stageW / 2 + MOLLY_SIZE * 0.85;
  const offLeft = -(stageW / 2 + MOLLY_SIZE * 0.85);

  const [mollyState, setMollyState] = useState<MollyAnimationState>('walkRight');
  const [headline, setHeadline] = useState("Hey there! I'm Molly.");
  const [subline, setSubline] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);

  const posX = useSharedValue(offLeft);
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
      cancelAnimation(textOpacity);
    };

    const schedule = (fn: () => void, ms: number) => {
      const t = setTimeout(fn, ms);
      timersRef.current.push(t);
    };

    if (reducedMotion) {
      posX.value = 0;
      textOpacity.value = 1;
      setMollyState('idle');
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

    // Scene 1: Enter from left into center
    playSound('welcome');
    posX.value = offLeft;
    setMollyState('walkRight');
    posX.value = withTiming(0, { duration: 1350, easing: Easing.out(Easing.cubic) });

    schedule(() => {
      if (cancelled) return;
      setMollyState('look');
      setCaption("Hey there! I'm Molly.", '');
    }, 1350);

    schedule(() => {
      if (cancelled) return;
      setMollyState('idle');
      setCaption("Hey there! I'm Molly.", "I'm here to make learning easier, clearer and more fun.");
    }, 2500);

    // Scene 2: Wave
    schedule(() => {
      if (cancelled) return;
      setMollyState('wave');
      playSound('greeting');
    }, 4100);

    // Seamless loop helper (Scenes 3, 4, 5, 6)
    const runWalkLoop = (firstLoop: boolean) => {
      if (cancelled) return;

      // Scene 3 & 4: Walk smoothly all the way past the right edge (no opacity fade!)
      setMollyState('walkRight');
      playSound('whoosh');
      posX.value = withTiming(offRight, { duration: 1950, easing: Easing.inOut(Easing.sin) });

      // Scene 5: Re-enter from opposite (left) edge
      schedule(() => {
        if (cancelled) return;
        // Instant reposition only while completely off-screen beyond viewport edge
        posX.value = offLeft;
        setMollyState('walkRight');
        posX.value = withTiming(0, { duration: 1650, easing: Easing.out(Easing.cubic) });
      }, 2250);

      // Pause, look at user, surprised expression
      schedule(() => {
        if (cancelled) return;
        setMollyState('surprised');
        playSound('greeting');
        if (firstLoop) {
          setCaption("Oh! You're still here?", "Awesome — let's set up your personal study space!");
        } else {
          setCaption('Ready whenever you are!', "Tap Let's Get Started and we'll jump right in.");
        }
      }, 3950);

      // Friendly wave after surprise
      schedule(() => {
        if (cancelled) return;
        setMollyState('greet');
      }, 5150);

      // Settle into gentle idle before looping again
      schedule(() => {
        if (cancelled) return;
        setMollyState('idle');
      }, 6800);

      // Scene 6: Continue seamless loop
      schedule(() => {
        runWalkLoop(false);
      }, 8600);
    };

    schedule(() => {
      runWalkLoop(true);
    }, 5900);

    return () => {
      cancelled = true;
      clearAll();
    };
  }, [reducedMotion, offLeft, offRight, posX, textOpacity]);

  const mollyTrackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: posX.value }],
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
        {/* Soft decorative ground track */}
        <View style={[styles.groundLine, { backgroundColor: colors.border }]} />
        <Animated.View style={[styles.mollyTrack, mollyTrackStyle]}>
          <MollyCharacter state={mollyState} size={MOLLY_SIZE} companionId="molly" showShadow />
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
    height: 230,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  mollyTrack: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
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
