/**
 * Teaching Annotation Engine — Deterministic Planner & Validator
 * ------------------------------------------------------------
 * 1. Validates AI-produced annotations against known semantic IDs
 *    (drops unknown targets, dedupes IDs, caps visible annotations).
 * 2. Computes exact math for Matrix Multiplication and builds a
 *    progressive, beat-synchronized visual explanation:
 *      Row highlight -> Column highlight -> Curved pair arrows ->
 *      Multiplication products -> Addition -> Result reveal in C.
 * 3. Detects Matrix Multiplication and Vector Addition automatically
 *    from lesson content if the AI didn't supply a structured visual.
 */
import type {
  AnnotationKind,
  AnnotationPlan,
  BoardAnnotation,
  MatrixCellStepMeta,
  StructuredVisual,
} from './types';

const VALID_KINDS = new Set<AnnotationKind>([
  'straight_arrow',
  'curved_arrow',
  'bent_arrow',
  'double_arrow',
  'dotted_arrow',
  'flow_arrow',
  'direction',
  'connector',
  'bracket',
  'circle',
  'underline',
  'highlight',
  'cross_out',
  'pointer',
  'measure_arrow',
  'stroke',
]);

const PAIR_COLORS = ['#EA580C', '#0284C7', '#7C3AED', '#16A34A'];

/** Exact matrix multiplication. Returns null if dimensions are incompatible. */
export function computeMatrixProduct(A: number[][], B: number[][]): number[][] | null {
  if (!A.length || !B.length || !A[0]?.length || !B[0]?.length) return null;
  const rowsA = A.length;
  const colsA = A[0].length;
  const rowsB = B.length;
  const colsB = B[0].length;
  if (colsA !== rowsB) return null;

  const C: number[][] = [];
  for (let i = 0; i < rowsA; i++) {
    const row: number[] = [];
    for (let j = 0; j < colsB; j++) {
      let sum = 0;
      for (let k = 0; k < colsA; k++) {
        sum += (Number(A[i]?.[k]) || 0) * (Number(B[k]?.[j]) || 0);
      }
      row.push(Math.round(sum * 1000) / 1000);
    }
    C.push(row);
  }
  return C;
}

/**
 * Generates the complete progressive annotation plan for A × B = C.
 * Every cell (i, j) gets its own clean beat window so annotations
 * appear in order and disappear cleanly before the next cell starts.
 */
