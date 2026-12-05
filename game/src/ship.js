// The survey ship: Newtonian thrust with a little drag, boost, braking, fuel and hull.
// It knows nothing about planets or the log; the world feeds it thrust input and calls step().
import { SHIP, WORLD } from './config.js';

export function createShip() {
  const ship = {
    x: WORLD.sunX + 260,
    y: WORLD.sunY + 40,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    boosting: false,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    hitCooldown: 0,
    docked: false,
    outOfFuel: false,
  };

  function reset() {
    ship.x = WORLD.sunX + 260;
    ship.y = WORLD.sunY + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.hitCooldown = 0;
    ship.docked = false;
    ship.outOfFuel = false;
  }

  /**
   * One fixed step. `tx, ty` is the thrust direction (unit-ish, 0 when no keys held),
   * `boost` and `brake` are held keys. `staging` (screenshot mode) skips fuel drain so a
   * staged scene never strands the ship mid-flight.
   */
  function step(dt, tx, ty, boost, brake, staging) {
    const hasFuel = ship.fuel > 0;
    const power = hasFuel ? 1 : 0.3; // emergency solar cells: weak thrust, no fuel cost
    const thrusting = (tx !== 0 || ty !== 0) && (hasFuel || true);
    ship.thrusting = thrusting;
    ship.boosting = Boolean(boost) && hasFuel;
    if (thrusting) {
      const len = Math.hypot(tx, ty) || 1;
      const accel = SHIP.accel * power * (ship.boosting ? SHIP.boostMul : 1);
      ship.vx += (tx / len) * accel * dt;
      ship.vy += (ty / len) * accel * dt;
      if (!staging) {
        ship.fuel -= (ship.boosting ? SHIP.boostDrain : SHIP.thrustDrain) * dt;
        if (ship.fuel <= 0) {
          ship.fuel = 0;
          ship.outOfFuel = true;
        }
      }
    }
    if (!hasFuel && !staging) {
      // Solar trickle: a dead tank slowly comes back, so the run is never soft-locked.
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.solarTrickle * dt);
      if (ship.fuel > 4) ship.outOfFuel = false;
    }
    const damp = Math.exp(-(SHIP.drag + (brake ? SHIP.brake : 0)) * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Soft world edge: bounce back in instead of leaving the system.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
    // Face the way the ship is moving; hold the last heading while drifting slowly.
    if (speed > 24) {
      const target = Math.atan2(ship.vy, ship.vx);
      let diff = target - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += diff * Math.min(1, dt * 8);
    }
    if (ship.hitCooldown > 0) ship.hitCooldown -= dt;
    return speed;
  }

  return { ship, reset, step };
}
