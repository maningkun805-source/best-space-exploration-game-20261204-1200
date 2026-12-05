// The game's rules and state, with no drawing and no browser in it: the ship, the star
// system, scanning, ore, asteroid hits, docking, the mission clock, score and win/lose.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens or sound.
import { SCORE, SHIP, WORLD } from './config.js';
import { createLog } from './log.js';
import { createShip } from './ship.js';
import { createSystem } from './system.js';

export const EVENT_SCAN_DONE = 1;
export const EVENT_ORE = 2;
export const EVENT_HIT = 4;
export const EVENT_DOCK = 8;
export const EVENT_WIN = 16;
export const EVENT_LOSE = 32;
export const EVENT_SIGNAL = 64;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const system = createSystem(random);
  const shipApi = createShip();
  const ship = shipApi.ship;
  const log = createLog();
  const particles = [];
  const state = {
    system,
    ship,
    log,
    particles,
    data: 0,
    clock: 0,
    charted: 0,
    sites: system.planets.length,
    won: false,
    lost: false,
    scanning: null, // the planet currently being scanned
    waypoint: null, // {x, y} set by a mouse click
    signalShown: false,
    dockAnnounced: false,
    scanTick: 0,
  };

  function reset() {
    for (const planet of system.planets) {
      planet.charted = false;
      planet.scanProgress = 0;
      planet.revealed = planet.id === 'meridian' ? false : planet.revealed;
    }
    for (const shard of system.ore) shard.taken = false;
    shipApi.reset();
    log.entries.length = 0;
    particles.length = 0;
    state.data = 0;
    state.clock = 0;
    state.charted = 0;
    state.won = false;
    state.lost = false;
    state.scanning = null;
    state.waypoint = null;
    state.signalShown = false;
    state.dockAnnounced = false;
    state.scanTick = 0;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.5, max: 1.1, color, size: 2 + Math.random() * 3 });
    }
  }

  function chartPlanet(planet) {
    planet.charted = true;
    planet.scanProgress = 0;
    state.charted += 1;
    state.data += planet.data;
    state.scanning = null;
    log.add(state.clock, `Charted ${planet.name} — ${planet.blurb} (+${planet.data} data)`);
    burst(planet.x, planet.y, '#7cf2c7', 26, 120);
    if (state.charted === 3 && !state.signalShown) {
      state.signalShown = true;
      const derelict = system.planets.find((p) => p.id === 'meridian');
      derelict.revealed = true;
      log.add(state.clock, 'Faint signal detected — something artificial, far spinward. Follow the gold marker.');
      return EVENT_SIGNAL;
    }
    return 0;
  }

  /**
   * One fixed step. `thrust` is {x, y}, `boost`/`brake` held keys, `scanHeld` the E key,
   * `staging` true while a screenshot scene is being staged (fuel drain off, no lose).
   */
  function step(dt, thrust, boost, brake, scanHeld, staging) {
    let events = 0;
    if (state.won || state.lost) return events;
    state.clock += dt;
    system.update(dt);

    shipApi.step(dt, thrust.x, thrust.y, boost, brake, staging);
    if (ship.thrusting) {
      const back = ship.angle + Math.PI;
      particles.push({
        x: ship.x + Math.cos(back) * 16, y: ship.y + Math.sin(back) * 16,
        vx: Math.cos(back) * 90 + (Math.random() - 0.5) * 30,
        vy: Math.sin(back) * 90 + (Math.random() - 0.5) * 30,
        life: 0.35, max: 0.35, color: ship.boosting ? '#ffb347' : '#7cc7ff', size: 2.5 + Math.random() * 2,
      });
    }

    // Docking at Haven Station: refuel and repair, and say so once per docking.
    const station = system.station;
    const stationDist = distance(ship.x, ship.y, station.x, station.y);
    const wasDocked = ship.docked;
    ship.docked = stationDist < SHIP.dockRange;
    if (ship.docked) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.refuelRate * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + SHIP.repairRate * dt);
      if (ship.fuel > 4) ship.outOfFuel = false;
      if (!wasDocked) {
        events |= EVENT_DOCK;
        if (!state.dockAnnounced) {
          log.add(state.clock, 'Docked at Haven Station — tanks refuelling, hull patching.');
          state.dockAnnounced = true;
        }
      }
    } else if (wasDocked) {
      state.dockAnnounced = false;
    }

    // Scanning: hold near an uncharted, revealed planet (or hold E) to chart it.
    let target = null;
    let best = Infinity;
    for (const planet of system.planets) {
      if (planet.charted || (planet.hidden && !planet.revealed)) continue;
      const d = distance(ship.x, ship.y, planet.x, planet.y) - planet.radius;
      if (d < SHIP.scanRange && d < best) { best = d; target = planet; }
    }
    if (target && (scanHeld || state.scanning === target)) {
      state.scanning = target;
      target.scanProgress += dt / SHIP.scanTime;
      state.scanTick += dt;
      if (state.scanTick > 0.4) {
        state.scanTick = 0;
        burst(target.x, target.y, '#7cf2c7', 3, 40);
      }
      if (target.scanProgress >= 1) {
        events |= EVENT_SCAN_DONE | chartPlanet(target);
        if (state.charted === state.sites) {
          state.won = true;
          state.data += Math.round(ship.fuel) * SCORE.fuelBonus;
          log.add(state.clock, `Survey complete — all ${state.sites} sites charted. Fuel bonus +${Math.round(ship.fuel) * SCORE.fuelBonus} data.`);
          events |= EVENT_WIN;
        }
      }
    } else {
      state.scanning = null;
    }

    // Ore shards in the Theros belt.
    for (const shard of system.ore) {
      if (shard.taken) continue;
      if (distance(ship.x, ship.y, shard.x, shard.y) < ship.radius + shard.radius + 6) {
        shard.taken = true;
        state.data += SCORE.oreData;
        events |= EVENT_ORE;
        log.add(state.clock, `Recovered Theros ore shard (+${SCORE.oreData} data)`);
        burst(shard.x, shard.y, '#ffd166', 12, 90);
      }
    }

    // Asteroid hits: bounce off, lose hull, brief invulnerability.
    if (ship.hitCooldown <= 0) {
      for (const rock of system.rocks) {
        const d = distance(ship.x, ship.y, rock.x, rock.y);
        if (d < ship.radius + rock.radius) {
          const nx = (ship.x - rock.x) / (d || 1);
          const ny = (ship.y - rock.y) / (d || 1);
          const into = ship.vx * nx + ship.vy * ny;
          if (into < 0) {
            ship.vx -= 1.8 * into * nx;
            ship.vy -= 1.8 * into * ny;
          }
          ship.x = rock.x + nx * (ship.radius + rock.radius + 1);
          ship.y = rock.y + ny * (ship.radius + rock.radius + 1);
          ship.hull -= SHIP.hitDamage;
          ship.hitCooldown = SHIP.hitCooldown;
          events |= EVENT_HIT;
          log.add(state.clock, `Hull strike in the Theros belt — integrity ${Math.max(0, Math.round(ship.hull))}%`);
          burst(ship.x, ship.y, '#ff8c42', 18, 160);
          if (ship.hull <= 0 && !staging) {
            ship.hull = 0;
            state.lost = true;
            events |= EVENT_LOSE;
            log.add(state.clock, 'SS Lumen lost. The survey ends here.');
          }
          break;
        }
      }
    }

    // Particles age.
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Waypoint reached: clear it quietly.
    if (state.waypoint && distance(ship.x, ship.y, state.waypoint.x, state.waypoint.y) < 30) {
      state.waypoint = null;
    }
    return events;
  }

  reset();
  return { state, reset, step, chartPlanet };
}
