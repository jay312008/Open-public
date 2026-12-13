/**
 * Universal Visual Studio — Pure Canvas 2D Animated Leo (Cat Buddy) Engine
 * States: 'walk' | 'run' | 'fly' | 'happy' | 'wave'
 * Features: 2nd-order damped spring physics, wagging striped tail follow-through,
 *           cursor/touch eye tracking, blinking, squash & stretch, and particles.
 */
import type { MascotController, MascotState } from './mollyCanvasEngine';

interface Spring {
  val: number;
  vel: number;
}

function stepSpring(s: Spring, target: number, k: number, d: number, dt: number): number {
  const force = (target - s.val) * k;
  s.vel = (s.vel + force * dt) * Math.exp(-d * dt);
  s.val += s.vel * dt;
  return s.val;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'star' | 'wind';
}

export function mountLeoCanvas(
  canvas: HTMLCanvasElement,
  initialState: MascotState = 'wave'
): MascotController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { setState: () => {}, setPointer: () => {}, destroy: () => {} };
  }

  let state: MascotState = initialState;
  let rafId = 0;
  let lastTime = performance.now();
  let t = 0;
  let ptrX = 0;
  let ptrY = 0;
  let ptrActive = false;

  const spBounce: Spring = { val: 0, vel: 0 };
  const spScaleY: Spring = { val: 1, vel: 0 };
  const spLean: Spring = { val: 0, vel: 0 };
  const spTail: Spring = { val: 0, vel: 0 };
  const spEyeX: Spring = { val: 0, vel: 0 };
  const spEyeY: Spring = { val: 0, vel: 0 };
  const spWave: Spring = { val: 0, vel: 0 };

  let blinkTimer = 2.8;
  let blinkAmt = 0;
  const particles: Particle[] = [];

  const spawnParticle = (kind: Particle['kind'], x: number, y: number) => {
    if (particles.length > 26) return;
    if (kind === 'dust') {
      particles.push({
        x, y, vx: -40 - Math.random() * 40, vy: -10 - Math.random() * 18,
        life: 0, maxLife: 0.45, size: 3.5 + Math.random() * 3, color: 'rgba(180,160,145,0.55)', kind,
      });
    } else if (kind === 'wind') {
      particles.push({
        x, y, vx: -55 - Math.random() * 40, vy: 14 + Math.random() * 20,
        life: 0, maxLife: 0.55, size: 4 + Math.random() * 3, color: 'rgba(251,191,36,0.7)', kind,
      });
    } else {
      const pal = ['#F59E0B', '#F07867', '#FDE68A'];
      particles.push({
        x, y, vx: (Math.random() - 0.5) * 60, vy: -55 - Math.random() * 40,
        life: 0, maxLife: 0.85, size: 4.5 + Math.random() * 3, color: pal[Math.floor(Math.random() * 3)], kind,
      });
    }
  };

  const drawStar = (x: number, y: number, r: number, color: string, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.lineTo(Math.cos(a2) * r * 0.45, Math.sin(a2) * r * 0.45);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const render = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    t += dt;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 160;
    const h = canvas.clientHeight || 160;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.56;
    const u = Math.min(w, h) / 150;

    let targetY = 0;
    let targetScaleY = 1;
    let targetLean = 0;
    let legPhase = 0;
    let armSwing = 0;
    let waveAngle = 0;

    if (state === 'walk') {
      const f = 5.5;
      legPhase = Math.sin(t * f);
      armSwing = -legPhase * 0.55;
      targetY = -Math.abs(Math.sin(t * f)) * 7;
      targetScaleY = 1 + Math.sin(t * f * 2) * 0.035;
      targetLean = 0.06;
    } else if (state === 'run') {
      const f = 10.5;
      legPhase = Math.sin(t * f);
      armSwing = -legPhase * 0.95;
      targetY = -Math.abs(Math.sin(t * f)) * 13;
      targetScaleY = 1 + Math.sin(t * f * 2) * 0.07;
      targetLean = 0.18;
      if (Math.random() < dt * 14) spawnParticle('dust', cx - 16 * u, cy + 46 * u);
    } else if (state === 'fly') {
      targetY = -20 + Math.sin(t * 3.4) * 9;
      targetScaleY = 1 + Math.sin(t * 3.4 + 1) * 0.04;
      targetLean = 0.22 + Math.sin(t * 2.2) * 0.04;
      legPhase = 0.35;
      armSwing = -0.65;
      if (Math.random() < dt * 16) spawnParticle('wind', cx - 26 * u, cy + (targetY + 14) * u);
    } else if (state === 'happy') {
      const j = Math.abs(Math.sin(t * 6.2));
      targetY = -j * 18;
      targetScaleY = j > 0.7 ? 1.09 : j < 0.15 ? 0.91 : 1.0;
      targetLean = Math.sin(t * 6.2) * 0.08;
      armSwing = -1.25;
      if (Math.random() < dt * 8) spawnParticle('star', cx + (Math.random() - 0.5) * 44 * u, cy - 36 * u);
    } else {
      targetY = Math.sin(t * 2.6) * 2.5;
      targetScaleY = 1 + Math.sin(t * 2.6) * 0.018;
      targetLean = -0.04 + Math.sin(t * 5.2) * 0.025;
      waveAngle = -1.55 + Math.sin(t * 9.5) * 0.38;
    }

    const bounceY = stepSpring(spBounce, targetY, 170, 12, dt);
    const scaleY = stepSpring(spScaleY, targetScaleY, 190, 13, dt);
    const scaleX = 1 / Math.sqrt(Math.max(0.75, scaleY));
    const lean = stepSpring(spLean, targetLean, 140, 11, dt);
    const tailRot = stepSpring(spTail, Math.sin(t * 4.5) * 0.35 - lean * 1.2, 110, 6, dt);
    const waveRot = stepSpring(spWave, waveAngle, 180, 10, dt);

    const ex = stepSpring(spEyeX, ptrActive ? ptrX : Math.sin(t * 0.9) * 0.25, 130, 14, dt);
    const ey = stepSpring(spEyeY, ptrActive ? ptrY : Math.cos(t * 0.7) * 0.12, 130, 14, dt);

    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkAmt = 1;
      blinkTimer = 2.5 + Math.random() * 2.5;
    } else if (blinkAmt > 0) {
      blinkAmt = Math.max(0, blinkAmt - dt * 9);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = 1 - p.life / p.maxLife;
      if (p.kind === 'star') drawStar(p.x, p.y, p.size * u, p.color, a);
      else {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    const ss = Math.max(0.45, 1 + bounceY / 60);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 50 * u, 26 * u * ss, 6 * u * ss, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy + bounceY * u);
    ctx.rotate(lean);
    ctx.scale(scaleX, scaleY);

    // Wagging striped tabby tail
    ctx.save();
    ctx.translate(-18 * u, 22 * u);
    ctx.rotate(tailRot);
    ctx.strokeStyle = '#E67E22';
    ctx.lineWidth = 8.5 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-18 * u, -6 * u, -24 * u, -22 * u);
    ctx.stroke();
    ctx.restore();

    // Jeans & Sneakers (Legs)
    for (const [dx, rot, col] of [
      [-8, state === 'fly' ? 0.55 : -legPhase * 0.55, '#2E5A88'],
      [8, state === 'fly' ? 0.42 : legPhase * 0.55, '#3B6E9C'],
    ] as const) {
      ctx.save();
      ctx.translate(dx * u, 26 * u);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-6 * u, 0, 12 * u, 19 * u, 5 * u);
      ctx.fill();
      ctx.fillStyle = '#8B4513';
      ctx.beginPath();
      ctx.roundRect(-7 * u, 16 * u, 15 * u, 7.5 * u, 4 * u);
      ctx.fill();
      ctx.restore();
    }

    // Amber Hoodie Torso
    ctx.fillStyle = '#E59424';
    ctx.beginPath();
    ctx.roundRect(-22 * u, -6 * u, 44 * u, 36 * u, 16 * u);
    ctx.fill();
    // Hoodie pocket & L badge
    ctx.fillStyle = '#C97B14';
    ctx.beginPath();
    ctx.roundRect(-13 * u, 12 * u, 26 * u, 13 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.arc(11 * u, 4 * u, 4.5 * u, 0, Math.PI * 2);
    ctx.fill();

    // Arms + White Paws
    ctx.save();
    ctx.translate(-20 * u, 4 * u);
    ctx.rotate(state === 'happy' ? 2.45 : armSwing);
    ctx.fillStyle = '#E59424';
    ctx.beginPath();
    ctx.roundRect(-5.5 * u, 0, 11 * u, 18 * u, 5.5 * u);
    ctx.fill();
    ctx.fillStyle = '#FFF5EB';
    ctx.beginPath();
    ctx.arc(0, 19 * u, 5.2 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(20 * u, 4 * u);
    ctx.rotate(state === 'wave' ? waveRot : state === 'happy' ? -2.45 : -armSwing);
    ctx.fillStyle = '#E59424';
    ctx.beginPath();
    ctx.roundRect(-5.5 * u, 0, 11 * u, 18 * u, 5.5 * u);
    ctx.fill();
    ctx.fillStyle = '#FFF5EB';
    ctx.beginPath();
    ctx.arc(0, 19 * u, 5.2 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cat Head
    ctx.save();
    ctx.translate(0, -20 * u);

    // Pointed Cat Ears
    ctx.fillStyle = '#F39C12';
    ctx.beginPath();
    ctx.moveTo(-21 * u, -6 * u);
    ctx.lineTo(-24 * u, -29 * u);
    ctx.lineTo(-6 * u, -17 * u);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(21 * u, -6 * u);
    ctx.lineTo(24 * u, -29 * u);
    ctx.lineTo(6 * u, -17 * u);
    ctx.closePath();
    ctx.fill();
    // Inner pink ears
    ctx.fillStyle = '#F8B4B4';
    ctx.beginPath();
    ctx.moveTo(-18 * u, -9 * u);
    ctx.lineTo(-20 * u, -23 * u);
    ctx.lineTo(-9 * u, -15 * u);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18 * u, -9 * u);
    ctx.lineTo(20 * u, -23 * u);
    ctx.lineTo(9 * u, -15 * u);
    ctx.closePath();
    ctx.fill();

    // Head circle
    ctx.fillStyle = '#F5A623';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 * u, 22 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cream muzzle
    ctx.fillStyle = '#FFF7ED';
    ctx.beginPath();
    ctx.ellipse(0, 7 * u, 14 * u, 9 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    // Blush
    ctx.fillStyle = 'rgba(240, 120, 103, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-15 * u, 5 * u, 4.8 * u, 2.8 * u, 0, 0, Math.PI * 2);
    ctx.ellipse(15 * u, 5 * u, 4.8 * u, 2.8 * u, 0, 0, Math.PI * 2);
    ctx.fill();

    // Green Cat Eyes with cursor tracking
    for (const ox of [-9.5 * u, 9.5 * u]) {
      const oy = -2 * u;
      if (state === 'happy') {
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 2.6 * u;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ox, oy + 2 * u, 5.2 * u, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(1, Math.max(0.12, 1 - blinkAmt));
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 6.2 * u, 0, Math.PI * 2);
        ctx.fill();
        const px = Math.max(-2.6, Math.min(2.6, ex * 2.8)) * u;
        const py = Math.max(-2.2, Math.min(2.2, ey * 2.4)) * u;
        ctx.fillStyle = '#2E7D32';
        ctx.beginPath();
        ctx.arc(px, py, 3.6 * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1E1B18';
        ctx.beginPath();
        ctx.arc(px, py, 2.1 * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px + 1.2 * u, py - 1.3 * u, 1.2 * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Round Glasses
    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = 1.9 * u;
    ctx.beginPath();
    ctx.arc(-9.5 * u, -2 * u, 8.2 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(9.5 * u, -2 * u, 8.2 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1.3 * u, -2 * u);
    ctx.lineTo(1.3 * u, -2 * u);
    ctx.stroke();

    // Pink Nose & Smile
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.ellipse(0, 4.5 * u, 2.8 * u, 2 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = 1.8 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 7 * u, 4.5 * u, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    ctx.restore(); // head
    ctx.restore(); // root
    ctx.restore(); // dpr

    rafId = requestAnimationFrame(render);
  };

  rafId = requestAnimationFrame(render);

  return {
    setState: (next: MascotState) => {
      state = next;
      spScaleY.vel += 1.6;
      spBounce.vel -= 45;
    },
    setPointer: (nx: number, ny: number) => {
      ptrX = Math.max(-1, Math.min(1, nx));
      ptrY = Math.max(-1, Math.min(1, ny));
      ptrActive = true;
    },
    destroy: () => {
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}
