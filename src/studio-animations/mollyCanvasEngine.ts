/**
 * Universal Visual Studio — Pure Canvas 2D Animated Mascot Engine (Molly)
 * States: 'walk' | 'run' | 'fly' | 'happy' | 'wave'
 * Features: 2nd-order damped spring physics, cursor/touch eye tracking, natural blinking,
 *           squash & stretch, secondary follow-through on cap leaf & limbs, and particles.
 */

export type MascotState = 'walk' | 'run' | 'fly' | 'happy' | 'wave';

export const MASCOT_STATES: MascotState[] = ['walk', 'run', 'fly', 'happy', 'wave'];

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

export interface MascotController {
  setState: (next: MascotState) => void;
  setPointer: (nx: number, ny: number) => void; // normalized -1..1 relative to canvas center
  destroy: () => void;
}

export function mountMollyCanvas(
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

  // Target pointer in normalized coords (-1..1)
  let ptrX = 0;
  let ptrY = 0;
  let ptrActive = false;

  // 2nd-order spring physics channels
  const spBounce: Spring = { val: 0, vel: 0 };
  const spScaleY: Spring = { val: 1, vel: 0 };
  const spLean: Spring = { val: 0, vel: 0 };
  const spLeaf: Spring = { val: 0, vel: 0 };
  const spEyeX: Spring = { val: 0, vel: 0 };
  const spEyeY: Spring = { val: 0, vel: 0 };
  const spWave: Spring = { val: 0, vel: 0 };

  let blinkTimer = 2.6;
  let blinkAmt = 0;
  const particles: Particle[] = [];

  const spawnParticle = (kind: Particle['kind'], x: number, y: number) => {
    if (particles.length > 28) return;
    if (kind === 'dust') {
      particles.push({
        x,
        y,
        vx: -40 - Math.random() * 45,
        vy: -10 - Math.random() * 20,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        size: 3 + Math.random() * 4,
        color: 'rgba(180, 160, 145, 0.55)',
        kind,
      });
    } else if (kind === 'wind') {
      particles.push({
        x,
        y,
        vx: -55 - Math.random() * 45,
        vy: 15 + Math.random() * 25,
        life: 0,
        maxLife: 0.55,
        size: 4 + Math.random() * 4,
        color: 'rgba(74, 222, 128, 0.65)',
        kind,
      });
    } else {
      const palette = ['#F07867', '#FBBF24', '#4ADE80'];
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 65,
        vy: -55 - Math.random() * 45,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.35,
        size: 4 + Math.random() * 3.5,
        color: palette[Math.floor(Math.random() * palette.length)],
        kind,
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
    const u = Math.min(w, h) / 150; // responsive unit scale

    // Compute state-driven targets
    let targetY = 0;
    let targetScaleY = 1;
    let targetLean = 0;
    let legPhase = 0;
    let armSwing = 0;
    let waveAngle = 0;

    if (state === 'walk') {
      const freq = 5.5;
      legPhase = Math.sin(t * freq);
      armSwing = -legPhase * 0.55;
      targetY = -Math.abs(Math.sin(t * freq)) * 7;
      targetScaleY = 1 + Math.sin(t * freq * 2) * 0.035;
      targetLean = 0.06;
    } else if (state === 'run') {
      const freq = 10.5;
      legPhase = Math.sin(t * freq);
      armSwing = -legPhase * 0.95;
      targetY = -Math.abs(Math.sin(t * freq)) * 13;
      targetScaleY = 1 + Math.sin(t * freq * 2) * 0.07;
      targetLean = 0.18;
      if (Math.random() < dt * 14) {
        spawnParticle('dust', cx - 16 * u, cy + 46 * u);
      }
    } else if (state === 'fly') {
      targetY = -20 + Math.sin(t * 3.4) * 9;
      targetScaleY = 1 + Math.sin(t * 3.4 + 1) * 0.04;
      targetLean = 0.22 + Math.sin(t * 2.2) * 0.04;
      legPhase = 0.35;
      armSwing = -0.65;
      if (Math.random() < dt * 16) {
        spawnParticle('wind', cx - 26 * u, cy + (targetY + 14) * u);
      }
    } else if (state === 'happy') {
      const jump = Math.abs(Math.sin(t * 6.2));
      targetY = -jump * 18;
      targetScaleY = jump > 0.7 ? 1.09 : jump < 0.15 ? 0.91 : 1.0;
      targetLean = Math.sin(t * 6.2) * 0.08;
      armSwing = -1.25;
      if (Math.random() < dt * 8) {
        spawnParticle('star', cx + (Math.random() - 0.5) * 44 * u, cy - 36 * u);
      }
    } else {
      // wave
      targetY = Math.sin(t * 2.6) * 2.5;
      targetScaleY = 1 + Math.sin(t * 2.6) * 0.018;
      targetLean = -0.05 + Math.sin(t * 5.2) * 0.03;
      waveAngle = -1.55 + Math.sin(t * 9.5) * 0.38;
    }

    // Step 2nd-order springs
    const bounceY = stepSpring(spBounce, targetY, 170, 12, dt);
    const scaleY = stepSpring(spScaleY, targetScaleY, 190, 13, dt);
    const scaleX = 1 / Math.sqrt(Math.max(0.75, scaleY));
    const lean = stepSpring(spLean, targetLean, 140, 11, dt);
    const leafRot = stepSpring(spLeaf, -lean * 1.4 - spBounce.vel * 0.008, 120, 7, dt);
    const waveRot = stepSpring(spWave, waveAngle, 180, 10, dt);

    // Eye tracking spring (follows cursor, or gentle idle glance)
    const idleX = Math.sin(t * 0.9) * 0.25;
    const idleY = Math.cos(t * 0.7) * 0.12;
    const ex = stepSpring(spEyeX, ptrActive ? ptrX : idleX, 130, 14, dt);
    const ey = stepSpring(spEyeY, ptrActive ? ptrY : idleY, 130, 14, dt);

    // Natural blinking
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkAmt = 1;
      blinkTimer = 2.4 + Math.random() * 2.6;
    } else if (blinkAmt > 0) {
      blinkAmt = Math.max(0, blinkAmt - dt * 9);
    }

    // Update & draw particles behind/around Molly
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const alpha = 1 - p.life / p.maxLife;
      if (p.kind === 'star') {
        drawStar(p.x, p.y, p.size * u, p.color, alpha);
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * u * (0.6 + 0.5 * (p.life / p.maxLife)), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Ground shadow
    const shadowScale = Math.max(0.45, 1 + bounceY / 60);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 50 * u, 28 * u * shadowScale, 6.5 * u * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Character root transform
    ctx.save();
    ctx.translate(cx, cy + bounceY * u);
    ctx.rotate(lean);
    ctx.scale(scaleX, scaleY);

    // Sage Backpack behind body
    ctx.fillStyle = '#4B8B63';
    ctx.beginPath();
    ctx.roundRect(-30 * u, -4 * u, 16 * u, 30 * u, 7 * u);
    ctx.fill();

    // Back leg
    ctx.save();
    ctx.translate(-8 * u, 26 * u);
    ctx.rotate(state === 'fly' ? 0.55 : -legPhase * 0.55);
    ctx.fillStyle = '#6B442A';
    ctx.beginPath();
    ctx.roundRect(-6 * u, 0, 12 * u, 22 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = '#F07867';
    ctx.beginPath();
    ctx.roundRect(-7 * u, 16 * u, 15 * u, 8 * u, 4 * u);
    ctx.fill();
    ctx.restore();

    // Front leg
    ctx.save();
    ctx.translate(8 * u, 26 * u);
    ctx.rotate(state === 'fly' ? 0.42 : legPhase * 0.55);
    ctx.fillStyle = '#7C543B';
    ctx.beginPath();
    ctx.roundRect(-6 * u, 0, 12 * u, 22 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = '#F07867';
    ctx.beginPath();
    ctx.roundRect(-7 * u, 16 * u, 15 * u, 8 * u, 4 * u);
    ctx.fill();
    ctx.restore();

    // Torso (warm chestnut coat + ivory belly)
    ctx.fillStyle = '#7C543B';
    ctx.beginPath();
    ctx.ellipse(0, 12 * u, 24 * u, 23 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF3E6';
    ctx.beginPath();
    ctx.ellipse(2 * u, 14 * u, 15 * u, 16 * u, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left Arm
    ctx.save();
    ctx.translate(-20 * u, 6 * u);
    ctx.rotate(state === 'happy' ? 2.45 : armSwing);
    ctx.fillStyle = '#7C543B';
    ctx.beginPath();
    ctx.roundRect(-5.5 * u, 0, 11 * u, 21 * u, 5.5 * u);
    ctx.fill();
    ctx.restore();

    // Right Arm (waves in Wave state!)
    ctx.save();
    ctx.translate(20 * u, 6 * u);
    ctx.rotate(state === 'wave' ? waveRot : state === 'happy' ? -2.45 : -armSwing);
    ctx.fillStyle = '#7C543B';
    ctx.beginPath();
    ctx.roundRect(-5.5 * u, 0, 11 * u, 21 * u, 5.5 * u);
    ctx.fill();
    ctx.restore();

    // Head
    ctx.save();
    ctx.translate(0, -18 * u);

    // Ears
    ctx.fillStyle = '#7C543B';
    ctx.beginPath();
    ctx.arc(-20 * u, -10 * u, 8 * u, 0, Math.PI * 2);
    ctx.arc(20 * u, -10 * u, 8 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5CBA7';
    ctx.beginPath();
    ctx.arc(-20 * u, -10 * u, 4.2 * u, 0, Math.PI * 2);
    ctx.arc(20 * u, -10 * u, 4.2 * u, 0, Math.PI * 2);
    ctx.fill();

    // Face circle
    ctx.fillStyle = '#8A5E42';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 * u, 22 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF3E6';
    ctx.beginPath();
    ctx.ellipse(0, 6 * u, 17 * u, 11 * u, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cheek blush
    ctx.fillStyle = 'rgba(240, 120, 103, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-15 * u, 5 * u, 4.8 * u, 2.8 * u, 0, 0, Math.PI * 2);
    ctx.ellipse(15 * u, 5 * u, 4.8 * u, 2.8 * u, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes with Cursor Tracking + Blinking + Happy Arcs
    const drawEye = (ox: number) => {
      const oy = -2 * u;
      if (state === 'happy') {
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 2.6 * u;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ox, oy + 2 * u, 5.2 * u, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        return;
      }
      const openH = Math.max(0.12, 1 - blinkAmt);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(1, openH);
      // Sclera
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 6.2 * u, 0, Math.PI * 2);
      ctx.fill();
      // Pupil tracking cursor
      const px = Math.max(-2.6, Math.min(2.6, ex * 2.8)) * u;
      const py = Math.max(-2.2, Math.min(2.2, ey * 2.4)) * u;
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.arc(px, py, 3.4 * u, 0, Math.PI * 2);
      ctx.fill();
      // Specular highlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px + 1.2 * u, py - 1.3 * u, 1.3 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawEye(-9.5 * u);
    drawEye(9.5 * u);

    // Round Study Glasses
    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 1.8 * u;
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

    // Cute Nose & Smile
    ctx.fillStyle = '#3B2314';
    ctx.beginPath();
    ctx.ellipse(0, 4.5 * u, 3 * u, 2 * u, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = 1.9 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (state === 'happy' || state === 'wave') {
      ctx.arc(0, 6.5 * u, 5.2 * u, 0.15 * Math.PI, 0.85 * Math.PI);
    } else {
      ctx.arc(0, 7 * u, 3.8 * u, 0.2 * Math.PI, 0.8 * Math.PI);
    }
    ctx.stroke();

    // Sage Green Cap + Secondary-Spring Leaf
    ctx.fillStyle = '#579A70';
    ctx.beginPath();
    ctx.arc(0, -10 * u, 24 * u, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // Cap brim
    ctx.fillStyle = '#3F7D58';
    ctx.beginPath();
    ctx.ellipse(6 * u, -10 * u, 22 * u, 4.8 * u, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Spring-physics sprout leaf on top of cap
    ctx.save();
    ctx.translate(0, -33 * u);
    ctx.rotate(leafRot);
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(5 * u, -4 * u, 7.5 * u, 3.6 * u, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-4.5 * u, -3 * u, 5.5 * u, 2.8 * u, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Headphones (white & green ear cups)
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#579A70';
    ctx.lineWidth = 2.2 * u;
    ctx.beginPath();
    ctx.roundRect(-29 * u, -9 * u, 7 * u, 16 * u, 3.5 * u);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(22 * u, -9 * u, 7 * u, 16 * u, 3.5 * u);
    ctx.fill();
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
      // Trigger a juicy spring pop on every state transition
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

/**
 * Self-contained pure Canvas 2D HTML document for React Native WebView (Android/iOS)
 * and standalone browser preview. Mirrors mountMollyCanvas identically.
 */
export function buildMollyCanvasHtml(initialState: MascotState = 'wave', size = 150): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<style>
  html, body { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background:transparent; display:flex; align-items:center; justify-content:center; }
  canvas { width:100%; height:100%; display:block; touch-action:none; }
</style>
</head>
<body>
<canvas id="c" width="${size * 2}" height="${size * 2}"></canvas>
<script>
(function(){
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let state = ${JSON.stringify(initialState)};
  let lastTime = performance.now(), t = 0;
  let ptrX = 0, ptrY = 0, ptrActive = false;
  const stepSpring = (s, target, k, d, dt) => {
    const f = (target - s.val) * k;
    s.vel = (s.vel + f * dt) * Math.exp(-d * dt);
    s.val += s.vel * dt;
    return s.val;
  };
  const spBounce={val:0,vel:0}, spScaleY={val:1,vel:0}, spLean={val:0,vel:0},
        spLeaf={val:0,vel:0}, spEyeX={val:0,vel:0}, spEyeY={val:0,vel:0}, spWave={val:0,vel:0};
  let blinkTimer = 2.6, blinkAmt = 0;
  const particles = [];

  window.setMascotState = function(next) {
    state = next;
    spScaleY.vel += 1.6;
    spBounce.vel -= 45;
  };
  document.addEventListener('message', function(e){ try { const d = JSON.parse(e.data); if (d.state) window.setMascotState(d.state); } catch(_){} });
  window.addEventListener('message', function(e){ try { const d = JSON.parse(e.data); if (d.state) window.setMascotState(d.state); } catch(_){} });

  function onMove(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    ptrX = Math.max(-1, Math.min(1, ((clientX - r.left) / r.width - 0.5) * 2));
    ptrY = Math.max(-1, Math.min(1, ((clientY - r.top) / r.height - 0.5) * 2));
    ptrActive = true;
  }
  window.addEventListener('pointermove', e => onMove(e.clientX, e.clientY));
  window.addEventListener('touchmove', e => { if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });

  function spawn(kind, x, y) {
    if (particles.length > 26) return;
    if (kind === 'dust') particles.push({x,y,vx:-40-Math.random()*40,vy:-12-Math.random()*18,life:0,max:0.5,size:3.5+Math.random()*3,color:'rgba(180,160,145,0.55)',kind});
    else if (kind === 'wind') particles.push({x,y,vx:-55-Math.random()*40,vy:15+Math.random()*20,life:0,max:0.55,size:4+Math.random()*3,color:'rgba(74,222,128,0.65)',kind});
    else {
      const pal = ['#F07867','#FBBF24','#4ADE80'];
      particles.push({x,y,vx:(Math.random()-0.5)*60,vy:-55-Math.random()*40,life:0,max:0.85,size:4.5+Math.random()*3,color:pal[Math.floor(Math.random()*3)],kind});
    }
  }
  function drawStar(x,y,r,col,a){
    ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=col; ctx.translate(x,y); ctx.beginPath();
    for(let i=0;i<5;i++){const a1=(i*2*Math.PI)/5-Math.PI/2,a2=a1+Math.PI/5;ctx.lineTo(Math.cos(a1)*r,Math.sin(a1)*r);ctx.lineTo(Math.cos(a2)*r*0.45,Math.sin(a2)*r*0.45);}
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function loop(now){
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime)/1000));
    lastTime = now; t += dt;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || ${size}, h = canvas.clientHeight || ${size};
    if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) { canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); }
    ctx.save(); ctx.scale(dpr,dpr); ctx.clearRect(0,0,w,h);
    const cx = w*0.5, cy = h*0.56, u = Math.min(w,h)/150;
    let targetY=0, targetScaleY=1, targetLean=0, legPhase=0, armSwing=0, waveAngle=0;
    if (state==='walk'){ const f=5.5; legPhase=Math.sin(t*f); armSwing=-legPhase*0.55; targetY=-Math.abs(Math.sin(t*f))*7; targetScaleY=1+Math.sin(t*f*2)*0.035; targetLean=0.06; }
    else if (state==='run'){ const f=10.5; legPhase=Math.sin(t*f); armSwing=-legPhase*0.95; targetY=-Math.abs(Math.sin(t*f))*13; targetScaleY=1+Math.sin(t*f*2)*0.07; targetLean=0.18; if(Math.random()<dt*14) spawn('dust',cx-16*u,cy+46*u); }
    else if (state==='fly'){ targetY=-20+Math.sin(t*3.4)*9; targetScaleY=1+Math.sin(t*3.4+1)*0.04; targetLean=0.22+Math.sin(t*2.2)*0.04; legPhase=0.35; armSwing=-0.65; if(Math.random()<dt*16) spawn('wind',cx-26*u,cy+(targetY+14)*u); }
    else if (state==='happy'){ const j=Math.abs(Math.sin(t*6.2)); targetY=-j*18; targetScaleY=j>0.7?1.09:j<0.15?0.91:1; targetLean=Math.sin(t*6.2)*0.08; armSwing=-1.25; if(Math.random()<dt*8) spawn('star',cx+(Math.random()-0.5)*44*u,cy-36*u); }
    else { targetY=Math.sin(t*2.6)*2.5; targetScaleY=1+Math.sin(t*2.6)*0.018; targetLean=-0.05+Math.sin(t*5.2)*0.03; waveAngle=-1.55+Math.sin(t*9.5)*0.38; }

    const bounceY = stepSpring(spBounce, targetY, 170, 12, dt);
    const scaleY = stepSpring(spScaleY, targetScaleY, 190, 13, dt);
    const scaleX = 1 / Math.sqrt(Math.max(0.75, scaleY));
    const lean = stepSpring(spLean, targetLean, 140, 11, dt);
    const leafRot = stepSpring(spLeaf, -lean*1.4 - spBounce.vel*0.008, 120, 7, dt);
    const waveRot = stepSpring(spWave, waveAngle, 180, 10, dt);
    const ex = stepSpring(spEyeX, ptrActive ? ptrX : Math.sin(t*0.9)*0.25, 130, 14, dt);
    const ey = stepSpring(spEyeY, ptrActive ? ptrY : Math.cos(t*0.7)*0.12, 130, 14, dt);
    blinkTimer -= dt; if (blinkTimer<=0){blinkAmt=1;blinkTimer=2.4+Math.random()*2.6;} else if (blinkAmt>0){blinkAmt=Math.max(0,blinkAmt-dt*9);}

    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i]; p.life+=dt; if(p.life>=p.max){particles.splice(i,1);continue;}
      p.x+=p.vx*dt; p.y+=p.vy*dt; const a=1-p.life/p.max;
      if(p.kind==='star') drawStar(p.x,p.y,p.size*u,p.color,a);
      else { ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=p.color; ctx.beginPath(); ctx.arc(p.x,p.y,p.size*u,0,Math.PI*2); ctx.fill(); ctx.restore(); }
    }
    const ss = Math.max(0.45, 1 + bounceY/60);
    ctx.fillStyle='rgba(15,23,42,0.16)'; ctx.beginPath(); ctx.ellipse(cx,cy+50*u,28*u*ss,6.5*u*ss,0,0,Math.PI*2); ctx.fill();

    ctx.save(); ctx.translate(cx, cy + bounceY*u); ctx.rotate(lean); ctx.scale(scaleX, scaleY);
    ctx.fillStyle='#4B8B63'; ctx.beginPath(); ctx.roundRect(-30*u,-4*u,16*u,30*u,7*u); ctx.fill();
    for(const [dx,rot,col] of [[-8,state==='fly'?0.55:-legPhase*0.55,'#6B442A'],[8,state==='fly'?0.42:legPhase*0.55,'#7C543B']]){
      ctx.save(); ctx.translate(dx*u,26*u); ctx.rotate(rot);
      ctx.fillStyle=col; ctx.beginPath(); ctx.roundRect(-6*u,0,12*u,22*u,6*u); ctx.fill();
      ctx.fillStyle='#F07867'; ctx.beginPath(); ctx.roundRect(-7*u,16*u,15*u,8*u,4*u); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle='#7C543B'; ctx.beginPath(); ctx.ellipse(0,12*u,24*u,23*u,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#FFF3E6'; ctx.beginPath(); ctx.ellipse(2*u,14*u,15*u,16*u,0,0,Math.PI*2); ctx.fill();
    ctx.save(); ctx.translate(-20*u,6*u); ctx.rotate(state==='happy'?2.45:armSwing); ctx.fillStyle='#7C543B'; ctx.beginPath(); ctx.roundRect(-5.5*u,0,11*u,21*u,5.5*u); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(20*u,6*u); ctx.rotate(state==='wave'?waveRot:state==='happy'?-2.45:-armSwing); ctx.fillStyle='#7C543B'; ctx.beginPath(); ctx.roundRect(-5.5*u,0,11*u,21*u,5.5*u); ctx.fill(); ctx.restore();

    ctx.save(); ctx.translate(0,-18*u);
    ctx.fillStyle='#7C543B'; ctx.beginPath(); ctx.arc(-20*u,-10*u,8*u,0,Math.PI*2); ctx.arc(20*u,-10*u,8*u,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#F5CBA7'; ctx.beginPath(); ctx.arc(-20*u,-10*u,4.2*u,0,Math.PI*2); ctx.arc(20*u,-10*u,4.2*u,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#8A5E42'; ctx.beginPath(); ctx.ellipse(0,0,26*u,22*u,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#FFF3E6'; ctx.beginPath(); ctx.ellipse(0,6*u,17*u,11*u,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='rgba(240,120,103,0.32)'; ctx.beginPath(); ctx.ellipse(-15*u,5*u,4.8*u,2.8*u,0,0,Math.PI*2); ctx.ellipse(15*u,5*u,4.8*u,2.8*u,0,0,Math.PI*2); ctx.fill();

    for(const ox of [-9.5*u, 9.5*u]){
      const oy=-2*u;
      if(state==='happy'){ ctx.strokeStyle='#1E1B18'; ctx.lineWidth=2.6*u; ctx.lineCap='round'; ctx.beginPath(); ctx.arc(ox,oy+2*u,5.2*u,Math.PI*1.12,Math.PI*1.88); ctx.stroke(); }
      else {
        ctx.save(); ctx.translate(ox,oy); ctx.scale(1,Math.max(0.12,1-blinkAmt));
        ctx.fillStyle='#FFF'; ctx.beginPath(); ctx.arc(0,0,6.2*u,0,Math.PI*2); ctx.fill();
        const px=Math.max(-2.6,Math.min(2.6,ex*2.8))*u, py=Math.max(-2.2,Math.min(2.2,ey*2.4))*u;
        ctx.fillStyle='#1E1B18'; ctx.beginPath(); ctx.arc(px,py,3.4*u,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='#FFF'; ctx.beginPath(); ctx.arc(px+1.2*u,py-1.3*u,1.3*u,0,Math.PI*2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.strokeStyle='#1F2937'; ctx.lineWidth=1.8*u;
    ctx.beginPath(); ctx.arc(-9.5*u,-2*u,8.2*u,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.arc(9.5*u,-2*u,8.2*u,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-1.3*u,-2*u); ctx.lineTo(1.3*u,-2*u); ctx.stroke();
    ctx.fillStyle='#3B2314'; ctx.beginPath(); ctx.ellipse(0,4.5*u,3*u,2*u,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#3B2314'; ctx.lineWidth=1.9*u; ctx.lineCap='round'; ctx.beginPath();
    ctx.arc(0,(state==='happy'||state==='wave')?6.5*u:7*u,(state==='happy'||state==='wave')?5.2*u:3.8*u,0.18*Math.PI,0.82*Math.PI); ctx.stroke();
    ctx.fillStyle='#579A70'; ctx.beginPath(); ctx.arc(0,-10*u,24*u,Math.PI,0); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#3F7D58'; ctx.beginPath(); ctx.ellipse(6*u,-10*u,22*u,4.8*u,0.08,0,Math.PI*2); ctx.fill();
    ctx.save(); ctx.translate(0,-33*u); ctx.rotate(leafRot); ctx.fillStyle='#4ADE80';
    ctx.beginPath(); ctx.ellipse(5*u,-4*u,7.5*u,3.6*u,-0.45,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-4.5*u,-3*u,5.5*u,2.8*u,0.55,0,Math.PI*2); ctx.fill(); ctx.restore();
    ctx.fillStyle='#FFF'; ctx.strokeStyle='#579A70'; ctx.lineWidth=2.2*u;
    ctx.beginPath(); ctx.roundRect(-29*u,-9*u,7*u,16*u,3.5*u); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(22*u,-9*u,7*u,16*u,3.5*u); ctx.fill(); ctx.stroke();
    ctx.restore(); ctx.restore(); ctx.restore();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}
