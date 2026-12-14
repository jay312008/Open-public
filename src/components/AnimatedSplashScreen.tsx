import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { BrandAssets } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';

interface AnimatedSplashScreenProps {
  ready: boolean;
}

/**
 * Signature LearnyMol Splash Screen:
 * 1. Real LearnyMol mascot logo appears centered in the middle of the screen.
 * 2. Smooth slow-motion glide: logo shifts cleanly to the left while gently scaling to lockup size.
 * 3. Simultaneously, "LearnyMol" emerges smoothly in slow motion beside the logo from a clipped mask.
 * 4. Holds briefly on the balanced lockup, then fades cleanly into the app.
 */
export function AnimatedSplashScreen({ ready }: AnimatedSplashScreenProps) {
  const { isDark, colors, reducedMotion } = useTheme();
  const [visible, setVisible] = useState(true);
  const [animDone, setAnimDone] = useState(false);

  // Master reveal progress: 0 = logo centered alone -> 1 = logo on left + "LearnyMol" fully revealed
  const reveal = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const logoEntrance = useRef(new Animated.Value(reducedMotion ? 1 : 0.92)).current;
  const overlayOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (Platform.OS !== 'web') {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      const t = setTimeout(() => setAnimDone(true), 450);
      return () => clearTimeout(t);
    }

    const sequence = Animated.sequence([
      // Phase 1: Logo holds & settles cleanly in the exact center of the screen
      Animated.timing(logoEntrance, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.delay(220),
      // Phase 2: Slow-motion glide to the left + "LearnyMol" sliding out smoothly beside it
      Animated.timing(reveal, {
        toValue: 1,
        duration: 1150,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }),
      // Phase 3: Clean hold so the user reads the full brand lockup comfortably
      Animated.delay(520),
    ]);

    sequence.start(({ finished }) => {
      if (finished) setAnimDone(true);
    });

    return () => sequence.stop();
  }, [logoEntrance, reducedMotion, reveal]);

  // Smooth fade-out once both animation AND app hydration are complete
  useEffect(() => {
    if (!ready || !animDone) return;
    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: reducedMotion ? 160 : 420,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(() => setVisible(false));
  }, [animDone, overlayOpacity, ready, reducedMotion]);

  if (!visible) return null;

  // Logo starts dead-center (translateX = 0), then glides left (-88px) as text emerges
  const logoTranslateX = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -88],
  });
  const logoScale = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.72],
  });

  // "LearnyMol" text emerges smoothly from behind the logo in slow motion
  const textTranslateX = reveal.interpolate({
    inputRange: [0, 0.18, 1],
    outputRange: [-54, -46, 0],
  });
  const textOpacity = reveal.interpolate({
    inputRange: [0, 0.22, 0.85, 1],
    outputRange: [0, 0, 0.92, 1],
  });

  const bg = isDark ? '#151B19' : colors.background;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          backgroundColor: bg,
          opacity: overlayOpacity,
        },
      ]}
    >
      <View style={styles.lockupStage}>
        {/* Masked text container positioned to the right of the final logo resting spot */}
        <View style={styles.textMask}>
          <Animated.View
            style={{
              opacity: textOpacity,
              transform: [{ translateX: textTranslateX }],
            }}
          >
            <Text
              style={[
                styles.wordmark,
                { color: isDark ? '#FFF9F5' : colors.text },
              ]}
              numberOfLines={1}
            >
              Learny<Text style={{ color: colors.mintDark }}>Mol</Text>
            </Text>
          </Animated.View>
        </View>

        {/* Real LearnyMol Logo: starts dead-center, glides smoothly to the left */}
        <Animated.View
          style={[
            styles.logoCenter,
            {
              transform: [
                { translateX: logoTranslateX },
                { scale: Animated.multiply(logoEntrance, logoScale) },
              ],
            },
          ]}
        >
          <Image
            source={BrandAssets.mascotTransparent}
            style={styles.logoImg}
            resizeMode="contain"
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  lockupStage: {
    width: 300,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCenter: {
    position: 'absolute',
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    width: 108,
    height: 108,
  },
  textMask: {
    position: 'absolute',
    left: 106,
    right: 0,
    height: 56,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.9,
  },
});
