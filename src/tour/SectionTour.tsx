import React, { useCallback, useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

export interface SectionTourStep {
  id: string;
  title: string;
  body: string;
  /** Ref of the element to spotlight (any native View). */
  targetRef?: React.RefObject<any>;
  /** Called before measuring so the screen can scroll the target into view. */
  reveal?: () => void;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Props {
  storageKey: string;
  steps: SectionTourStep[];
  /** Increment to replay the tour manually (e.g. from a help button). */
  replayToken?: number;
  /** Delay before auto-start so the screen can lay out. */
  startDelayMs?: number;
}

/**
 * Lightweight guided tour for a single screen. Independent from the global
 * first-launch product tour: it has its own "seen" flag, so it runs the first
 * time a user opens this section and can be replayed on demand.
 */
export function SectionTour({ storageKey, steps, replayToken = 0, startDelayMs = 700 }: Props) {
  const { colors, isDark } = useTheme();
  const { width: winW, height: winH } = useWindowDimensions();
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      AsyncStorage.getItem(storageKey)
        .then((v) => {
          if (alive && !v) {
            setIndex(0);
            setVisible(true);
          }
        })
        .catch(() => {});
    }, startDelayMs);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [storageKey, startDelayMs]);

  useEffect(() => {
    if (replayToken > 0) {
      setIndex(0);
      setVisible(true);
    }
  }, [replayToken]);

  const step = steps[index];

  useEffect(() => {
    if (!visible || !step) return;
    step.reveal?.();
    setRect(null);
    const measure = () => {
      const node = step.targetRef?.current;
      if (!node || typeof node.measureInWindow !== 'function') {
        setRect(null);
        return;
      }
      node.measureInWindow((x: number, y: number, width: number, height: number) => {
        if (width > 4 && height > 4) setRect({ x, y, width, height });
      });
    };
    const t1 = setTimeout(measure, 350);
    const t2 = setTimeout(measure, 750);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [visible, index, step]);

  const finish = useCallback(() => {
    setVisible(false);
    AsyncStorage.setItem(storageKey, '1').catch(() => {});
  }, [storageKey]);

  if (!visible || !step) return null;

  const isLast = index === steps.length - 1;
  const PAD = 6;
  const cardW = Math.min(360, winW - 32);
  const targetBottom = rect ? rect.y + rect.height + PAD : 0;
  const placeBelow = !rect || targetBottom + 190 < winH;
  const cardTop = !rect ? winH / 2 - 100 : placeBelow ? targetBottom + 12 : Math.max(16, rect.y - PAD - 12 - 180);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={finish} statusBarTranslucent>
      <View style={styles.fill} pointerEvents="box-none">
        {rect ? (
          <>
            <View style={[styles.dim, { left: 0, right: 0, top: 0, height: Math.max(0, rect.y - PAD) }]} />
            <View style={[styles.dim, { left: 0, right: 0, top: rect.y + rect.height + PAD, bottom: 0 }]} />
            <View style={[styles.dim, { left: 0, width: Math.max(0, rect.x - PAD), top: rect.y - PAD, height: rect.height + PAD * 2 }]} />
            <View style={[styles.dim, { left: rect.x + rect.width + PAD, right: 0, top: rect.y - PAD, height: rect.height + PAD * 2 }]} />
            <View
              pointerEvents="none"
              style={[
                styles.ring,
                {
                  left: rect.x - PAD,
                  top: rect.y - PAD,
                  width: rect.width + PAD * 2,
                  height: rect.height + PAD * 2,
                  borderColor: colors.brandGreen,
                },
              ]}
            />
          </>
        ) : (
          <View style={[styles.dim, StyleSheet.absoluteFill]} />
        )}

        <View
          style={[
            styles.card,
            {
              width: cardW,
              left: Math.max(16, (winW - cardW) / 2),
              top: cardTop,
              backgroundColor: isDark ? colors.surface : '#FFFFFF',
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.headRow}>
            <Text style={[styles.count, { color: colors.brandGreen }]}>
              {index + 1} of {steps.length}
            </Text>
            <AnimatedPressable onPress={finish} accessibilityLabel="Skip tour" style={styles.skip}>
              <Text style={{ color: colors.textMuted, fontWeight: '700', fontSize: 12.5 }}>Skip</Text>
            </AnimatedPressable>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>{step.title}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{step.body}</Text>
          <View style={styles.btnRow}>
            {index > 0 ? (
              <AnimatedPressable
                onPress={() => setIndex((i) => Math.max(0, i - 1))}
                style={[styles.btn, { backgroundColor: colors.surfaceMuted }]}
              >
                <Ionicons name="chevron-back" size={16} color={colors.text} />
                <Text style={[styles.btnText, { color: colors.text }]}>Back</Text>
              </AnimatedPressable>
            ) : (
              <View />
            )}
            <AnimatedPressable
              onPress={() => (isLast ? finish() : setIndex((i) => i + 1))}
              style={[styles.btn, { backgroundColor: colors.brandGreen }]}
            >
              <Text style={[styles.btnText, { color: '#FFFFFF' }]}>{isLast ? 'Got it' : 'Next'}</Text>
              {!isLast && <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />}
            </AnimatedPressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { position: 'absolute', backgroundColor: 'rgba(8,12,10,0.72)' },
  ring: { position: 'absolute', borderWidth: 2.5, borderRadius: 18 },
  card: { position: 'absolute', borderRadius: 22, borderWidth: 1, padding: 16, gap: 6 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
  skip: { paddingHorizontal: 6, paddingVertical: 4 },
  title: { fontSize: 17, fontWeight: '900' },
  body: { fontSize: 14, lineHeight: 20 },
  btnRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  btnText: { fontSize: 14, fontWeight: '800' },
});
