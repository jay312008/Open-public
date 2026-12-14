import { ChatWidgetSpec } from '@/components/chat/ChatVisualWidget';
import { composeAssetScene, findAssetsByQuery } from './ScientificAssetCatalogue';

export type PlannedEngine =
  | 'engine_a_asset_canvas'
  | 'engine_b_sim_2d'
  | 'engine_b_sim_3d'
  | 'engine_b_ai_generated'
  | 'hybrid';

export interface VisualizationPlan {
  engine: PlannedEngine;
  engineLabel: string;
  reason: string;
  simType?: 'pendulum_3d' | 'snell_2d' | 'hooke_2d' | 'projectile_2d' | 'molecule_3d';
  needsCodeGeneration?: boolean;
  assetId?: string;
  assetWidget?: ChatWidgetSpec;
  simWidget?: ChatWidgetSpec;
  validated: boolean;
  validationNotes: string[];
}

/**
 * Intelligent Visualization Planner for Molly Practical Lab.
 * Decides deterministically whether an experiment is best served by:
 *   - Engine A (Asset-Based Canvas) for standard apparatus diagrams
 *   - Engine B (Controlled 2D/3D Simulation) for physical motion, optics, or spatial manipulation
 *   - Hybrid (Both) when apparatus setup + dynamic simulation complement each other
 */
