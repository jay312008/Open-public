import { validateScene, computeScope, sceneContext } from '../src/services/visuals/SceneSpec';
import * as sci from '../src/services/visuals/ScientificCalculationService';

let fail = 0;
const ok = (n: string, c: boolean) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fail++;
};

// 1. Right-angled triangle
const pyth = sci.pythagoras(3, 4);
const triangleScene = {
  title: 'Right-Angled Triangle (Pythagorean Theorem)',
  objective: 'Explore a² + b² = c² with dynamic base and height',
  variables: [
    { name: 'a', label: 'Base', min: 1, max: 10, value: 3, unit: 'm' },
    { name: 'b', label: 'Height', min: 1, max: 10, value: 4, unit: 'm' },
  ],
  derived: [
    { name: 'c', label: 'Hypotenuse', expr: 'sqrt(a^2 + b^2)', unit: 'm', decimals: 2 },
  ],
  view: { xMin: -1, xMax: 12, yMin: -1, yMax: 12 },
  elements: [
    { kind: 'polygon', points: [[0, 0], ['a', 0], [0, 'b']] },
    { kind: 'line', x1: 0, y1: 0, x2: 'a', y2: 0, color: '#FF6B4A' },
    { kind: 'line', x1: 0, y1: 0, x2: 0, y2: 'b', color: '#10B981' },
    { kind: 'line', x1: 'a', y1: 0, x2: 0, y2: 'b', color: '#6366F1' },
    { kind: 'text', x: 'a/2', y: -0.5, text: 'Base a = {a} m' },
    { kind: 'text', x: -0.6, y: 'b/2', text: 'Height b = {b} m' },
    { kind: 'text', x: 'a/2 + 0.5', y: 'b/2 + 0.5', text: 'Hypotenuse c = {c} m' },
  ],
};
const r1 = validateScene(triangleScene);
ok('Test 1: Right-Angled Triangle', r1.ok && computeScope(r1.spec!, { a: 3, b: 4 }, 0).c === 5);

// 2. Quadratic Graph (y = x² + 5x + 6)
const q2 = sci.quadratic(1, 5, 6);
ok('Test 2: Quadratic Calculation roots -3,-2', q2.roots[0] === -3 && q2.roots[1] === -2);

// 3. Projectile Motion with animation
const projScene = {
  title: 'Interactive Projectile Motion',
  objective: 'Observe trajectory, maximum height and range under gravity',
  variables: [
    { name: 'v0', label: 'Initial Velocity', min: 5, max: 40, value: 20, unit: 'm/s' },
    { name: 'theta', label: 'Launch Angle', min: 10, max: 80, value: 45, unit: '°' },
    { name: 'g', label: 'Gravity', min: 1, max: 20, value: 9.81, unit: 'm/s²' },
  ],
  derived: [
    { name: 'T', label: 'Flight Time', expr: '2*v0*sin(theta*pi/180)/g', unit: 's' },
    { name: 'H', label: 'Max Height', expr: '(v0*sin(theta*pi/180))^2 / (2*g)', unit: 'm' },
    { name: 'R', label: 'Total Range', expr: '(v0^2)*sin(2*theta*pi/180)/g', unit: 'm' },
  ],
  view: { xMin: -2, xMax: 45, yMin: -2, yMax: 20 },
  time: { duration: 3, loop: true },
  elements: [
    { kind: 'line', x1: 0, y1: 0, x2: 44, y2: 0, color: '#9CA3AF' },
    {
      kind: 'polyline',
      param: {
        from: 0,
        to: 'T',
        steps: 40,
        x: 'v0*cos(theta*pi/180)*s',
        y: 'v0*sin(theta*pi/180)*s - 0.5*g*s^2',
      },
      color: '#FF6B4A',
      dashed: true,
    },
    {
      kind: 'circle',
      cx: 'v0*cos(theta*pi/180)*t',
      cy: 'max(0, v0*sin(theta*pi/180)*t - 0.5*g*t^2)',
      r: 0.8,
      fill: '#FF6B4A',
    },
    { kind: 'text', x: 'R/2', y: 'H + 1', text: 'Peak = {H} m' },
    { kind: 'text', x: 'R', y: -1, text: 'Range = {R} m' },
  ],
};
const r3 = validateScene(projScene);
const sc3 = computeScope(r3.spec!, { v0: 20, theta: 45, g: 9.81 }, 0);
ok('Test 3: Projectile Motion Scene', r3.ok && Math.abs(sc3.R - 40.77) < 0.1);

// 4. Parallel Circuit with 2 Resistors
const pc = sci.parallelCircuit(12, [6, 3]);
ok('Test 4: Parallel Circuit Req=2, I=6', pc.Req === 2 && pc.total === 6);

// 5. Free Fall & Gravity
const ff = sci.freeFall(10, 9.81);
ok('Test 5: Free fall 10m impact speed', Math.abs(ff.impactSpeed - 14.0) < 0.1);

// 6. Simple Harmonic Motion (Pendulum)
const pend = sci.pendulum(1.0, 9.81, 20);
ok('Test 6: Pendulum Period ~2.006s', Math.abs(pend.period - 2.006) < 0.01);

// 7. Optics / Snell's Law
const sn = sci.snell(1.0, 1.5, 30);
ok('Test 7: Refraction angle in glass', !sn.totalInternalReflection && Math.abs(sn.refractedDeg - 19.47) < 0.1);

console.log(`\nVisual Tests Result: ${fail === 0 ? 'ALL PASS' : fail + ' FAILED'}`);
process.exit(fail ? 1 : 0);
