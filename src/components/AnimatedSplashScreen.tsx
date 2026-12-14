import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { BrandAssets } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';

interface AnimatedSplashScreenProps {
  ready: boolean;
}

/**
 * Signature LearnyMol Splash Screen (Web + Mobile, Light + Dark Mode):
 * 1. Real LearnyMol mascot logo pops softly in the exact center with a subtle sage halo.
 * 2. Slow-motion glide: logo slides smoothly to the left with a gentle organic tilt settle (-4deg -> 0deg).
 * 3. Simultaneously, "LearnyMol" emerges smoothly in slow motion beside the logo from a clipped mask,
 *    followed by a sleek coral-to-sage accent underline sweep beneath the wordmark.
 * 4. Brief clean hold on the balanced lockup, then a silky fade-out into the app.
 */
export function AnimatedSplashScreen({ ready }: AnimatedSplashScreenProps) {
  const { isDark, colors, reducedMotion } = useTheme();
  const [visible, setVisible] = useState(true);
  const [animDone, setAnimDone] = useState(false);

  // Master reveal progress: 0 = logo centered alone -> 1 = logo on left + "LearnyMol" revealed
  const reveal = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const logoEntrance = useRef(new Animated.Value(reducedMotion ? 1 : 0.88)).current;
  const logoOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const haloOpacity = useRef(new Animated.Value(reducedMotion ? 0.16 : 0)).current;
  const underlineScale = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const overlayOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (Platform.OS !== 'web') {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      const t = setTimeout(() => setAnimDone(true), 420);
      return () => clearTimeout(t);
    }

    const sequence = Animated.sequence([
      // Phase 1: Soft spring pop + subtle sage halo bloom in the exact center
      Animated.parallel([
        Animated.spring(logoEntrance, {
          toValue: 1,
          friction: 6,
          tension: 95,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(haloOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(180),
      // Phase 2: Slow-motion glide to the left + "LearnyMol" sliding out smoothly beside it
      Animated.timing(reveal, {
        toValue: 1,
        duration: 1120,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }),
      // Phase 3: Crisp accent underline sweep beneath "LearnyMol"
      Animated.timing(underlineScale, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // Phase 4: Clean beat to admire the lockup
      Animated.delay(380),
    ]);

    sequence.start(({ finished }) => {
      if (finished) setAnimDone(true);
    });

    return () => sequence.stop();
  }, [haloOpacity, logoEntrance, logoOpacity, reducedMotion, reveal, underlineScale]);

  // Smooth fade-out once both animation AND app hydration are complete
  useEffect(() => {
    if (!ready || !animDone) return;
    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: reducedMotion ? 160 : 380,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(() => setVisible(false));
  }, [animDone, overlayOpacity, ready, reducedMotion]);

  if (!visible) return null;

  // Logo starts dead-center (translateX = 0), glides left (-88px) with a subtle organic tilt
  const logoTranslateX = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -88],
  });
  const logoScale = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.72],
  });
  const logoRotate = reveal.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: ['0deg', '-5deg', '0deg'],
  });

  // Soft sage halo follows the logo and gently settles in size
  const haloScale = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.74],
  });

  // "LearnyMol" emerges smoothly from behind the logo in slow motion
  const textTranslateX = reveal.interpolate({
    inputRange: [0, 0.16, 1],
    outputRange: [-58, -48, 0],
  });
  const textOpacity = reveal.interpolate({
    inputRange: [0, 0.2, 0.82, 1],
    outputRange: [0, 0, 0.94, 1],
  });

  const bg = isDark ? '#151B19' : '#FFF9F5';
  const learnyColor = isDark ? '#FFF9F5' : '#1F2937';
  const molColor = isDark ? '#63C285' : '#3E8E5A';
  const haloColor = isDark ? 'rgba(99, 194, 133, 0.14)' : 'rgba(87, 154, 112, 0.13)';
  const accentBarColor = isDark ? '#F07867' : '#E96355';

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
        {/* Masked wordmark + tasteful accent underline sweep */}
        <View style={styles.textMask}>
          <Animated.View
            style={{
              opacity: textOpacity,
              transform: [{ translateX: textTranslateX }],
            }}
          >
            <Text style={[styles.wordmark, { color: learnyColor }]} numberOfLines={1}>
              Learny<Text style={{ color: molColor }}>Mol</Text>
            </Text>
            <View style={styles.underlineTrack}>
              <Animated.View
                style={[
                  styles.underlineBar,
                  {
                    backgroundColor: accentBarColor,
                    transform: [{ scaleX: underlineScale }],
                  },
                ]}
              />
            </View>
          </Animated.View>
        </View>

        {/* Subtle sage halo behind the logo */}
        <Animated.View
          style={[
            styles.logoHalo,
            {
              backgroundColor: haloColor,
              opacity: haloOpacity,
              transform: [{ translateX: logoTranslateX }, { scale: haloScale }],
            },
          ]}
        />

        {/* Real LearnyMol Logo: starts dead-center, glides smoothly left with subtle organic tilt */}
        <Animated.View
          style={[
            styles.logoCenter,
            {
              opacity: logoOpacity,
              transform: [
                { translateX: logoTranslateX },
                { rotate: logoRotate },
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
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoHalo: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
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
    height: 64,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.9,
  },
  underlineTrack: {
    marginTop: 4,
    width: 72,
    height: 3.5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  underlineBar: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
  },
});