export function planPracticalVisualization(input: {
  experimentTitle: string;
  subject?: string;
  objective?: string;
}): VisualizationPlan {
  const combined = `${input.experimentTitle} ${input.subject ?? ''} ${input.objective ?? ''}`.toLowerCase();

  // 1. Simple Pendulum -> Engine B (3D Interactive Nonlinear RK4 Pendulum)
  if (/pendulum|simple harmonic|oscillat|bob|measurement of g/.test(combined)) {
    return {
      engine: 'engine_b_sim_3d',
      engineLabel: 'Engine B · 3D Interactive Physics Simulation',
      reason: 'Spatial 3D suspension, interactive release angle, string length control, and nonlinear RK4 pendulum dynamics materially improve understanding.',
      simType: 'pendulum_3d',
      assetId: 'phys_pendulum_assembly',
      validated: true,
      validationNotes: [
        'Uses 4th-order Runge-Kutta nonlinear ODE: θ̈ = -(g/L)sin(θ) - bθ̇',
        'Validates length L ∈ [0.2, 2.0] m, starting angle θ₀ ∈ [5°, 80°], g > 0',
      ],
    };
  }

  // 2. Hooke's Law / Helical Spring -> Engine B (2D Interactive Simulation)
  if (/hooke|spring|elastic|extension|slotted mass/.test(combined)) {
    return {
      engine: 'engine_b_sim_2d',
      engineLabel: 'Engine B · 2D Controlled Physics Simulation',
      reason: 'Students need to vary load mass and spring constant k to observe proportional extension e = F / k.',
      simType: 'hooke_2d',
      assetId: 'phys_hooke_spring',
      simWidget: {
        type: 'sim_scene',
        title: "Hooke's Law Spring Extension Lab (F = k × e)",
        caption: 'Adjust load mass m and spring constant k to observe live extension e and elastic potential energy.',
        simScene: {
          title: "Hooke's Law Interactive Spring",
          objective: 'Verify F = k × e within the elastic limit.',
          view: { xMin: -5, xMax: 15, yMin: -12, yMax: 4 },
          variables: [
            { name: 'mass', label: 'Mass (g)', min: 50, max: 500, value: 200, step: 50, unit: 'g' },
            { name: 'k', label: 'Stiffness k', min: 10, max: 40, value: 20, step: 5, unit: 'N/m' },
          ],
          derived: [
            { name: 'F', label: 'Force F', expr: 'mass * 9.81 / 1000', unit: 'N', decimals: 2 },
            { name: 'ext', label: 'Extension e', expr: '(mass * 9.81 / 1000) / k * 100', unit: 'cm', decimals: 2 },
            { name: 'E', label: 'Elastic E', expr: '0.5 * k * ((mass * 9.81 / 1000) / k)^2', unit: 'J', decimals: 3 },
          ],
          elements: [
            { kind: 'line', x1: -2, y1: 3, x2: 10, y2: 3, color: '#334155', strokeWidth: 3 },
            { kind: 'line', x1: 4, y1: 3, x2: 4, y2: '1 - ext * 0.28', color: '#7C3AED', strokeWidth: 2.8, dashed: true },
            { kind: 'rect', x: 2.5, y: '-0.8 - ext * 0.28', w: 3, h: 1.8, fill: '#FF6B4A', color: '#C2410C', strokeWidth: 2 },
            { kind: 'line', x1: 11, y1: 3, x2: 11, y2: -10, color: '#0284C7', strokeWidth: 2 },
            { kind: 'text', x: 8.5, y: 1.5, text: 'F = {F} N', color: '#7C3AED', fontSize: 10.5 },
            { kind: 'text', x: 8.5, y: -1.0, text: 'e = {ext} cm', color: '#0284C7', fontSize: 10.5 },
            { kind: 'text', x: 8.5, y: -3.5, text: 'E = {E} J', color: '#16A34A', fontSize: 10 },
          ],
        },
      },
      validated: true,
      validationNotes: ['Validated Hooke linear elasticity model F = k × e with SI unit conversion (g → kg → N).'],
    };
  }

  // 3. Refraction / Snell's Law / Optics -> Engine B (2D Simulation)
  if (/snell|refract|glass block|prism|lens|ray box|optics/.test(combined)) {
    return {
      engine: 'engine_b_sim_2d',
      engineLabel: 'Engine B · 2D Interactive Optics Simulation',
      reason: "Interactive ray bending demonstrates Snell's Law (n₁ sin θ₁ = n₂ sin θ₂) clearly in 2D.",
      simType: 'snell_2d',
      assetId: 'phys_optics_bench',
      simWidget: {
        type: 'sim_scene',
        title: "Snell's Law Refraction Bench (Air → Glass / Water)",
        caption: 'Adjust angle of incidence θ₁ and refractive index n₂ to measure θ₂ and verify sin(θ₁) / sin(θ₂) = n₂.',
        simScene: {
          title: "Snell's Law Ray Refraction",
          objective: 'Measure angle of refraction θ₂ as θ₁ changes.',
          view: { xMin: -10, xMax: 10, yMin: -6, yMax: 6 },
          variables: [
            { name: 'theta1', label: 'Incidence θ₁', min: 10, max: 75, value: 40, step: 5, unit: '°' },
            { name: 'n2', label: 'Index n₂', min: 1.2, max: 2.0, value: 1.5, step: 0.1 },
          ],
          derived: [
            { name: 'rad1', label: 'θ₁ (rad)', expr: 'theta1 * pi / 180', decimals: 2 },
            { name: 'theta2', label: 'Refracted θ₂', expr: 'asin(min(0.999, sin(theta1 * pi / 180) / n2)) * 180 / pi', unit: '°', decimals: 1 },
            { name: 'rad2', label: 'θ₂ (rad)', expr: 'asin(min(0.999, sin(theta1 * pi / 180) / n2))', decimals: 2 },
          ],
          elements: [
            { kind: 'rect', x: -10, y: 0, w: 20, h: 6, fill: '#DBEAFE', color: 'none' },
            { kind: 'line', x1: -10, y1: 0, x2: 10, y2: 0, color: '#2563EB', strokeWidth: 2 },
            { kind: 'line', x1: 0, y1: -5.5, x2: 0, y2: 5.5, color: '#64748B', dashed: true, strokeWidth: 1.5 },
            { kind: 'arrow', x1: '-5 * sin(rad1)', y1: '5 * cos(rad1)', x2: 0, y2: 0, color: '#EF4444', strokeWidth: 2.5 },
            { kind: 'arrow', x1: 0, y1: 0, x2: '5 * sin(rad2)', y2: '-5 * cos(rad2)', color: '#7C3AED', strokeWidth: 2.5 },
            { kind: 'text', x: 5.2, y: 4.4, text: 'θ₁ = {theta1}°', color: '#EF4444', fontSize: 11 },
            { kind: 'text', x: 5.2, y: -4.4, text: 'θ₂ = {theta2}°', color: '#7C3AED', fontSize: 11 },
          ],
        },
      },
      validated: true,
      validationNotes: ["Validated Snell's Law with sin(θ₁)/n₂ clamped safely inside [-1, 1]."],
    };
  }

  // 4. Projectile Motion -> Engine B (2D Simulation)
  if (/projectile|trajectory|launch angle|range/.test(combined)) {
    return {
      engine: 'engine_b_sim_2d',
      engineLabel: 'Engine B · 2D Kinematics Simulation',
      reason: 'Animated parabolic trajectory with adjustable launch speed and angle directly models projectile equations.',
      simType: 'projectile_2d',
      simWidget: {
        type: 'sim_scene',
        title: 'Projectile Trajectory Practical Lab',
        caption: 'Vary launch speed v₀ and angle θ to measure Flight Time, Max Height, and Horizontal Range.',
        simScene: {
          title: 'Projectile Motion Lab',
          objective: 'Explore how launch angle affects range R = (v₀² sin 2θ) / g.',
          view: { xMin: -2, xMax: 65, yMin: -2, yMax: 35 },
          variables: [
            { name: 'v0', label: 'Speed v₀', min: 10, max: 25, value: 20, step: 2, unit: 'm/s' },
            { name: 'ang', label: 'Angle θ', min: 15, max: 75, value: 45, step: 5, unit: '°' },
          ],
          derived: [
            { name: 'rad', label: 'rad', expr: 'ang * pi / 180', decimals: 2 },
            { name: 'T', label: 'Flight Time', expr: '2 * v0 * sin(rad) / 9.81', unit: 's', decimals: 2 },
            { name: 'R', label: 'Range', expr: 'v0 * cos(rad) * T', unit: 'm', decimals: 1 },
            { name: 'H', label: 'Max Height', expr: '(v0 * sin(rad))^2 / (2 * 9.81)', unit: 'm', decimals: 1 },
          ],
          time: { duration: 3.2, loop: true },
          elements: [
            { kind: 'line', x1: -2, y1: 0, x2: 65, y2: 0, color: '#16A34A', strokeWidth: 2 },
            {
              kind: 'polyline',
              color: '#2563EB',
              strokeWidth: 2,
              dashed: true,
              param: { from: 0, to: 'T', steps: 36, x: 'v0 * cos(rad) * s', y: 'v0 * sin(rad) * s - 4.905 * s^2' },
            },
            {
              kind: 'circle',
              cx: 'v0 * cos(rad) * min(t, T)',
              cy: 'max(0, v0 * sin(rad) * min(t, T) - 4.905 * min(t, T)^2)',
              r: 6,
              fill: '#FF6B4A',
              color: '#C2410C',
            },
            { kind: 'text', x: 'R / 2', y: 'H + 2.5', text: 'Peak {H}m', color: '#7C3AED', fontSize: 10 },
          ],
        },
      },
      validated: true,
      validationNotes: ['Validated kinematic equations x(t) = v₀cos(θ)t and y(t) = v₀sin(θ)t - ½gt².'],
    };
  }

  // 4b. Ohm's Law / DC Electric Circuit -> Engine B (2D Interactive Circuit Simulation)
  if (/ohm|circuit|resistor|ammeter|voltmeter|current.*voltage|potential difference|emf/.test(combined)) {
    return {
      engine: 'engine_b_sim_2d',
      engineLabel: "Engine B · 2D Interactive Ohm's Law Circuit",
      reason: 'Students can vary supply voltage V and resistance R to observe live current I = V / R and power P = V × I.',
      simType: 'hooke_2d',
      assetId: 'phys_dc_circuit',
      simWidget: {
        type: 'sim_scene',
        title: "Interactive Ohm's Law DC Circuit (V = I × R)",
        caption: 'Adjust supply voltage V and resistance R to observe live ammeter current I and resistor power dissipation P.',
        simScene: {
          title: "Ohm's Law Circuit Lab",
          objective: 'Verify I = V / R and observe how current varies linearly with voltage at constant resistance.',
          view: { xMin: 0, xMax: 20, yMin: 0, yMax: 12 },
          variables: [
            { name: 'V', label: 'Voltage V', min: 1, max: 12, value: 6, step: 1, unit: 'V' },
            { name: 'R', label: 'Resistance R', min: 2, max: 20, value: 6, step: 2, unit: 'Ω' },
          ],
          derived: [
            { name: 'I', label: 'Current I', expr: 'V / R', unit: 'A', decimals: 2 },
            { name: 'P', label: 'Power P', expr: 'V * (V / R)', unit: 'W', decimals: 2 },
          ],
          elements: [
            { kind: 'rect', x: 3, y: 2.5, w: 14, h: 7, fill: 'none', color: '#334155', strokeWidth: 2.2 },
            { kind: 'rect', x: 1.8, y: 4.7, w: 2.4, h: 2.6, fill: '#FEF3C7', color: '#D97706', strokeWidth: 2 },
            { kind: 'text', x: 3, y: 6.2, text: '{V}V', color: '#B45309', fontSize: 10 },
            { kind: 'rect', x: 8, y: 8.4, w: 4, h: 2.2, fill: '#EDE9FE', color: '#7C3AED', strokeWidth: 2 },
            { kind: 'text', x: 10, y: 9.8, text: 'R={R}Ω', color: '#5B21B6', fontSize: 10 },
            { kind: 'circle', cx: 17, cy: 6, r: 1.3, fill: '#DCFCE7', color: '#15803D', strokeWidth: 2 },
            { kind: 'text', x: 17, y: 6.3, text: 'A', color: '#15803D', fontSize: 11 },
            { kind: 'text', x: 10, y: 5.8, text: 'I = {I} A', color: '#15803D', fontSize: 11.5 },
            { kind: 'text', x: 10, y: 4.0, text: 'P = {P} W', color: '#EA580C', fontSize: 10.5 },
          ],
        },
      },
      validated: true,
      validationNotes: ["Validated Ohm's Law I = V / R and electrical power P = V × I with safe positive resistance R ≥ 2 Ω."],
    };
  }

  // 4c. Convex Lens / Focal Length -> Engine B (2D Interactive Optics Bench)
  if (/convex lens|focal length|magnifying|1\/f\s*=\s*1\/u|image distance/.test(combined)) {
    return {
      engine: 'engine_b_sim_2d',
      engineLabel: 'Engine B · 2D Interactive Convex Lens Bench',
      reason: 'Varying object distance u and focal length f demonstrates real image formation via 1/f = 1/u + 1/v.',
      simType: 'snell_2d',
      assetId: 'phys_optics_bench',
      simWidget: {
        type: 'sim_scene',
        title: 'Convex Lens Focal Length Lab (1/f = 1/u + 1/v)',
        caption: 'Adjust object distance u (u > f) and focal length f to measure real image distance v and magnification m.',
        simScene: {
          title: 'Converging Lens Ray Bench',
          objective: 'Measure image distance v for varying object distance u to determine focal length f.',
          view: { xMin: -50, xMax: 60, yMin: -16, yMax: 16 },
          variables: [
            { name: 'u', label: 'Object u', min: 18, max: 45, value: 30, step: 3, unit: 'cm' },
            { name: 'f', label: 'Focal f', min: 8, max: 15, value: 12, step: 1, unit: 'cm' },
          ],
          derived: [
            { name: 'v', label: 'Image v', expr: '(u * f) / max(1, u - f)', unit: 'cm', decimals: 1 },
            { name: 'm', label: 'Magnif. m', expr: '((u * f) / max(1, u - f)) / u', unit: '×', decimals: 2 },
          ],
          elements: [
            { kind: 'line', x1: -48, y1: 0, x2: 58, y2: 0, color: '#64748B', dashed: true, strokeWidth: 1.5 },
            { kind: 'line', x1: 0, y1: -12, x2: 0, y2: 12, color: '#0284C7', strokeWidth: 3.5 },
            { kind: 'arrow', x1: '-u', y1: 0, x2: '-u', y2: 7, color: '#EF4444', strokeWidth: 2.5 },
            { kind: 'arrow', x1: 'min(54, v)', y1: 0, x2: 'min(54, v)', y2: '-min(13, 7 * m)', color: '#7C3AED', strokeWidth: 2.5 },
            { kind: 'line', x1: '-u', y1: 7, x2: 0, y2: 7, color: '#F59E0B', strokeWidth: 1.8 },
            { kind: 'line', x1: 0, y1: 7, x2: 'min(54, v)', y2: '-min(13, 7 * m)', color: '#F59E0B', strokeWidth: 1.8 },
            { kind: 'text', x: -24, y: 12, text: 'u={u}cm', color: '#EF4444', fontSize: 10 },
            { kind: 'text', x: 26, y: 12, text: 'v={v}cm · m={m}×', color: '#7C3AED', fontSize: 10 },
          ],
        },
      },
      validated: true,
      validationNotes: ['Validated thin lens equation 1/f = 1/u + 1/v with u > f for real inverted images on screen.'],
    };
  }

  // 5. Asset-Based Canvas Engine (Engine A) ONLY when a verified prebuilt asset actually matches
  const matchedAssets = findAssetsByQuery(combined, input.subject);
  if (matchedAssets.length > 0) {
    const chosenAssetId = matchedAssets[0].id;
    return {
      engine: 'engine_a_asset_canvas',
      engineLabel: 'Engine A · Verified Scientific Asset Canvas',
      reason: `Standard reusable apparatus (${matchedAssets[0].name}) accurately represents this practical without unnecessary simulation overhead.`,
      assetId: chosenAssetId,
      assetWidget: composeAssetScene(chosenAssetId),
      validated: true,
      validationNotes: ['Rendered deterministically from LearnyMol Scientific Asset Catalogue v1.0.0.'],
    };
  }

  // 6. No prebuilt visual matches -> Automatically invoke Engine B (AI Code-Generated Simulation Engine!)
  return {
    engine: 'engine_b_ai_generated',
    engineLabel: 'Engine B · AI-Generated Interactive Simulation',
    reason: 'No prebuilt asset matches this experiment — invoking the controlled Engine B Simulation Generator to build a custom interactive visual.',
    needsCodeGeneration: true,
    validated: false,
    validationNotes: ['Custom simulation will be generated and validated before rendering (source code hidden from students).'],
  };
}
