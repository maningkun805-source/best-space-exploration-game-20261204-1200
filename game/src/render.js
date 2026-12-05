// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 view
// is scaled to fit the window and centred; the camera follows the ship across the star
// system. Everything is drawn procedurally on canvas — starfield, nebulae, sun, planets with
// their own surface features, the ship, particles, HUD, discovery log and minimap.
import { SHIP, VIEW, WORLD } from './config.js';
import { PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TWO_PI = Math.PI * 2;
const LOG_WIDTH = 300;
const MINIMAP = { width: 208, height: 150 };

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `600 ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, color, bg) {
    context.fillStyle = bg;
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
  }

  function worldToView(wx, wy) {
    return { x: wx - camera.x, y: wy - camera.y };
  }

  function updateCamera(state, screen) {
    const ship = state.ship;
    const tx = clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
    const ty = clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
    if (screen === SCREEN_TITLE) {
      // Slow drift across the system behind the title.
      camera.x = (WORLD.width - VIEW.width) * (0.5 + 0.5 * Math.sin(state.clock * 0.02));
      camera.y = (WORLD.height - VIEW.height) * 0.5;
      return;
    }
    camera.x += (tx - camera.x) * 0.12;
    camera.y += (ty - camera.y) * 0.12;
  }

  function drawBackground(state) {
    const g = context.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#050914');
    g.addColorStop(0.6, '#04060f');
    g.addColorStop(1, '#0a0616');
    context.fillStyle = g;
    context.fillRect(0, 0, VIEW.width, VIEW.height);

    // Nebulae, parallax 0.25.
    for (const neb of state.system.nebulae) {
      const p = worldToView(neb.x * 0.25 + camera.x * 0.75, neb.y * 0.25 + camera.y * 0.75);
      const rg = context.createRadialGradient(p.x, p.y, 0, p.x, p.y, neb.radius);
      rg.addColorStop(0, neb.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = rg;
      context.beginPath();
      context.arc(p.x, p.y, neb.radius, 0, TWO_PI);
      context.fill();
    }

    // Stars in three parallax layers.
    for (const star of state.system.stars) {
      const depth = [0.3, 0.55, 0.85][star.layer];
      const p = worldToView(star.x * depth + camera.x * (1 - depth), star.y * depth + camera.y * (1 - depth));
      if (p.x < -4 || p.x > VIEW.width + 4 || p.y < -4 || p.y > VIEW.height + 4) continue;
      const tw = 0.65 + 0.35 * Math.sin(state.clock * 2 + star.twinkle);
      context.globalAlpha = tw;
      context.fillStyle = star.warm ? '#ffe9c4' : '#dfe9ff';
      context.fillRect(p.x, p.y, star.size, star.size);
    }
    context.globalAlpha = 1;

    // Orbit paths.
    context.strokeStyle = 'rgba(140, 170, 220, 0.10)';
    context.lineWidth = 1;
    for (const planet of state.system.planets) {
      if (planet.period === 0) continue;
      const c = worldToView(WORLD.sunX, WORLD.sunY);
      context.beginPath();
      context.arc(c.x, c.y, planet.orbit, 0, TWO_PI);
      context.stroke();
    }
    // The Theros belt, as a faint band.
    const sun = worldToView(WORLD.sunX, WORLD.sunY);
    context.strokeStyle = 'rgba(200, 180, 130, 0.13)';
    context.lineWidth = 26;
    context.beginPath();
    context.arc(sun.x, sun.y, 645, 0, TWO_PI);
    context.stroke();
    context.lineWidth = 1;
  }

  function drawSun() {
    const c = worldToView(WORLD.sunX, WORLD.sunY);
    const glow = context.createRadialGradient(c.x, c.y, 0, c.x, c.y, 190);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
    glow.addColorStop(0.35, 'rgba(255, 170, 60, 0.16)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(c.x, c.y, 190, 0, TWO_PI);
    context.fill();
    const body = context.createRadialGradient(c.x - 14, c.y - 14, 4, c.x, c.y, 64);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.5, '#ffd166');
    body.addColorStop(1, '#ff8c42');
    context.fillStyle = body;
    context.beginPath();
    context.arc(c.x, c.y, 64, 0, TWO_PI);
    context.fill();
  }

  const PLANET_COLORS = {
    ocean: { base: '#2f7fd0', deep: '#123a6b', light: '#7cc7e8', land: '#3fae7a', atmo: 'rgba(110, 190, 255, 0.5)' },
    desert: { base: '#d9a05b', deep: '#8a5a28', light: '#f2d49b', land: '#b97e3e', atmo: 'rgba(240, 200, 130, 0.4)' },
    ice: { base: '#cfe6f2', deep: '#7fa8c4', light: '#ffffff', land: '#a8d0e6', atmo: 'rgba(200, 230, 255, 0.5)' },
    volcanic: { base: '#4a2c22', deep: '#1c0f0b', light: '#ff7a3c', land: '#ff5d2e', atmo: 'rgba(255, 110, 60, 0.35)' },
    derelict: { base: '#5a6274', deep: '#2c3242', light: '#9aa5bb', land: '#3a4152', atmo: 'rgba(150, 170, 200, 0.3)' },
  };

  function drawPlanetFeatures(planet, colors) {
    const r = planet.radius;
    context.save();
    context.translate(planet.x, planet.y);
    context.rotate(planet.spin);
    for (const f of planet.features) {
      const fx = Math.cos(f.a) * f.r;
      const fy = Math.sin(f.a) * f.r;
      if (f.type === 'cloud') {
        context.fillStyle = 'rgba(255,255,255,0.55)';
        context.beginPath();
        context.ellipse(fx, fy, f.size, f.size * 0.45, f.a, 0, TWO_PI);
        context.fill();
      } else if (f.type === 'sea') {
        context.fillStyle = colors.deep;
        context.beginPath();
        context.arc(fx, fy, f.size, 0, TWO_PI);
        context.fill();
      } else if (f.type === 'dune') {
        context.strokeStyle = colors.land;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(fx, fy, f.size, f.a, f.a + Math.PI * 0.9);
        context.stroke();
      } else if (f.type === 'crack') {
        context.strokeStyle = 'rgba(90, 140, 180, 0.8)';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(fx - f.size / 2, fy);
        context.lineTo(fx + f.size / 2, fy + f.size * 0.2);
        context.stroke();
      } else if (f.type === 'lava') {
        context.strokeStyle = colors.land;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(fx - f.size / 2, fy);
        context.lineTo(fx, fy + f.size * 0.3);
        context.lineTo(fx + f.size / 2, fy - f.size * 0.2);
        context.stroke();
      } else if (f.type === 'hull') {
        context.fillStyle = colors.base;
        context.fillRect(-18, -5, 36, 10);
        context.fillStyle = colors.light;
        context.fillRect(10, -8, 12, 6);
      }
    }
    context.restore();
  }

  function drawPlanet(planet, state) {
    const p = worldToView(planet.x, planet.y);
    if (p.x < -planet.radius - 80 || p.x > VIEW.width + planet.radius + 80 || p.y < -planet.radius - 80 || p.y > VIEW.height + planet.radius + 80) return;
    const colors = PLANET_COLORS[planet.kind];
    // Atmosphere.
    const atmo = context.createRadialGradient(p.x, p.y, planet.radius * 0.85, p.x, p.y, planet.radius * 1.35);
    atmo.addColorStop(0, colors.atmo);
    atmo.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = atmo;
    context.beginPath();
    context.arc(p.x, p.y, planet.radius * 1.35, 0, TWO_PI);
    context.fill();
    // Rings for Kethra.
    if (planet.id === 'kethra') {
      context.strokeStyle = 'rgba(242, 212, 155, 0.5)';
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(p.x, p.y, planet.radius * 1.7, planet.radius * 0.45, -0.4, 0, TWO_PI);
      context.stroke();
    }
    // Body.
    const body = context.createRadialGradient(p.x - planet.radius * 0.35, p.y - planet.radius * 0.35, planet.radius * 0.1, p.x, p.y, planet.radius);
    body.addColorStop(0, colors.light);
    body.addColorStop(0.45, colors.base);
    body.addColorStop(1, colors.deep);
    context.fillStyle = body;
    context.beginPath();
    context.arc(p.x, p.y, planet.radius, 0, TWO_PI);
    context.fill();
    // Features need the planet's own centre: draw them in view space.
    const saved = { x: planet.x, y: planet.y };
    planet.x = p.x;
    planet.y = p.y;
    drawPlanetFeatures(planet, colors);
    planet.x = saved.x;
    planet.y = saved.y;

    // Name label, and a charted tick.
    context.textBaseline = 'alphabetic';
    text(planet.name, p.x, p.y - planet.radius - 14, 15, planet.charted ? PALETTE.scan : PALETTE.text, 'center');
    if (planet.charted) {
      text('✓ CHARTED', p.x, p.y - planet.radius - 30, 12, PALETTE.scan, 'center');
    } else if (planet.id === 'meridian' && planet.revealed) {
      const blink = 0.5 + 0.5 * Math.sin(state.clock * 4);
      context.globalAlpha = blink;
      text('◈ SIGNAL', p.x, p.y - planet.radius - 30, 12, PALETTE.accent, 'center');
      context.globalAlpha = 1;
    }
    // Scan ring.
    if (state.scanning === planet) {
      context.strokeStyle = PALETTE.scan;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, planet.radius + 18, -Math.PI / 2, -Math.PI / 2 + TWO_PI * planet.scanProgress);
      context.stroke();
      text(`SCANNING ${Math.round(planet.scanProgress * 100)}%`, p.x, p.y + planet.radius + 30, 14, PALETTE.scan, 'center');
    } else if (!planet.charted && !(planet.hidden && !planet.revealed)) {
      const d = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y) - planet.radius;
      if (d < SHIP.scanRange) {
        context.strokeStyle = 'rgba(124, 242, 199, 0.5)';
        context.setLineDash([6, 8]);
        context.lineWidth = 2;
        context.beginPath();
        context.arc(p.x, p.y, planet.radius + 18, 0, TWO_PI);
        context.stroke();
        context.setLineDash([]);
        text('IN SCAN RANGE — hold E', p.x, p.y + planet.radius + 30, 13, PALETTE.scan, 'center');
      }
    }
  }

  function drawStation(state) {
    const s = state.system.station;
    const p = worldToView(s.x, s.y);
    if (p.x < -90 || p.x > VIEW.width + 90 || p.y < -90 || p.y > VIEW.height + 90) return;
    context.strokeStyle = '#8fa8d8';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y, 30, 0, TWO_PI);
    context.stroke();
    context.fillStyle = '#c8d6f2';
    context.fillRect(p.x - 4, p.y - 4, 8, 8);
    context.fillRect(p.x - 34, p.y - 3, 14, 6);
    context.fillRect(p.x + 20, p.y - 3, 14, 6);
    context.fillStyle = '#ffd166';
    context.beginPath();
    context.arc(p.x, p.y - 34, 3, 0, TWO_PI);
    context.fill();
    text('Haven Station', p.x, p.y - 42, 14, PALETTE.text, 'center');
    text('DOCK TO REFUEL + REPAIR', p.x, p.y + 52, 11, PALETTE.muted, 'center');
    if (state.ship.docked) {
      text('⛽ REFUELLING…', p.x, p.y + 70, 13, PALETTE.fuel, 'center');
    }
  }

  function drawRocksAndOre(state) {
    for (const rock of state.system.rocks) {
      const p = worldToView(rock.x, rock.y);
      if (p.x < -40 || p.x > VIEW.width + 40 || p.y < -40 || p.y > VIEW.height + 40) continue;
      context.save();
      context.translate(p.x, p.y);
      context.rotate(rock.spin);
      context.fillStyle = '#6b5a49';
      context.beginPath();
      for (let i = 0; i < rock.points.length; i += 1) {
        const pt = rock.points[i];
        const px = Math.cos(pt.a) * pt.r * rock.radius;
        const py = Math.sin(pt.a) * pt.r * rock.radius;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.beginPath();
      context.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.35, 0, TWO_PI);
      context.fill();
      context.restore();
    }
    for (const shard of state.system.ore) {
      if (shard.taken) continue;
      const p = worldToView(shard.x, shard.y);
      if (p.x < -20 || p.x > VIEW.width + 20 || p.y < -20 || p.y > VIEW.height + 20) continue;
      const pulse = 0.6 + 0.4 * Math.sin(shard.pulse);
      context.globalAlpha = pulse;
      context.fillStyle = PALETTE.accent;
      context.save();
      context.translate(p.x, p.y);
      context.rotate(shard.pulse * 0.5);
      context.fillRect(-5, -5, 10, 10);
      context.restore();
      context.globalAlpha = 1;
    }
  }

  function drawWaypoint(state) {
    if (!state.waypoint) return;
    const p = worldToView(state.waypoint.x, state.waypoint.y);
    const ship = worldToView(state.ship.x, state.ship.y);
    context.strokeStyle = 'rgba(255, 209, 102, 0.5)';
    context.setLineDash([4, 6]);
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(ship.x, ship.y);
    context.lineTo(p.x, p.y);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = PALETTE.waypoint;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y, 10, 0, TWO_PI);
    context.stroke();
    context.beginPath();
    context.moveTo(p.x, p.y - 16);
    context.lineTo(p.x, p.y + 16);
    context.moveTo(p.x - 16, p.y);
    context.lineTo(p.x + 16, p.y);
    context.stroke();
    const dist = Math.round(Math.hypot(state.ship.x - state.waypoint.x, state.ship.y - state.waypoint.y));
    text(`${dist} km`, p.x + 18, p.y - 12, 12, PALETTE.waypoint, 'left');
  }

  function drawShip(state) {
    const ship = state.ship;
    const p = worldToView(ship.x, ship.y);
    context.save();
    context.translate(p.x, p.y);
    context.rotate(ship.angle);
    // Engine flame.
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const flame = context.createLinearGradient(-14, 0, -14 - flick, 0);
      flame.addColorStop(0, ship.boosting ? 'rgba(255, 179, 71, 0.95)' : 'rgba(124, 199, 255, 0.9)');
      flame.addColorStop(1, 'rgba(255, 120, 60, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-13, -6);
      context.lineTo(-14 - flick, 0);
      context.lineTo(-13, 6);
      context.closePath();
      context.fill();
    }
    // Hull: a sleek survey dart.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-8, -11);
    context.lineTo(-14, -4);
    context.lineTo(-14, 4);
    context.lineTo(-8, 11);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipTrim;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(2, -5);
    context.lineTo(2, 5);
    context.closePath();
    context.fill();
    context.fillStyle = '#1b2c4a';
    context.beginPath();
    context.arc(6, 0, 4, 0, TWO_PI);
    context.fill();
    context.restore();
    // Hit flash ring.
    if (ship.hitCooldown > 0.45) {
      context.strokeStyle = 'rgba(255, 93, 93, 0.8)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, 26, 0, TWO_PI);
      context.stroke();
    }
    // Out-of-fuel warning.
    if (ship.outOfFuel) {
      text('⚠ OUT OF FUEL — solar cells recharging', p.x, p.y + 34, 13, PALETTE.fuelLow, 'center');
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const p = worldToView(pt.x, pt.y);
      context.globalAlpha = Math.max(0, pt.life / pt.max);
      context.fillStyle = pt.color;
      context.beginPath();
      context.arc(p.x, p.y, pt.size, 0, TWO_PI);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, screen) {
    const ship = state.ship;
    // Top-left status block.
    context.fillStyle = PALETTE.panel;
    context.fillRect(16, 14, 268, 108);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(16, 14, 268, 108);
    text('SS LUMEN — SURVEY SHIP', 28, 38, 14, PALETTE.text, 'left');
    text('FUEL', 28, 64, 12, PALETTE.muted, 'left');
    bar(78, 54, 140, 12, ship.fuel / SHIP.fuelMax, ship.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel, '#1a2438');
    text(`${Math.round(ship.fuel)}`, 226, 66, 13, PALETTE.text, 'left');
    text('HULL', 28, 88, 12, PALETTE.muted, 'left');
    bar(78, 78, 140, 12, ship.hull / SHIP.hullMax, PALETTE.hull, '#1a2438');
    text(`${Math.round(ship.hull)}`, 226, 90, 13, PALETTE.text, 'left');
    text(`DATA  ${state.data}`, 28, 112, 14, PALETTE.data, 'left');

    // Top-centre mission progress.
    context.fillStyle = PALETTE.panel;
    context.fillRect(VIEW.width / 2 - 190, 14, 380, 46);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(VIEW.width / 2 - 190, 14, 380, 46);
    const clock = `${String(Math.floor(state.clock / 60)).padStart(2, '0')}:${String(Math.floor(state.clock % 60)).padStart(2, '0')}`;
    text(`CHARTED ${state.charted}/${state.sites}`, VIEW.width / 2 - 176, 44, 16, PALETTE.text, 'left');
    text(clock, VIEW.width / 2 + 176, 44, 16, PALETTE.text, 'right');
    // Charted pips.
    for (let i = 0; i < state.sites; i += 1) {
      context.fillStyle = i < state.charted ? PALETTE.scan : '#2a3550';
      context.beginPath();
      context.arc(VIEW.width / 2 - 40 + i * 24, 40, 7, 0, TWO_PI);
      context.fill();
    }

    // Discovery log, right side.
    context.fillStyle = PALETTE.panel;
    context.fillRect(VIEW.width - LOG_WIDTH - 16, 14, LOG_WIDTH, 218);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(VIEW.width - LOG_WIDTH - 16, 14, LOG_WIDTH, 218);
    text('📡 DISCOVERY LOG', VIEW.width - LOG_WIDTH - 4, 40, 14, PALETTE.accent, 'left');
    const entries = state.log.latest(4);
    if (entries.length === 0) {
      text('No discoveries yet.', VIEW.width - LOG_WIDTH - 4, 68, 13, PALETTE.muted, 'left');
      text('Fly close to a planet and', VIEW.width - LOG_WIDTH - 4, 90, 13, PALETTE.muted, 'left');
      text('hold E to scan it.', VIEW.width - LOG_WIDTH - 4, 112, 13, PALETTE.muted, 'left');
    } else {
      let y = 66;
      for (const entry of entries) {
        text(entry.stamp, VIEW.width - LOG_WIDTH - 4, y, 12, PALETTE.muted, 'left');
        const lines = wrapText(entry.text, VIEW.width - LOG_WIDTH + 42, y, LOG_WIDTH - 58, 12);
        y += lines * 15 + 9;
      }
    }

    // Bottom-left controls.
    text('WASD / ←↑↓→ thrust · SHIFT boost · SPACE brake · E scan · CLICK set waypoint · P pause · M mute', 16, VIEW.height - 16, 13, PALETTE.muted, 'left');
    drawMinimap(state);
    if (screen === SCREEN_PLAY && state.scanning) {
      text('SCANNING… hold position', VIEW.width / 2, VIEW.height - 60, 15, PALETTE.scan, 'center');
    }
  }

  function wrapText(value, x, y, maxWidth, size) {
    const words = value.split(' ');
    let line = '';
    let lineY = y;
    let lines = 0;
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      context.font = `600 ${size}px ${FONT}`;
      if (context.measureText(test).width > maxWidth && line !== '') {
        text(line, x, lineY, size, PALETTE.text, 'left');
        line = word;
        lineY += 15;
        lines += 1;
      } else {
        line = test;
      }
    }
    if (line !== '') {
      text(line, x, lineY, size, PALETTE.text, 'left');
      lines += 1;
    }
    return lines;
  }

  function drawMinimap(state) {
    const mx = VIEW.width - MINIMAP.width - 16;
    const my = VIEW.height - MINIMAP.height - 16;
    context.fillStyle = PALETTE.panel;
    context.fillRect(mx, my, MINIMAP.width, MINIMAP.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mx, my, MINIMAP.width, MINIMAP.height);
    const sx = MINIMAP.width / WORLD.width;
    const sy = MINIMAP.height / WORLD.height;
    const px = (wx) => mx + wx * sx;
    const py = (wy) => my + wy * sy;
    context.fillStyle = '#ffd166';
    context.beginPath();
    context.arc(px(WORLD.sunX), py(WORLD.sunY), 5, 0, TWO_PI);
    context.fill();
    for (const planet of state.system.planets) {
      if (planet.hidden && !planet.revealed) continue;
      context.fillStyle = planet.charted ? PALETTE.scan : '#e8eefc';
      context.beginPath();
      context.arc(px(planet.x), py(planet.y), planet.charted ? 4 : 3, 0, TWO_PI);
      context.fill();
    }
    context.fillStyle = '#4fc3f7';
    context.fillRect(px(state.system.station.x) - 3, py(state.system.station.y) - 3, 6, 6);
    if (state.waypoint) {
      context.strokeStyle = PALETTE.waypoint;
      context.beginPath();
      context.arc(px(state.waypoint.x), py(state.waypoint.y), 4, 0, TWO_PI);
      context.stroke();
    }
    // Viewport rectangle.
    context.strokeStyle = 'rgba(232, 238, 252, 0.6)';
    context.strokeRect(px(camera.x), py(camera.y), VIEW.width * sx, VIEW.height * sy);
    // Ship marker.
    context.fillStyle = '#ff8c42';
    context.beginPath();
    context.arc(px(state.ship.x), py(state.ship.y), 4, 0, TWO_PI);
    context.fill();
    text('SYSTEM MAP', mx + 8, my + 14, 11, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(4, 8, 18, 0.88)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent ?? PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, VIEW.width / 2, y + 62, 40, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 108 + i * 30, 17, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 30, 18, PALETTE.accent, 'center');
  }

  /** Paint one frame: the system, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    updateCamera(state, screen);
    drawBackground(state);
    drawSun();
    drawRocksAndOre(state);
    for (const planet of state.system.planets) {
      if (planet.hidden && !planet.revealed) continue;
      drawPlanet(planet, state);
    }
    drawStation(state);
    drawWaypoint(state);
    drawShip(state);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'STARLIGHT CARTOGRAPHER',
        [
          'Chart every world in the Aurelia system — and find what is lost out there.',
          'Thrust with WASD or arrows · SHIFT boosts · SPACE brakes',
          'Hold E near a planet to scan it · click anywhere to set a waypoint',
          'Dock at Haven Station to refuel and repair · mind the Theros rocks',
          best > 0 ? `Best survey so far: ${best} data` : 'Six sites wait. The first signal is yours to find.',
        ],
        'Press SPACE or click to launch',
      );
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The system waits. Your fuel does not burn while paused.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      if (state.won) {
        const lines = [
          `All ${state.sites} sites charted — the Aurelia system is mapped.`,
          `Survey data: ${state.data}   ·   Mission time: ${String(Math.floor(state.clock / 60)).padStart(2, '0')}:${String(Math.floor(state.clock % 60)).padStart(2, '0')}`,
          `Hull at landing: ${Math.round(state.ship.hull)}%   ·   Best: ${best}`,
        ];
        drawPanel('SURVEY COMPLETE', lines, 'Press SPACE or click to fly again', PALETTE.scan);
      } else {
        const lines = [
          'The SS Lumen is lost — but the log survives.',
          `Sites charted: ${state.charted} / ${state.sites}   ·   Data recovered: ${state.data}`,
          `Best: ${best}`,
        ];
        drawPanel('SHIP LOST', lines, 'Press SPACE or click to try again', PALETTE.fuelLow);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, camera: () => ({ x: camera.x, y: camera.y }) };
}
