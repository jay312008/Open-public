import React from 'react';
import { ProjectileMotionSim } from './ProjectileMotionSim';
import { PendulumSim } from './PendulumSim';
import { QuadraticPlotterSim } from './QuadraticPlotterSim';
import { VisualErrorBoundary } from './VisualErrorBoundary';

export type SimulationId = 'projectile_motion' | 'pendulum_motion' | 'quadratic_plotter';

export interface SimulationMeta {
  id: SimulationId;
  title: string;
  subject: string;
  topic: string;
  description: string;
}

export const SIMULATION_CATALOG: SimulationMeta[] = [
  {
    id: 'projectile_motion',
    title: 'Projectile Motion Lab',
    subject: 'Physics',
    topic: 'Kinematics & Trajectories',
    description: 'Adjust angle, velocity, and launch height to observe range, max height, and flight time.',
  },
  {
    id: 'pendulum_motion',
    title: 'Simple Pendulum Lab',
    subject: 'Physics',
    topic: 'Oscillations & Gravity',
    description: 'Vary string length, release angle, and gravity to measure period T and frequency f.',
  },
  {
    id: 'quadratic_plotter',
    title: 'Quadratic Graph Explorer',
    subject: 'Mathematics',
    topic: 'Quadratic Functions',
    description: 'Explore y = ax² + bx + c with live vertex, axis of symmetry, discriminant, and roots.',
  },
];

export function SimulationRenderer({
  simId,
  title,
  params,
}: {
  simId: SimulationId;
  title?: string;
  params?: Record<string, number>;
}) {
  return (
    <VisualErrorBoundary>
      {simId === 'projectile_motion' ? (
        <ProjectileMotionSim
          title={title}
          initialAngle={params?.angle}
          initialVelocity={params?.velocity}
          initialHeight={params?.height}
        />
      ) : simId === 'pendulum_motion' ? (
        <PendulumSim
          title={title}
          initialLength={params?.length}
          initialGravity={params?.gravity}
          initialAngle={params?.angle}
        />
      ) : (
        <QuadraticPlotterSim
          title={title}
          initialA={params?.a}
          initialB={params?.b}
          initialC={params?.c}
        />
      )}
    </VisualErrorBoundary>
  );
}
