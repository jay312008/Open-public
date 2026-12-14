import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, useColorScheme, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import * as SplashScreen from 'expo-splash-screen';
import { BrandAssets } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';

const LETTERS = [
  { ch: 'L', mol: false },
  { ch: 'e', mol: false },
  { ch: 'a', mol: false },
  { ch: 'r', mol: false },
  { ch: 'n', mol: false },
  { ch: 'y', mol: false },
  { ch: 'M', mol: true },
  { ch: 'o', mol: true },
  { ch: 'l', mol: true },
];

interface AnimatedSplashScreenProps {
  ready: boolean;
}

/**
 * LearnyMol Splash — V1 Sprout Bloom (Native Android, iOS & Web)
 * Starts instantaneously on the exact OS Light (#FFF5F8) / Dark (#081C10) canvas
 * with zero static logo beforehand:
 * 1. Energy leaf-seed drop + dual expanding ripple rings
 * 2. Organic emerald blob bloom + soft radial aura
 * 3. Real LearnyMol mascot pop-in + 4 twinkling star sparkles
 * 4. Open book-sprout mark + staggered letter-by-letter "LearnyMol" reveal
 * 5. "Your AI Learning Companion" italic tagline + animated curved green swoop
 * 6. Gradient progress bar + "Ready to learn!" -> smooth scale-fade exit
 */
