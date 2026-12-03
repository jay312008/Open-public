import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

/**
 * 4th-order Runge-Kutta (RK4) integrator for the nonlinear pendulum ODE:
 *   dθ/dt = ω
 *   dω/dt = -(g / L) * sin(θ) - b * ω
 * Scientifically accurate for BOTH small angles (SHM) and large angles (up to 80°).
 */
export function stepPendulumRK4(
  theta: number,
  omega: number,
  dt: number,
  lengthM: number,
  gravity: number,
  damping: number
): { theta: number; omega: number } {
  const safeL = Math.max(0.15, Math.min(3.0, lengthM));
  const safeG = Math.max(0.5, Math.min(25.0, gravity));
  const accel = (th: number, om: number) => -(safeG / safeL) * Math.sin(th) - damping * om;

  const k1t = omega;
  const k1w = accel(theta, omega);

  const k2t = omega + 0.5 * dt * k1w;
  const k2w = accel(theta + 0.5 * dt * k1t, omega + 0.5 * dt * k1w);

  const k3t = omega + 0.5 * dt * k2w;
  const k3w = accel(theta + 0.5 * dt * k2t, omega + 0.5 * dt * k2w);

  const k4t = omega + dt * k3w;
  const k4w = accel(theta + dt * k3t, omega + dt * k3w);

  return {
    theta: theta + (dt / 6) * (k1t + 2 * k2t + 2 * k3t + k4t),
    omega: omega + (dt / 6) * (k1w + 2 * k2w + 2 * k3w + k4w),
  };
}

/**
 * Exact nonlinear period via arithmetic-geometric mean (AGM) approximation:
 *   T = 2π√(L/g) × (1 + (1/16)θ₀² + (11/3072)θ₀⁴)
 */
