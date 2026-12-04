/**
 * AnnotationLayer
 * ------------------------------------------------------------
 * Absolute SVG overlay that draws intelligent directional arrows,
 * circles, highlights, underlines, brackets, cross-outs, measurement
 * arrows, and freehand strokes on top of semantic board elements.
 *
 * Features:
 *  - Progressive stroke-draw animation when each annotation appears.
 *  - Curved arrows automatically bow away from text (alternating up/down)
 *    so they don't obscure numbers or symbols.
 *  - Responsive: automatically updates whenever SemanticRegistry rects change.
 *  - Zero pointer interference (pointerEvents="none").
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { BoardAnnotation } from '@/services/teaching/annotation/types';
import { ElementRect, useSemanticRegistry } from './SemanticRegistry';

const AnimatedPath = Animated.createAnimatedComponent(Path);

function centerOf(r: ElementRect) {
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

function arrowHeadPath(x: number, y: number, angleRad: number, size = 8): string {
  const a1 = angleRad - Math.PI * 0.82;
  const a2 = angleRad + Math.PI * 0.82;
  const x1 = x + Math.cos(a1) * size;
  const y1 = y + Math.sin(a1) * size;
  const x2 = x + Math.cos(a2) * size;
  const y2 = y + Math.sin(a2) * size;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

interface DrawableAnnotationProps {
  annotation: BoardAnnotation;
  rects: Record<string, ElementRect>;
  index: number;
  reducedMotion?: boolean;
}

const DrawableAnnotation = React.memo(function DrawableAnnotation({
  annotation,
  rects,
  index,
  reducedMotion = false,
}: DrawableAnnotationProps) {
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [annotation.id, reducedMotion, progress]);

  const color = annotation.color || '#EA580C';
  const fromRect = annotation.from ? rects[annotation.from] : undefined;
  const toRect = annotation.to ? rects[annotation.to] : undefined;
  const targetRect = annotation.target ? rects[annotation.target] : undefined;

  // Single-target annotations: highlight, circle, underline, bracket, cross_out, stroke
  if (targetRect && !fromRect && !toRect) {
    const pad = 4;
    const x = targetRect.x - pad;
    const y = targetRect.y - pad;
    const w = targetRect.width + pad * 2;
    const h = targetRect.height + pad * 2;

    if (annotation.type === 'highlight') {
      return (
        <Rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={8}
          fill={color}
          fillOpacity={0.14}
          stroke={color}
          strokeOpacity={0.65}
          strokeWidth={1.8}
        />
      );
    }

    if (annotation.type === 'circle') {
      const cx = targetRect.x + targetRect.width / 2;
      const cy = targetRect.y + targetRect.height / 2;
      const rx = targetRect.width / 2 + 6;
      const ry = targetRect.height / 2 + 5;
      // Slightly organic hand-drawn oval path
      const d = `M ${(cx - rx).toFixed(1)} ${cy.toFixed(1)} C ${(cx - rx).toFixed(1)} ${(cy - ry * 1.12).toFixed(1)}, ${(cx + rx).toFixed(1)} ${(cy - ry * 1.08).toFixed(1)}, ${(cx + rx).toFixed(1)} ${cy.toFixed(1)} C ${(cx + rx).toFixed(1)} ${(cy + ry * 1.1).toFixed(1)}, ${(cx - rx).toFixed(1)} ${(cy + ry * 1.05).toFixed(1)}, ${(cx - rx + 2).toFixed(1)} ${(cy - 2).toFixed(1)}`;
      const len = Math.max(120, Math.round(2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2)));
      return (
        <AnimatedPath
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeDasharray={`${len}`}
          strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
        />
      );
    }

    if (annotation.type === 'underline') {
      const uy = targetRect.y + targetRect.height + 3;
      const d = `M ${targetRect.x.toFixed(1)} ${uy.toFixed(1)} Q ${(targetRect.x + targetRect.width * 0.5).toFixed(1)} ${(uy + 2.5).toFixed(1)} ${(targetRect.x + targetRect.width).toFixed(1)} ${(uy - 0.5).toFixed(1)}`;
      const len = Math.max(40, Math.round(targetRect.width + 12));
      return (
        <AnimatedPath
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeDasharray={`${len}`}
          strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
        />
      );
    }

    if (annotation.type === 'bracket') {
      const by = targetRect.y + targetRect.height + 3;
      const d = `M ${targetRect.x.toFixed(1)} ${(by - 4).toFixed(1)} L ${targetRect.x.toFixed(1)} ${(by + 3).toFixed(1)} L ${(targetRect.x + targetRect.width).toFixed(1)} ${(by + 3).toFixed(1)} L ${(targetRect.x + targetRect.width).toFixed(1)} ${(by - 4).toFixed(1)}`;
      const len = Math.max(60, Math.round(targetRect.width + 24));
      return (
        <AnimatedPath
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${len}`}
          strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
        />
      );
    }

    if (annotation.type === 'cross_out') {
      const d = `M ${x.toFixed(1)} ${(y + h).toFixed(1)} L ${(x + w).toFixed(1)} ${y.toFixed(1)}`;
      const len = Math.round(Math.hypot(w, h) + 8);
      return (
        <AnimatedPath
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={`${len}`}
          strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
        />
      );
    }

    if (annotation.type === 'stroke' && annotation.points && annotation.points.length >= 2) {
      const pts = annotation.points.map((p) => ({
        x: targetRect.x + p.x * targetRect.width,
        y: targetRect.y + p.y * targetRect.height,
      }));
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      return (
        <AnimatedPath
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="320"
          strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [320, 0] })}
        />
      );
    }

    return null;
  }

  // Two-endpoint annotations: straight_arrow, curved_arrow, bent_arrow, double_arrow, dotted_arrow, flow_arrow, connector, pointer, measure_arrow, direction
  if (!fromRect || !toRect) return null;

  const fc = centerOf(fromRect);
  const tc = centerOf(toRect);

  // Choose curve bow direction to clear text and avoid collisions
  const bowUp =
    annotation.curveDir === 'up'
      ? true
      : annotation.curveDir === 'down'
        ? false
        : index % 2 === 0;

  // Anchor points on the top/bottom/side edges of the rects rather than dead-center over numbers
  const isMostlyHorizontal = Math.abs(tc.x - fc.x) >= Math.abs(tc.y - fc.y) * 0.65;
  let sx = fc.x;
  let sy = fc.y;
  let ex = tc.x;
  let ey = tc.y;

  if (annotation.type === 'curved_arrow' || annotation.type === 'dotted_arrow' || annotation.type === 'flow_arrow') {
    if (isMostlyHorizontal) {
      sy = bowUp ? fromRect.y - 2 : fromRect.y + fromRect.height + 2;
      ey = bowUp ? toRect.y - 2 : toRect.y + toRect.height + 2;
    } else {
      sx = fc.x;
      sy = tc.y > fc.y ? fromRect.y + fromRect.height + 2 : fromRect.y - 2;
      ex = tc.x;
      ey = tc.y > fc.y ? toRect.y - 2 : toRect.y + toRect.height + 2;
    }
  } else {
    // Straight/bent/double/connector/measure_arrow: edge-to-edge
    if (tc.x > fc.x) {
      sx = fromRect.x + fromRect.width + 2;
      ex = toRect.x - 2;
    } else if (tc.x < fc.x) {
      sx = fromRect.x - 2;
      ex = toRect.x + toRect.width + 2;
    }
  }

  const dx = ex - sx;
  const dy = ey - sy;
  const dist = Math.max(12, Math.hypot(dx, dy));
  const arcOffset = Math.min(44, Math.max(20, dist * 0.24)) + (index % 3) * 6;
  const mx = (sx + ex) / 2;
  const my = (sy + ey) / 2;

  let pathD = '';
  let endAngle = Math.atan2(dy, dx);
  let startAngle = Math.atan2(-dy, -dx);
  let labelX = mx;
  let labelY = my;

  if (annotation.type === 'bent_arrow') {
    const bendY = bowUp ? Math.min(sy, ey) - 18 : Math.max(sy, ey) + 18;
    pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${sx.toFixed(1)} ${bendY.toFixed(1)} L ${ex.toFixed(1)} ${bendY.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    endAngle = ey >= bendY ? Math.PI / 2 : -Math.PI / 2;
    labelX = mx;
    labelY = bendY + (bowUp ? -8 : 14);
  } else if (
    annotation.type === 'straight_arrow' ||
    annotation.type === 'double_arrow' ||
    annotation.type === 'connector' ||
    annotation.type === 'pointer' ||
    annotation.type === 'measure_arrow' ||
    annotation.type === 'direction'
  ) {
    pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    labelX = mx;
    labelY = my - 8;
  } else {
    // Curved / dotted / flow arrow using quadratic Bezier
    const cx = isMostlyHorizontal ? mx : mx + (bowUp ? -arcOffset : arcOffset);
    const cy = isMostlyHorizontal ? Math.min(sy, ey) - arcOffset * (bowUp ? 1 : -1) + (bowUp ? 0 : Math.abs(sy - ey)) : my;
    const ctrlY = isMostlyHorizontal
      ? bowUp
        ? Math.min(sy, ey) - arcOffset
        : Math.max(sy, ey) + arcOffset
      : my;
    pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${ctrlY.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    // Tangent at t=1 is from control point to end point
    endAngle = Math.atan2(ey - ctrlY, ex - cx);
    startAngle = Math.atan2(sy - ctrlY, sx - cx);
    // Midpoint on quadratic Bezier (t=0.5)
    labelX = 0.25 * sx + 0.5 * cx + 0.25 * ex;
    labelY = 0.25 * sy + 0.5 * ctrlY + 0.25 * ey + (bowUp ? -7 : 13);
  }

  const isDotted = annotation.type === 'dotted_arrow';
  const hasEndHead = annotation.type !== 'connector';
  const hasStartHead = annotation.type === 'double_arrow' || annotation.type === 'measure_arrow';
  const approxLen = Math.round(dist * 1.45 + 40);

  return (
    <G>
      {isDotted ? (
        <Path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeDasharray="4,5"
        />
      ) : (
        <AnimatedPath
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth={2.3}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${approxLen}`}
          strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [approxLen, 0] })}
        />
      )}

      {hasEndHead && (
        <Path
          d={arrowHeadPath(ex, ey, endAngle, 7.5)}
          fill="none"
          stroke={color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {hasStartHead && (
        <Path
          d={arrowHeadPath(sx, sy, startAngle, 7.5)}
          fill="none"
          stroke={color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {annotation.label ? (
        <G>
          <Rect
            x={labelX - Math.max(18, annotation.label.length * 4 + 6)}
            y={labelY - 10}
            width={Math.max(36, annotation.label.length * 8 + 12)}
            height={17}
            rx={8}
            fill="#FFFFFF"
            fillOpacity={0.95}
            stroke={color}
            strokeWidth={1.2}
          />
          <SvgText
            x={labelX}
            y={labelY + 2}
            fontSize={10.5}
            fontWeight="800"
            fill={color}
            textAnchor="middle"
          >
            {annotation.label}
          </SvgText>
        </G>
      ) : null}
    </G>
  );
});

export function AnnotationLayer({
  annotations,
  activeBeat,
  reducedMotion = false,
}: {
  annotations: BoardAnnotation[];
  activeBeat: number;
  reducedMotion?: boolean;
}) {
  const ctx = useSemanticRegistry();

  const visible = useMemo(
    () =>
      annotations.filter(
        (a) => a.beat <= activeBeat && (a.endBeat === undefined || activeBeat < a.endBeat)
      ),
    [annotations, activeBeat]
  );

  if (!ctx || visible.length === 0 || ctx.containerSize.width <= 0 || ctx.containerSize.height <= 0) {
    return null;
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg
        width={ctx.containerSize.width}
        height={ctx.containerSize.height}
        style={StyleSheet.absoluteFill}
      >
        {visible.map((ann, idx) => (
          <DrawableAnnotation
            key={ann.id}
            annotation={ann}
            rects={ctx.rects}
            index={idx}
            reducedMotion={reducedMotion}
          />
        ))}
      </Svg>
    </View>
  );
}

export default AnnotationLayer;
