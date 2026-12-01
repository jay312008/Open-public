import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import {
  computeScope,
  interpolate,
  num,
  Scope,
  SimElement,
  SimScene,
} from '@/services/visuals/SceneSpec';
import { evaluate } from '@/services/visuals/safeMath';

interface Props {
  spec: SimScene;
  onStateChange?: (contextSummary: string) => void;
  hideStudioButton?: boolean;
}

const W = 340;
const H = 220;
const PADDING = 20;

export function SimSceneWidget({ spec, onStateChange, hideStudioButton }: Props) {
  const { colors, isDark } = useTheme();
  const router = useRouter();

  // Initialize variable state from defaults
  const [vars, setVars] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const v of spec?.variables ?? []) init[v.name] = v.value;
    return init;
  });

  // Time & Animation
  const hasTime = !!spec.time && spec.time.duration > 0;
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const animRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // Auto-play simulations with time by default
  useEffect(() => {
    if (hasTime) setPlaying(true);
  }, [hasTime]);

  useEffect(() => {
    if (!playing || !hasTime) {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      lastTimeRef.current = null;
      return;
    }
    const duration = spec.time!.duration;
    const loop = spec.time!.loop ?? true;

    const tick = (now: number) => {
      if (lastTimeRef.current == null) lastTimeRef.current = now;
      const dt = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;

      setT((prev) => {
        const next = prev + dt;
        if (next >= duration) {
          if (loop) return 0;
          setPlaying(false);
          return duration;
        }
        return next;
      });

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [playing, hasTime, spec.time]);

  // Compute scope with current vars + t
  const scope: Scope = useMemo(() => computeScope(spec, vars, t), [spec, vars, t]);

  // Notify parent of state change for contextual follow-up questions
  useEffect(() => {
    if (onStateChange) {
      const summary = `Visual "${spec.title ?? 'Diagram'}": ` +
        spec.variables.map((v) => `${v.name}=${vars[v.name]}${v.unit ?? ''}`).join(', ') +
        (spec.derived?.length ? '; Derived: ' + spec.derived.map((d) => `${d.name}=${Number(scope[d.name]).toFixed(d.decimals ?? 2)}${d.unit ?? ''}`).join(', ') : '');
      onStateChange(summary);
    }
  }, [vars, scope, spec, onStateChange]);

  // World to screen coordinate transformation
  // Default bounds if not supplied: 0..10 in X and Y
  const view = spec.view ?? { xMin: 0, xMax: 10, yMin: 0, yMax: 10 };
  const toScreenX = (wx: number) => {
    const span = view.xMax - view.xMin || 1;
    return PADDING + ((wx - view.xMin) / span) * (W - 2 * PADDING);
  };
  const toScreenY = (wy: number) => {
    // y-up in physics/maths -> screen y-down
    const span = view.yMax - view.yMin || 1;
    return H - PADDING - ((wy - view.yMin) / span) * (H - 2 * PADDING);
  };
  const toScreenRadius = (wr: number) => {
    const spanX = view.xMax - view.xMin || 1;
    return Math.max(3, (wr / spanX) * (W - 2 * PADDING));
  };

  // Adjust variable
  const adjustVar = (name: string, delta: number) => {
    const v = spec.variables.find((x) => x.name === name);
    if (!v) return;
    const step = v.step ?? (v.max - v.min) / 20;
    setVars((prev) => {
      const curr = prev[name] ?? v.value;
      const next = Math.max(v.min, Math.min(v.max, curr + delta * step));
      return { ...prev, [name]: +next.toFixed(3) };
    });
  };

  const resetAll = () => {
    const init: Record<string, number> = {};
    for (const v of spec.variables) init[v.name] = v.value;
    setVars(init);
    setT(0);
    if (hasTime) setPlaying(true);
  };

  // Render SVG elements
  const renderElement = (el: SimElement, idx: number) => {
    if (el.show) {
      try {
        if (!evaluate(el.show, scope)) return null;
      } catch {
        return null;
      }
    }

    const strokeColor = el.color ?? colors.coral;
    const fillColor = el.fill ?? 'none';
    const sw = el.strokeWidth ?? 2;
    const strokeDash = el.dashed ? '4 3' : undefined;

    switch (el.kind) {
      case 'line': {
        const x1 = toScreenX(num(el.x1, scope, 0));
        const y1 = toScreenY(num(el.y1, scope, 0));
        const x2 = toScreenX(num(el.x2, scope, 0));
        const y2 = toScreenY(num(el.y2, scope, 0));
        return (
          <Line
            key={idx}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeDasharray={strokeDash}
          />
        );
      }
      case 'arrow': {
        const x1 = toScreenX(num(el.x1, scope, 0));
        const y1 = toScreenY(num(el.y1, scope, 0));
        const x2 = toScreenX(num(el.x2, scope, 0));
        const y2 = toScreenY(num(el.y2, scope, 0));
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headLen = 9;
        const hx1 = x2 - headLen * Math.cos(angle - Math.PI / 6);
        const hy1 = y2 - headLen * Math.sin(angle - Math.PI / 6);
        const hx2 = x2 - headLen * Math.cos(angle + Math.PI / 6);
        const hy2 = y2 - headLen * Math.sin(angle + Math.PI / 6);
        return (
          <React.Fragment key={idx}>
            <Line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={strokeColor}
              strokeWidth={sw}
              strokeDasharray={strokeDash}
            />
            <Polygon
              points={`${x2},${y2} ${hx1},${hy1} ${hx2},${hy2}`}
              fill={strokeColor}
            />
          </React.Fragment>
        );
      }
      case 'circle': {
        const cx = toScreenX(num(el.cx, scope, 0));
        const cy = toScreenY(num(el.cy, scope, 0));
        const r = toScreenRadius(num(el.r, scope, 0.5));
        return (
          <Circle
            key={idx}
            cx={cx}
            cy={cy}
            r={r}
            stroke={strokeColor}
            strokeWidth={sw}
            fill={fillColor === 'none' ? 'transparent' : fillColor}
            strokeDasharray={strokeDash}
          />
        );
      }
      case 'rect': {
        const x = toScreenX(num(el.x, scope, 0));
        const y = toScreenY(num(el.y, scope, 0));
        const wVal = toScreenRadius(num(el.w, scope, 1));
        const hVal = toScreenRadius(num(el.h, scope, 1));
        return (
          <Rect
            key={idx}
            x={x}
            y={y - hVal}
            width={wVal}
            height={hVal}
            stroke={strokeColor}
            strokeWidth={sw}
            fill={fillColor === 'none' ? 'transparent' : fillColor}
            strokeDasharray={strokeDash}
            rx={3}
          />
        );
      }
      case 'polyline': {
        let pts = '';
        if (el.param) {
          const from = num(el.param.from, scope, 0);
          const to = num(el.param.to, scope, 1);
          const steps = el.param.steps ?? 40;
          const ptsArr: string[] = [];
          for (let sIdx = 0; sIdx <= steps; sIdx++) {
            const sVal = from + (sIdx / steps) * (to - from);
            const pScope: Scope = { ...scope, s: sVal };
            try {
              const wx = evaluate(el.param.x, pScope);
              const wy = evaluate(el.param.y, pScope);
              if (Number.isFinite(wx) && Number.isFinite(wy)) {
                ptsArr.push(`${toScreenX(wx)},${toScreenY(wy)}`);
              }
            } catch {
              // skip step
            }
          }
          pts = ptsArr.join(' ');
        } else if (Array.isArray(el.points)) {
          pts = el.points
            .map((p) => `${toScreenX(num(p[0], scope, 0))},${toScreenY(num(p[1], scope, 0))}`)
            .join(' ');
        }
        if (!pts) return null;
        return (
          <Polyline
            key={idx}
            points={pts}
            stroke={strokeColor}
            strokeWidth={sw}
            fill={fillColor === 'none' ? 'transparent' : fillColor}
            strokeDasharray={strokeDash}
          />
        );
      }
      case 'polygon': {
        if (!Array.isArray(el.points) || el.points.length < 3) return null;
        const pts = el.points
          .map((p) => `${toScreenX(num(p[0], scope, 0))},${toScreenY(num(p[1], scope, 0))}`)
          .join(' ');
        return (
          <Polygon
            key={idx}
            points={pts}
            stroke={strokeColor}
            strokeWidth={sw}
            fill={fillColor === 'none' ? 'transparent' : fillColor}
            strokeDasharray={strokeDash}
          />
        );
      }
      case 'text': {
        const x = toScreenX(num(el.x, scope, 0));
        const y = toScreenY(num(el.y, scope, 0));
        const rawTxt = el.text ?? '';
        const displayed = interpolate(rawTxt, scope, spec);
        return (
          <SvgText
            key={idx}
            x={x}
            y={y}
            fill={strokeColor}
            fontSize={el.fontSize ?? 11}
            fontWeight="bold"
            textAnchor="middle"
          >
            {displayed}
          </SvgText>
        );
      }
      default:
        return null;
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: isDark ? '#1F2937' : '#FFFFFF', borderColor: isDark ? '#374151' : '#E5E7EB' }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="sparkles" size={16} color={colors.coral} />
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {spec.title ?? 'Interactive Demonstration'}
          </Text>
        </View>
        <View style={styles.headerActions}>
          {hasTime && (
            <AnimatedPressable
              onPress={() => setPlaying(!playing)}
              style={[styles.smallBtn, { backgroundColor: colors.coral + '20' }]}
            >
              <Ionicons name={playing ? 'pause' : 'play'} size={14} color={colors.coral} />
            </AnimatedPressable>
          )}
          <AnimatedPressable
            onPress={resetAll}
            style={[styles.smallBtn, { backgroundColor: isDark ? '#374151' : '#F3F4F6' }]}
          >
            <Ionicons name="refresh" size={14} color={colors.textSecondary} />
          </AnimatedPressable>
          {!hideStudioButton && (
            <AnimatedPressable
              onPress={() =>
                router.push({
                  pathname: '/tools/canvas-studio' as any,
                  params: { sceneJson: JSON.stringify(spec) },
                })
              }
              style={[styles.smallBtn, { backgroundColor: isDark ? '#374151' : '#F3F4F6' }]}
              accessibilityLabel="Open simulation in Canvas Studio"
            >
              <Ionicons name="expand-outline" size={14} color={colors.textSecondary} />
            </AnimatedPressable>
          )}
        </View>
      </View>

      {spec.objective && (
        <Text style={[styles.objective, { color: colors.textSecondary }]}>
          {spec.objective}
        </Text>
      )}

      {/* SVG Canvas */}
      <View style={[styles.canvasBox, { backgroundColor: isDark ? '#111827' : '#F9FAFB' }]}>
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Subtle grid background for visual orientation */}
          <Line x1={PADDING} y1={H - PADDING} x2={W - PADDING} y2={H - PADDING} stroke={isDark ? '#374151' : '#E5E7EB'} strokeWidth={1} />
          <Line x1={PADDING} y1={PADDING} x2={PADDING} y2={H - PADDING} stroke={isDark ? '#374151' : '#E5E7EB'} strokeWidth={1} />
          {spec.elements.map(renderElement)}
        </Svg>
      </View>

      {/* Interactive Sliders for Student Variables */}
      {spec.variables.length > 0 && (
        <View style={styles.controlsSection}>
          <Text style={[styles.controlsHeader, { color: colors.textSecondary }]}>
            Adjust Variables (Observe Cause & Effect):
          </Text>
          <View style={styles.varList}>
            {spec.variables.map((v) => {
              const val = vars[v.name] ?? v.value;
              return (
                <View key={v.name} style={[styles.varRow, { backgroundColor: isDark ? '#263140' : '#F3F4F6' }]}>
                  <Text style={[styles.varLabel, { color: colors.text }]}>
                    {v.label ?? v.name}: <Text style={{ color: colors.coral, fontWeight: '700' }}>{val.toFixed(2)}{v.unit ? ` ${v.unit}` : ''}</Text>
                  </Text>
                  <View style={styles.btnGroup}>
                    <AnimatedPressable
                      onPress={() => adjustVar(v.name, -1)}
                      style={[styles.ctrlBtn, { backgroundColor: isDark ? '#374151' : '#FFFFFF' }]}
                    >
                      <Ionicons name="remove" size={14} color={colors.text} />
                    </AnimatedPressable>
                    <AnimatedPressable
                      onPress={() => adjustVar(v.name, 1)}
                      style={[styles.ctrlBtn, { backgroundColor: isDark ? '#374151' : '#FFFFFF' }]}
                    >
                      <Ionicons name="add" size={14} color={colors.text} />
                    </AnimatedPressable>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Live Derived Scientific Calculations */}
      {spec.derived && spec.derived.length > 0 && (
        <View style={styles.derivedSection}>
          <Text style={[styles.controlsHeader, { color: colors.textSecondary }]}>
            Calculated Live Output:
          </Text>
          <View style={styles.derivedPills}>
            {spec.derived.map((d) => {
              const val = scope[d.name];
              const display = Number.isFinite(val) ? Number(val).toFixed(d.decimals ?? 2) : '—';
              return (
                <View key={d.name} style={[styles.pill, { backgroundColor: colors.coral + '15', borderColor: colors.coral + '40' }]}>
                  <Text style={[styles.pillLabel, { color: colors.textSecondary }]}>{d.label ?? d.name}:</Text>
                  <Text style={[styles.pillValue, { color: colors.coral }]}>
                    {display}{d.unit ? ` ${d.unit}` : ''}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Caption / Explanation */}
      {spec.caption && (
        <Text style={[styles.caption, { color: colors.textSecondary }]}>
          {spec.caption}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginVertical: 8,
    maxWidth: 360,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 6,
  },
  smallBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  objective: {
    fontSize: 11,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  canvasBox: {
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsSection: {
    marginTop: 10,
  },
  controlsHeader: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  varList: {
    gap: 4,
  },
  varRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  varLabel: {
    fontSize: 12,
  },
  btnGroup: {
    flexDirection: 'row',
    gap: 4,
  },
  ctrlBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  derivedSection: {
    marginTop: 8,
  },
  derivedPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  pillLabel: {
    fontSize: 11,
  },
  pillValue: {
    fontSize: 11,
    fontWeight: '700',
  },
  caption: {
    fontSize: 11,
    marginTop: 8,
    lineHeight: 15,
  },
});
