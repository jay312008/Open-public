import AsyncStorage from '@react-native-async-storage/async-storage';
import { evaluateMathExpression } from '@/lib/safeMath';

export type PracticalSubjectCategory =
  | 'Physics'
  | 'Chemistry'
  | 'Biology'
  | 'ICT / Computer Science'
  | 'Food & Nutrition';

export type PracticalSectionKey =
  | 'aim'
  | 'apparatus'
  | 'principle'
  | 'variables'
  | 'procedure'
  | 'observation'
  | 'table'
  | 'calculations'
  | 'graph'
  | 'questions'
  | 'conclusion'
  | 'precautions'
  | 'evaluation';

export type PracticalStage = 'upload' | 'explain' | 'visual' | 'workspace' | 'report';

export interface UploadedManualPage {
  id: string;
  pageNumber: number;
  name: string;
  kind: 'image' | 'pdf';
  uri: string;
  base64?: string;
  extractedText?: string;
}

export interface UncertainExtractionItem {
  id: string;
  field: string;
  extractedText: string;
  reason: string;
  pageRef?: string;
  confirmed: boolean;
}

export interface PracticalApparatusItem {
  name: string;
  purpose: string;
  pageRef?: string;
}

export interface PracticalProcedureStep {
  step: string;
  whyItMatters?: string;
  pageRef?: string;
}

export interface PracticalFormulaSpec {
  id: string;
  name: string;
  formula: string;
  expression: string; // deterministic math expression using column/variable keys
  unit: string;
  symbols: string;
  explanation: string;
}

export interface PracticalTableSpec {
  mode:
    | 'pendulum_t2_vs_l'
    | 'titration_burette'
    | 'repeated_trials'
    | 'generic_y_vs_x'
    | 'qualitative_observation';
  xLabel: string;
  xUnit?: string;
  yRawLabel: string;
  yRawUnit?: string;
  yPlotLabel: string;
  yPlotUnit?: string;
  supportsRepeatedTrials?: boolean;
  calculatedColLabel?: string;
  calculatedColExpr?: string; // e.g. "mean / 20" or "(y / x)"
}

export interface PracticalGuide {
  experimentTitle: string;
  subject: PracticalSubjectCategory | string;
  academicLevel: string;
  objective: string;
  scientificPrinciples: string[];
  variables: {
    independent: string;
    dependent: string;
    controlled: string[];
  };
  safetyWarning?: {
    isHazardous: boolean;
    requiresSupervision: boolean;
    level: 'low' | 'moderate' | 'high';
    message: string;
  };
  requiredSections: PracticalSectionKey[];
  apparatus: PracticalApparatusItem[];
  procedure: PracticalProcedureStep[];
  expectedObservations: string[];
  measurementsToRecord: string[];
  howResultsAreUsed: string;
  tableSpec: PracticalTableSpec;
  formulas: PracticalFormulaSpec[];
  graphRequirement?: {
    required: boolean;
    xAxis: string;
    yAxis: string;
    expectedShape: 'straight_line' | 'curve' | 'none';
    gradientMeaning?: string;
    interceptMeaning?: string;
  };
  precautions: string[];
  sourcesOfError: string[];
  commonMistakes: string[];
  guidedQuestions: { question: string; hint: string; modelGuidance: string; pageRef?: string }[];
  conclusionGuidance: string;
  evaluationGuidance: string;
  uncertainItems?: UncertainExtractionItem[];
  unclearWarning?: string;
}

export interface PracticalMeasurementRow {
  id: string;
  xVal: string;
  yRawVal: string; // Trial 1 or Initial burette reading or qualitative test
  yTrial2?: string; // Trial 2 or Final burette reading or qualitative observation
  yTrial3?: string; // Optional Trial 3 or Inference
  source: 'student' | 'illustrative_sample';
}

export interface PracticalChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface PracticalSession {
  id: string;
  userId: string;
  updatedAt: number;
  currentStage: PracticalStage;
  completedSections: PracticalSectionKey[];
  promptText: string;
  subject: PracticalSubjectCategory;
  manualPages: Omit<UploadedManualPage, 'base64'>[]; // persist lightweight refs without bloating AsyncStorage
  guide: PracticalGuide;
  rows: PracticalMeasurementRow[];
  studentObservations: string;
  studentConclusion: string;
  studentEvaluation: string;
  mollyChat: PracticalChatTurn[];
}