export function planMatrixMultiplication(
  A: number[][],
  B: number[][],
  labelA = 'A',
  labelB = 'B',
  labelC = 'C'
): AnnotationPlan | null {
  const C = computeMatrixProduct(A, B);
  if (!C) return null;

  const rowsA = A.length;
  const colsA = A[0].length;
  const colsB = B[0].length;

  const annotations: BoardAnnotation[] = [];
  const beatCaptions: Record<number, string> = {};
  const cellSteps: MatrixCellStepMeta[] = [];

  let beat = 0;

  for (let i = 0; i < rowsA; i++) {
    for (let j = 0; j < colsB; j++) {
      const rNum = i + 1;
      const cNum = j + 1;
      const startBeat = beat;
      const products: { a: number; b: number; prod: number }[] = [];
      for (let k = 0; k < colsA; k++) {
        const a = Number(A[i][k]) || 0;
        const b = Number(B[k][j]) || 0;
        products.push({ a, b, prod: Math.round(a * b * 1000) / 1000 });
      }
      const sum = C[i][j];

      // Beats layout for this cell:
      // +0: highlight row of A
      // +1: highlight col of B
      // +2 .. +2+colsA-1: curved arrow for each k pair
      // +2+colsA: show addition of products
      // +3+colsA: reveal result & highlight destination in C
      const addBeat = startBeat + 2 + colsA;
      const revealBeat = addBeat + 1;
      const endBeat = revealBeat + 1;

      // 1. Highlight Row of A
      annotations.push({
        id: `m-row-${rNum}-${cNum}`,
        type: 'highlight',
        target: `matrix_A.row${rNum}`,
        color: '#EA580C',
        beat: startBeat,
        endBeat,
      });
      beatCaptions[startBeat] = `Highlight Row ${rNum} of Matrix ${labelA}`;

      // 2. Highlight Column of B
      annotations.push({
        id: `m-col-${rNum}-${cNum}`,
        type: 'highlight',
        target: `matrix_B.col${cNum}`,
        color: '#0284C7',
        beat: startBeat + 1,
        endBeat,
      });
      beatCaptions[startBeat + 1] = `Highlight Column ${cNum} of Matrix ${labelB}`;

      // 3. Curved arrows for each element pair (A[i][k] -> B[k][j])
      for (let k = 0; k < colsA; k++) {
        const kNum = k + 1;
        const p = products[k];
        const color = PAIR_COLORS[k % PAIR_COLORS.length];
        const pairBeat = startBeat + 2 + k;

        annotations.push({
          id: `m-arrow-${rNum}-${cNum}-${kNum}`,
          type: 'curved_arrow',
          from: `matrix_A.r${rNum}.c${kNum}`,
          to: `matrix_B.r${kNum}.c${cNum}`,
          color,
          label: `${p.a}×${p.b}`,
          curveDir: k % 2 === 0 ? 'up' : 'down',
          beat: pairBeat,
          endBeat,
        });
        annotations.push({
          id: `m-prod-${rNum}-${cNum}-${kNum}`,
          type: 'underline',
          target: `calc.product${kNum}`,
          color,
          beat: pairBeat,
          endBeat,
        });
        beatCaptions[pairBeat] = `Multiply ${p.a} × ${p.b} = ${p.prod}`;
      }

      // 4. Addition of products
      annotations.push({
        id: `m-add-${rNum}-${cNum}`,
        type: 'bracket',
        target: 'calc.sum',
        color: '#7C3AED',
        beat: addBeat,
        endBeat,
      });
      const exprStr = products.map((p) => `${p.prod}`).join(' + ');
      beatCaptions[addBeat] = `Add the products: ${exprStr} = ${sum}`;

      // 5. Reveal result & place in C[rNum][cNum]
      annotations.push({
        id: `m-res-circle-${rNum}-${cNum}`,
        type: 'circle',
        target: 'calc.result',
        color: '#16A34A',
        beat: revealBeat,
        endBeat,
      });
      annotations.push({
        id: `m-dest-arrow-${rNum}-${cNum}`,
        type: 'flow_arrow',
        from: 'calc.result',
        to: `matrix_C.r${rNum}.c${cNum}`,
        color: '#16A34A',
        curveDir: 'up',
        beat: revealBeat,
        endBeat,
      });
      annotations.push({
        id: `m-dest-hl-${rNum}-${cNum}`,
        type: 'highlight',
        target: `matrix_C.r${rNum}.c${cNum}`,
        color: '#16A34A',
        beat: revealBeat,
        endBeat,
      });
      beatCaptions[revealBeat] = `Place ${sum} into ${labelC}${rNum}${cNum}`;

      cellSteps.push({
        row: i,
        col: j,
        startBeat,
        endBeat,
        products,
        sum,
        revealBeat,
      });

      beat = endBeat;
    }
  }

  return {
    visual: { kind: 'matrix_multiplication', A, B, labelA, labelB, labelC },
    totalBeats: beat,
    annotations,
    beatCaptions,
    matrixMeta: { result: C, cellSteps },
  };
}

/**
 * Generates progressive annotations for 2D vector addition A + B = (Ax+Bx, Ay+By).
 */
