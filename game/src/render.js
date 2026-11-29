// TUMBLEWORKS renderer: one canvas, a fixed 1280x720 field, dusk sky, hills, a
// grass-topped ground, flat-vector parts with weight, dust and sparks, and the whole
// interface (top HUD, bottom toolbar, result panel) painted in the same frame so
// screenshots show the complete game. hitToolbar maps a field point to a button.
import { FIELD, PALETTE, FONT, FONT_HEAVY } from './config.js';

const TOOLBAR_Y = 644;
const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1', color: '#c98f4e' },
  { id: 'plank', label: 'Plank', key: '2', color: '#e0aa6a' },
  { id: 'box', label: 'Crate', key: '3', color: '#c98f4e' },
  { id: 'ball', label: 'Ball', key: '4', color: '#ff5d5d' },
  { id: 'wheel', label: 'Wheel', key: '5', color: '#2e2e38' },
  { id: 'rope', label: 'Rope', key: '6', color: '#d8c49a' },
  { id: 'spring', label: 'Spring', key: '7', color: '#e8e8f0' },
  { id: 'bomb', label: 'Bomb', key: '8', color: '#26262e' },
  { id: 'fan', label: 'Fan', key: '9', color: '#4fc3f7' },
  { id: 'anchor', label: 'Anchor', key: '0', color: '#8b93a3' },
  { id: 'eraser', label: 'Erase', key: 'E', color: '#ff5d5d' },
];
const PRESETS = [
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'car', label: 'Car' },
  { id: 'catapult', label: 'Catapult' },
  { id: 'dominoes', label: 'Dominoes' },
  { id: 'crane', label: 'Crane' },
];
const ACTIONS = [
  { id: 'play', label: '▶ PLAY' },
  { id: 'slowmo', label: 'SLOW-MO' },
  { id: 'wind', label: 'WIND' },
  { id: 'quake', label: 'QUAKE' },
  { id: 'cannon', label: 'CANNON' },
  { id: 'reset', label: 'RESET' },
];

function toolRect(i) {
  return { x: 12 + i * 100, y: TOOLBAR_Y + 6, w: 94, h: 30 };
}
function presetRect(i) {
  return { x: 12 + i * 100, y: TOOLBAR_Y + 42, w: 94, h: 28 };
}
function actionRect(i) {
  return { x: 668 + i * 100, y: TOOLBAR_Y + 42, w: 94, h: 28 };
}

