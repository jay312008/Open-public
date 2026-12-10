import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, interpolateColor } from 'react-native-reanimated';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { DARK_COLORS, LIGHT_COLORS } from '@/theme/tokens';

interface AppBackgroundProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function AppBackground({ children, style }: AppBackgroundProps) {
  const { themeProgress, isDark } = useTheme();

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
      {/* Light mode: clean Warm Ivory surface with subtle ambient warmth */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lightOpacity]}>
        <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="lightGrad" x1="0" y1="0" x2="0.4" y2="1">
              <Stop offset="0%" stopColor={LIGHT_COLORS.background} />
              <Stop offset="65%" stopColor={LIGHT_COLORS.backgroundSecondary} />
              <Stop offset="100%" stopColor={LIGHT_COLORS.background} />
            </LinearGradient>
          </Defs>
          <Path d="M0 0 H390 V844 H0 Z" fill="url(#lightGrad)" />
        </Svg>
      </Animated.View>

      {/* Dark mode: clean Obsidian surface with subtle depth */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, darkOpacity]}>
        <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="darkGrad" x1="0" y1="0" x2="0.4" y2="1">
              <Stop offset="0%" stopColor={DARK_COLORS.background} />
              <Stop offset="60%" stopColor={DARK_COLORS.backgroundSecondary} />
              <Stop offset="100%" stopColor={DARK_COLORS.background} />
            </LinearGradient>
          </Defs>
          <Path d="M0 0 H390 V844 H0 Z" fill="url(#darkGrad)" />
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
  content: {
    flex: 1,
  },
});
