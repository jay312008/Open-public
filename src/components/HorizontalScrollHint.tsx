/**
 * HorizontalScrollHint
 * ------------------------------------------------------------
 * Drop-in replacement for `<ScrollView horizontal>` that makes clipped
 * content discoverable:
 *  - Detects overflow (content wider than the viewport) and recalculates
 *    on layout, content-size and screen-size changes.
 *  - Shows a small animated chevron on whichever side still has content
 *    (right at the start, both in the middle, left at the end, none when
 *    everything fits).
 *  - Chevrons are tiny, sit on a soft edge fade and never cover content
 *    for long; tapping/clicking one (or pressing Enter on web) scrolls.
 *  - Arrow keys scroll on web when the strip is focused.
 *  - Respects the OS "reduce motion" setting (no nudge animation).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';

interface Props extends Omit<ScrollViewProps, 'horizontal'> {
  children: React.ReactNode;
  /** Colour used for the edge fade; should match the card background. */
  fadeColor?: string;
  /** Style for the outer wrapper (position: relative container). */
  containerStyle?: StyleProp<ViewStyle>;
  /** Chevron tint. */
  hintColor?: string;
}

const EDGE_EPSILON = 4;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => mounted && setReduced(!!v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setReduced(!!v));
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

export function HorizontalScrollHint({
  children,
  fadeColor,
  containerStyle,
  hintColor,
  onScroll,
  onLayout,
  onContentSizeChange,
  ...rest
}: Props) {
  const { colors } = useTheme();
  const scrollRef = useRef<any>(null);
  const [viewportW, setViewportW] = useState(0);
  const [contentW, setContentW] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const reducedMotion = useReducedMotion();
  const nudge = useRef(new Animated.Value(0)).current;

  const overflow = contentW - viewportW > EDGE_EPSILON;
  const canLeft = overflow && offsetX > EDGE_EPSILON;
  const canRight = overflow && offsetX < contentW - viewportW - EDGE_EPSILON;

  useEffect(() => {
    if (reducedMotion || !(canLeft || canRight)) {
      nudge.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(nudge, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(nudge, { toValue: 0, duration: 650, useNativeDriver: true }),
        Animated.delay(900),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, canLeft, canRight, nudge]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      setOffsetX(e.nativeEvent.contentOffset.x);
      onScroll?.(e);
    },
    [onScroll]
  );

  const scrollBy = useCallback(
    (dir: 1 | -1) => {
      const target = Math.max(0, Math.min(contentW - viewportW, offsetX + dir * viewportW * 0.7));
      scrollRef.current?.scrollTo({ x: target, animated: !reducedMotion });
    },
    [contentW, viewportW, offsetX, reducedMotion]
  );

  const webKeyProps =
    Platform.OS === 'web'
      ? ({
          tabIndex: overflow ? 0 : -1,
          onKeyDown: (ev: any) => {
            if (ev.key === 'ArrowRight') scrollBy(1);
            if (ev.key === 'ArrowLeft') scrollBy(-1);
          },
        } as any)
      : {};

  const fade = fadeColor ?? colors.surface;
  const tint = hintColor ?? colors.textSecondary;

  const renderHint = (side: 'left' | 'right') => {
    const translateX = nudge.interpolate({ inputRange: [0, 1], outputRange: [0, side === 'right' ? 3 : -3] });
    return (
      <Pressable
        onPress={() => scrollBy(side === 'right' ? 1 : -1)}
        accessibilityRole="button"
        accessibilityLabel={side === 'right' ? 'Scroll right to see more' : 'Scroll left'}
        hitSlop={8}
        style={[styles.hintWrap, side === 'right' ? styles.right : styles.left]}
      >
        <View
          pointerEvents="none"
          style={[
            styles.fade,
            { backgroundColor: fade },
            side === 'right' ? { right: 0 } : { left: 0 },
          ]}
        />
        <Animated.View style={[styles.chevron, { borderColor: colors.border, backgroundColor: fade, transform: [{ translateX }] }]}>
          <Ionicons name={side === 'right' ? 'chevron-forward' : 'chevron-back'} size={12} color={tint} />
        </Animated.View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, containerStyle]} {...webKeyProps}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        {...rest}
        onScroll={handleScroll}
        onLayout={(e: LayoutChangeEvent) => {
          setViewportW(e.nativeEvent.layout.width);
          onLayout?.(e);
        }}
        onContentSizeChange={(w, h) => {
          setContentW(w);
          onContentSizeChange?.(w, h);
        }}
      >
        {children}
      </ScrollView>
      {canLeft ? renderHint('left') : null}
      {canRight ? renderHint('right') : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'relative', maxWidth: '100%' },
  hintWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  right: { right: 0 },
  left: { left: 0 },
  fade: { position: 'absolute', top: 0, bottom: 0, width: 14, opacity: 0.75 },
  chevron: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.92,
  },
});

export default HorizontalScrollHint;