export function hitToolbar(x, y) {
  if (y < TOOLBAR_Y) return null;
  for (let i = 0; i < TOOLS.length; i += 1) {
    const r = toolRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'tool', id: TOOLS[i].id };
  }
  for (let i = 0; i < PRESETS.length; i += 1) {
    const r = presetRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'preset', id: PRESETS[i].id };
  }
  for (let i = 0; i < ACTIONS.length; i += 1) {
    const r = actionRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'action', id: ACTIONS[i].id };
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const fx = [];
  const clouds = [
    { x: 120, y: 90, s: 1.1, v: 6 }, { x: 480, y: 60, s: 0.8, v: 9 },
    { x: 820, y: 110, s: 1.3, v: 5 }, { x: 1120, y: 70, s: 0.9, v: 8 },
  ];

  function spawnFx(kind, x, y, n, color) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = kind === 'spark' ? 120 + Math.random() * 260 : 30 + Math.random() * 90;
      fx.push({
        kind, x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'spark' ? 80 : 20),
        life: 0, maxLife: kind === 'flash' ? 0.25 : 0.5 + Math.random() * 0.6,
        size: kind === 'dust' ? 5 + Math.random() * 9 : 2 + Math.random() * 4,
        color: color ?? (kind === 'spark' ? '#ffd23f' : kind === 'dust' ? '#c9b8a0' : '#ffffff'),
      });
    }
    if (kind === 'boom') {
      fx.push({ kind: 'flash', x, y, vx: 0, vy: 0, life: 0, maxLife: 0.3, size: 150, color: '#ffb347' });
    }
    if (fx.length > 400) fx.splice(0, fx.length - 400);
  }

  function drawSky(t) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun, low and warm.
    const sx = 1050;
    const sy = 150;
    const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 130);
    sg.addColorStop(0, 'rgba(255, 217, 122, 0.95)');
    sg.addColorStop(0.4, 'rgba(255, 180, 90, 0.55)');
    sg.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 44, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = PALETTE.cloud;
    for (const c of clouds) {
      const cx = ((c.x + t * c.v) % (FIELD.width + 260)) - 130;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 70 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40 * c.s, c.y + 6, 46 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 44 * c.s, c.y + 7, 40 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hills.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(220, 470, 460, FIELD.groundY);
    ctx.quadraticCurveTo(700, 500, 900, FIELD.groundY);
    ctx.quadraticCurveTo(1120, 460, 1280, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(300, 560, 640, FIELD.groundY);
    ctx.quadraticCurveTo(980, 540, 1280, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // Ground.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, FIELD.groundY - 4, FIELD.width, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = 20; x < FIELD.width; x += 90) {
      ctx.fillRect(x, FIELD.groundY + 22, 34, 5);
      ctx.fillRect(x + 44, FIELD.groundY + 44, 22, 4);
    }
  }

  function drawBox(b) {
    const p = b.particles;
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(p[i].x, p[i].y);
    ctx.closePath();
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    // Wood grain + bolts.
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    ctx.lineTo(p[2].x, p[2].y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    for (const q of p) {
      ctx.beginPath();
      ctx.arc(q.x, q.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.label === 'car') {
      const cx = (p[0].x + p[2].x) / 2;
      const cy = (p[0].y + p[2].y) / 2;
      ctx.fillStyle = '#bfe8ff';
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy - 4);
      ctx.lineTo(cx + 2, cy - 14);
      ctx.lineTo(cx + 20, cy - 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBall(b, t) {
    const p = b.particles[0];
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWheel(b, dt) {
    const p = b.particles[0];
    const vx = p.x - p.px;
    b._spin = (b._spin ?? 0) + (vx / p.r) * dt * 60 * 0.016;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.stroke();
    ctx.strokeStyle = '#aab8cc';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = b._spin + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (p.r - 4), p.y + Math.sin(a) * (p.r - 4));
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBeam(b) {
    const a = b.particles[0];
    const m = b.particles[1];
    const c = b.particles[b.particles.length - 1];
    ctx.lineCap = 'round';
    const intact = (i) => !b.constraints[i] || !b.constraints[i].broken;
    const segment = (u, v) => {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(u.x, u.y);
      ctx.lineTo(v.x, v.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(u.x, u.y - 4);
      ctx.lineTo(v.x, v.y - 4);
      ctx.stroke();
    };
    if (intact(0)) segment(a, m);
    if (intact(1)) segment(m, c);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    for (const q of [a, c]) {
      ctx.beginPath();
      ctx.arc(q.x, q.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlank(b) {
    // A snapped plank is gone: its two particles are loose debris, not a plank.
    if (b.constraints[0] && b.constraints[0].broken) return;
    const a = b.particles[0];
    const c = b.particles[1];
    ctx.lineCap = 'round';
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
  }

  function drawRope(b) {
    // A rope is only a line where its links still hold: a link the blast cut
    // leaves its particles flying apart, and drawing through them would paint a
    // taut line across the sky that is not there.
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < b.particles.length - 1; i += 1) {
      const c = b.constraints[i];
      if (c && c.broken) continue;
      ctx.beginPath();
      ctx.moveTo(b.particles[i].x, b.particles[i].y);
      ctx.lineTo(b.particles[i + 1].x, b.particles[i + 1].y);
      ctx.stroke();
    }
  }

  function drawSpring(b) {
    const a = b.particles[0];
    const c = b.particles[1];
    if (b.constraints[0] && b.constraints[0].broken) {
      // A snapped spring leaves two loose mounts.
      ctx.fillStyle = '#7d8aa0';
      for (const q of [a, c]) {
        ctx.beginPath();
        ctx.arc(q.x, q.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    const coils = 6;
    for (let i = 1; i < coils; i += 1) {
      const t = i / coils;
      const off = (i % 2 === 0 ? -9 : 9);
      ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.fillStyle = '#7d8aa0';
    for (const q of [a, c]) {
      ctx.beginPath();
      ctx.arc(q.x, q.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBomb(b, t) {
    const p = b.particles[0];
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - 5, p.y - 6, 4, 0, Math.PI * 2);
    ctx.fill();
    // Fuse with a live spark.
    ctx.strokeStyle = PALETTE.fuse;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.r);
    ctx.quadraticCurveTo(p.x + 8, p.y - p.r - 12, p.x + 4, p.y - p.r - 18);
    ctx.stroke();
    const flick = 3 + Math.sin(t * 30) * 1.5;
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(p.x + 4, p.y - p.r - 18, flick + 2, 0, Math.PI * 2);
    ctx.fill();
    if (b.fuse !== undefined && b.fuse < 3) {
      ctx.fillStyle = '#fff';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(Math.max(0, b.fuse).toFixed(1), p.x, p.y - p.r - 26);
    }
  }

  function drawFan(b, t) {
    const p = b.particles[0];
    const ang = t * (b.direction ?? 1) * 9;
    ctx.fillStyle = '#55627a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.fan;
    for (let i = 0; i < 3; i += 1) {
      const a = ang + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.arc(p.x + Math.cos(a) * 12, p.y + Math.sin(a) * 12, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#55627a';
    ctx.fillRect(p.x - 3, p.y + 14, 6, FIELD.groundY - p.y - 14);
  }

  function drawAnchor(b) {
    const p = b.particles[0];
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 12);
    ctx.lineTo(p.x + 11, p.y + 9);
    ctx.lineTo(p.x - 11, p.y + 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y - 12, 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawFx(dt) {
    for (let i = fx.length - 1; i >= 0; i -= 1) {
      const f = fx[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        fx.splice(i, 1);
        continue;
      }
      const k = 1 - f.life / f.maxLife;
      if (f.kind === 'flash') {
        ctx.fillStyle = `rgba(255, 179, 71, ${0.7 * k})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size * (1 + (1 - k) * 0.6), 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += (f.kind === 'spark' ? 500 : -30) * dt;
      ctx.globalAlpha = k;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, Math.max(0.5, f.size * k), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawButton(r, label, active, accent) {
    ctx.fillStyle = active ? PALETTE.accent : PALETTE.panel;
    ctx.strokeStyle = active ? '#fff' : PALETTE.panelEdge;
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? '#26262e' : PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  function drawToolbar(world, tool) {
    ctx.fillStyle = 'rgba(18, 14, 36, 0.82)';
    ctx.fillRect(0, TOOLBAR_Y, FIELD.width, FIELD.height - TOOLBAR_Y);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOOLBAR_Y, FIELD.width, 2);
    for (let i = 0; i < TOOLS.length; i += 1) {
      const t = TOOLS[i];
      drawButton(toolRect(i), `${t.label} ${t.key}`, tool === t.id, false);
    }
    for (let i = 0; i < PRESETS.length; i += 1) {
      drawButton(presetRect(i), `＋ ${PRESETS[i].label}`, false, false);
    }
    const st = world.state;
    for (let i = 0; i < ACTIONS.length; i += 1) {
      const a = ACTIONS[i];
      const active = (a.id === 'play' && st.mode === 'play') || (a.id === 'slowmo' && st.slowmo) || (a.id === 'wind' && st.windOn);
      const label = a.id === 'play' ? (st.mode === 'play' ? '⏸ PAUSE' : '▶ PLAY') : a.label;
      drawButton(actionRect(i), label, active, a.id === 'play');
    }
  }

  function drawHud(world) {
    const st = world.state;
    ctx.fillStyle = 'rgba(18, 14, 36, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, 46);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 24px ${FONT_HEAVY}`;
    ctx.textAlign = 'left';
    ctx.fillText('TUMBLEWORKS', 14, 31);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('build it · break it', 218, 30);
    // Chaos meter.
    const mx = 470;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('CHAOS', mx, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(mx + 62, 14, 220, 18, 9);
    ctx.fill();
    const cg = ctx.createLinearGradient(mx + 62, 0, mx + 282, 0);
    cg.addColorStop(0, '#7be495');
    cg.addColorStop(0.55, '#ffd23f');
    cg.addColorStop(1, '#ff5d5d');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.roundRect(mx + 62, 14, Math.max(4, 220 * (st.chaos / 100)), 18, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`${Math.round(st.chaos)}%`, mx + 292, 30);
    // Score and parts.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`SCORE ${st.points}`, 1090, 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`${st.parts} parts · ${st.broken} broken`, 1240, 30);
    ctx.textAlign = 'left';
    // Mode badge.
    const modeLabel = st.mode === 'play' ? (st.slowmo ? 'PLAY · SLOW-MO' : 'PLAY') : 'BUILD';
    ctx.fillStyle = st.mode === 'play' ? PALETTE.good : PALETTE.fan;
    ctx.beginPath();
    ctx.roundRect(856, 12, 128, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#1c1c26';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(modeLabel, 920, 27);
    ctx.textAlign = 'left';
  }

  function drawGhost(world, mouse, tool) {
    if (!mouse || mouse.y >= TOOLBAR_Y || mouse.y < 50) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    if ((tool === 'beam' || tool === 'rope' || tool === 'spring') && mouse.dragStart) {
      ctx.beginPath();
      ctx.moveTo(mouse.dragStart.x, mouse.dragStart.y);
      ctx.lineTo(mouse.x, mouse.y);
      ctx.stroke();
    } else if (tool === 'box') {
      ctx.strokeRect(mouse.x - 23, mouse.y - 23, 46, 46);
    } else if (tool === 'ball') {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 18, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'wheel') {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'bomb') {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 16, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'plank') {
      ctx.beginPath();
      ctx.moveTo(mouse.x - 60, mouse.y);
      ctx.lineTo(mouse.x + 60, mouse.y);
      ctx.stroke();
    } else if (tool === 'eraser') {
      ctx.strokeStyle = '#ff5d5d';
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBanner() {
    ctx.fillStyle = 'rgba(18, 14, 36, 0.55)';
    ctx.fillRect(0, 120, FIELD.width, 132);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 64px ${FONT_HEAVY}`;
    ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 182);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('BUILD IT · BREAK IT · A PHYSICS SANDBOX', FIELD.width / 2, 220);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Beams, wheels, ropes, bombs and catapults — build a machine, press PLAY, watch it tumble.', FIELD.width / 2, 244);
    ctx.textAlign = 'left';
  }

  function drawResult(world) {
    const r = world.state.result;
    if (!r) return;
    ctx.fillStyle = 'rgba(12, 9, 26, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 620;
    const h = 210;
    const x = (FIELD.width - w) / 2;
    const y = 200;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 40px ${FONT_HEAVY}`;
    ctx.fillText(r.title, FIELD.width / 2, y + 62);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(r.line, FIELD.width / 2, y + 102);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`FINAL SCORE  ${r.points}    ·    BEST ${Math.max(world.state.best, r.points)}`, FIELD.width / 2, y + 146);
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Press R to rebuild and go again', FIELD.width / 2, y + 182);
    ctx.textAlign = 'left';
  }

  function draw(world, opts = {}) {
    const t = opts.time ?? 0;
    const dt = opts.dt ?? 0.016;
    const shake = world.physics.shake;
    ctx.save();
    if (shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawSky(t);
    const live = world.bodies.filter((b) => !b.dead);
    for (const b of live) {
      if (b.kind === 'rope' || b.kind === 'spring') {
        if (b.kind === 'rope') drawRope(b);
        else drawSpring(b);
      }
    }
    for (const b of live) {
      if (b.kind === 'anchor') drawAnchor(b);
      else if (b.kind === 'fan') drawFan(b, t);
    }
    for (const b of live) {
      if (b.kind === 'box') drawBox(b);
      else if (b.kind === 'beam' || b.kind === 'plank') {
        if (b.kind === 'beam') drawBeam(b);
        else drawPlank(b);
      }
    }
    for (const b of live) {
      if (b.kind === 'ball') drawBall(b, t);
      else if (b.kind === 'wheel') drawWheel(b, dt);
      else if (b.kind === 'bomb') drawBomb(b, t);
    }
    drawFx(dt);
    ctx.restore();
    if (opts.banner) drawBanner();
    drawHud(world);
    drawToolbar(world, opts.tool ?? 'beam');
    drawGhost(world, opts.mouse, opts.tool ?? 'beam');
    if (opts.showResult !== false) drawResult(world);
  }

  return { draw, spawnFx, hitToolbar };
}
