/**
 * Generative 2D scene specification ("sim_scene").
 * The LLM composes primitives whose coordinates are *expressions* of student-adjustable variables,
 * derived quantities and time. There are no topic templates: any physics/maths/science picture is built from these primitives.
 */
import { evaluate, isValidExpression } from './safeMath';

export type Num = number | string;
export interface SimVar { name: string; label?: string; min: number; max: number; step?: number; value: number; unit?: string }
export interface SimDerived { name: string; label?: string; expr: string; unit?: string; decimals?: number }
export type SimKind = 'line' | 'arrow' | 'circle' | 'rect' | 'text' | 'polyline' | 'polygon';
export interface SimElement {
  kind: SimKind; id?: string; layer?: string;
  x1?: Num; y1?: Num; x2?: Num; y2?: Num; cx?: Num; cy?: Num; r?: Num; x?: Num; y?: Num; w?: Num; h?: Num;
  points?: [Num, Num][];
  param?: { from: Num; to: Num; steps?: number; x: string; y: string }; // curve in parameter s
  text?: string; color?: string; fill?: string; dashed?: boolean; strokeWidth?: number; fontSize?: number; show?: string;
}
export interface SimScene {
  title?: string; caption?: string; objective?: string; assumptions?: string[];
  view?: { xMin: number; xMax: number; yMin: number; yMax: number }; // world coordinates, y up
  variables: SimVar[]; derived?: SimDerived[]; time?: { duration: number; loop?: boolean };
  elements: SimElement[];
}
export interface ValidationResult { ok: boolean; spec?: SimScene; errors: string[] }

const KINDS = new Set(['line', 'arrow', 'circle', 'rect', 'text', 'polyline', 'polygon']);
const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,19}$/;
const RESERVED = new Set(['t', 's', 'pi', 'e', 'sin', 'cos', 'tan', 'sqrt', 'abs', 'ln', 'log', 'exp', 'min', 'max', 'pow', 'floor', 'ceil', 'asin', 'acos', 'atan']);
const COLOR = /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20})$/;
const COORD_KEYS = ['x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'x', 'y', 'w', 'h'] as const;

export function validateScene(raw: any): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') return { ok: false, errors: ['not an object'] };
  const vars: SimVar[] = [];
  const names = new Set<string>();
  for (const v of Array.isArray(raw.variables) ? raw.variables.slice(0, 8) : []) {
    const name = String(v?.name ?? '');
    if (!NAME.test(name) || RESERVED.has(name) || names.has(name)) { errors.push(`bad variable name "${name}"`); continue; }
    const min = Number(v.min), max = Number(v.max), value = Number(v.value);
    if (![min, max, value].every(Number.isFinite) || min >= max) { errors.push(`bad range for ${name}`); continue; }
    names.add(name);
    vars.push({ name, label: String(v.label ?? name).slice(0, 40), min, max, step: Number(v.step) > 0 ? Number(v.step) : (max - min) / 100, value: Math.min(max, Math.max(min, value)), unit: v.unit ? String(v.unit).slice(0, 8) : undefined });
  }
  const scope = [...names, 't', 's'];
  const derived: SimDerived[] = [];
  for (const d of Array.isArray(raw.derived) ? raw.derived.slice(0, 12) : []) {
    const name = String(d?.name ?? '');
    if (!NAME.test(name) || RESERVED.has(name) || names.has(name)) { errors.push(`bad derived name "${name}"`); continue; }
    if (!isValidExpression(String(d.expr), scope)) { errors.push(`bad expression for ${name}: ${d.expr}`); continue; }
    names.add(name); scope.push(name);
    derived.push({ name, label: String(d.label ?? name).slice(0, 40), expr: String(d.expr), unit: d.unit ? String(d.unit).slice(0, 8) : undefined, decimals: Number.isInteger(d.decimals) ? Math.min(6, Math.max(0, d.decimals)) : 2 });
  }
  const okNum = (n: Num | undefined) => n === undefined || typeof n === 'number' ? (n === undefined || Number.isFinite(n)) : isValidExpression(String(n), scope);
  const elements: SimElement[] = [];
  for (const el of Array.isArray(raw.elements) ? raw.elements.slice(0, 150) : []) {
    const kind = String(el?.kind ?? el?.type ?? '').toLowerCase();
    if (!KINDS.has(kind)) { errors.push(`unknown kind "${kind}"`); continue; }
    let bad = false;
    for (const k of COORD_KEYS) if (!okNum(el[k])) { errors.push(`bad ${k} on ${kind}: ${el[k]}`); bad = true; }
    if (Array.isArray(el.points)) for (const p of el.points.slice(0, 60)) if (!Array.isArray(p) || !okNum(p[0]) || !okNum(p[1])) bad = true;
    if (el.param) {
      const sc = scope;
      if (!okNum(el.param.from) || !okNum(el.param.to) || !isValidExpression(String(el.param.x), sc) || !isValidExpression(String(el.param.y), sc)) { errors.push('bad param curve'); bad = true; }
    }
    if (el.show !== undefined && !isValidExpression(String(el.show), scope)) bad = true;
    if (bad) continue;
    const cl = (c: any) => (typeof c === 'string' && COLOR.test(c) ? c : undefined);
    elements.push({
      kind: kind as SimKind, id: el.id ? String(el.id).slice(0, 30) : undefined, layer: el.layer ? String(el.layer).slice(0, 20) : undefined,
      ...Object.fromEntries(COORD_KEYS.filter((k) => el[k] !== undefined).map((k) => [k, el[k]])),
      points: Array.isArray(el.points) ? el.points.slice(0, 60) : undefined,
      param: el.param ? { from: el.param.from, to: el.param.to, steps: Math.min(300, Math.max(2, Number(el.param.steps) || 60)), x: String(el.param.x), y: String(el.param.y) } : undefined,
      text: el.text !== undefined ? String(el.text).slice(0, 80) : undefined,
      color: cl(el.color), fill: cl(el.fill), dashed: !!el.dashed, strokeWidth: Math.min(8, Number(el.strokeWidth) || 2), fontSize: Math.min(20, Number(el.fontSize) || 11),
      show: el.show !== undefined ? String(el.show) : undefined,
    });
  }
  if (elements.length < 2) return { ok: false, errors: [...errors, 'fewer than 2 valid elements'] };
  const vw = raw.view;
  const view = vw && [vw.xMin, vw.xMax, vw.yMin, vw.yMax].every((n: any) => Number.isFinite(Number(n))) && vw.xMax > vw.xMin && vw.yMax > vw.yMin
    ? { xMin: +vw.xMin, xMax: +vw.xMax, yMin: +vw.yMin, yMax: +vw.yMax } : undefined;
  const time = raw.time && Number(raw.time.duration) > 0 ? { duration: Math.min(60, Number(raw.time.duration)), loop: !!raw.time.loop } : undefined;
  return {
    ok: true, errors,
    spec: { title: raw.title ? String(raw.title).slice(0, 80) : undefined, caption: raw.caption ? String(raw.caption).slice(0, 300) : undefined, objective: raw.objective ? String(raw.objective).slice(0, 200) : undefined,
      assumptions: Array.isArray(raw.assumptions) ? raw.assumptions.slice(0, 5).map((a: any) => String(a).slice(0, 120)) : undefined, view, variables: vars, derived, time, elements },
  };
}

