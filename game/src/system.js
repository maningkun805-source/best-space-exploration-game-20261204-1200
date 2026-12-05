// The star system: planets on slow orbits around the sun, the Theros asteroid belt with
// its ore shards, Haven Station, and the hidden derelict. All positions come from the seeded
// random source, so the same seed builds the same system. update() moves the orbits.
import { BELT, PLANET_DEFS, STATION, WORLD } from './config.js';
import { range } from './random.js';

const TWO_PI = Math.PI * 2;

function planetFeatures(random, kind, radius) {
  const features = [];
  if (kind === 'ocean') {
    for (let i = 0; i < 5; i += 1) {
      features.push({ type: 'cloud', a: random() * TWO_PI, r: radius * range(random, 0.25, 0.75), size: radius * range(random, 0.18, 0.3) });
    }
    for (let i = 0; i < 4; i += 1) {
      features.push({ type: 'sea', a: random() * TWO_PI, r: radius * range(random, 0.2, 0.8), size: radius * range(random, 0.1, 0.2) });
    }
  } else if (kind === 'desert') {
    for (let i = 0; i < 6; i += 1) {
      features.push({ type: 'dune', a: random() * TWO_PI, r: radius * range(random, 0.2, 0.8), size: radius * range(random, 0.25, 0.45) });
    }
  } else if (kind === 'ice') {
    for (let i = 0; i < 5; i += 1) {
      features.push({ type: 'crack', a: random() * TWO_PI, r: radius * range(random, 0.3, 0.8), size: radius * range(random, 0.3, 0.55) });
    }
  } else if (kind === 'volcanic') {
    for (let i = 0; i < 6; i += 1) {
      features.push({ type: 'lava', a: random() * TWO_PI, r: radius * range(random, 0.15, 0.75), size: radius * range(random, 0.12, 0.3) });
    }
  } else if (kind === 'derelict') {
    features.push({ type: 'hull', a: 0, r: 0, size: radius });
  }
  return features;
}

export function createSystem(random) {
  const planets = PLANET_DEFS.map((def) => {
    const planet = {
      ...def,
      angle: random() * TWO_PI,
      angularSpeed: def.period === 0 ? 0 : TWO_PI / def.period,
      x: 0,
      y: 0,
      charted: false,
      scanProgress: 0,
      spin: random() * TWO_PI,
      features: planetFeatures(random, def.kind, def.radius),
    };
    if (def.id === 'meridian') {
      // The derelict does not orbit: it waits, far out, until its signal is found.
      planet.x = WORLD.width - 320;
      planet.y = 380;
      planet.revealed = false;
    }
    return planet;
  });

  const station = {
    name: STATION.name,
    orbit: STATION.orbit,
    angle: random() * TWO_PI,
    angularSpeed: TWO_PI / 150,
    x: 0,
    y: 0,
  };

  const rocks = [];
  for (let i = 0; i < BELT.rocks; i += 1) {
    const angle = random() * TWO_PI;
    const orbit = BELT.orbit + range(random, -BELT.width / 2, BELT.width / 2);
    rocks.push({
      angle,
      orbit,
      angularSpeed: TWO_PI / range(random, 150, 240),
      x: 0,
      y: 0,
      radius: range(random, 10, 26),
      spin: random() * TWO_PI,
      spinSpeed: range(random, -0.4, 0.4),
      points: Array.from({ length: 7 }, (_, k) => {
        const a = (k / 7) * TWO_PI;
        return { a, r: range(random, 0.72, 1) };
      }),
    });
  }

  const ore = [];
  for (let i = 0; i < BELT.ore; i += 1) {
    const angle = random() * TWO_PI;
    const orbit = BELT.orbit + range(random, -BELT.width / 2, BELT.width / 2);
    ore.push({
      angle,
      orbit,
      angularSpeed: TWO_PI / range(random, 150, 240),
      x: 0,
      y: 0,
      radius: 9,
      taken: false,
      pulse: random() * TWO_PI,
    });
  }

  // Stars in three parallax layers, fixed in world space.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [260, 150, 70][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        layer,
        size: range(random, 0.6, 1.4 + layer * 0.7),
        twinkle: random() * TWO_PI,
        warm: random() < 0.22,
      });
    }
  }

  // Soft nebula clouds, placed once and drawn with parallax.
  const nebulae = [];
  const nebulaColors = ['rgba(88, 60, 160, 0.10)', 'rgba(30, 110, 130, 0.10)', 'rgba(160, 60, 90, 0.08)'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      radius: range(random, 260, 520),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  function place(body) {
    body.x = WORLD.sunX + Math.cos(body.angle) * body.orbit;
    body.y = WORLD.sunY + Math.sin(body.angle) * body.orbit;
  }

  function update(dt) {
    for (const planet of planets) {
      if (planet.period === 0) continue;
      planet.angle += planet.angularSpeed * dt;
      planet.spin += dt * 0.05;
      place(planet);
    }
    station.angle += station.angularSpeed * dt;
    place(station);
    for (const rock of rocks) {
      rock.angle += rock.angularSpeed * dt;
      rock.spin += rock.spinSpeed * dt;
      place(rock);
    }
    for (const shard of ore) {
      shard.angle += shard.angularSpeed * dt;
      shard.pulse += dt * 2;
      place(shard);
    }
  }

  update(0);
  return { planets, station, rocks, ore, stars, nebulae, update };
}
