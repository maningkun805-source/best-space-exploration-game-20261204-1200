// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between four screens: title, play, paused and game over.
// Mouse clicks set a navigation waypoint (or start the game from a panel); E or the SCAN
// cue starts a scan when a planet is in range.
//
// ?seed=N fixes the star system. ?shot=launch|explore|scan|triumph (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot. window.__game exposes a read-only snapshot for automated play-testing.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DOCK, EVENT_HIT, EVENT_LOSE, EVENT_ORE, EVENT_SCAN_DONE, EVENT_SIGNAL, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// Read-only snapshot for automated play-testing (never used by the game itself).
window.__game = {
  snapshot() {
    const s = world.state;
    return {
      screen: currentScreen,
      data: s.data,
      clock: s.clock,
      charted: s.charted,
      sites: s.sites,
      fuel: s.ship.fuel,
      hull: s.ship.hull,
      shipX: s.ship.x,
      shipY: s.ship.y,
      speed: Math.hypot(s.ship.vx, s.ship.vy),
      won: s.won,
      lost: s.lost,
      log: s.log.entries.length,
      scanning: s.scanning ? s.scanning.id : null,
      waypoint: s.waypoint,
    };
  },
};

let currentScreen = SCREEN_TITLE;

function runShot(name) {
  const scene = stageShot(name, world);
  currentScreen = scene.screen;
  let painted = 0;
  // Paint many frames before flagging readiness: the camera eases toward the ship, and
  // the shot must show it settled, not mid-pan.
  function paint() {
    renderer.draw(world.state, currentScreen, scene.best);
    painted += 1;
    if (painted < 40) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.click();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    currentScreen = screen;
    announce('Playing. Chart every world in the Aurelia system.');
  }

  function endGame(won) {
    screen = SCREEN_OVER;
    currentScreen = screen;
    if (world.state.data > best) {
      best = world.state.data;
      saveBest(best);
    }
    if (won) {
      audio.victory();
      announce(`Survey complete. ${world.state.data} data. Best ${best}.`);
    } else {
      audio.defeat();
      announce(`Ship lost. ${world.state.data} data recovered. Best ${best}.`);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_SCAN_DONE) audio.scanDone();
    if (events & EVENT_ORE) audio.pickup();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Hull strike. Integrity ${Math.round(world.state.ship.hull)} percent.`);
    }
    if (events & EVENT_DOCK) {
      audio.dock();
      announce('Docked at Haven Station. Refuelling and repairing.');
    }
    if (events & EVENT_SIGNAL) announce('Faint signal detected. Something artificial, far spinward.');
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_LOSE) endGame(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        currentScreen = screen;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        currentScreen = screen;
        announce('Playing.');
      }
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click || screen !== SCREEN_PLAY) return;
    const cam = renderer.camera();
    const rect = canvas.getBoundingClientRect();
    // The renderer letterboxes the 1280x720 view into the window: undo that mapping.
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    const worldX = cam.x + (click.x - offsetX) / scale;
    const worldY = cam.y + (click.y - offsetY) / scale;
    // Clicking a planet in scan range starts a scan right away.
    for (const planet of world.state.system.planets) {
      if (planet.charted || (planet.hidden && !planet.revealed)) continue;
      const d = Math.hypot(worldX - planet.x, worldY - planet.y);
      if (d < planet.radius + 40) {
        world.state.waypoint = { x: planet.x, y: planet.y };
        return;
      }
    }
    world.state.waypoint = { x: worldX, y: worldY };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: the system turns, the ship waits at the station.
      world.step(STEP, { x: 0, y: 0 }, false, false, false, true);
      return;
    }
    const thrust = input.thrust();
    const events = world.step(STEP, thrust, input.isBoost(), input.isBrake(), input.scanHeld(), false);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      currentScreen = screen;
      announce('Paused.');
    }
  });

  announce('Starlight Cartographer. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