export function planVectorAddition(
  vecA: [number, number],
  vecB: [number, number],
  labelA = 'A',
  labelB = 'B'
): AnnotationPlan {
  const rx = Math.round((vecA[0] + vecB[0]) * 1000) / 1000;
  const ry = Math.round((vecA[1] + vecB[1]) * 1000) / 1000;

  const annotations: BoardAnnotation[] = [
    { id: 'v-hl-ax', type: 'circle', target: 'vec_A.x', color: '#EA580C', beat: 0, endBeat: 3 },
    { id: 'v-hl-bx', type: 'circle', target: 'vec_B.x', color: '#EA580C', beat: 0, endBeat: 3 },
    {
      id: 'v-arr-x',
      type: 'dotted_arrow',
      from: 'vec_A.x',
      to: 'vec_R.x',
      color: '#EA580C',
      label: `${vecA[0]} + ${vecB[0]}`,
      curveDir: 'up',
      beat: 1,
      endBeat: 4,
    },
    { id: 'v-hl-ay', type: 'circle', target: 'vec_A.y', color: '#0284C7', beat: 2, endBeat: 4 },
    { id: 'v-hl-by', type: 'circle', target: 'vec_B.y', color: '#0284C7', beat: 2, endBeat: 4 },
    {
      id: 'v-arr-y',
      type: 'dotted_arrow',
      from: 'vec_A.y',
      to: 'vec_R.y',
      color: '#0284C7',
      label: `${vecA[1]} + ${vecB[1]}`,
      curveDir: 'down',
      beat: 2,
      endBeat: 4,
    },
    { id: 'v-res', type: 'highlight', target: 'vec_R.box', color: '#16A34A', beat: 3, endBeat: 4 },
  ];

  return {
    visual: { kind: 'vector_addition', vecA, vecB, labelA, labelB },
    totalBeats: 4,
    annotations,
    beatCaptions: {
      0: `Match the x-components of ${labelA} and ${labelB}`,
      1: `Add x-components: ${vecA[0]} + ${vecB[0]} = ${rx}`,
      2: `Add y-components: ${vecA[1]} + ${vecB[1]} = ${ry}`,
      3: `Resultant vector ${labelA} + ${labelB} = (${rx}, ${ry})`,
    },
  };
}

/**
 * Validates and sanitizes an annotation list against the semantic IDs
 * known to exist in the current visual/card. Drops unknown targets,
 * dedupes by ID, and caps visible annotations per beat (max 8).
 */
export function validateAnnotations(
  annotations: BoardAnnotation[] | undefined,
  validIds?: Set<string>
): BoardAnnotation[] {
  if (!Array.isArray(annotations)) return [];
  const seen = new Set<string>();
  const perBeatCount: Record<number, number> = {};
  const out: BoardAnnotation[] = [];

  for (const raw of annotations) {
    if (!raw || typeof raw !== 'object') continue;
    const id = String(raw.id || '').trim();
    if (!id || seen.has(id)) continue;
    if (!VALID_KINDS.has(raw.type)) continue;

    const beat = Math.max(0, Math.floor(Number(raw.beat) || 0));
    const endBeat =
      typeof raw.endBeat === 'number' && raw.endBeat > beat ? Math.floor(raw.endBeat) : undefined;

    // Validate semantic references when a registry set is provided
    if (validIds) {
      if (raw.from && !validIds.has(raw.from)) continue;
      if (raw.to && !validIds.has(raw.to)) continue;
      if (raw.target && !validIds.has(raw.target)) continue;
    }

    // Must reference at least one target/endpoint (or freehand stroke points)
    const hasEndpoint = Boolean(raw.target || (raw.from && raw.to) || (raw.type === 'stroke' && raw.points?.length));
    if (!hasEndpoint) continue;

    // Cap simultaneous annotations per beat to avoid visual clutter
    const count = perBeatCount[beat] ?? 0;
    if (count >= 8) continue;
    perBeatCount[beat] = count + 1;
    seen.add(id);

    out.push({
      ...raw,
      id,
      beat,
      endBeat,
    });
  }
  return out;
}

