// The circuit: a closed ribbon loop through control points (Catmull-Rom spline), precomputed
// into centerline samples with position, tangent angle, cumulative distance and curvature.
// Everything else (cars, rivals, renderer, minimap) reads poses from here.
import { TRACK } from './config.js';

// A memorable kidney loop: long bottom straight, hairpin at the right, sweepers up top.
const CONTROL_POINTS = [
  [230, 545], [500, 600], [800, 585], [1040, 500], [1075, 330],
  [945, 185], [700, 205], [520, 130], [330, 180], [240, 330], [200, 450],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createTrack() {
  const pts = CONTROL_POINTS;
  const dense = [];
  for (let i = 0; i < pts.length; i += 1) {
    const p0 = pts[(i + pts.length - 1) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let s = 0; s < 40; s += 1) dense.push(catmullRom(p0, p1, p2, p3, s / 40));
  }
  // Resample to roughly TRACK.sampleStep spacing and build samples with tangents.
  const samples = [];
  let acc = 0;
  let prev = dense[dense.length - 1];
  for (const p of dense) {
    const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    acc += d;
    if (acc >= TRACK.sampleStep || samples.length === 0) {
      samples.push({ x: p[0], y: p[1], dist: 0, angle: 0, curve: 0 });
      acc = 0;
    }
    prev = p;
  }
  let length = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.dist = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < samples.length; i += 1) {
    const prevS = samples[(i + samples.length - 1) % samples.length];
    const nextS = samples[(i + 1) % samples.length];
    const seg = Math.max(1, Math.hypot(nextS.x - samples[i].x, nextS.y - samples[i].y));
    samples[i].curve = Math.abs(wrapAngle(nextS.angle - prevS.angle)) / seg;
  }

  function poseAt(distance) {
    const d = ((distance % length) + length) % length;
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].dist <= d) lo = mid;
      else hi = mid - 1;
    }
    const a = samples[lo];
    const b = samples[(lo + 1) % samples.length];
    const segLen = (b.dist > a.dist ? b.dist : length) - a.dist || 1;
    const t = Math.min(1, Math.max(0, (d - a.dist) / segLen));
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: a.angle + wrapAngle(b.angle - a.angle) * t,
      index: lo,
    };
  }

  function nearest(x, y, hintIndex) {
    const n = samples.length;
    const hint = hintIndex == null ? 0 : hintIndex;
    let best = hint;
    let bestD = Infinity;
    for (let k = -50; k <= 50; k += 1) {
      const i = ((hint + k) % n + n) % n;
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (hintIndex == null || bestD > 120 * 120) {
      for (let i = 0; i < n; i += 1) {
        const dx = samples[i].x - x;
        const dy = samples[i].y - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    return { index: best, dist: samples[best].dist, gap: Math.sqrt(bestD) };
  }

  function maxCurveAhead(distance, lookahead) {
    const start = poseAt(distance).index;
    const steps = Math.ceil(lookahead / TRACK.sampleStep);
    let m = 0;
    for (let k = 0; k <= steps; k += 1) {
      m = Math.max(m, samples[(start + k) % samples.length].curve);
    }
    return m;
  }

  return {
    samples,
    length,
    halfWidth: TRACK.halfWidth,
    checkpoints: TRACK.checkpoints.map((f) => f * length),
    startPose: poseAt(0),
    poseAt,
    nearest,
    maxCurveAhead,
  };
}