export interface ComputedRowMetrics {
  rowId: string;
  x: number | null;
  trialValues: number[];
  meanY: number | null;
  titreCm3: number | null; // For titration: final - initial
  plottedY: number | null;
  periodT: number | null;
  missingFields: string[];
  warning?: string;
}

export interface TitrationSummary {
  titres: number[];
  concordantTitres: number[];
  meanTitreCm3: number | null;
  note: string;
}

export interface LinearRegressionResult {
  slope: number;
  intercept: number;
  rSquared: number;
  derivedG: number | null;
  points: { x: number; y: number }[];
  trendDescription: string;
}

/**
 * Deterministic row metrics calculator.
 * Never fabricates missing readings — explicitly flags missing or invalid entries.
 */
export function computeRowMetrics(
  rows: PracticalMeasurementRow[],
  spec: PracticalTableSpec
): ComputedRowMetrics[] {
  return rows.map((r, idx) => {
    const missingFields: string[] = [];
    const xRaw = r.xVal.trim();
    const y1Raw = r.yRawVal.trim();
    const y2Raw = (r.yTrial2 ?? '').trim();
    const y3Raw = (r.yTrial3 ?? '').trim();

    if (spec.mode === 'qualitative_observation') {
      if (!xRaw) missingFields.push('Test / Reagent');
      if (!y1Raw) missingFields.push('Observation');
      return {
        rowId: r.id,
        x: null,
        trialValues: [],
        meanY: null,
        titreCm3: null,
        plottedY: null,
        periodT: null,
        missingFields,
      };
    }

    if (spec.mode === 'titration_burette') {
      const initial = parseFloat(y1Raw);
      const finalV = parseFloat(y2Raw);
      if (!y1Raw || !Number.isFinite(initial)) missingFields.push('Initial burette reading');
      if (!y2Raw || !Number.isFinite(finalV)) missingFields.push('Final burette reading');
      let titreCm3: number | null = null;
      let warning: string | undefined;
      if (Number.isFinite(initial) && Number.isFinite(finalV)) {
        titreCm3 = Number((finalV - initial).toFixed(2));
        if (titreCm3 < 0) {
          warning = `Row ${idx + 1}: Final reading (${finalV}) is less than Initial (${initial}). Check burette readings.`;
        } else if (titreCm3 > 50) {
          warning = `Row ${idx + 1}: Titre (${titreCm3} cm³) exceeds a standard 50 cm³ burette.`;
        }
      }
      return {
        rowId: r.id,
        x: idx + 1,
        trialValues: titreCm3 !== null && titreCm3 > 0 ? [titreCm3] : [],
        meanY: titreCm3,
        titreCm3,
        plottedY: titreCm3,
        periodT: null,
        missingFields,
        warning,
      };
    }

    const x = xRaw ? parseFloat(xRaw) : NaN;
    const validX = Number.isFinite(x) ? x : null;
    if (validX === null) missingFields.push(spec.xLabel);

    const trials: number[] = [];
    if (y1Raw && Number.isFinite(parseFloat(y1Raw))) trials.push(parseFloat(y1Raw));
    if (y2Raw && Number.isFinite(parseFloat(y2Raw))) trials.push(parseFloat(y2Raw));
    if (y3Raw && Number.isFinite(parseFloat(y3Raw))) trials.push(parseFloat(y3Raw));

    if (trials.length === 0) missingFields.push(spec.yRawLabel);

    const meanY =
      trials.length > 0 ? trials.reduce((acc, v) => acc + v, 0) / trials.length : null;

    let warning: string | undefined;
    if (trials.length >= 2) {
      const spread = Math.max(...trials) - Math.min(...trials);
      if (meanY && Math.abs(spread / meanY) > 0.15) {
        warning = `Row ${idx + 1}: Large spread between repeated trials (${trials.join(', ')}). Consider repeating this reading.`;
      }
    }

    let periodT: number | null = null;
    let plottedY: number | null = meanY;

    if (spec.mode === 'pendulum_t2_vs_l' && meanY !== null && meanY > 0) {
      periodT = meanY / 20;
      plottedY = periodT * periodT;
      if (validX !== null && validX > 5) {
        warning = `Row ${idx + 1}: Length ${validX} looks like cm instead of metres (m). Divide by 100 if measured in cm.`;
      }
    } else if (spec.calculatedColExpr && meanY !== null && validX !== null) {
      const computed = evaluateMathExpression(spec.calculatedColExpr, {
        x: validX,
        y: meanY,
        mean: meanY,
      });
      if (computed !== null && Number.isFinite(computed)) {
        plottedY = computed;
      }
    }

    return {
      rowId: r.id,
      x: validX,
      trialValues: trials,
      meanY,
      titreCm3: null,
      plottedY,
      periodT,
      missingFields,
      warning,
    };
  });
}

