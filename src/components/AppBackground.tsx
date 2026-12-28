import React, { createContext, useContext } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, interpolateColor } from 'react-native-reanimated';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { DARK_COLORS, LIGHT_COLORS } from '@/theme/tokens';

export const DesktopBackgroundContext = createContext<boolean>(false);

interface AppBackgroundProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function AppBackground({ children, style }: AppBackgroundProps) {
  const isNestedInDesktopShell = useContext(DesktopBackgroundContext);

  if (isNestedInDesktopShell) {
    return <View style={[styles.root, styles.transparent, style]}>{children}</View>;
  }

  return <AppBackgroundCanvas style={style}>{children}</AppBackgroundCanvas>;
}

const LIGHT_BG_PALETTES = {
  pink: {
    g0: '#FFF5F3',
    g1: '#FFF8F4',
    g2: '#FDEEEB',
    w1: '#FFE3DC',
    w2: '#FDE3EC',
    w3: '#FCE8E2',
  },
  blue: {
    g0: '#F2F8FF',
    g1: '#F7FBFF',
    g2: '#EBF4FF',
    w1: '#DCEEFF',
    w2: '#E2F0FF',
    w3: '#D9EBFF',
  },
  red: {
    g0: '#FFF4F4',
    g1: '#FFF7F7',
    g2: '#FDECEC',
    w1: '#FFD9D9',
    w2: '#FFE2E5',
    w3: '#FDDCDC',
  },
  yellow: {
    g0: '#FFFDF2',
    g1: '#FFFEF6',
    g2: '#FEF7DF',
    w1: '#FFF0BD',
    w2: '#FEF3C7',
    w3: '#FDEEB8',
  },
};

function AppBackgroundCanvas({ children, style }: AppBackgroundProps) {
  const { themeProgress, isDark, backgroundStyle } = useTheme();
  const pal = LIGHT_BG_PALETTES[backgroundStyle] ?? LIGHT_BG_PALETTES.pink;

  const containerStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      themeProgress.value,
      [0, 1],
      [LIGHT_COLORS.background, DARK_COLORS.background]
    ),
  }));

  const lightOpacity = useAnimatedStyle(() => ({
    opacity: 1 - themeProgress.value,
  }));

  const darkOpacity = useAnimatedStyle(() => ({
    opacity: themeProgress.value,
  }));

  return (
    <Animated.View style={[styles.root, containerStyle, style]}>
      {/* Light mode selectable soft atmospheric waves (Pink default, Blue, Red, Yellow) */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lightOpacity]}>
        <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="lightGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={pal.g0} />
              <Stop offset="50%" stopColor={pal.g1} />
              <Stop offset="100%" stopColor={pal.g2} />
            </LinearGradient>
          </Defs>
          <Path d="M0 0 H390 V844 H0 Z" fill="url(#lightGrad)" />
          <Path
            d="M0 110 C95 60, 220 175, 390 95 L390 290 C250 340, 110 230, 0 300 Z"
            fill={pal.w1}
            opacity={0.55}
          />
          <Path
            d="M0 440 C130 390, 260 510, 390 430 L390 660 C250 710, 110 590, 0 650 Z"
            fill={pal.w2}
            opacity={0.5}
          />
          <Path
            d="M0 710 C120 670, 270 760, 390 700 L390 844 L0 844 Z"
            fill={pal.w3}
            opacity={0.65}
          />
        </Svg>
      </Animated.View>

      {/* Dark mode pure clean obsidian/black (matching the Android widget — zero green tint) */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, darkOpacity]}>
        <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="darkGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#13161A" />
              <Stop offset="55%" stopColor="#101318" />
              <Stop offset="100%" stopColor="#0C0F14" />
            </LinearGradient>
          </Defs>
          <Path d="M0 0 H390 V844 H0 Z" fill="url(#darkGrad)" />
          <Path
            d="M0 420 C130 370, 260 490, 390 410 L390 650 C250 700, 110 580, 0 640 Z"
            fill="#1C2128"
            opacity={0.35}
          />
        </Svg>
      </Animated.View>

      <View style={styles.content} accessibilityRole="none" testID={isDark ? 'bg-dark' : 'bg-light'}>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  transparent: {
    backgroundColor: 'transparent',
  },
  content: {
    flex: 1,
  },
});
