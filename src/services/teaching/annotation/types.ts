/**
 * Teaching Annotation Engine — Core Types
 * ------------------------------------------------------------
 * Semantic, coordinate-free annotation schema for Molly Live Board.
 * The AI and local planners target semantic element IDs (e.g.
 * "matrix_A.r1.c1", "matrix_B.r1.c1", "calc.result") which the
 * whiteboard renderer resolves dynamically to live screen rects.
 */

export type AnnotationKind =
  | 'straight_arrow'
  | 'curved_arrow'
  | 'bent_arrow'
  | 'double_arrow'
  | 'dotted_arrow'
  | 'flow_arrow'
  | 'direction'
  | 'connector'
  | 'bracket'
  | 'circle'
  | 'underline'
  | 'highlight'
  | 'cross_out'
  | 'pointer'
  | 'measure_arrow'
  | 'stroke';

export interface NormalizedPoint {
  x: number; // 0..1 relative to target element or canvas
  y: number; // 0..1 relative to target element or canvas
}

export interface BoardAnnotation {
  id: string;
  type: AnnotationKind;
  /** Semantic ID where an arrow/line starts (e.g. "matrix_A.r1.c1"). */
  from?: string;
  /** Semantic ID where an arrow/line ends (e.g. "matrix_B.r1.c1"). */
  to?: string;
  /** Semantic ID of a single targeted element (for circle, underline, highlight, bracket, cross_out). */
  target?: string;
  /** Optional stroke color (defaults to semantic palette). */
  color?: string;
  /** Short operation or note label placed near the annotation (e.g. "1 × 5"). */
  label?: string;
  /** Zero-based beat index when this annotation appears. */
  beat: number;
  /** Exclusive beat index when this annotation disappears (undefined = stays for rest of step). */
  endBeat?: number;
  /** Preferred bow direction for curved arrows to avoid covering symbols. */
  curveDir?: 'up' | 'down' | 'auto';
  /** Normalized freehand points for `type === 'stroke'`. */
  points?: NormalizedPoint[];
}

export type StructuredVisual =
  | {
      kind: 'matrix_multiplication';
      A: number[][];
      B: number[][];
      labelA?: string;
      labelB?: string;
      labelC?: string;
    }
  | {
      kind: 'vector_addition';
      vecA: [number, number];
      vecB: [number, number];
      labelA?: string;
      labelB?: string;
    }
  | {
      kind: 'expression';
      tokens: { id: string; text: string; color?: string }[];
    };

export interface MatrixCellStepMeta {
  row: number; // 0-based
  col: number; // 0-based
  startBeat: number;
  endBeat: number;
  products: { a: number; b: number; prod: number }[];
  sum: number;
  revealBeat: number;
}

export interface AnnotationPlan {
  visual?: StructuredVisual;
  totalBeats: number;
  annotations: BoardAnnotation[];
  beatCaptions: Record<number, string>;
  /** Populated for matrix_multiplication visuals so the renderer knows active cell & revealed results. */
  matrixMeta?: {
    result: number[][];
    cellSteps: MatrixCellStepMeta[];
  };
}
