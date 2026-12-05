// The screenshot scenes behind ?shot=launch|explore|scan|triumph. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (thrust toward the nearest
// uncharted site, brake on arrival, hold the scan), so the frame is what a real game looks
// like and the same seed always gives the same frame. Staging skips fuel drain, so the
// autopilot is never stranded mid-scene; everything else runs as in play.
import { SHIP, STEP } from './config.js';
import { EVENT_LOSE, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const LAUNCH_SECONDS = 6;
const EXPLORE_SECONDS = 150;
const SCAN_SECONDS = 900;
const TRIUMPH_LIMIT_SECONDS = 1200;

/** Steer toward (tx, ty): thrust along the velocity error, braking as the target nears. */
function autopilotThrust(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.min(240, 60 + dist * 0.55);
  const dvx = (dx / (dist || 1)) * want - ship.vx;
  const dvy = (dy / (dist || 1)) * want - ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 12) return { x: 0, y: 0, boost: false, brake: dist < 60 };
  return { x: dvx / mag, y: dvy / mag, boost: dist > 700, brake: false };
}

function nearestTarget(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.system.planets) {
    if (planet.charted || (planet.hidden && !planet.revealed)) continue;
    const d = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y);
    if (d < bestDist) { bestDist = d; best = planet; }
  }
  return best;
}

function inScanRange(state, planet) {
  return Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y) - planet.radius < SHIP.scanRange;
}

/** One autopilot step toward `target`; returns the events the step produced. */
function autopilotStep(world, target) {
  const state = world.state;
  const near = inScanRange(state, target);
  const thrust = near ? { x: 0, y: 0, boost: false, brake: true } : autopilotThrust(state, target.x, target.y);
  return world.step(STEP, thrust, thrust.boost, thrust.brake, near, true);
}

/** Fly the real rules until `chartedCount` sites are charted, or `seconds` run out. */
function runAutopilot(world, seconds, chartedCount) {
  const state = world.state;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const target = nearestTarget(state);
    if (!target) break;
    const events = autopilotStep(world, target);
    if (events & EVENT_WIN) break;
    if (events & EVENT_LOSE) break;
    if (chartedCount !== undefined && state.charted >= chartedCount) break;
  }
  return state;
}

/** Fly to one named planet, hold off from its centre so it sits well in frame, and hold its
 * scan until `progress` (0..1), or time runs out. */
function flyAndScan(world, planetId, progress, seconds) {
  const state = world.state;
  const planet = state.system.planets.find((p) => p.id === planetId);
  if (!planet || planet.charted) return state;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const near = inScanRange(state, planet);
    // Aim for a standoff point up-left of the planet: the planet lands in frame, not under the ship.
    const thrust = near
      ? { x: 0, y: 0, boost: false, brake: true }
      : autopilotThrust(state, planet.x - 260, planet.y - 60);
    world.step(STEP, thrust, thrust.boost, thrust.brake, near, true);
    if (planet.scanProgress >= progress) break;
    if (planet.charted) break;
  }
  return state;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'launch') {
    for (let i = 0; i < LAUNCH_SECONDS / STEP; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, false, false, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'explore') {
    // Chart one world, then catch the next one mid-scan: ship, scan ring, log, HUD.
    runAutopilot(world, EXPLORE_SECONDS, 1);
    const state = world.state;
    const target = nearestTarget(state);
    if (target) {
      const steps = Math.floor(120 / STEP);
      for (let i = 0; i < steps; i += 1) {
        autopilotStep(world, target);
        if (state.scanning && state.scanning.scanProgress > 0.45) break;
        if (target.charted) break;
      }
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'scan') {
    // Chart two worlds first, then fly out to volcanic Pyralis and hold its scan halfway.
    runAutopilot(world, SCAN_SECONDS, 2);
    flyAndScan(world, 'pyralis', 0.55, 600);
    return { screen: SCREEN_PLAY, best: 240 };
  }
  if (name === 'triumph') {
    runAutopilot(world, TRIUMPH_LIMIT_SECONDS);
    const state = world.state;
    return { screen: state.won ? SCREEN_OVER : SCREEN_PLAY, best: state.data };
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
