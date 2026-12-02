// One car's physics: velocity-vector driving with grip (handbrake lowers grip, so the car
// drifts), off-track drag on the grass, edge scrapes, and lap counting that only counts a
// lap after every checkpoint was passed in order.
import { CAR, TOTAL_LAPS } from './config.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createCar(track, gridDistance, lateralOffset) {
  const pose = track.poseAt(gridDistance);
  const nx = -Math.sin(pose.angle);
  const ny = Math.cos(pose.angle);
  const near = track.nearest(pose.x + nx * lateralOffset, pose.y + ny * lateralOffset, pose.index);
  return {
    x: pose.x + nx * lateralOffset,
    y: pose.y + ny * lateralOffset,
    angle: pose.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    slip: 0,
    offTrack: false,
    scraping: false,
    sampleIndex: near.index,
    lapDistance: near.dist,
    progress: gridDistance,
    lap: 1,
    nextCheckpoint: 0,
    lapStart: 0,
    lastLapTime: null,
    bestLapTime: null,
    finished: false,
    finishTime: null,
  };
}

/** Advance the car one step. Returns true on the step a lap is completed. */
export function stepCar(car, controls, dt, track, raceTime) {
  if (car.finished) {
    car.vx *= 1 - 2 * dt;
    car.vy *= 1 - 2 * dt;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    car.speed = Math.hypot(car.vx, car.vy);
    return false;
  }
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let fwd = car.vx * fx + car.vy * fy;
  let lat = -car.vx * fy + car.vy * fx;

  const steerAuthority = Math.min(1, Math.abs(fwd) / 90) * (fwd < 0 ? -1 : 1);
  car.angle += controls.steer * CAR.steerRate * steerAuthority * dt;
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);

  if (controls.throttle > 0) fwd += CAR.engine * controls.throttle * dt;
  else if (controls.throttle < 0) {
    if (fwd > 8) fwd -= CAR.brake * dt;
    else fwd = Math.max(-CAR.reverseMax, fwd + CAR.engine * 0.55 * controls.throttle * dt);
  }
  const grip = controls.handbrake ? CAR.driftGrip : CAR.grip;
  lat *= Math.exp(-grip * dt);
  if (controls.handbrake) fwd *= Math.exp(-0.7 * dt);

  const nearBefore = track.nearest(car.x, car.y, car.sampleIndex);
  car.offTrack = nearBefore.gap > track.halfWidth;
  const drag = car.offTrack ? CAR.offTrackDrag : CAR.drag;
  fwd *= Math.exp(-drag * dt * 0.35);
  const cap = car.offTrack ? CAR.offTrackMax : CAR.maxSpeed;
  if (fwd > cap) fwd = cap + (fwd - cap) * Math.exp(-3 * dt);

  car.vx = nfx * fwd - nfy * lat;
  car.vy = nfy * fwd + nfx * lat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  car.slip = Math.abs(lat);

  const near = track.nearest(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  let delta = near.dist - car.lapDistance;
  if (delta < -track.length / 2) delta += track.length;
  if (delta > track.length / 2) delta -= track.length;
  car.progress += delta;
  car.lapDistance = near.dist;

  // Grass scrape: far off the ribbon the car is pushed back toward it and loses speed.
  car.scraping = false;
  if (near.gap > track.halfWidth + 26) {
    const s = track.samples[near.index];
    const pull = Math.min(1, (near.gap - track.halfWidth - 26) / 40);
    car.x += (s.x - car.x) * pull * 0.35;
    car.y += (s.y - car.y) * pull * 0.35;
    car.vx *= 1 - CAR.scrapeLoss * dt * 4;
    car.vy *= 1 - CAR.scrapeLoss * dt * 4;
    car.scraping = true;
  }

  // Checkpoints in order, then the line.
  const cps = track.checkpoints;
  if (car.nextCheckpoint < cps.length && near.dist >= cps[car.nextCheckpoint] && delta > 0) {
    car.nextCheckpoint += 1;
  }
  let lapped = false;
  if (car.nextCheckpoint >= cps.length && delta < 0 && near.dist < track.length * 0.2 && car.progress > track.length * 0.5) {
    // Crossed the line backwards after checkpoints: not a lap.
  } else if (car.nextCheckpoint >= cps.length && car.lapDistance < track.length * 0.15 && car.progress >= car.lap * track.length - track.length * 0.15) {
    const lapTime = raceTime - car.lapStart;
    car.lastLapTime = lapTime;
    if (car.bestLapTime == null || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
    car.lapStart = raceTime;
    car.nextCheckpoint = 0;
    lapped = true;
    if (car.lap >= TOTAL_LAPS) {
      car.finished = true;
      car.finishTime = raceTime;
    } else {
      car.lap += 1;
    }
  }
  return lapped;
}

export function carSpeedKmh(car) {
  return Math.round(car.speed * 0.36);
}

export function headingError(car, targetAngle) {
  return wrapAngle(targetAngle - car.angle);
}