/**
 * Deterministic Cameroon GCE Titration Concordant Titre Calculator.
 * Averages titres agreeing within ±0.10 cm³ (falls back to ±0.20 cm³ if none within ±0.10).
 */
export function computeTitrationSummary(metrics: ComputedRowMetrics[]): TitrationSummary {
  const titres = metrics
    .map((m) => m.titreCm3)
    .filter((v): v is number => v !== null && v > 0 && v <= 50);

  if (titres.length === 0) {
    return {
      titres: [],
      concordantTitres: [],
      meanTitreCm3: null,
      note: 'Enter at least 2 burette runs (Initial & Final cm³) to compute the concordant mean titre.',
    };
  }

  // Find largest cluster within 0.10 cm³ (ignoring rough titre if 3+ runs exist)
  const candidates = titres.length >= 3 ? titres.slice(1) : titres;
  let bestCluster: number[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const cluster = candidates.filter((v) => Math.abs(v - candidates[i]) <= 0.101);
    if (cluster.length > bestCluster.length) bestCluster = cluster;
  }

  if (bestCluster.length >= 2) {
    const mean = bestCluster.reduce((a, b) => a + b, 0) / bestCluster.length;
    return {
      titres,
      concordantTitres: bestCluster,
      meanTitreCm3: Number(mean.toFixed(2)),
      note: `Concordant titres within ±0.10 cm³: ${bestCluster.map((v) => v.toFixed(2)).join(', ')} cm³ → Mean = ${mean.toFixed(2)} cm³.`,
    };
  }

  const meanAll = candidates.reduce((a, b) => a + b, 0) / candidates.length;
  return {
    titres,
    concordantTitres: candidates,
    meanTitreCm3: Number(meanAll.toFixed(2)),
    note: `No pair within ±0.10 cm³ yet — averaged ${candidates.length} run(s) = ${meanAll.toFixed(2)} cm³. Repeat titration for concordant readings.`,
  };
}

/**
 * Deterministic Ordinary Least Squares Linear Regression for best-fit line & gradient.
 */
export function computeLinearRegressionFromMetrics(
  metrics: ComputedRowMetrics[],
  mode: PracticalTableSpec['mode']
): LinearRegressionResult | null {
  const points: { x: number; y: number }[] = [];
  for (const m of metrics) {
    if (m.x !== null && m.plottedY !== null && Number.isFinite(m.x) && Number.isFinite(m.plottedY)) {
      points.push({ x: m.x, y: m.plottedY });
    }
  }
  if (points.length < 2) return null;

  const n = points.length;
  const sumX = points.reduce((a, p) => a + p.x, 0);
  const sumY = points.reduce((a, p) => a + p.y, 0);
  const sumXY = points.reduce((a, p) => a + p.x * p.y, 0);
  const sumX2 = points.reduce((a, p) => a + p.x * p.x, 0);
  const denom = n * sumX2 - sumX * sumX;
  if (Math.abs(denom) < 1e-9) return null;

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    const pred = slope * p.x + intercept;
    ssTot += Math.pow(p.y - meanY, 2);
    ssRes += Math.pow(p.y - pred, 2);
  }
  const rSquared = ssTot > 1e-9 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  const derivedG = mode === 'pendulum_t2_vs_l' && slope > 0.01 ? (4 * Math.PI * Math.PI) / slope : null;

  const fitQuality =
    rSquared >= 0.98
      ? 'very strong linear correlation'
      : rSquared >= 0.92
        ? 'good linear correlation'
        : 'moderate scatter — check for outliers or measurement errors';
  const direction = slope > 0 ? 'increases' : slope < 0 ? 'decreases' : 'remains constant';
  const trendDescription = `As x increases, y ${direction} linearly (${fitQuality}, R² = ${rSquared.toFixed(4)}).`;

  return { slope, intercept, rSquared, derivedG, points, trendDescription };
}

/**
 * Per-user persistent storage for multiple saved Practical Helper sessions.
 */
