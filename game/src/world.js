// The race: countdown, the player's car against three rivals, positions by progress,
// and the finish when the player completes the last lap.
import { COUNTDOWN_SECONDS, TOTAL_LAPS } from './config.js';
import { createTrack } from './track.js';
import { createCar, stepCar } from './car.js';
import { createRivals, stepRivals } from './ai.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_GO = 4;

export function createWorld(random) {
  const track = createTrack();
  const state = {
    track,
    player: null,
    rivals: [],
    time: 0,
    countdown: COUNTDOWN_SECONDS,
    racing: false,
    finished: false,
    position: 4,
    skidMarks: [],
    smoke: [],
  };

  function reset() {
    state.player = createCar(track, -130, 0);
    state.rivals = createRivals(track, random);
    state.time = 0;
    state.countdown = COUNTDOWN_SECONDS;
    state.racing = false;
    state.finished = false;
    state.position = 4;
    state.skidMarks.length = 0;
    state.smoke.length = 0;
  }

  function rankOf(car, list) {
    let rank = 1;
    for (const other of list) {
      if (other === car) continue;
      if (other.finished && car.finished) { if (other.finishTime < car.finishTime) rank += 1; }
      else if (other.finished) rank += 1;
      else if (!car.finished && other.progress > car.progress) rank += 1;
    }
    return rank;
  }

  function step(dt, controls) {
    let events = 0;
    if (!state.racing && !state.finished) {
      state.countdown -= dt;
      if (state.countdown <= 0) {
        state.countdown = 0;
        state.racing = true;
        state.player.lapStart = 0;
        for (const r of state.rivals) r.lapStart = 0;
        events |= EVENT_GO;
      }
      return events;
    }
    if (state.finished) {
      // Rivals keep racing so the results table gets real finish times.
      state.time += dt;
      stepRivals(state.rivals, dt, track, state.player.progress, state.time);
      return events;
    }
    state.time += dt;
    const lapped = stepCar(state.player, controls, dt, track, state.time);
    if (lapped) events |= EVENT_LAP;
    stepRivals(state.rivals, dt, track, state.player.progress, state.time);
    state.position = rankOf(state.player, [state.player, ...state.rivals]);

    // Skid marks and drift smoke, kept short and fading.
    const p = state.player;
    if (p.slip > 55 && p.speed > 60) {
      state.skidMarks.push({ x: p.x, y: p.y, angle: p.angle, life: 1 });
      if (state.skidMarks.length > 220) state.skidMarks.shift();
      if (state.smoke.length < 60) state.smoke.push({ x: p.x, y: p.y, r: 5, life: 1 });
    }
    for (const s of state.skidMarks) s.life -= dt * 0.25;
    state.skidMarks = state.skidMarks.filter((s) => s.life > 0);
    for (const s of state.smoke) { s.life -= dt * 1.4; s.r += dt * 16; }
    state.smoke = state.smoke.filter((s) => s.life > 0);

    if (p.finished) {
      state.finished = true;
      state.racing = false;
      events |= EVENT_FINISH;
    }
    return events;
  }

  function results() {
    const rows = [
      { name: 'YOU', car: state.player, isPlayer: true },
      ...state.rivals.map((car, i) => ({ name: `RIVAL ${i + 1}`, car, isPlayer: false })),
    ];
    rows.sort((a, b) => {
      if (a.car.finished && b.car.finished) return a.car.finishTime - b.car.finishTime;
      if (a.car.finished) return -1;
      if (b.car.finished) return 1;
      return b.car.progress - a.car.progress;
    });
    return rows;
  }

  reset();
  return { state, reset, step, results, totalLaps: TOTAL_LAPS };
}
