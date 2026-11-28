/** Deterministic calculations. Visuals show numbers from here, never numbers invented by the LLM. */
export function quadratic(a: number, b: number, c: number) {
  const disc = b * b - 4 * a * c;
  const vx = a !== 0 ? -b / (2 * a) : NaN;
  const vy = a * vx * vx + b * vx + c;
  const roots = a === 0 ? (b !== 0 ? [-c / b] : []) : disc < 0 ? [] : disc === 0 ? [vx] : [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)].sort((p, q) => p - q);
  return { discriminant: disc, vertex: { x: vx, y: vy }, axis: vx, yIntercept: c, roots, opensUp: a > 0 };
}
export function projectile(v0: number, angleDeg: number, h0 = 0, g = 9.81) {
  const th = (angleDeg * Math.PI) / 180, vx = v0 * Math.cos(th), vy = v0 * Math.sin(th);
  const tFlight = g > 0 ? (vy + Math.sqrt(vy * vy + 2 * g * h0)) / g : Infinity;
  return { vx, vy, tFlight, range: vx * tFlight, maxHeight: h0 + (vy > 0 ? (vy * vy) / (2 * g) : 0), at: (t: number) => ({ x: vx * t, y: h0 + vy * t - 0.5 * g * t * t, vy: vy - g * t }) };
}
export function freeFall(h0: number, g = 9.81) {
  const t = Math.sqrt((2 * h0) / g);
  return { tFall: t, impactSpeed: g * t, at: (s: number) => ({ y: Math.max(0, h0 - 0.5 * g * s * s), v: Math.min(g * s, g * t) }) };
}
export function parallelCircuit(V: number, resistors: number[]) {
  const inv = resistors.reduce((s, r) => s + 1 / r, 0);
  const Req = 1 / inv;
  return { Req, total: V / Req, branches: resistors.map((r) => ({ R: r, I: V / r })) };
}
export function seriesCircuit(V: number, resistors: number[]) {
  const Req = resistors.reduce((s, r) => s + r, 0);
  const I = V / Req;
  return { Req, total: I, drops: resistors.map((r) => ({ R: r, V: I * r })) };
}
export function pythagoras(a?: number, b?: number, c?: number) {
  if (c === undefined) return { a, b, c: Math.hypot(a!, b!) };
  if (a === undefined) return { a: Math.sqrt(c * c - b! * b!), b, c };
  return { a, b: Math.sqrt(c * c - a * a), c };
}
export function pendulum(L: number, g = 9.81, theta0Deg = 20) {
  const T = 2 * Math.PI * Math.sqrt(L / g);
  return { period: T, omega: (2 * Math.PI) / T, angleAt: (t: number) => theta0Deg * Math.cos((2 * Math.PI * t) / T) };
}
export function snell(n1: number, n2: number, incidentDeg: number) {
  const s = (n1 * Math.sin((incidentDeg * Math.PI) / 180)) / n2;
  return s > 1 ? { totalInternalReflection: true as const } : { totalInternalReflection: false as const, refractedDeg: (Math.asin(s) * 180) / Math.PI };
}
