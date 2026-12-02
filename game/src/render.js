// Everything on screen: the ribbon track with kerbs and a checkered finish line, four cars
// told apart by silhouette, skid marks and drift smoke, and a HUD that stays off the road —
// lap and times top-left, position top-right, big speed readout bottom-right, minimap bottom-left.
import { CAR, FIELD, FONT, PALETTE, TOTAL_LAPS } from './config.js';
import { carSpeedKmh } from './car.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISH = 'finish';

const RIVAL_COLORS = [PALETTE.rivalA, PALETTE.rivalB, PALETTE.rivalC];
const RIVAL_SHAPES = ['wedge', 'buggy', 'coupe'];

function formatTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th'][n - 1] || `${n}th`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawGrass(track) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.grassDark;
    for (let x = 0; x < FIELD.width; x += 160) {
      for (let y = 0; y < FIELD.height; y += 160) {
        if (((x / 160) + (y / 160)) % 2 === 0) ctx.fillRect(x, y, 160, 160);
      }
    }
    // Infield name, painted on the grass like a real circuit.
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('APEX RIBBON', FIELD.width / 2, FIELD.height / 2 + 20);
    ctx.restore();
    void track;
  }

  function ribbonPath(track, offset) {
    const s = track.samples;
    ctx.beginPath();
    for (let i = 0; i <= s.length; i += 1) {
      const p = s[i % s.length];
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      const x = p.x + nx * offset;
      const y = p.y + ny * offset;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawTrack(track) {
    const hw = track.halfWidth;
    // Kerbs: alternating red/white segments just outside the asphalt edges.
    const s = track.samples;
    ctx.lineWidth = 9;
    for (let i = 0; i < s.length; i += 2) {
      ctx.strokeStyle = (i / 2) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        for (let k = 0; k <= 2; k += 1) {
          const p = s[(i + k) % s.length];
          const nx = -Math.sin(p.angle);
          const ny = Math.cos(p.angle);
          const x = p.x + nx * (hw + 4) * side;
          const y = p.y + ny * (hw + 4) * side;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    // Asphalt.
    ribbonPath(track, 0);
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = hw * 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // Edge lines.
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ribbonPath(track, -hw + 2);
    ctx.stroke();
    ribbonPath(track, hw - 2);
    ctx.stroke();
    // Dashed center line.
    ctx.strokeStyle = PALETTE.centerLine;
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 18]);
    ribbonPath(track, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    drawFinishLine(track);
    drawGrid(track);
  }

  function drawFinishLine(track) {
    const pose = track.poseAt(0);
    const nx = -Math.sin(pose.angle);
    const ny = Math.cos(pose.angle);
    const fx = Math.cos(pose.angle);
    const fy = Math.sin(pose.angle);
    const cols = 8;
    const rows = 2;
    const cellW = (track.halfWidth * 2) / cols;
    const cellH = 9;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
        const cx = pose.x + nx * (-track.halfWidth + cellW * (c + 0.5)) + fx * (r - 0.5) * cellH;
        const cy = pose.y + ny * (-track.halfWidth + cellW * (c + 0.5)) + fy * (r - 0.5) * cellH;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(pose.angle);
        ctx.fillRect(-cellH / 2, -cellW / 2, cellH, cellW);
        ctx.restore();
      }
    }
  }

  function drawGrid(track) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const pose = track.poseAt(-28 - i * 34);
      const nx = -Math.sin(pose.angle);
      const ny = Math.cos(pose.angle);
      const lat = i === 3 ? 0 : (i % 2 === 0 ? -16 : 16);
      ctx.save();
      ctx.translate(pose.x + nx * lat, pose.y + ny * lat);
      ctx.rotate(pose.angle);
      ctx.strokeRect(-CAR.length / 2 - 4, -CAR.width / 2 - 4, CAR.length + 8, CAR.width + 8);
      ctx.restore();
    }
  }

  function drawCar(car, color, shape, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    const L = CAR.length;
    const W = CAR.width;
    // Wheels.
    ctx.fillStyle = PALETTE.tire;
    for (const [wx, wy] of [[L * 0.3, -W / 2 - 1], [L * 0.3, W / 2 + 1], [-L * 0.3, -W / 2 - 1], [-L * 0.3, W / 2 + 1]]) {
      ctx.fillRect(wx - 4, wy - 2.5, 8, 5);
    }
    // Body by silhouette.
    ctx.fillStyle = color;
    ctx.beginPath();
    if (shape === 'wedge') {
      ctx.moveTo(L / 2, 0);
      ctx.lineTo(L * 0.1, -W / 2);
      ctx.lineTo(-L / 2, -W / 2);
      ctx.lineTo(-L / 2, W / 2);
      ctx.lineTo(L * 0.1, W / 2);
      ctx.closePath();
    } else if (shape === 'buggy') {
      ctx.roundRect(-L / 2, -W / 2 + 2, L, W - 4, 5);
    } else {
      ctx.roundRect(-L / 2, -W / 2, L, W, 6);
    }
    ctx.fill();
    // Cabin.
    ctx.fillStyle = 'rgba(10,14,20,0.85)';
    if (shape === 'buggy') ctx.fillRect(-L * 0.05, -W * 0.28, L * 0.3, W * 0.56);
    else ctx.fillRect(-L * 0.12, -W * 0.32, L * 0.34, W * 0.64);
    if (isPlayer) {
      ctx.fillStyle = PALETTE.playerStripe;
      ctx.fillRect(-L / 2, -2.5, L, 5);
    }
    // Rear wing.
    ctx.fillStyle = 'rgba(10,14,20,0.9)';
    ctx.fillRect(-L / 2 - 2, -W / 2 - 2, 4, W + 4);
    ctx.restore();
    if (isPlayer) {
      ctx.save();
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('YOU', car.x, car.y - 22);
      ctx.restore();
    }
  }

  function drawSkidsAndSmoke(state) {
    ctx.fillStyle = '#14161a';
    for (const s of state.skidMarks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life) * 0.5;
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.fillRect(-7, -7, 14, 3);
      ctx.fillRect(-7, 4, 14, 3);
      ctx.restore();
    }
    ctx.fillStyle = '#d7dde6';
    for (const s of state.smoke) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life) * 0.35;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(state) {
    const p = state.player;
    panel(16, 14, 252, 104);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 52);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`TIME  ${formatTime(state.time)}`, 30, 80);
    ctx.fillText(`LAST  ${formatTime(p.lastLapTime)}   BEST  ${formatTime(p.bestLapTime)}`, 30, 104);

    panel(FIELD.width - 196, 14, 180, 64);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 28px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(ordinal(state.position), FIELD.width - 30, 58);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('POSITION', FIELD.width - 30, 74);

    // Speed readout, big, bottom-right.
    panel(FIELD.width - 216, FIELD.height - 118, 200, 102);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 52px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(carSpeedKmh(p)), FIELD.width - 88, FIELD.height - 52);
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('km/h', FIELD.width - 30, FIELD.height - 52);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(FIELD.width - 196, FIELD.height - 38, 160, 8);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(FIELD.width - 196, FIELD.height - 38, 160 * Math.min(1, p.speed / 430), 8);
    if (p.offTrack) {
      ctx.fillStyle = PALETTE.stop;
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('OFF TRACK!', FIELD.width - 30, FIELD.height - 128);
    }

    drawMinimap(state);
  }

  function drawMinimap(state) {
    const w = 196;
    const h = 118;
    const x0 = 16;
    const y0 = FIELD.height - h - 16;
    panel(x0, y0, w, h);
    const sx = (x) => x0 + 10 + (x / FIELD.width) * (w - 20);
    const sy = (y) => y0 + 10 + (y / FIELD.height) * (h - 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const s = state.track.samples;
    for (let i = 0; i <= s.length; i += 4) {
      const p = s[i % s.length];
      if (i === 0) ctx.moveTo(sx(p.x), sy(p.y));
      else ctx.lineTo(sx(p.x), sy(p.y));
    }
    ctx.closePath();
    ctx.stroke();
    state.rivals.forEach((r, i) => {
      ctx.fillStyle = RIVAL_COLORS[i];
      ctx.beginPath();
      ctx.arc(sx(r.x), sy(r.y), 4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(sx(state.player.x), sy(state.player.y), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawCountdown(state) {
    const lit = Math.ceil(3 - state.countdown);
    ctx.save();
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < lit ? PALETTE.stop : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(FIELD.width / 2 + (i - 1) * 64, 120, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText(state.countdown > 0 ? 'READY…' : 'GO!', FIELD.width / 2, 200);
    ctx.restore();
  }

  function drawTitle(best) {
    ctx.fillStyle = 'rgba(8,12,8,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText('APEX RIBBON', FIELD.width / 2, 240);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(`3 laps · 3 rivals · one ribbon of tarmac`, FIELD.width / 2, 290);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Drive: WASD / arrows   Handbrake (drift): Space   Pause: P   Restart: R', FIELD.width / 2, 340);
    ctx.fillText('Brake early for the hairpin, stay off the grass, watch the minimap.', FIELD.width / 2, 372);
    if (best != null) ctx.fillText(`Best race: ${formatTime(best)}`, FIELD.width / 2, 420);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 28px ${FONT}`;
    ctx.fillText('Press Enter or click to race', FIELD.width / 2, 480);
  }

  function drawFinish(state, best, results) {
    ctx.fillStyle = 'rgba(8,12,8,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `900 62px ${FONT}`;
    ctx.fillText(`FINISH — ${ordinal(state.position)}`, FIELD.width / 2, 190);
    ctx.font = `600 22px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    let y = 250;
    results.forEach((row, i) => {
      const t = row.car.finished ? formatTime(row.car.finishTime) : 'DNF';
      ctx.fillStyle = row.isPlayer ? PALETTE.accent : PALETTE.text;
      ctx.fillText(`${i + 1}.  ${row.name}   ${t}   best lap ${formatTime(row.car.bestLapTime)}`, FIELD.width / 2, y);
      y += 36;
    });
    if (best != null) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 19px ${FONT}`;
      ctx.fillText(`Your best race: ${formatTime(best)}`, FIELD.width / 2, y + 14);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('Press R or click to race again', FIELD.width / 2, y + 64);
  }

  function draw(state, screen, best, results) {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10160f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    drawGrass(state.track);
    drawTrack(state.track);
    drawSkidsAndSmoke(state);
    state.rivals.forEach((r, i) => drawCar(r, RIVAL_COLORS[i], RIVAL_SHAPES[i], false));
    drawCar(state.player, PALETTE.player, 'coupe', true);
    if (screen === SCREEN_TITLE) drawTitle(best);
    else if (screen === SCREEN_FINISH) drawFinish(state, best, results || []);
    else {
      drawHud(state);
      if (screen === SCREEN_COUNTDOWN) drawCountdown(state);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(8,12,8,0.5)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        ctx.fillStyle = PALETTE.text;
        ctx.font = `900 54px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
      }
    }
  }

  return { draw };
}
