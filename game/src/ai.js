// The three rival cars: they run on the centerline with their own lateral offset, brake for
// corners from the curvature ahead, and rubber-band gently so the field stays close.
import { RIVAL, TOTAL_LAPS } from './config.js';

export function createRivals(track, random) {
  const rivals = [];
  for (let i = 0; i < RIVAL.count; i += 1) {
    const gridDistance = -28 - i * 34;
    const lateral = i % 2 === 0 ? -16 : 16;
    const pose = track.poseAt(gridDistance);
    const nx = -Math.sin(pose.angle);
    const ny = Math.cos(pose.angle);
    rivals.push({
      x: pose.x + nx * lateral,
      y: pose.y + ny * lateral,
      angle: pose.angle,
      speed: 0,
      slip: 0,
      offTrack: false,
      scraping: false,
      progress: gridDistance,
      lateral,
      pace: 0.94 + random() * 0.09,
      lap: 1,
      bestLapTime: null,
      lastLapTime: null,
      lapStart: 0,
      finished: false,
      finishTime: null,
      wobble: random() * Math.PI * 2,
    });
  }
  return rivals;
}

export function stepRivals(rivals, dt, track, playerProgress, raceTime) {
  for (const r of rivals) {
    if (r.finished) {
      r.speed *= Math.exp(-2 * dt);
      r.progress += r.speed * dt;
    } else {
      const curve = track.maxCurveAhead(r.progress, 150);
      const cornerSpeed = Math.sqrt(RIVAL.latAccel / Math.max(curve, 0.0004));
      let target = Math.min(RIVAL.maxSpeed * r.pace, cornerSpeed);
      const gap = playerProgress - r.progress;
      target *= 1 + Math.max(-RIVAL.rubberBand, Math.min(RIVAL.rubberBand, gap / 2400));
      const accel = target > r.speed ? 230 : 480;
      r.speed += Math.sign(target - r.speed) * Math.min(Math.abs(target - r.speed), accel * dt);
      r.progress += r.speed * dt;
      const lapNow = Math.floor(r.progress / track.length) + 1;
      if (lapNow > r.lap) {
        const lapTime = raceTime - r.lapStart;
        r.lastLapTime = lapTime;
        if (r.bestLapTime == null || lapTime < r.bestLapTime) r.bestLapTime = lapTime;
        r.lapStart = raceTime;
        r.lap = lapNow;
        if (r.lap > TOTAL_LAPS) {
          r.finished = true;
          r.finishTime = raceTime;
          r.lap = TOTAL_LAPS;
        }
      }
    }
    r.wobble += dt * 0.7;
    const pose = track.poseAt(r.progress);
    const nx = -Math.sin(pose.angle);
    const ny = Math.cos(pose.angle);
    const lat = r.lateral + Math.sin(r.wobble) * 5;
    r.x = pose.x + nx * lat;
    r.y = pose.y + ny * lat;
    r.angle = pose.angle;
  }
}
