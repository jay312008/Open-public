import { validateScene, computeScope, sceneContext } from '../src/services/visuals/SceneSpec';
let fail = 0; const ok = (n: string, c: boolean) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const proj = { variables: [{ name: 'v0', min: 1, max: 40, value: 20, unit: 'm/s' }, { name: 'a', min: 5, max: 85, value: 45 }, { name: 'g', min: 1, max: 25, value: 9.81 }],
  derived: [{ name: 'T', expr: '2*v0*sin(a*pi/180)/g' }, { name: 'R', expr: 'v0*cos(a*pi/180)*T' }],
  view: { xMin: -2, xMax: 45, yMin: -2, yMax: 25 }, time: { duration: 3 },
  elements: [{ kind: 'line', x1: 0, y1: 0, x2: 45, y2: 0 }, { kind: 'polyline', param: { from: 0, to: 'T', steps: 40, x: 'v0*cos(a*pi/180)*s', y: 'v0*sin(a*pi/180)*s-0.5*g*s^2' } }, { kind: 'circle', cx: 'v0*cos(a*pi/180)*t', cy: 'v0*sin(a*pi/180)*t-0.5*g*t^2', r: 0.8 }] };
const r = validateScene(proj); ok('valid projectile scene', r.ok && r.spec!.derived!.length === 2);
const sc = computeScope(r.spec!, { v0: 20, a: 45, g: 9.81 }, 0); ok('range matches physics 40.77', Math.abs(sc.R - 40.77) < 0.01);
ok('context has derived', JSON.stringify(sceneContext(r.spec!, { v0: 20, a: 45, g: 9.81 }, 1)).includes('40.77'));
const evil = validateScene({ variables: [], elements: [{ kind: 'circle', cx: 'process.exit()', cy: 1, r: 1 }, { kind: 'text', x: 1, y: 1, text: 'hi' }, { kind: 'script', x: 1 }] });
ok('rejects injected expression and bad kind', !evil.ok);
const empty = validateScene({ variables: [], elements: [{ kind: 'circle', cx: 1, cy: 1, r: 1 }] }); ok('rejects near-empty', !empty.ok);
process.exit(fail ? 1 : 0);
