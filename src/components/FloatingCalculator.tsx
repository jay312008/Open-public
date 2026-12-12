import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { evaluate } from '@/services/visuals/safeMath';
import { DESKTOP_BREAKPOINT, WIDE_DESKTOP_BREAKPOINT } from '@/hooks/useResponsiveLayout';

type AngleMode = 'DEG' | 'RAD';

export function ScientificCalculatorModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { colors, isDark } = useTheme();
  const [expanded, setExpanded] = useState(true);
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState('0');
  const [lastAns, setLastAns] = useState(0);
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');

  const append = (token: string) => setExpr((prev) => prev + token);
  const handleClear = () => {
    setExpr('');
    setResult('0');
  };
  const handleDelete = () => setExpr((prev) => prev.slice(0, -1));

  const handleEvaluate = () => {
    const raw = expr.trim();
    if (!raw) return;
    try {
      let normalized = raw
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-')
        .replace(/π/g, 'pi')
        .replace(/√\(/g, 'sqrt(')
        .replace(/²/g, '^2')
        .replace(/ANS/g, String(lastAns));

      if (angleMode === 'DEG') {
        normalized = normalized
          .replace(/\bsin\(/g, 'sin((pi/180)*')
          .replace(/\bcos\(/g, 'cos((pi/180)*')
          .replace(/\btan\(/g, 'tan((pi/180)*')
          .replace(/\basin\(/g, '(180/pi)*asin(')
          .replace(/\bacos\(/g, '(180/pi)*acos(')
          .replace(/\batan\(/g, '(180/pi)*atan(');
      }

      const openCount = (normalized.match(/\(/g) ?? []).length;
      const closeCount = (normalized.match(/\)/g) ?? []).length;
      if (openCount > closeCount) {
        normalized += ')'.repeat(openCount - closeCount);
      }

      const val = evaluate(normalized, { ans: lastAns });
      if (!Number.isFinite(val)) {
        setResult('Math Error');
        return;
      }
      const rounded = Math.abs(val) < 1e-12 ? 0 : Number(val.toPrecision(10));
      setLastAns(rounded);
      setResult(String(rounded));
    } catch {
      setResult('Syntax Error');
    }
  };

  const sciRows: { label: string; insert: string }[][] = [
    [
      { label: 'sin', insert: 'sin(' },
      { label: 'cos', insert: 'cos(' },
      { label: 'tan', insert: 'tan(' },
      { label: 'log', insert: 'log(' },
      { label: 'ln', insert: 'ln(' },
    ],
    [
      { label: 'sin⁻¹', insert: 'asin(' },
      { label: 'cos⁻¹', insert: 'acos(' },
      { label: 'tan⁻¹', insert: 'atan(' },
      { label: '√', insert: '√(' },
      { label: 'x²', insert: '²' },
    ],
    [
      { label: 'xʸ', insert: '^' },
      { label: 'π', insert: 'π' },
      { label: 'e', insert: 'e' },
      { label: '(', insert: '(' },
      { label: ')', insert: ')' },
    ],
  ];

  const numRows: { label: string; action?: 'clear' | 'del' | 'eq' | 'ans'; insert?: string; accent?: boolean }[][] = [
    [
      { label: '7', insert: '7' },
      { label: '8', insert: '8' },
      { label: '9', insert: '9' },
      { label: 'DEL', action: 'del', accent: true },
      { label: 'AC', action: 'clear', accent: true },
    ],
    [
      { label: '4', insert: '4' },
      { label: '5', insert: '5' },
      { label: '6', insert: '6' },
      { label: '×', insert: '×' },
      { label: '÷', insert: '÷' },
    ],
    [
      { label: '1', insert: '1' },
      { label: '2', insert: '2' },
      { label: '3', insert: '3' },
      { label: '+', insert: '+' },
      { label: '−', insert: '−' },
    ],
    [
      { label: '0', insert: '0' },
      { label: '.', insert: '.' },
      { label: 'ANS', action: 'ans' },
      { label: '10ˣ', insert: '10^' },
      { label: '=', action: 'eq', accent: true },
    ],
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.calcShell,
            {
              backgroundColor: isDark ? '#171C26' : '#1E2430',
              borderColor: '#334155',
            },
          ]}
        >
          {/* Casio Header */}
          <View style={styles.calcHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.brandText}>CASIO · fx-LearnyMol</Text>
              <AnimatedPressable
                onPress={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                style={styles.modeChip}
              >
                <Text style={styles.modeChipText}>{angleMode}</Text>
              </AnimatedPressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <AnimatedPressable
                onPress={() => setExpanded((e) => !e)}
                style={styles.headerBtn}
                accessibilityLabel="Toggle scientific keys"
              >
                <Ionicons name={expanded ? 'contract-outline' : 'expand-outline'} size={16} color="#CBD5E1" />
              </AnimatedPressable>
              <AnimatedPressable
                onPress={onClose}
                style={styles.headerBtn}
                accessibilityLabel="Close calculator"
              >
                <Ionicons name="close" size={18} color="#CBD5E1" />
              </AnimatedPressable>
            </View>
          </View>

          {/* LCD Screen */}
          <View style={styles.lcd}>
            <Text style={styles.lcdExpr} numberOfLines={2}>
              {expr || '0'}
            </Text>
            <Text style={styles.lcdResult} numberOfLines={1}>
              = {result}
            </Text>
          </View>

          {/* Scientific Function Keys */}
          {expanded && (
            <View style={{ gap: 7, marginBottom: 9 }}>
              {sciRows.map((row, rIdx) => (
                <View key={`sci-${rIdx}`} style={styles.keyRow}>
                  {row.map((k) => (
                    <AnimatedPressable
                      key={k.label}
                      onPress={() => append(k.insert)}
                      style={styles.sciKey}
                    >
                      <Text style={styles.sciKeyText}>{k.label}</Text>
                    </AnimatedPressable>
                  ))}
                </View>
              ))}
            </View>
          )}

          {/* Main Numeric & Operator Pad */}
          <View style={{ gap: 8 }}>
            {numRows.map((row, rIdx) => (
              <View key={`num-${rIdx}`} style={styles.keyRow}>
                {row.map((k) => {
                  const isEq = k.action === 'eq';
                  const isClear = k.action === 'clear' || k.action === 'del';
                  return (
                    <AnimatedPressable
                      key={k.label}
                      onPress={() => {
                        if (k.action === 'clear') handleClear();
                        else if (k.action === 'del') handleDelete();
                        else if (k.action === 'eq') handleEvaluate();
                        else if (k.action === 'ans') append('ANS');
                        else if (k.insert) append(k.insert);
                      }}
                      style={[
                        styles.numKey,
                        isEq && { backgroundColor: colors.coral },
                        isClear && { backgroundColor: '#B91C1C' },
                      ]}
                    >
                      <Text style={[styles.numKeyText, (isEq || isClear) && { color: '#FFFFFF' }]}>
                        {k.label}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const FAB_SIZE = 44;
const DESKTOP_LEFT_CLEARANCE = 264; // 240px floating sidebar + outer margin/gap
const WIDE_RIGHT_PANEL_CLEARANCE = 372; // >= 1280px Ask Molly Studio panel + gap

function getDefaultCalculatorPos(w: number, h: number) {
  if (w >= WIDE_DESKTOP_BREAKPOINT) {
    // Bottom-left of main content stage: clear of left sidebar AND >= 1280px Right Ask Molly panel
    return {
      x: DESKTOP_LEFT_CLEARANCE + 16,
      y: Math.max(120, h - 76),
    };
  }
  if (w >= DESKTOP_BREAKPOINT) {
    // 1024..1279px: no bottom BlobTabBar and no right panel
    return {
      x: Math.max(DESKTOP_LEFT_CLEARANCE + 16, w - 68),
      y: Math.max(120, h - 76),
    };
  }
  // < 1024px mobile: exact original coordinates preserved
  return {
    x: Math.max(12, w - 58),
    y: Math.max(120, h - 140),
  };
}

function clampCalculatorPos(x: number, y: number, w: number, h: number) {
  const minX = w >= DESKTOP_BREAKPOINT ? DESKTOP_LEFT_CLEARANCE + 8 : 8;
  const maxX =
    w >= WIDE_DESKTOP_BREAKPOINT
      ? Math.max(minX, w - WIDE_RIGHT_PANEL_CLEARANCE - FAB_SIZE)
      : Math.max(minX, w - 54);
  const minY = 60;
  const maxY = w >= DESKTOP_BREAKPOINT ? Math.max(minY, h - 64) : Math.max(minY, h - 105);
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

export function FloatingCalculator() {
  const pathname = usePathname();
  const { colors, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const [open, setOpen] = useState(false);

  const dimsRef = useRef({ width, height });
  dimsRef.current = { width, height };

  const initialPos = getDefaultCalculatorPos(width, height);
  const pan = useRef(new Animated.ValueXY(initialPos)).current;
  const posRef = useRef(initialPos);
  const movedRef = useRef(false);
  const hasDraggedRef = useRef(false);

  useEffect(() => {
    const next = hasDraggedRef.current
      ? clampCalculatorPos(posRef.current.x, posRef.current.y, width, height)
      : getDefaultCalculatorPos(width, height);
    posRef.current = next;
    pan.setValue(next);
  }, [width, height, pan]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        movedRef.current = false;
        pan.setOffset({ x: posRef.current.x, y: posRef.current.y });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) > 5 || Math.abs(g.dy) > 5) movedRef.current = true;
        pan.setValue({ x: g.dx, y: g.dy });
      },
      onPanResponderRelease: (_, g) => {
        pan.flattenOffset();
        const { width: curW, height: curH } = dimsRef.current;
        const next = clampCalculatorPos(
          posRef.current.x + g.dx,
          posRef.current.y + g.dy,
          curW,
          curH
        );
        posRef.current = next;
        Animated.spring(pan, {
          toValue: next,
          useNativeDriver: false,
          friction: 7,
        }).start();
        if (movedRef.current) {
          hasDraggedRef.current = true;
        } else {
          setOpen(true);
        }
      },
    })
  ).current;

  if (pathname === '/auth' || pathname === '/onboarding' || pathname === '/tools/live-teacher') {
    return null;
  }

  return (
    <>
      {/* Draggable Floating Calculator Icon (compact & bottom-right) */}
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.fabWrap,
          {
            transform: pan.getTranslateTransform(),
          },
        ]}
      >
        <View
          style={[
            styles.fab,
            {
              backgroundColor: isDark ? '#252B3B' : '#1E293B',
              borderColor: colors.coral,
            },
          ]}
          accessibilityLabel="Open Scientific Calculator"
        >
          <Ionicons name="calculator" size={20} color="#FFFFFF" />
        </View>
      </Animated.View>

      <ScientificCalculatorModal visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  fabWrap: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 999,
  },
  fab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    opacity: 0.92,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 7,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  calcShell: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 26,
    borderWidth: 1.5,
    padding: 16,
  },
  calcHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  brandText: { color: '#E2E8F0', fontSize: 13.5, fontWeight: '900', letterSpacing: 0.6 },
  modeChip: {
    backgroundColor: '#334155',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
  },
  modeChipText: { color: '#38BDF8', fontSize: 11, fontWeight: '900' },
  headerBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#273042',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lcd: {
    backgroundColor: '#C8DEC6',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    minHeight: 82,
    justifyContent: 'space-between',
  },
  lcdExpr: { color: '#1E293B', fontSize: 16.5, fontWeight: '700' },
  lcdResult: { color: '#0F172A', fontSize: 26, fontWeight: '900', textAlign: 'right' },
  keyRow: { flexDirection: 'row', gap: 7 },
  sciKey: {
    flex: 1,
    backgroundColor: '#2B3447',
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sciKeyText: { color: '#E2E8F0', fontSize: 12.5, fontWeight: '800' },
  numKey: {
    flex: 1,
    backgroundColor: '#334155',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numKeyText: { color: '#F8FAFC', fontSize: 16, fontWeight: '900' },
});