export type Scope = Record<string, number>;
export function computeScope(spec: SimScene, values: Record<string, number>, t: number): Scope {
  const sc: Scope = { ...values, t, s: 0 };
  for (const d of spec.derived ?? []) { try { sc[d.name] = evaluate(d.expr, sc); } catch { sc[d.name] = NaN; } }
  return sc;
}
export const num = (n: Num | undefined, sc: Scope, dflt = 0): number => {
  if (n === undefined) return dflt;
  if (typeof n === 'number') return n;
  try { const v = evaluate(n, sc); return Number.isFinite(v) ? v : dflt; } catch { return dflt; }
};
export const interpolate = (text: string, sc: Scope, spec: SimScene) =>
  text.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, k) => {
    const d = spec.derived?.find((x) => x.name === k);
    const v = sc[k]; return Number.isFinite(v) ? v.toFixed(d?.decimals ?? 2).replace(/\.?0+$/, '') : '?';
  });
/** Compact context handed to Molly for follow-up questions about this visual. */
export function sceneContext(spec: SimScene, values: Record<string, number>, t: number) {
  const sc = computeScope(spec, values, t);
  return { title: spec.title, objective: spec.objective, variables: spec.variables.map((v) => ({ [v.name]: values[v.name], unit: v.unit })), derived: (spec.derived ?? []).map((d) => ({ [d.label ?? d.name]: Number.isFinite(sc[d.name]) ? +sc[d.name].toFixed(d.decimals ?? 2) : null, unit: d.unit })), labels: spec.elements.filter((e) => e.kind === 'text').map((e) => e.text) };
}
