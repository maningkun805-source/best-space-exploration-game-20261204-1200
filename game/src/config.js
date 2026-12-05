// Every tuning number and colour in one place. The view is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// The world is one star system, 3600x2600, with a sun at its centre.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 3600, height: 2600, sunX: 1800, sunY: 1300 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 15,
  accel: 300,
  boostMul: 1.9,
  maxSpeed: 360,
  drag: 0.35, // exponential velocity damping per second when not thrusting
  brake: 3.0, // extra damping while Space is held
  fuelMax: 100,
  hullMax: 100,
  thrustDrain: 1.6, // fuel per second of thrust
  boostDrain: 4.6, // fuel per second of boost
  solarTrickle: 1.4, // emergency recharge per second while out of fuel
  scanRange: 300,
  scanTime: 2.6, // seconds of steady scanning to chart a site
  dockRange: 150, // distance from Haven Station that counts as docked
  refuelRate: 34, // fuel per second while docked
  repairRate: 10, // hull per second while docked
  hitCooldown: 0.8,
  hitDamage: 11,
};

export const SCORE = {
  oreData: 15,
  fuelBonus: 2, // per unit of fuel left at victory
};

/** The sites worth reaching. orbit is the distance from the sun; angle and speed are seeded. */
export const PLANET_DEFS = [
  { id: 'virelia', name: 'Virelia', kind: 'ocean', orbit: 330, radius: 46, data: 100, period: 95,
    blurb: 'Ocean world — liquid seas under a thin blue sky' },
  { id: 'kethra', name: 'Kethra', kind: 'desert', orbit: 520, radius: 54, data: 140, period: 130,
    blurb: 'Desert world — dune seas and a ring of pale dust' },
  { id: 'nyxara', name: 'Nyxara', kind: 'ice', orbit: 770, radius: 48, data: 180, period: 170,
    blurb: 'Ice world — frozen methane lakes, mirror-bright' },
  { id: 'pyralis', name: 'Pyralis', kind: 'volcanic', orbit: 990, radius: 58, data: 220, period: 215,
    blurb: 'Volcanic world — rivers of fire under black ash' },
  { id: 'meridian', name: 'SS Meridian', kind: 'derelict', orbit: 0, radius: 26, data: 300, period: 0,
    blurb: 'Derelict — a lost survey ship, adrift for decades', hidden: true },
];

export const BELT = { orbit: 645, width: 130, rocks: 26, ore: 14 };

export const STATION = { orbit: 185, name: 'Haven Station' };

export const PALETTE = {
  backdrop: '#04060f',
  panel: 'rgba(8, 14, 30, 0.82)',
  panelEdge: '#2b3d63',
  text: '#e8eefc',
  muted: '#93a3c4',
  accent: '#ffd166',
  fuel: '#3ddc97',
  fuelLow: '#ff5d5d',
  hull: '#4fc3f7',
  data: '#c792ea',
  ship: '#e8eefc',
  shipTrim: '#ff8c42',
  scan: '#7cf2c7',
  waypoint: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-cartographer.best';