/** Extract numeric 2D matrices from `[[1,2],[3,4]]` or `\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}`. */
function extractNumericMatrices(text: string): number[][][] {
  const results: number[][][] = [];

  // Pattern 1: [[1, 2], [3, 4]]
  const bracketRe = /\[\s*\[[^\]]+\](?:\s*,\s*\[[^\]]+\])*\s*\]/g;
  let m: RegExpExecArray | null;
  while ((m = bracketRe.exec(text)) !== null) {
    try {
      const parsed = JSON.parse(m[0]);
      if (
        Array.isArray(parsed) &&
        parsed.length >= 1 &&
        parsed.length <= 4 &&
        parsed.every((r: unknown) => Array.isArray(r) && r.length >= 1 && r.length <= 4 && r.every((n) => typeof n === 'number'))
      ) {
        results.push(parsed as number[][]);
      }
    } catch {
      // ignore non-numeric brackets
    }
  }

  // Pattern 2: \begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}
  const latexRe = /\\begin\{[bpv]?matrix\}([\s\S]*?)\\end\{[bpv]?matrix\}/g;
  while ((m = latexRe.exec(text)) !== null) {
    const rows = m[1]
      .trim()
      .split(/\\\\/)
      .map((r) =>
        r
          .split('&')
          .map((c) => Number(c.trim()))
          .filter((n) => !Number.isNaN(n))
      )
      .filter((r) => r.length > 0);
    if (rows.length >= 1 && rows.length <= 4 && rows.every((r) => r.length === rows[0].length)) {
      results.push(rows);
    }
  }

  return results;
}

/**
 * Automatically builds an AnnotationPlan from a board element's
 * structured `visual`, explicit `annotations`, or parsed math content.
 */
export function buildStepAnnotationPlan(input: {
  id: string;
  role: string;
  label: string;
  content: string;
  explanation?: string;
  visual?: StructuredVisual;
  annotations?: BoardAnnotation[];
}): AnnotationPlan | null {
  // 1. Explicit structured visual from AI or saved step
  if (input.visual?.kind === 'matrix_multiplication') {
    return planMatrixMultiplication(
      input.visual.A,
      input.visual.B,
      input.visual.labelA,
      input.visual.labelB,
      input.visual.labelC
    );
  }
  if (input.visual?.kind === 'vector_addition') {
    return planVectorAddition(
      input.visual.vecA,
      input.visual.vecB,
      input.visual.labelA,
      input.visual.labelB
    );
  }

  const combined = `${input.label} ${input.content} ${input.explanation ?? ''}`;

  // 2. Auto-detect Matrix Multiplication in text content
  const matrices = extractNumericMatrices(combined);
  const looksLikeMatMul =
    matrices.length >= 2 &&
    (/multipl|product|×|\*|row.*col|C\s*[₁1]/i.test(combined) || matrices.length === 2);
  if (looksLikeMatMul) {
    const A = matrices[0];
    const B = matrices[1];
    if (A[0]?.length === B.length) {
      const plan = planMatrixMultiplication(A, B);
      if (plan) return plan;
    }
  }

  // 3. Auto-detect 2D Vector Addition in text content (e.g. "A = (3, 2) and B = (1, -4)")
  const vecMatches = [...combined.matchAll(/([A-Za-z])\s*=\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g)];
  if (vecMatches.length >= 2 && /resultant|vector|\+/i.test(combined)) {
    const a: [number, number] = [Number(vecMatches[0][2]), Number(vecMatches[0][3])];
    const b: [number, number] = [Number(vecMatches[1][2]), Number(vecMatches[1][3])];
    return planVectorAddition(a, b, vecMatches[0][1], vecMatches[1][1]);
  }

  // 4. AI-provided generic annotations targeting card semantic regions
  if (input.annotations && input.annotations.length > 0) {
    const valid = validateAnnotations(input.annotations);
    if (valid.length > 0) {
      const maxBeat = valid.reduce((acc, a) => Math.max(acc, a.beat + 1), 1);
      return {
        visual: input.visual,
        totalBeats: maxBeat,
        annotations: valid,
        beatCaptions: {},
      };
    }
  }

  // 5. Subtle, meaningful default annotation for formulas and final solutions
  if (input.role === 'formula') {
    return {
      totalBeats: 1,
      annotations: [
        { id: `auto-ul-${input.id}`, type: 'underline', target: 'card.content', color: '#7C3AED', beat: 0 },
      ],
      beatCaptions: {},
    };
  }
  if (input.role === 'solution') {
    return {
      totalBeats: 1,
      annotations: [
        { id: `auto-cir-${input.id}`, type: 'circle', target: 'card.content', color: '#16A34A', beat: 0 },
      ],
      beatCaptions: {},
    };
  }

  return null;
}