function sessionsKey(userId: string): string {
  const safe = (userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  return `learnymol_practical_sessions_v2_${safe}`;
}

export async function loadPracticalSessions(userId: string): Promise<PracticalSession[]> {
  try {
    const raw = await AsyncStorage.getItem(sessionsKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function savePracticalSession(session: PracticalSession): Promise<PracticalSession[]> {
  const list = await loadPracticalSessions(session.userId);
  const next = [session, ...list.filter((s) => s.id !== session.id)].slice(0, 15);
  await AsyncStorage.setItem(sessionsKey(session.userId), JSON.stringify(next)).catch(() => {});
  return next;
}

export async function deletePracticalSession(userId: string, sessionId: string): Promise<PracticalSession[]> {
  const list = await loadPracticalSessions(userId);
  const next = list.filter((s) => s.id !== sessionId);
  await AsyncStorage.setItem(sessionsKey(userId), JSON.stringify(next)).catch(() => {});
  return next;
}

export const DEFAULT_PENDULUM_GUIDE_V2: PracticalGuide = {
  experimentTitle: 'Determination of Acceleration Due to Gravity (g) Using a Simple Pendulum',
  subject: 'Physics',
  academicLevel: 'O-Level / A-Level',
  objective:
    'Measure the period T of a simple pendulum for different string lengths L, plot T² against L, and determine the acceleration due to gravity g from the gradient.',
  scientificPrinciples: [
    'For small angular displacements (θ ≤ 15°), a simple pendulum executes Simple Harmonic Motion (SHM) with period T = 2π√(L / g).',
    'Squaring both sides gives T² = (4π² / g) × L, which is a straight line y = mx passing through the origin with gradient m = 4π² / g.',
  ],
  variables: {
    independent: 'Pendulum length L (m)',
    dependent: 'Time for 20 oscillations t₂₀ (s) → Period T (s) and T² (s²)',
    controlled: [
      'Small starting release angle (θ ≤ 15°)',
      'Same pendulum bob mass and shape',
      'Fixed pivot point (split cork in retort clamp)',
    ],
  },
  safetyWarning: {
    isHazardous: false,
    requiresSupervision: false,
    level: 'low',
    message: 'Ensure the retort stand base is weighted or clamped firmly so it does not topple during oscillations.',
  },
  requiredSections: [
    'aim',
    'principle',
    'variables',
    'apparatus',
    'procedure',
    'table',
    'calculations',
    'graph',
    'questions',
    'precautions',
    'conclusion',
    'evaluation',
  ],
  apparatus: [
    { name: 'Retort stand, clamp & split cork', purpose: 'Provides a rigid, fixed point of suspension.', pageRef: 'Page 1' },
    { name: 'Inextensible string & metal bob', purpose: 'Forms the oscillating simple pendulum.', pageRef: 'Page 1' },
    { name: 'Metre rule (1 m)', purpose: 'Measures length L from pivot to center of the bob.', pageRef: 'Page 1' },
    { name: 'Digital stopwatch (±0.01 s)', purpose: 'Times 20 complete oscillations to minimize reaction-time error.', pageRef: 'Page 1' },
  ],
  procedure: [
    {
      step: 'Clamp the string firmly between the two halves of a split cork on the retort stand and tie the metal bob at the lower end.',
      whyItMatters: 'A split cork gives a sharp, well-defined pivot point so the effective length L does not shift as the bob swings.',
      pageRef: 'Page 1',
    },
    {
      step: 'Measure length L = 0.40 m from the bottom of the split cork to the exact center of the spherical bob.',
      whyItMatters: 'The center of mass of the bob is at its geometric center; measuring only to the top of the bob creates a systematic zero error.',
      pageRef: 'Page 1',
    },
    {
      step: 'Displace the bob sideways by a small angle (≤ 15°) and release gently without pushing.',
      whyItMatters: 'The formula T = 2π√(L/g) relies on sin(θ) ≈ θ, which only holds accurately for small angles.',
      pageRef: 'Page 1',
    },
    {
      step: 'Allow 2–3 swings to stabilize, then time 20 complete oscillations (t₂₀) using a fiducial marker at the center. Repeat twice and find the mean.',
      whyItMatters: 'Timing 20 oscillations divides your human reaction-time error by 20; the bob moves fastest at the center so timing crossings there is sharpest.',
      pageRef: 'Page 1',
    },
    {
      step: 'Repeat for L = 0.60 m, 0.80 m, 1.00 m, and 1.20 m. Calculate T = t₂₀ / 20 and T², then plot T² against L.',
      whyItMatters: 'Taking at least 5 well-spaced lengths lets you draw a reliable best-fit line and spot any anomalous reading.',
      pageRef: 'Page 1',
    },
  ],
  expectedObservations: [
    'As the string length L increases, the bob swings noticeably slower and t₂₀ increases.',
    'The graph of T² (y-axis) against L (x-axis) forms a straight line passing close to the origin (0, 0).',
  ],
  measurementsToRecord: [
    'Length L in metres (m) to 2 decimal places (e.g. 0.40 m, 0.60 m, 0.80 m).',
    'Time for 20 oscillations t₂₀ (Trial 1 and Trial 2 in seconds).',
  ],
  howResultsAreUsed:
    'Average Trial 1 and Trial 2 to get mean t₂₀, divide by 20 to obtain period T, square T to get T², plot T² vs L, find the gradient m = ΔT² / ΔL, and compute g = 4π² / m.',
  tableSpec: {
    mode: 'pendulum_t2_vs_l',
    xLabel: 'Length L (m)',
    xUnit: 'm',
    yRawLabel: 'Time t₂₀ (s)',
    yRawUnit: 's',
    yPlotLabel: 'T² (s²)',
    yPlotUnit: 's²',
    supportsRepeatedTrials: true,
  },
  formulas: [
    {
      id: 'f-period',
      name: 'Period of One Oscillation',
      formula: 'T = t₂₀ / 20',
      expression: 'meanY / 20',
      unit: 's',
      symbols: 'T = period (s), t₂₀ = mean time for 20 complete oscillations (s)',
      explanation: 'Dividing the total time for 20 swings by 20 gives the time for 1 complete back-and-forth swing.',
    },
    {
      id: 'f-g',
      name: 'Acceleration Due to Gravity from Gradient',
      formula: 'g = 4π² / gradient',
      expression: '4 * pi^2 / slope',
      unit: 'm/s²',
      symbols: 'g = acceleration due to gravity (m/s²), gradient = ΔT² / ΔL (s²/m)',
      explanation: 'Since T² = (4π²/g)L, the slope of T² vs L equals 4π²/g, so rearranging gives g = 4π² / slope.',
    },
  ],
  graphRequirement: {
    required: true,
    xAxis: 'Length L (m)',
    yAxis: 'T² (s²)',
    expectedShape: 'straight_line',
    gradientMeaning: 'Gradient m = 4π² / g, used to calculate local acceleration due to gravity g.',
    interceptMeaning: 'Should pass near the origin (0, 0); a non-zero intercept indicates a systematic length measurement error.',
  },
  precautions: [
    'Keep the starting release angle small (≤ 15°) so Simple Harmonic Motion holds.',
    'Use a vertical fiducial pin at the lowest equilibrium position when counting oscillations.',
    'Switch off ceiling fans and close windows to prevent air draughts from disturbing the swing.',
    'Read the metre rule at eye level to avoid parallax error.',
  ],
  sourcesOfError: [
    'Human reaction time when starting and stopping the stopwatch.',
    'Air resistance slightly damping the oscillations over 20 swings.',
    'Conical (elliptical) swinging instead of motion in a single vertical plane.',
  ],
  commonMistakes: [
    'Recording L in centimetres (e.g. 60) instead of metres (0.60), which makes g off by a factor of 100!',
    'Counting "1" when releasing the bob instead of counting "0" at release and "1" after one full return.',
    'Forgetting to square T when plotting T² against L.',
  ],
  guidedQuestions: [
    {
      question: 'Why do we time 20 oscillations instead of timing just 1 oscillation?',
      hint: 'Think about how human reaction time (~0.2 s) compares to 1 swing vs 20 swings.',
      modelGuidance:
        'Human reaction time error (~0.2 s) is divided by 20 when timing 20 oscillations, reducing the percentage uncertainty in T by a factor of 20.',
      pageRef: 'Page 1',
    },
    {
      question: 'From your graph of T² against L, how do you calculate g?',
      hint: 'Compare T² = (4π² / g) × L with the straight-line equation y = mx + c.',
      modelGuidance:
        'Draw a large triangle on the best-fit line to find gradient m = ΔT² / ΔL. Since m = 4π² / g, rearrange to get g = 4π² / m ≈ 39.48 / m.',
      pageRef: 'Page 1',
    },
  ],
  conclusionGuidance:
    'State whether your graph of T² against L produced a straight line through the origin, quote your calculated value of g (with units m/s²), and compare it with the standard value 9.81 m/s².',
  evaluationGuidance:
    'Separate what you actually observed from what caused deviations (e.g. reaction time, air currents, length zero-error) and suggest one concrete improvement such as using a photogate timer.',
};
