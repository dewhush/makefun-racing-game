// The screenshot scenes behind ?shot=start|play|end. Each plays the real rules forward with
// an autopilot (steer to a lookahead point on the centerline, brake for curvature), so the
// frame is what a real race looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { headingError } from './car.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_PLAY } from './render.js';

const PLAY_SECONDS = 17;
const END_LIMIT_SECONDS = 300;

function autopilotControls(world) {
  const { track, player } = world.state;
  const lookahead = 55 + player.speed * 0.3;
  const target = track.poseAt(player.progress + lookahead);
  const want = Math.atan2(target.y - player.y, target.x - player.x);
  const err = headingError(player, want);
  const steer = Math.max(-1, Math.min(1, err * 2.6));
  const curve = track.maxCurveAhead(player.progress, 190);
  const cornerSpeed = Math.sqrt(5000 / Math.max(curve, 0.0004));
  const throttle = player.speed > cornerSpeed + 12 ? -0.8 : 1;
  return { throttle, steer, handbrake: Math.abs(err) > 0.85 && player.speed > 240 };
}

function runRace(world, seconds, stopAtFinish) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilotControls(world));
    if (stopAtFinish && world.state.finished && world.state.rivals.every((r) => r.finished)) break;
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runRace(world, PLAY_SECONDS, false);
    return { screen: SCREEN_PLAY, best: null };
  }
  if (name === 'end') {
    runRace(world, END_LIMIT_SECONDS, true);
    return { screen: SCREEN_FINISH, best: world.state.player.finishTime };
  }
  // start: cars on the grid, two countdown lights lit.
  world.state.countdown = 1.6;
  return { screen: SCREEN_COUNTDOWN, best: null };
}
