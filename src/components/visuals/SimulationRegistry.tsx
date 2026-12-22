import React from 'react';
import { ProjectileMotionSim } from './ProjectileMotionSim';
import { PendulumSim } from './PendulumSim';
import { QuadraticPlotterSim } from './QuadraticPlotterSim';
import { AtomBuilderSim } from './AtomBuilderSim';
import { CellExplorerSim } from './CellExplorerSim';
import { VisualErrorBoundary } from './VisualErrorBoundary';

export type SimulationId =
  | 'projectile_motion'
  | 'pendulum_motion'
  | 'quadratic_plotter'
  | 'atom_builder'
  | 'cell_explorer';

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
  {
    id: 'atom_builder',
    title: 'Interactive Atom Builder',
    subject: 'Chemistry',
    topic: 'Atomic Structure & Shells',
    description: 'Build elements from protons, neutrons, and electrons to inspect mass number, charge, and shells.',
  },
  {
    id: 'cell_explorer',
    title: 'Plant & Animal Cell Explorer',
    subject: 'Biology',
    topic: 'Cell Structure & Organelles',
    description: 'Compare plant and animal cells and tap organelles to study their structure and function.',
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
      ) : simId === 'atom_builder' ? (
        <AtomBuilderSim
          title={title}
          initialProtons={params?.protons}
          initialNeutrons={params?.neutrons}
          initialElectrons={params?.electrons}
        />
      ) : simId === 'cell_explorer' ? (
        <CellExplorerSim title={title} />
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
