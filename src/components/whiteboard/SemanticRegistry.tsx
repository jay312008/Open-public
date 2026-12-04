/**
 * SemanticRegistry
 * ------------------------------------------------------------
 * Maps semantic element IDs (e.g. "matrix_A.r1.c1", "calc.result")
 * to their live `{ x, y, width, height }` coordinates relative to
 * a whiteboard container. Automatically re-measures when elements
 * resize or the screen orientation changes.
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleProp, useWindowDimensions, View, ViewStyle } from 'react-native';

export interface ElementRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SemanticRegistryValue {
  rects: Record<string, ElementRect>;
  registerTarget: (id: string, ref: any) => void;
  remeasureAll: () => void;
  containerSize: { width: number; height: number };
}

const SemanticRegistryContext = createContext<SemanticRegistryValue | null>(null);

export function useSemanticRegistry() {
  return useContext(SemanticRegistryContext);
}

export function SemanticRegistryProvider({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const containerRef = useRef<any>(null);
  const targetsRef = useRef<Map<string, any>>(new Map());
  const [rects, setRects] = useState<Record<string, ElementRect>>({});
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const { width: winW, height: winH } = useWindowDimensions();

  const remeasureAll = useCallback(() => {
    const host = containerRef.current;
    if (!host || typeof host.measureInWindow !== 'function') return;
    host.measureInWindow((hx: number, hy: number) => {
      if (typeof hx !== 'number' || typeof hy !== 'number') return;
      const entries = Array.from(targetsRef.current.entries());
      if (entries.length === 0) return;

      const next: Record<string, ElementRect> = {};
      let pending = entries.length;
      entries.forEach(([id, node]) => {
        if (!node || typeof node.measureInWindow !== 'function') {
          pending -= 1;
          if (pending === 0) setRects((prev) => ({ ...prev, ...next }));
          return;
        }
        node.measureInWindow((x: number, y: number, w: number, h: number) => {
          if (w > 0 && h > 0) {
            next[id] = { x: x - hx, y: y - hy, width: w, height: h };
          }
          pending -= 1;
          if (pending === 0) {
            setRects((prev) => {
              // Shallow equality check to avoid unnecessary rerenders
              let changed = false;
              for (const k of Object.keys(next)) {
                const a = prev[k];
                const b = next[k];
                if (
                  !a ||
                  Math.abs(a.x - b.x) > 0.8 ||
                  Math.abs(a.y - b.y) > 0.8 ||
                  Math.abs(a.width - b.width) > 0.8 ||
                  Math.abs(a.height - b.height) > 0.8
                ) {
                  changed = true;
                  break;
                }
              }
              return changed ? { ...prev, ...next } : prev;
            });
          }
        });
      });
    });
  }, []);

  const registerTarget = useCallback(
    (id: string, node: any) => {
      if (node) {
        targetsRef.current.set(id, node);
      } else {
        targetsRef.current.delete(id);
      }
    },
    []
  );

  // Re-measure whenever window dimensions change (rotate / tilt / resize)
  useEffect(() => {
    const t = setTimeout(remeasureAll, 90);
    return () => clearTimeout(t);
  }, [winW, winH, remeasureAll]);

  const handleContainerLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      setContainerSize((prev) =>
        Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1 ? prev : { width, height }
      );
      setTimeout(remeasureAll, 40);
    },
    [remeasureAll]
  );

  return (
    <SemanticRegistryContext.Provider value={{ rects, registerTarget, remeasureAll, containerSize }}>
      <View ref={containerRef} onLayout={handleContainerLayout} style={[{ position: 'relative' }, style]} collapsable={false}>
        {children}
      </View>
    </SemanticRegistryContext.Provider>
  );
}

/** Wraps any board element so arrows & highlights can target it by semantic ID. */
export function SemanticTarget({
  id,
  children,
  style,
}: {
  id: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const ctx = useSemanticRegistry();
  const viewRef = useRef<any>(null);

  useEffect(() => {
    if (!ctx) return;
    ctx.registerTarget(id, viewRef.current);
    const t = setTimeout(ctx.remeasureAll, 50);
    return () => {
      clearTimeout(t);
      ctx.registerTarget(id, null);
    };
  }, [id, ctx]);

  return (
    <View
      ref={viewRef}
      collapsable={false}
      onLayout={() => ctx?.remeasureAll()}
      style={style}
    >
      {children}
    </View>
  );
}