export function AnimatedSplashScreen({ ready }: AnimatedSplashScreenProps) {
  const systemScheme = useColorScheme();
  const { isDark: themeIsDark, mode, reducedMotion } = useTheme();
  const isDark = mode === 'system' ? systemScheme === 'dark' : themeIsDark;
  const [visible, setVisible] = useState(true);
  const [animDone, setAnimDone] = useState(false);

  // Stage exit
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const overlayScale = useRef(new Animated.Value(1)).current;

  // 1. Seed & ripples
  const seedY = useRef(new Animated.Value(-150)).current;
  const seedScale = useRef(new Animated.Value(0.35)).current;
  const seedOpacity = useRef(new Animated.Value(0)).current;
  const r1Scale = useRef(new Animated.Value(0.25)).current;
  const r1Opacity = useRef(new Animated.Value(0)).current;
  const r2Scale = useRef(new Animated.Value(0.25)).current;
  const r2Opacity = useRef(new Animated.Value(0)).current;

  // 2. Blob & aura
  const auraOpacity = useRef(new Animated.Value(0)).current;
  const blobScale = useRef(new Animated.Value(0.18)).current;
  const blobOpacity = useRef(new Animated.Value(0)).current;
  const blobRotate = useRef(new Animated.Value(-14)).current;

  // 3. Molly mascot & 4 sparkles
  const mollyY = useRef(new Animated.Value(56)).current;
  const mollyScale = useRef(new Animated.Value(0.62)).current;
  const mollyOpacity = useRef(new Animated.Value(0)).current;
  const mollyFloat = useRef(new Animated.Value(0)).current;
  const sp1 = useRef(new Animated.Value(0)).current;
  const sp2 = useRef(new Animated.Value(0)).current;
  const sp3 = useRef(new Animated.Value(0)).current;
  const sp4 = useRef(new Animated.Value(0)).current;

  // 4. Book mark & staggered 9 letters
  const bookScale = useRef(new Animated.Value(0.35)).current;
  const bookOpacity = useRef(new Animated.Value(0)).current;
  const charAnims = useRef(LETTERS.map(() => new Animated.Value(0))).current;

  // 5. Tagline & swoop underline
  const tagOpacity = useRef(new Animated.Value(0)).current;
  const tagY = useRef(new Animated.Value(14)).current;
  const swoopDash = useRef(new Animated.Value(220)).current;
  const swoopOpacity = useRef(new Animated.Value(0)).current;

  // 6. Footer loader
  const footerOpacity = useRef(new Animated.Value(0)).current;
  const footerY = useRef(new Animated.Value(12)).current;
  const loaderProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS !== 'web') {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      blobOpacity.setValue(1);
      blobScale.setValue(1);
      blobRotate.setValue(0);
      mollyOpacity.setValue(1);
      mollyScale.setValue(1);
      mollyY.setValue(0);
      bookOpacity.setValue(1);
      bookScale.setValue(1);
      charAnims.forEach((a) => a.setValue(1));
      tagOpacity.setValue(1);
      tagY.setValue(0);
      swoopDash.setValue(0);
      swoopOpacity.setValue(1);
      footerOpacity.setValue(1);
      footerY.setValue(0);
      loaderProgress.setValue(1);
      const t = setTimeout(() => setAnimDone(true), 600);
      return () => clearTimeout(t);
    }

    const easeSoft = Easing.bezier(0.22, 1, 0.36, 1);
    const easeArcade = Easing.bezier(0.12, 1.4, 0.28, 1);

    // Phase 1: Seed drop + dual ripple rings
    Animated.sequence([
      Animated.parallel([
        Animated.timing(seedOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(seedY, { toValue: 8, duration: 280, easing: easeSoft, useNativeDriver: true }),
        Animated.timing(seedScale, { toValue: 1.15, duration: 280, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(seedY, { toValue: -14, duration: 140, useNativeDriver: true }),
        Animated.timing(seedScale, { toValue: 1.9, duration: 220, useNativeDriver: true }),
        Animated.timing(seedOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]),
    ]).start();

    Animated.sequence([
      Animated.delay(340),
      Animated.parallel([
        Animated.timing(r1Scale, { toValue: 3.8, duration: 820, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(r1Opacity, { toValue: 0.72, duration: 120, useNativeDriver: true }),
          Animated.timing(r1Opacity, { toValue: 0, duration: 700, useNativeDriver: true }),
        ]),
      ]),
    ]).start();

    Animated.sequence([
      Animated.delay(460),
      Animated.parallel([
        Animated.timing(r2Scale, { toValue: 4.1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(r2Opacity, { toValue: 0.55, duration: 120, useNativeDriver: true }),
          Animated.timing(r2Opacity, { toValue: 0, duration: 780, useNativeDriver: true }),
        ]),
      ]),
    ]).start();

    // Phase 2: Aura & Organic Green Blob bloom
    Animated.sequence([
      Animated.delay(400),
      Animated.parallel([
        Animated.timing(auraOpacity, { toValue: 1, duration: 820, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(blobOpacity, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.timing(blobScale, { toValue: 1, duration: 740, easing: easeArcade, useNativeDriver: true }),
        Animated.timing(blobRotate, { toValue: 0, duration: 740, easing: easeArcade, useNativeDriver: true }),
      ]),
    ]).start();

    // Phase 3: Molly pop-in + gentle idle float + 4 sparkles
    Animated.sequence([
      Animated.delay(680),
      Animated.parallel([
        Animated.timing(mollyOpacity, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.timing(mollyY, { toValue: 0, duration: 780, easing: easeArcade, useNativeDriver: true }),
        Animated.timing(mollyScale, { toValue: 1, duration: 780, easing: easeArcade, useNativeDriver: true }),
      ]),
    ]).start();

    const idleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(mollyFloat, { toValue: -6, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(mollyFloat, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const idleTimer = setTimeout(() => idleLoop.start(), 1500);

    const startSparkle = (val: Animated.Value, delay: number) =>
      Animated.sequence([
        Animated.delay(delay),
        Animated.loop(
          Animated.sequence([
            Animated.timing(val, { toValue: 1, duration: 680, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(val, { toValue: 0.2, duration: 920, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ])
        ),
      ]).start();

    startSparkle(sp1, 1020);
    startSparkle(sp2, 1220);
    startSparkle(sp3, 1380);
    startSparkle(sp4, 1520);

    // Phase 4: Open book-sprout mark + staggered LearnyMol letters
    Animated.sequence([
      Animated.delay(1120),
      Animated.parallel([
        Animated.timing(bookOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.timing(bookScale, { toValue: 1, duration: 620, easing: easeArcade, useNativeDriver: true }),
      ]),
    ]).start();

    Animated.sequence([
      Animated.delay(1200),
      Animated.stagger(
        45,
        charAnims.map((a) =>
          Animated.timing(a, {
            toValue: 1,
            duration: 520,
            easing: easeArcade,
            useNativeDriver: true,
          })
        )
      ),
    ]).start();

    // Phase 5: Tagline + curved swoop draw
    Animated.sequence([
      Animated.delay(1720),
      Animated.parallel([
        Animated.timing(tagOpacity, { toValue: 1, duration: 520, easing: easeSoft, useNativeDriver: true }),
        Animated.timing(tagY, { toValue: 0, duration: 520, easing: easeSoft, useNativeDriver: true }),
      ]),
    ]).start();

    Animated.sequence([
      Animated.delay(1900),
      Animated.parallel([
        Animated.timing(swoopOpacity, { toValue: 1, duration: 220, useNativeDriver: false }),
        Animated.timing(swoopDash, { toValue: 0, duration: 640, easing: easeSoft, useNativeDriver: false }),
      ]),
    ]).start();

    // Phase 6: Footer loader fill
    Animated.sequence([
      Animated.delay(1820),
      Animated.parallel([
        Animated.timing(footerOpacity, { toValue: 1, duration: 420, useNativeDriver: true }),
        Animated.timing(footerY, { toValue: 0, duration: 420, useNativeDriver: true }),
        Animated.timing(loaderProgress, {
          toValue: 1,
          duration: 1380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ]).start();

    const finishTimer = setTimeout(() => setAnimDone(true), 3350);

    return () => {
      clearTimeout(idleTimer);
      clearTimeout(finishTimer);
      idleLoop.stop();
    };
  }, [
    auraOpacity,
    blobOpacity,
    blobRotate,
    blobScale,
    bookOpacity,
    bookScale,
    charAnims,
    footerOpacity,
    footerY,
    loaderProgress,
    mollyFloat,
    mollyOpacity,
    mollyScale,
    mollyY,
    r1Opacity,
    r1Scale,
    r2Opacity,
    r2Scale,
    reducedMotion,
    seedOpacity,
    seedScale,
    seedY,
    sp1,
    sp2,
    sp3,
    sp4,
    swoopDash,
    swoopOpacity,
    tagOpacity,
    tagY,
  ]);

  // Smooth scale + fade exit once animation AND app hydration complete
  useEffect(() => {
    if (!ready || !animDone) return;
    Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: reducedMotion ? 160 : 440,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(overlayScale, {
        toValue: reducedMotion ? 1 : 1.04,
        duration: reducedMotion ? 160 : 440,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => setVisible(false));
  }, [animDone, overlayOpacity, overlayScale, ready, reducedMotion]);

  if (!visible) return null;

  const bg = isDark ? '#081C10' : '#FFF5F8';
  const brandDark = isDark ? '#ECFAE8' : '#0A3413';
  const molGreen = isDark ? '#7FD912' : '#44A50C';
  const taglineColor = isDark ? '#B4E2B8' : '#164420';
  const trackBg = isDark ? 'rgba(236, 250, 232, 0.14)' : 'rgba(16, 70, 26, 0.10)';
  const statusColor = isDark ? 'rgba(196, 236, 202, 0.76)' : 'rgba(20, 62, 29, 0.65)';
  const auraBg = isDark ? 'rgba(122, 224, 18, 0.24)' : 'rgba(114, 212, 16, 0.24)';

  const blobRotStr = blobRotate.interpolate({
    inputRange: [-14, 0],
    outputRange: ['-14deg', '0deg'],
  });
  const loaderWidth = loaderProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const renderSparkle = (anim: Animated.Value, style: any, fill: string, size: number) => (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sparkle,
        style,
        {
          opacity: anim,
          transform: [
            {
              scale: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.35, 1.1],
              }),
            },
          ],
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path fill={fill} d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z" />
      </Svg>
    </Animated.View>
  );

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          backgroundColor: bg,
          opacity: overlayOpacity,
          transform: [{ scale: overlayScale }],
        },
      ]}
    >
      {/* 1. Energy Seed & Dual Ripple Rings */}
      <View style={styles.seedLayer} pointerEvents="none">
        <Animated.View
          style={[
            styles.rippleRing,
            {
              borderColor: 'rgba(110, 204, 15, 0.55)',
              opacity: r1Opacity,
              transform: [{ scale: r1Scale }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.rippleRing,
            {
              borderWidth: 1.5,
              borderColor: 'rgba(255, 198, 26, 0.52)',
              opacity: r2Opacity,
              transform: [{ scale: r2Scale }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.energySeed,
            {
              opacity: seedOpacity,
              transform: [{ translateY: seedY }, { rotate: '-45deg' }, { scale: seedScale }],
            },
          ]}
        />
      </View>

      {/* Main Center Lockup */}
      <View style={styles.lockup}>
        {/* 2 & 3. Organic Blob + Molly Mascot + 4 Twinkling Sparkles */}
        <View style={styles.mascotStage}>
          <Animated.View style={[styles.blobAura, { backgroundColor: auraBg, opacity: auraOpacity }]} />

          <Animated.View
            style={[
              styles.organicBlob,
              {
                opacity: blobOpacity,
                transform: [{ scale: blobScale }, { rotate: blobRotStr }],
              },
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 320 320">
              <Defs>
                <LinearGradient id="lmBlobGrad" x1="25%" y1="5%" x2="75%" y2="95%">
                  <Stop offset="0%" stopColor="#80D711" />
                  <Stop offset="52%" stopColor="#48A40E" />
                  <Stop offset="100%" stopColor="#237A0C" />
                </LinearGradient>
              </Defs>
              <Path
                fill="url(#lmBlobGrad)"
                d="M158,18 C210,16 250,48 258,104 C265,148 300,174 294,220 C288,268 238,298 168,296 C100,294 34,274 26,216 C18,162 56,142 64,96 C72,44 108,20 158,18 Z"
              />
            </Svg>
          </Animated.View>

          {renderSparkle(sp1, { top: 18, right: 6 }, '#FFC815', 22)}
          {renderSparkle(sp2, { top: 54, right: -6 }, '#FFD94A', 15)}
          {renderSparkle(sp3, { top: 12, left: 20 }, '#86E01C', 16)}
          {renderSparkle(sp4, { bottom: 38, left: -2 }, '#FFC815', 14)}

          <Animated.View
            style={[
              styles.mollyWrap,
              {
                opacity: mollyOpacity,
                transform: [
                  { translateY: Animated.add(mollyY, mollyFloat) },
                  { scale: mollyScale },
                ],
              },
            ]}
          >
            <Image
              source={BrandAssets.mascotTransparent}
              style={styles.mollyAsset}
              resizeMode="contain"
            />
          </Animated.View>
        </View>

        {/* 4. Book-Sprout Mark + Staggered "LearnyMol" Wordmark */}
        <View style={styles.brandRow}>
          <Animated.View
            style={[
              styles.bookMark,
              {
                opacity: bookOpacity,
                transform: [{ scale: bookScale }],
              },
            ]}
          >
            <Svg width={54} height={45} viewBox="0 0 100 84">
              <Defs>
                <LinearGradient id="lmBookGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor="#8DE218" />
                  <Stop offset="55%" stopColor="#4EB00E" />
                  <Stop offset="100%" stopColor="#277D0C" />
                </LinearGradient>
              </Defs>
              <Path
                fill="#0A3A13"
                d="M8,22 C8,15 15,12 24,15 C36,19 46,26 50,33 C54,26 64,19 76,15 C85,12 92,15 92,22 L92,68 C92,74 86,77 77,77 C64,77 55,79 50,83 C45,79 36,77 23,77 C14,77 8,74 8,68 Z"
              />
              <Path
                fill="url(#lmBookGrad)"
                d="M14,14 C14,7 22,5 32,9 C42,13 48,20 50,26 C52,20 58,13 68,9 C78,5 86,7 86,14 L86,60 C86,66 80,69 72,69 C62,69 54,71 50,75 C46,71 38,69 28,69 C20,69 14,66 14,60 Z"
              />
              <G>
                <Path
                  fill="#FFFFFF"
                  d="M50,67 C48.2,67 47,65.5 47,63.2 L47,51 C36,52 27,44 26,31 C38,30 47,36 49.6,46.5 C50,43 52,37 56,33 C62,27 71,26 75,27 C74,41 65,51 53,51 L53,63.2 C53,65.5 51.8,67 50,67 Z"
                />
              </G>
            </Svg>
          </Animated.View>

          <View style={styles.wordmarkRow}>
            {LETTERS.map((item, idx) => {
              const anim = charAnims[idx];
              const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });
              const sc = anim.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] });
              return (
                <Animated.Text
                  key={`${item.ch}-${idx}`}
                  style={[
                    styles.wmChar,
                    {
                      color: item.mol ? molGreen : brandDark,
                      opacity: anim,
                      transform: [{ translateY: ty }, { scale: sc }],
                    },
                  ]}
                >
                  {item.ch}
                </Animated.Text>
              );
            })}
          </View>
        </View>

        {/* 5. Tagline + Curved Green Swoop */}
        <View style={styles.taglineWrap}>
          <Animated.Text
            style={[
              styles.tagline,
              {
                color: taglineColor,
                opacity: tagOpacity,
                transform: [{ translateY: tagY }],
              },
            ]}
          >
            Your AI Learning Companion
          </Animated.Text>
          <View style={styles.swoopWrap}>
            <Animated.View
              style={{
                width: 176,
                transform: [
                  {
                    scaleX: swoopDash.interpolate({
                      inputRange: [0, 220],
                      outputRange: [1, 0.01],
                    }),
                  },
                ],
                opacity: swoopOpacity,
                overflow: 'hidden',
              }}
            >
              <Svg width={176} height={16} viewBox="0 0 210 18">
                <Defs>
                  <LinearGradient id="lmSwoopGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0%" stopColor="#3E9C0C" />
                    <Stop offset="55%" stopColor="#7AD613" />
                    <Stop offset="100%" stopColor="#53B10E" />
                  </LinearGradient>
                </Defs>
                <Path
                  d="M8,13 Q105,1 202,11"
                  fill="none"
                  stroke="url(#lmSwoopGrad)"
                  strokeWidth={5.5}
                  strokeLinecap="round"
                />
              </Svg>
            </Animated.View>
          </View>
        </View>
      </View>

      {/* 6. Footer Progress Pill + Label */}
      <Animated.View
        style={[
          styles.footer,
          {
            opacity: footerOpacity,
            transform: [{ translateY: footerY }],
          },
        ]}
      >
        <View style={[styles.loaderTrack, { backgroundColor: trackBg }]}>
          <Animated.View
            style={[
              styles.loaderFill,
              {
                width: '100%',
                transform: [{ scaleX: loaderProgress }],
              },
            ]}
          />
        </View>
        <Text style={[styles.loaderLabel, { color: statusColor }]}>Ready to learn!</Text>
      </Animated.View>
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
  seedLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: -64 }],
  },
  energySeed: {
    width: 22,
    height: 22,
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
    borderBottomRightRadius: 11,
    borderBottomLeftRadius: 4,
    backgroundColor: '#66C812',
  },
  rippleRing: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2.5,
  },
  lockup: {
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: -24,
  },
  mascotStage: {
    width: 214,
    height: 214,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -6,
  },
  blobAura: {
    position: 'absolute',
    width: 196,
    height: 196,
    borderRadius: 98,
  },
  organicBlob: {
    position: 'absolute',
    width: 210,
    height: 210,
  },
  mollyWrap: {
    width: 186,
    height: 186,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mollyAsset: {
    width: '100%',
    height: '100%',
  },
  sparkle: {
    position: 'absolute',
    zIndex: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  bookMark: {
    width: 54,
    height: 45,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wmChar: {
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -0.6,
    lineHeight: 42,
  },
  taglineWrap: {
    alignItems: 'center',
    marginTop: 7,
  },
  tagline: {
    fontSize: 15.5,
    fontWeight: '800',
    fontStyle: 'italic',
  },
  swoopWrap: {
    marginTop: 3,
  },
  footer: {
    position: 'absolute',
    bottom: 38,
    alignItems: 'center',
    gap: 8,
  },
  loaderTrack: {
    width: 146,
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  loaderFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#66C812',
  },
  loaderLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
});
