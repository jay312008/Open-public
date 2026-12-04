/**
 * FreehandDrawLayer
 * ------------------------------------------------------------
 * Transparent digital-whiteboard drawing overlay above board content.
 * Supports:
 *  - Smooth pen strokes (quadratic midpoint smoothing)
 *  - Translucent highlighter strokes
 *  - Eraser (removes any stroke whose points pass near the touch)
 *  - Undo, Redo, and Clear
 *  - Zero interference with board scrolling when `active === false`
 *    (`pointerEvents="none"`).
 */
import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type DrawToolMode = 'pen' | 'highlighter' | 'eraser';

export interface DrawStroke {
  id: string;
  tool: 'pen' | 'highlighter';
  color: string;
  width: number;
  points: { x: number; y: number }[];
}

export interface FreehandDrawController {
  strokes: DrawStroke[];
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  clear: () => void;
}

/** Converts raw touch points into a smooth quadratic Bezier SVG path. */
function pointsToSmoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    const p = pts[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.5).toFixed(1)} ${(p.y + 0.5).toFixed(1)}`;
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function useFreehandDraw() {
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [redoStack, setRedoStack] = useState<DrawStroke[]>([]);

  const pushStroke = (s: DrawStroke) => {
    setStrokes((prev) => [...prev, s]);
    setRedoStack([]);
  };

  const eraseNear = (x: number, y: number, radius = 18) => {
    const r2 = radius * radius;
    setStrokes((prev) => {
      const next = prev.filter(
        (s) => !s.points.some((p) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) <= r2)
      );
      return next.length === prev.length ? prev : next;
    });
  };

  const undo = () => {
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, last]);
      return prev.slice(0, -1);
    });
  };

  const redo = () => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setStrokes((s) => [...s, last]);
      return prev.slice(0, -1);
    });
  };

  const clear = () => {
    setStrokes([]);
    setRedoStack([]);
  };

  return {
    strokes,
    canUndo: strokes.length > 0,
    canRedo: redoStack.length > 0,
    pushStroke,
    eraseNear,
    undo,
    redo,
    clear,
  };
}

interface FreehandDrawLayerProps {
  active: boolean;
  tool: DrawToolMode;
  color: string;
  strokes: DrawStroke[];
  onCommitStroke: (stroke: DrawStroke) => void;
  onEraseAt: (x: number, y: number) => void;
}

export const FreehandDrawLayer = React.memo(function FreehandDrawLayer({
  active,
  tool,
  color,
  strokes,
  onCommitStroke,
  onEraseAt,
}: FreehandDrawLayerProps) {
  const [draft, setDraft] = useState<DrawStroke | null>(null);
  const draftRef = useRef<DrawStroke | null>(null);
  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const activeRef = useRef(active);
  toolRef.current = tool;
  colorRef.current = color;
  activeRef.current = active;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => activeRef.current,
        onMoveShouldSetPanResponder: () => activeRef.current,
        onPanResponderGrant: (evt) => {
          if (!activeRef.current) return;
          const { locationX: x, locationY: y } = evt.nativeEvent;
          if (toolRef.current === 'eraser') {
            onEraseAt(x, y);
            return;
          }
          const next: DrawStroke = {
            id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            tool: toolRef.current,
            color: colorRef.current,
            width: toolRef.current === 'highlighter' ? 14 : 3.2,
            points: [{ x, y }],
          };
          draftRef.current = next;
          setDraft(next);
        },
        onPanResponderMove: (evt) => {
          if (!activeRef.current) return;
          const { locationX: x, locationY: y } = evt.nativeEvent;
          if (toolRef.current === 'eraser') {
            onEraseAt(x, y);
            return;
          }
          const cur = draftRef.current;
          if (!cur) return;
          const last = cur.points[cur.points.length - 1];
          if (last && Math.hypot(x - last.x, y - last.y) < 2.5) return;
          const updated: DrawStroke = { ...cur, points: [...cur.points, { x, y }] };
          draftRef.current = updated;
          setDraft(updated);
        },
        onPanResponderRelease: () => {
          const cur = draftRef.current;
          if (cur && cur.points.length > 0) {
            onCommitStroke(cur);
          }
          draftRef.current = null;
          setDraft(null);
        },
        onPanResponderTerminate: () => {
          draftRef.current = null;
          setDraft(null);
        },
      }),
    [onCommitStroke, onEraseAt]
  );

  const allStrokes = draft ? [...strokes, draft] : strokes;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={active ? 'auto' : 'none'}
      {...(active ? panResponder.panHandlers : {})}
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        {allStrokes.map((s) => (
          <Path
            key={s.id}
            d={pointsToSmoothPath(s.points)}
            fill="none"
            stroke={s.color}
            strokeWidth={s.width}
            strokeOpacity={s.tool === 'highlighter' ? 0.34 : 0.92}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </View>
  );
});

export default FreehandDrawLayer;
