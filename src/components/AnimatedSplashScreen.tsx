import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { BrandAssets } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';

const SPLASH_BG = '#181E1C';
const SPLASH_SAGE = '#579A70';
const SPLASH_CORAL = '#F07867';
const SPLASH_IVORY = '#FFF9F5';

interface AnimatedSplashScreenProps {
  ready: boolean;
}

/**
 * Seamless Stage-B Brand Reveal Splash Overlay for LearnyMol.
 * Matches the native `expo-splash-screen` (#181E1C + centered emblem) pixel-for-pixel,
 * then animates a spring emblem entrance, breathing sage aura, wordmark + tagline reveal,
 * sleek coral-to-sage progress bar, and smooth fade-out into the app.
 */
export function AnimatedSplashScreen({ ready }: AnimatedSplashScreenProps) {
  const { reducedMotion } = useTheme();
  const [visible, setVisible] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);

  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const overlayScale = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.86)).current;
  const logoOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const textOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const textTranslateY = useRef(new Animated.Value(reducedMotion ? 0 : 14)).current;
  const haloScale = useRef(new Animated.Value(0.92)).current;
  const haloOpacity = useRef(new Animated.Value(0.22)).current;
  const barProgress = useRef(new Animated.Value(0.08)).current;

  // Hide native splash once our pixel-matched React overlay is mounted
  useEffect(() => {
    if (Platform.OS !== 'web') {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  // Entrance choreography + minimum display timer (~1.3s so animation feels intentional, never rushed)
  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), reducedMotion ? 350 : 1250);

    if (reducedMotion) {
      barProgress.setValue(1);
      return () => clearTimeout(timer);
    }

    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 6,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(180),
        Animated.parallel([
          Animated.timing(textOpacity, {
            toValue: 1,
            duration: 460,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(textTranslateY, {
            toValue: 0,
            duration: 460,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.timing(barProgress, {
        toValue: 0.92,
        duration: 1150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();

    const haloLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(haloScale, {
            toValue: 1.12,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.38,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(haloScale, {
            toValue: 0.94,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.18,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    haloLoop.start();

    return () => {
      clearTimeout(timer);
      haloLoop.stop();
    };
  }, [barProgress, haloOpacity, haloScale, logoOpacity, logoScale, reducedMotion, textOpacity, textTranslateY]);

  // Smooth fade + subtle zoom-out once hydrated AND minimum reveal time elapsed
  useEffect(() => {
    if (!ready || !minElapsed) return;
    Animated.timing(barProgress, {
      toValue: 1,
      duration: 160,
      useNativeDriver: false,
    }).start();

    Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: reducedMotion ? 160 : 380,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(overlayScale, {
        toValue: reducedMotion ? 1 : 1.04,
        duration: reducedMotion ? 160 : 380,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => setVisible(false));
  }, [barProgress, minElapsed, overlayOpacity, overlayScale, ready, reducedMotion]);

  if (!visible) return null;

  const barWidth = barProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          opacity: overlayOpacity,
          transform: [{ scale: overlayScale }],
        },
      ]}
    >
      {/* Subtle breathing sage aura behind the emblem */}
      <Animated.View
        style={[
          styles.halo,
          {
            opacity: haloOpacity,
            transform: [{ scale: haloScale }],
          },
        ]}
      />

      {/* Centered LearnyMol Emblem */}
      <Animated.View
        style={[
          styles.logoWrap,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          },
        ]}
      >
        <Image source={BrandAssets.splashIcon} style={styles.logo} resizeMode="contain" />
      </Animated.View>

      {/* Wordmark + Tagline */}
      <Animated.View
        style={[
          styles.brandBlock,
          {
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
          },
        ]}
      >
        <Text style={styles.wordmark}>
          Learny<Text style={styles.wordmarkAccent}>Mol</Text>
        </Text>
        <Text style={styles.tagline}>Your AI Study Companion</Text>
      </Animated.View>

      {/* Sleek bottom loading bar */}
      <View style={styles.footer}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: barWidth }]} />
        </View>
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
    backgroundColor: SPLASH_BG,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  halo: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: SPLASH_SAGE,
  },
  logoWrap: {
    width: 210,
    height: 210,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 210,
    height: 210,
  },
  brandBlock: {
    alignItems: 'center',
    marginTop: 10,
    gap: 6,
  },
  wordmark: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.8,
    color: SPLASH_IVORY,
  },
  wordmarkAccent: {
    color: SPLASH_SAGE,
  },
  tagline: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: 'rgba(255, 249, 245, 0.68)',
  },
  footer: {
    position: 'absolute',
    bottom: 56,
    width: 168,
    alignItems: 'center',
  },
  progressTrack: {
    width: '100%',
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 249, 245, 0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: SPLASH_CORAL,
  },
});