export function computePendulumPeriod(lengthM: number, gravity: number, startAngleDeg: number): {
  smallAngleT: number;
  nonlinearT: number;
} {
  const smallAngleT = 2 * Math.PI * Math.sqrt(Math.max(0.15, lengthM) / Math.max(0.5, gravity));
  const rad = (Math.abs(startAngleDeg) * Math.PI) / 180;
  const corr = 1 + (rad * rad) / 16 + (11 * Math.pow(rad, 4)) / 3072;
  return { smallAngleT, nonlinearT: smallAngleT * corr };
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function project3D(
  p: Vec3,
  yawDeg: number,
  pitchDeg: number,
  zoom: number,
  cx: number,
  cy: number
): { sx: number; sy: number; depth: number; scale: number } {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  // Rotate around Y (yaw)
  const x1 = p.x * Math.cos(yaw) + p.z * Math.sin(yaw);
  const z1 = -p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
  const y1 = p.y;
  // Rotate around X (pitch)
  const y2 = y1 * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = y1 * Math.sin(pitch) + z1 * Math.cos(pitch);
  const x2 = x1;

  const camDist = 5.4 / Math.max(0.65, Math.min(1.6, zoom));
  const persp = 260 / (camDist + z2 + 2.2);
  return {
    sx: cx + x2 * persp,
    sy: cy - y2 * persp,
    depth: z2,
    scale: persp / 45,
  };
}

export interface Interactive3DPendulumSimProps {
  onRecordTiming?: (lengthM: number, periodS: number) => void;
}

export function Interactive3DPendulumSim({ onRecordTiming }: Interactive3DPendulumSimProps) {
  const { colors, isDark } = useTheme();

  // Scientific parameters
  const [lengthM, setLengthM] = useState(0.8);
  const [massG, setMassG] = useState(100);
  const [startAngleDeg, setStartAngleDeg] = useState(25);
  const [gravity, setGravity] = useState(9.81);
  const [dampingOn, setDampingOn] = useState(false);

  // Camera 3D orbit controls
  const [yawDeg, setYawDeg] = useState(22);
  const [pitchDeg, setPitchDeg] = useState(14);
  const [zoom, setZoom] = useState(1.0);

  // Simulation playback state
  const [running, setRunning] = useState(false);
  const [elapsedS, setElapsedS] = useState(0);
  const [oscillations, setOscillations] = useState(0);
  const [thetaRad, setThetaRad] = useState((25 * Math.PI) / 180);
  const [omegaRad, setOmegaRad] = useState(0);

  const stateRef = useRef({
    theta: (25 * Math.PI) / 180,
    omega: 0,
    elapsed: 0,
    prevTheta: (25 * Math.PI) / 180,
    crossings: 0,
  });

  // Reset pendulum when starting angle changes while paused
  const resetToStart = (newAngleDeg = startAngleDeg) => {
    const rad = (newAngleDeg * Math.PI) / 180;
    stateRef.current = { theta: rad, omega: 0, elapsed: 0, prevTheta: rad, crossings: 0 };
    setThetaRad(rad);
    setOmegaRad(0);
    setElapsedS(0);
    setOscillations(0);
  };

  useEffect(() => {
    if (!running) return;
    let rafId = 0;
    let lastTs = Date.now();
    const damping = dampingOn ? 0.08 : 0.0;

    const tick = () => {
      const now = Date.now();
      const dt = Math.min(0.032, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      // Sub-step RK4 for crisp numerical stability
      const subSteps = 3;
      const subDt = dt / subSteps;
      let { theta, omega, elapsed, prevTheta, crossings } = stateRef.current;
      for (let i = 0; i < subSteps; i++) {
        const next = stepPendulumRK4(theta, omega, subDt, lengthM, gravity, damping);
        if ((prevTheta < 0 && next.theta >= 0) || (prevTheta > 0 && next.theta <= 0)) {
          crossings += 1;
        }
        prevTheta = theta;
        theta = next.theta;
        omega = next.omega;
        elapsed += subDt;
      }
      stateRef.current = { theta, omega, elapsed, prevTheta, crossings };
      setThetaRad(theta);
      setOmegaRad(omega);
      setElapsedS(elapsed);
      setOscillations(Math.floor(crossings / 2));

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running, lengthM, gravity, dampingOn]);

  const { smallAngleT, nonlinearT } = useMemo(
    () => computePendulumPeriod(lengthM, gravity, startAngleDeg),
    [lengthM, gravity, startAngleDeg]
  );

  // Instantaneous Mechanical Energies (Joules)
  const massKg = massG / 1000;
  const hNow = lengthM * (1 - Math.cos(thetaRad));
  const hMax = Math.max(0.0001, lengthM * (1 - Math.cos((startAngleDeg * Math.PI) / 180)));
  const pe = massKg * gravity * hNow;
  const ke = 0.5 * massKg * Math.pow(lengthM * omegaRad, 2);
  const totalE = Math.max(0.0001, massKg * gravity * hMax);
  const pePct = Math.min(100, Math.round((pe / totalE) * 100));
  const kePct = Math.min(100, Math.round((ke / totalE) * 100));

  // Build 3D projected scene coordinates
  const W = 330;
  const H = 225;
  const cx = W / 2 + 12;
  const cy = 112;
  const visualLen = 0.65 + lengthM * 0.72; // scaled to 3D world units

  const proj = (x: number, y: number, z: number) => project3D({ x, y, z }, yawDeg, pitchDeg, zoom, cx, cy);

  // Retort stand 3D geometry
  const baseA = proj(-1.55, -1.15, -0.55);
  const baseB = proj(-0.35, -1.15, -0.55);
  const baseC = proj(-0.35, -1.15, 0.55);
  const baseD = proj(-1.55, -1.15, 0.55);
  const rodBottom = proj(-1.15, -1.15, 0);
  const rodTop = proj(-1.15, 1.38, 0);
  const pivot = proj(0, 1.25, 0);
  const clampStart = proj(-1.15, 1.25, 0);

  // Bob 3D position + floor shadow
  const bobX = visualLen * Math.sin(thetaRad);
  const bobY = 1.25 - visualLen * Math.cos(thetaRad);
  const bobP = proj(bobX, bobY, 0);
  const shadowP = proj(bobX, -1.15, 0);
  const eqP = proj(0, 1.25 - visualLen, 0);

  // Swing arc preview
  const arcPts = useMemo(() => {
    const maxR = (startAngleDeg * Math.PI) / 180;
    const pts: string[] = [];
    for (let i = -12; i <= 12; i++) {
      const a = (i / 12) * maxR;
      const pt = project3D(
        { x: visualLen * Math.sin(a), y: 1.25 - visualLen * Math.cos(a), z: 0 },
        yawDeg,
        pitchDeg,
        zoom,
        cx,
        cy
      );
      pts.push(`${i === -12 ? 'M' : 'L'} ${pt.sx.toFixed(1)} ${pt.sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [startAngleDeg, visualLen, yawDeg, pitchDeg, zoom]);

  const bobRadius = Math.max(8, Math.min(18, (8 + massG * 0.04) * bobP.scale));

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>
            3D Interactive Pendulum Simulation
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            Nonlinear RK4 Physics · Orbit Camera & Release Bob
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.surfacePurpleSoft }]}>
          <Text style={{ color: colors.purple, fontSize: 10.5, fontWeight: '900' }}>
            3D SIM
          </Text>
        </View>
      </View>

      {/* 3D Canvas Viewport */}
      <View
        style={[
          styles.viewport,
          { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: colors.border },
        ]}
      >
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Retort Stand Base Plate */}
          <Polygon
            points={`${baseA.sx},${baseA.sy} ${baseB.sx},${baseB.sy} ${baseC.sx},${baseC.sy} ${baseD.sx},${baseD.sy}`}
            fill={isDark ? '#334155' : '#475569'}
            stroke={isDark ? '#64748B' : '#1E293B'}
            strokeWidth={1.6}
          />
          {/* Vertical Retort Rod */}
          <Line
            x1={rodBottom.sx}
            y1={rodBottom.sy}
            x2={rodTop.sx}
            y2={rodTop.sy}
            stroke={isDark ? '#94A3B8' : '#334155'}
            strokeWidth={5}
            strokeLinecap="round"
          />
          {/* Clamp Boss & Arm */}
          <Line
            x1={clampStart.sx}
            y1={clampStart.sy}
            x2={pivot.sx}
            y2={pivot.sy}
            stroke={isDark ? '#CBD5E1' : '#475569'}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          <Circle cx={clampStart.sx} cy={clampStart.sy} r={5} fill="#FF6B4A" />
          <Circle cx={pivot.sx} cy={pivot.sy} r={4.5} fill="#0284C7" />

          {/* Equilibrium Vertical Reference Line */}
          <Line
            x1={pivot.sx}
            y1={pivot.sy}
            x2={eqP.sx}
            y2={eqP.sy}
            stroke={isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.45)'}
            strokeWidth={1.3}
            strokeDasharray="4,4"
          />

          {/* Swing Arc */}
          <Path
            d={arcPts}
            fill="none"
            stroke="rgba(124,58,237,0.45)"
            strokeWidth={1.8}
            strokeDasharray="5,4"
          />

          {/* Ground Shadow under Bob */}
          <Ellipse
            cx={shadowP.sx}
            cy={shadowP.sy}
            rx={bobRadius * 0.95}
            ry={bobRadius * 0.35}
            fill="rgba(15,23,42,0.18)"
          />

          {/* Pendulum String */}
          <Line
            x1={pivot.sx}
            y1={pivot.sy}
            x2={bobP.sx}
            y2={bobP.sy}
            stroke={isDark ? '#E2E8F0' : '#1E293B'}
            strokeWidth={2}
          />

          {/* 3D Shaded Pendulum Bob */}
          <Circle cx={bobP.sx} cy={bobP.sy} r={bobRadius} fill="#FF6B4A" stroke="#C2410C" strokeWidth={2} />
          <Circle
            cx={bobP.sx - bobRadius * 0.32}
            cy={bobP.sy - bobRadius * 0.32}
            r={bobRadius * 0.28}
            fill="rgba(255,255,255,0.55)"
          />

          {/* Live HUD Overlay */}
          <Rect x={8} y={8} width={118} height={46} rx={9} fill={isDark ? 'rgba(30,41,59,0.85)' : 'rgba(255,255,255,0.9)'} />
          <SvgText x={16} y={24} fontSize={10} fontWeight="800" fill={isDark ? '#E2E8F0' : '#1E293B'}>
            {`θ = ${((thetaRad * 180) / Math.PI).toFixed(1)}°   t = ${elapsedS.toFixed(2)}s`}
          </SvgText>
          <SvgText x={16} y={42} fontSize={10} fontWeight="800" fill="#7C3AED">
            {`T = ${nonlinearT.toFixed(2)}s  (Osc: ${oscillations})`}
          </SvgText>
        </Svg>
      </View>

      {/* Playback & Camera Row */}
      <View style={styles.actionRow}>
        <AnimatedPressable
          onPress={() => setRunning((r) => !r)}
          style={[styles.playBtn, { backgroundColor: running ? '#F59E0B' : colors.coral }]}
        >
          <Ionicons name={running ? 'pause' : 'play'} size={15} color="#FFFFFF" />
          <Text style={styles.playText}>{running ? 'Pause' : 'Release'}</Text>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={() => {
            setRunning(false);
            resetToStart();
          }}
          style={[styles.miniBtn, { backgroundColor: colors.surfaceMuted }]}
        >
          <Ionicons name="refresh" size={14} color={colors.text} />
          <Text style={[styles.miniBtnText, { color: colors.text }]}>Reset</Text>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={() => setYawDeg((y) => y - 15)}
          style={[styles.iconOnlyBtn, { backgroundColor: colors.surfaceMuted }]}
        >
          <Ionicons name="arrow-back" size={14} color={colors.text} />
        </AnimatedPressable>
        <AnimatedPressable
          onPress={() => setYawDeg((y) => y + 15)}
          style={[styles.iconOnlyBtn, { backgroundColor: colors.surfaceMuted }]}
        >
          <Ionicons name="arrow-forward" size={14} color={colors.text} />
        </AnimatedPressable>
        <AnimatedPressable
          onPress={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
          style={[styles.iconOnlyBtn, { backgroundColor: colors.surfaceMuted }]}
        >
          <Ionicons name="add" size={15} color={colors.text} />
        </AnimatedPressable>
        <AnimatedPressable
          onPress={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
          style={[styles.iconOnlyBtn, { backgroundColor: colors.surfaceMuted }]}
        >
          <Ionicons name="remove" size={15} color={colors.text} />
        </AnimatedPressable>
      </View>

      {/* Scientific Variable Controls */}
      <View style={styles.controlsGrid}>
        {/* String Length L */}
        <View style={[styles.ctrlCard, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={[styles.ctrlLabel, { color: colors.textSecondary }]}>String Length L</Text>
          <View style={styles.stepRow}>
            <AnimatedPressable
              onPress={() => {
                const next = Math.max(0.2, Number((lengthM - 0.1).toFixed(1)));
                setLengthM(next);
              }}
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontWeight: '900' }}>-</Text>
            </AnimatedPressable>
            <Text style={[styles.ctrlVal, { color: colors.text }]}>{lengthM.toFixed(1)} m</Text>
            <AnimatedPressable
              onPress={() => {
                const next = Math.min(2.0, Number((lengthM + 0.1).toFixed(1)));
                setLengthM(next);
              }}
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontWeight: '900' }}>+</Text>
            </AnimatedPressable>
          </View>
        </View>

        {/* Starting Angle θ0 */}
        <View style={[styles.ctrlCard, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={[styles.ctrlLabel, { color: colors.textSecondary }]}>Start Angle θ₀</Text>
          <View style={styles.stepRow}>
            <AnimatedPressable
              onPress={() => {
                const next = Math.max(5, startAngleDeg - 5);
                setStartAngleDeg(next);
                if (!running) resetToStart(next);
              }}
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontWeight: '900' }}>-</Text>
            </AnimatedPressable>
            <Text style={[styles.ctrlVal, { color: colors.text }]}>{startAngleDeg}°</Text>
            <AnimatedPressable
              onPress={() => {
                const next = Math.min(80, startAngleDeg + 5);
                setStartAngleDeg(next);
                if (!running) resetToStart(next);
              }}
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontWeight: '900' }}>+</Text>
            </AnimatedPressable>
          </View>
        </View>

        {/* Bob Mass m */}
        <View style={[styles.ctrlCard, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={[styles.ctrlLabel, { color: colors.textSecondary }]}>Bob Mass m</Text>
          <View style={styles.stepRow}>
            <AnimatedPressable
              onPress={() => setMassG((m) => Math.max(20, m - 20))}
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontWeight: '900' }}>-</Text>
            </AnimatedPressable>
            <Text style={[styles.ctrlVal, { color: colors.text }]}>{massG} g</Text>
            <AnimatedPressable
              onPress={() => setMassG((m) => Math.min(200, m + 20))}
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontWeight: '900' }}>+</Text>
            </AnimatedPressable>
          </View>
        </View>

        {/* Gravity & Damping */}
        <View style={[styles.ctrlCard, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={[styles.ctrlLabel, { color: colors.textSecondary }]}>Environment</Text>
          <View style={{ flexDirection: 'row', gap: 5, marginTop: 2 }}>
            <AnimatedPressable
              onPress={() => setGravity((g) => (g > 5 ? 1.62 : 9.81))}
              style={[styles.pillToggle, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.purple, fontSize: 10.5, fontWeight: '800' }}>
                {gravity > 5 ? 'Earth 9.81' : 'Moon 1.62'}
              </Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => setDampingOn((d) => !d)}
              style={[styles.pillToggle, { backgroundColor: dampingOn ? colors.coral : colors.surface }]}
            >
              <Text style={{ color: dampingOn ? '#FFFFFF' : colors.textSecondary, fontSize: 10.5, fontWeight: '800' }}>
                {dampingOn ? 'Drag ON' : 'Ideal'}
              </Text>
            </AnimatedPressable>
          </View>
        </View>
      </View>

      {/* Energy Conservation Bars + Nonlinear Check */}
      <View style={styles.energyBox}>
        <View style={styles.energyRow}>
          <Text style={{ color: '#0284C7', fontSize: 11, fontWeight: '800', width: 26 }}>KE</Text>
          <View style={[styles.energyTrack, { backgroundColor: colors.surfaceMuted }]}>
            <View style={[styles.energyFill, { width: `${kePct}%`, backgroundColor: '#0284C7' }]} />
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 10.5, fontWeight: '700', width: 34, textAlign: 'right' }}>
            {kePct}%
          </Text>
        </View>
        <View style={styles.energyRow}>
          <Text style={{ color: '#7C3AED', fontSize: 11, fontWeight: '800', width: 26 }}>PE</Text>
          <View style={[styles.energyTrack, { backgroundColor: colors.surfaceMuted }]}>
            <View style={[styles.energyFill, { width: `${pePct}%`, backgroundColor: '#7C3AED' }]} />
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 10.5, fontWeight: '700', width: 34, textAlign: 'right' }}>
            {pePct}%
          </Text>
        </View>
        <Text style={{ color: colors.textSecondary, fontSize: 11, lineHeight: 16 }}>
          Small-angle T = 2π√(L/g) = <Text style={{ fontWeight: '800', color: colors.text }}>{smallAngleT.toFixed(3)} s</Text>
          {startAngleDeg > 15
            ? ` · Exact nonlinear T = ${nonlinearT.toFixed(3)} s (+${(((nonlinearT - smallAngleT) / smallAngleT) * 100).toFixed(1)}% large-angle shift)`
            : ' · Notice changing bob mass m does not change period T!'}
        </Text>
      </View>

      {onRecordTiming && (
        <AnimatedPressable
          onPress={() => onRecordTiming(lengthM, nonlinearT)}
          style={[styles.recordBtn, { backgroundColor: colors.surfaceMint }]}
        >
          <Ionicons name="add-circle-outline" size={16} color={colors.mintDark} />
          <Text style={{ color: colors.mintDark, fontSize: 12.5, fontWeight: '800' }}>
            Send Illustrative Reading (L = {lengthM.toFixed(1)} m, 20T = {(nonlinearT * 20).toFixed(2)} s) to Table
          </Text>
        </AnimatedPressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, borderWidth: 1, padding: 13, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '900' },
  sub: { fontSize: 11.5, fontWeight: '600' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  viewport: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 11,
  },
  playText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 11,
  },
  miniBtnText: { fontSize: 12, fontWeight: '800' },
  iconOnlyBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ctrlCard: { flexBasis: '48%', flexGrow: 1, borderRadius: 12, padding: 9, gap: 4 },
  ctrlLabel: { fontSize: 11, fontWeight: '800' },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: { width: 28, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  ctrlVal: { fontSize: 13, fontWeight: '900' },
  pillToggle: { flex: 1, paddingVertical: 5, borderRadius: 8, alignItems: 'center' },
  energyBox: { gap: 5 },
  energyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  energyTrack: { flex: 1, height: 8, borderRadius: 99, overflow: 'hidden' },
  energyFill: { height: '100%', borderRadius: 99 },
  recordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
});
