export type SurfaceType =
  | 'star'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'gas'
  | 'ice'
  | 'blackhole';

export interface CelestialBody {
  id: string;
  name: string;
  classification: string;
  // Real values, SI units
  massKg: number;
  radiusM: number;
  /** Schwarzschild radius in meters (2GM/c^2). */
  rsM: number;
  // Rendering
  displayRadius: number;
  /** Home position for non-orbiting bodies (Sun, Sirius, Betelgeuse). */
  position: [number, number, number];
  /** Circular orbit radius around the Sun, in scene units. */
  orbitRadius?: number;
  /** Starting angle along the orbit, radians. */
  orbitPhase?: number;
  /** Vertical wobble offset for visual depth. */
  yLift?: number;
  rotationSpeed: number;
  luminous: boolean;
  surfaceType: SurfaceType;
  palette?: string[];
  glowColor?: string;
  spot?: boolean;
  rings?: boolean;
  clouds?: boolean;
  atmoColor?: string;
  atmoStrength?: number;
  /** Noise seed for a star's surface pattern (keeps each star distinct). */
  starSeed?: number;
  /** Fineness of a star's surface granulation, 0–1. */
  granulation?: number;
  /** Skip the scene light for distant stars (keeps rendering fast). */
  noLight?: boolean;
  /** True once the sandbox has collapsed this star into a black hole. */
  collapsed?: boolean;
  /** A catalog black hole (case-study preset): radiusM is its event horizon. */
  blackHole?: boolean;
  description: string;
}

const G = 6.674e-11; // m^3 kg^-1 s^-2
const C = 299792458; // m/s
/** The exact constants every formula uses, for on-screen notes. */
export const G_SI = G;
export const C_SI = C;
/** One solar mass in kg (the Sun's catalog mass). */
export const M_SUN_KG = 1.9885e30;
export const EARTH_MASS = 5.972e24;
export const EARTH_RADIUS = 6.371e6;
export const EARTH_RS = 0.00887;
export const EARTH_G = (G * EARTH_MASS) / (EARTH_RADIUS * EARTH_RADIUS);

/** Schwarzschild radius Rs = 2GM/c² in meters. */
export function schwarzschildRadius(massKg: number): number {
  return (2 * G * massKg) / (C * C);
}

export function surfaceGravity(massKg: number, radiusM: number): number {
  return (G * massKg) / (radiusM * radiusM);
}

export function escapeVelocity(massKg: number, radiusM: number): number {
  return Math.sqrt((2 * G * massKg) / radiusM);
}

/** Clamped time-dilation factor sqrt(1 - rs/r); never NaN. */
export function dilationFactor(rsM: number, rM: number): number {
  const ratio = Math.max(0.000001, 1 - rsM / rM);
  return Math.sqrt(ratio);
}

/** Gravitational redshift z = (1 - rs/r)^(-1/2) - 1. */
export function redshift(rsM: number, rM: number): number {
  const ratio = Math.max(0.000001, 1 - rsM / rM);
  return 1 / Math.sqrt(ratio) - 1;
}

/** Clock speed on the surface relative to a far-away observer (kept for telemetry). */
export function localClockSpeed(massKg: number, radiusM: number): number {
  const r_s = (2 * G * massKg) / (C * C);
  return dilationFactor(r_s, radiusM);
}

export const BODIES: CelestialBody[] = [
  {
    id: 'sun',
    name: 'Sun',
    classification: 'G-type Main-Sequence Star',
    massKg: 1.9885e30,
    radiusM: 6.9634e8,
    rsM: 2953,
    displayRadius: 5.0,
    position: [0, 0, 0],
    rotationSpeed: 0.05,
    luminous: true,
    surfaceType: 'star',
    palette: ['#ff9d20', '#ff5c07'],
    glowColor: '#ffb347',
    description:
      'The star at the heart of our solar system. It holds 99.86% of the system\u2019s mass and fuses 600 million tons of hydrogen every second.',
  },
  {
    id: 'mercury',
    name: 'Mercury',
    classification: 'Terrestrial Planet',
    massKg: 3.301e23,
    radiusM: 2.4397e6,
    rsM: 0.000490,
    displayRadius: 0.55,
    position: [10, 0, 0],
    orbitRadius: 10,
    orbitPhase: 0.4,
    rotationSpeed: 0.08,
    luminous: false,
    surfaceType: 'mercury',
    description:
      'The smallest planet and closest to the Sun. Airless and cratered, it swings from scorching days to freezing nights.',
  },
  {
    id: 'venus',
    name: 'Venus',
    classification: 'Terrestrial Planet',
    massKg: 4.867e24,
    radiusM: 6.0518e6,
    rsM: 0.00723,
    displayRadius: 0.95,
    position: [-14, 0, 0],
    orbitRadius: 14,
    orbitPhase: 2.2,
    rotationSpeed: 0.06,
    luminous: false,
    surfaceType: 'venus',
    atmoColor: '#e8d49a',
    atmoStrength: 0.6,
    description:
      'Earth\u2019s toxic twin. A runaway greenhouse of sulfuric-acid clouds hides a surface hot enough to melt lead.',
  },
  {
    id: 'earth',
    name: 'Earth',
    classification: 'Terrestrial Planet',
    massKg: 5.972e24,
    radiusM: 6.371e6,
    rsM: 0.00887,
    displayRadius: 1.0,
    position: [0, 0, 18],
    orbitRadius: 18,
    orbitPhase: Math.PI / 2,
    rotationSpeed: 0.12,
    luminous: false,
    surfaceType: 'earth',
    clouds: true,
    atmoColor: '#6ab7ff',
    atmoStrength: 1.0,
    description:
      'Our home world. A temperate rocky planet with liquid-water oceans, drifting clouds, and a single large moon.',
  },
  {
    id: 'mars',
    name: 'Mars',
    classification: 'Terrestrial Planet',
    massKg: 6.417e23,
    radiusM: 3.3895e6,
    rsM: 0.000953,
    displayRadius: 0.72,
    position: [22, 0, 0],
    orbitRadius: 22,
    orbitPhase: 0,
    rotationSpeed: 0.11,
    luminous: false,
    surfaceType: 'mars',
    atmoColor: '#d8906a',
    atmoStrength: 0.25,
    description:
      'The red planet. Rusty dust, the tallest volcano in the solar system, and polar ice caps at both ends.',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    classification: 'Gas Giant',
    massKg: 1.898e27,
    radiusM: 6.9911e7,
    rsM: 2.82,
    displayRadius: 2.4,
    position: [-30, 0, 0],
    orbitRadius: 30,
    orbitPhase: Math.PI,
    rotationSpeed: 0.2,
    luminous: false,
    surfaceType: 'gas',
    palette: ['#d8c19a', '#a5713f', '#e8dcc0', '#b98d5e', '#f0e6d0'],
    spot: true,
    atmoColor: '#d8c19a',
    atmoStrength: 0.35,
    description:
      'The king of planets. Bands of ammonia storm clouds race around it, anchored by the centuries-old Great Red Spot.',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    classification: 'Gas Giant',
    massKg: 5.683e26,
    radiusM: 5.8232e7,
    rsM: 0.844,
    displayRadius: 2.0,
    position: [40, 0, 0],
    orbitRadius: 40,
    orbitPhase: 0,
    rotationSpeed: 0.18,
    luminous: false,
    surfaceType: 'gas',
    palette: ['#e8d5a4', '#c9ad72', '#f2e8cd', '#d4b87e'],
    rings: true,
    atmoColor: '#e8d5a4',
    atmoStrength: 0.3,
    description:
      'The jewel of the solar system. A gas giant so light it would float in water, circled by rings of ice and rock.',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    classification: 'Ice Giant',
    massKg: 8.681e25,
    radiusM: 2.5362e7,
    rsM: 0.129,
    displayRadius: 1.4,
    position: [0, 0, -49],
    orbitRadius: 49,
    orbitPhase: -Math.PI / 2,
    rotationSpeed: 0.14,
    luminous: false,
    surfaceType: 'ice',
    palette: ['#9fd6e0', '#7ec8d6', '#b8e4ec'],
    atmoColor: '#9fd6e0',
    atmoStrength: 0.5,
    description:
      'A sideways ice giant. Methane in its atmosphere gives it a pale cyan glow, and it rolls around the Sun on its side.',
  },
  {
    id: 'neptune',
    name: 'Neptune',
    classification: 'Ice Giant',
    massKg: 1.024e26,
    radiusM: 2.4622e7,
    rsM: 0.152,
    displayRadius: 1.4,
    position: [40, 0, 34],
    orbitRadius: 57,
    orbitPhase: 0.7,
    rotationSpeed: 0.15,
    luminous: false,
    surfaceType: 'ice',
    palette: ['#2f5fd0', '#274a9e', '#4a7de0'],
    spot: true,
    atmoColor: '#3b6fe0',
    atmoStrength: 0.5,
    description:
      'The windiest world known. Supersonic storms tear through its deep-blue methane atmosphere at 2,000 km/h.',
  },
  {
    id: 'sirius',
    name: 'Sirius A',
    classification: 'A-type Main-Sequence Star',
    massKg: 4.018e30,
    radiusM: 1.19e9,
    rsM: 5968,
    displayRadius: 3.6,
    position: [82, 4, -48],
    rotationSpeed: 0.08,
    luminous: true,
    surfaceType: 'star',
    palette: ['#cfe4ff', '#8ab8f0'],
    glowColor: '#a8c9ff',
    description:
      'The brightest star in Earth\u2019s night sky. A hot, white-blue main-sequence star more than twice the Sun\u2019s mass.',
  },
  {
    id: 'betelgeuse',
    name: 'Betelgeuse',
    classification: 'Red Supergiant',
    massKg: 3.28e31,
    radiusM: 6.17e11,
    rsM: 48715,
    displayRadius: 6.5,
    position: [112, -6, 66],
    rotationSpeed: 0.04,
    luminous: true,
    surfaceType: 'star',
    palette: ['#e2532a', '#8a2a0e'],
    glowColor: '#ff6a3d',
    description:
      'A dying red supergiant on Orion\u2019s shoulder. If placed at the Sun\u2019s position, its surface would reach past the orbit of Jupiter.',
  },
  {
    id: 'rigel',
    name: 'Rigel',
    classification: 'Blue Supergiant (B8Ia)',
    massKg: 4.176e31,
    radiusM: 5.157e10,
    rsM: 62020.5,
    displayRadius: 5.8,
    position: [-150, 12, -90],
    rotationSpeed: 0.03,
    luminous: true,
    surfaceType: 'star',
    palette: ['#dbe7ff', '#5f86e8'],
    glowColor: '#9dbcff',
    starSeed: 101,
    granulation: 0.6,
    noLight: true,
    description:
      'A blue supergiant marking Orion\u2019s foot. Roughly 21 solar masses, it burns tens of thousands of times brighter than the Sun.',
  },
  {
    id: 'canopus',
    name: 'Canopus',
    classification: 'Bright Giant (A9II)',
    massKg: 1.690e31,
    radiusM: 4.938e10,
    rsM: 25099.3,
    displayRadius: 5.6,
    position: [-70, -10, -130],
    rotationSpeed: 0.035,
    luminous: true,
    surfaceType: 'star',
    palette: ['#fff8e6', '#d9b871'],
    glowColor: '#fff0cc',
    starSeed: 202,
    granulation: 0.65,
    noLight: true,
    description:
      'The second-brightest star in the night sky. A white-yellow bright giant about 71 times wider than the Sun.',
  },
  {
    id: 'alpha-centauri-a',
    name: 'Alpha Centauri A',
    classification: 'Main-Sequence Star (G2V)',
    massKg: 2.187e30,
    radiusM: 8.485e8,
    rsM: 3248.06,
    displayRadius: 3.4,
    position: [-78, 6, 52],
    rotationSpeed: 0.06,
    luminous: true,
    surfaceType: 'star',
    palette: ['#ffd27a', '#ff9a3a'],
    glowColor: '#ffc670',
    starSeed: 303,
    granulation: 0.95,
    noLight: true,
    description:
      'The nearest Sun-like star, just 4.37 light-years away. Slightly heavier and larger than the Sun, with the same yellow glow.',
  },
  {
    id: 'arcturus',
    name: 'Arcturus',
    classification: 'Orange Giant (K1.5III)',
    massKg: 2.148e30,
    radiusM: 1.767e10,
    rsM: 3190.14,
    displayRadius: 4.8,
    position: [-130, 8, 20],
    rotationSpeed: 0.04,
    luminous: true,
    surfaceType: 'star',
    palette: ['#ffb665', '#e06c2c'],
    glowColor: '#ff9e52',
    starSeed: 404,
    granulation: 0.6,
    noLight: true,
    description:
      'An aging orange giant and the brightest star of the northern sky. About the Sun\u2019s mass, but swollen to 25 times its width.',
  },
  {
    id: 'vega',
    name: 'Vega',
    classification: 'Main-Sequence Star (A0V)',
    massKg: 4.255e30,
    radiusM: 1.642e9,
    rsM: 6319.38,
    displayRadius: 3.8,
    position: [-20, 14, -100],
    rotationSpeed: 0.1,
    luminous: true,
    surfaceType: 'star',
    palette: ['#eef4ff', '#7fa2ee'],
    glowColor: '#b8d0ff',
    starSeed: 505,
    granulation: 0.9,
    noLight: true,
    description:
      'A brilliant blue-white star spinning so fast that it bulges at the equator. Long used as the zero point for stellar brightness.',
  },
  {
    id: 'capella',
    name: 'Capella',
    classification: 'Giant Star (K0III)',
    massKg: 5.110e30,
    radiusM: 8.332e9,
    rsM: 7589.19,
    displayRadius: 4.4,
    position: [-90, -4, -40],
    rotationSpeed: 0.045,
    luminous: true,
    surfaceType: 'star',
    palette: ['#ffd486', '#f0962f'],
    glowColor: '#ffc266',
    starSeed: 606,
    granulation: 0.7,
    noLight: true,
    description:
      'The golden beacon of Auriga. A yellow-orange giant about twelve times the Sun\u2019s width, part of a tight multiple-star system.',
  },
  {
    id: 'aldebaran',
    name: 'Aldebaran',
    classification: 'Orange Giant (K5III)',
    massKg: 2.307e30,
    radiusM: 3.074e10,
    rsM: 3426.28,
    displayRadius: 5.2,
    position: [140, 10, -110],
    rotationSpeed: 0.035,
    luminous: true,
    surfaceType: 'star',
    palette: ['#ff9e50', '#c8521f'],
    glowColor: '#ff8a45',
    starSeed: 707,
    granulation: 0.55,
    noLight: true,
    description:
      'The fiery eye of Taurus. An orange giant 44 times wider than the Sun that has already used up the hydrogen in its core.',
  },
  {
    id: 'spica',
    name: 'Spica',
    classification: 'Giant Star (B1III)',
    massKg: 2.038e31,
    radiusM: 5.195e9,
    rsM: 30267.7,
    displayRadius: 4.2,
    position: [40, -8, -120],
    rotationSpeed: 0.09,
    luminous: true,
    surfaceType: 'star',
    palette: ['#c4d5ff', '#4f74e6'],
    glowColor: '#8fb0ff',
    starSeed: 808,
    granulation: 0.85,
    noLight: true,
    description:
      'A blistering blue giant in Virgo, more than ten solar masses. Hot enough that most of its light is ultraviolet.',
  },
  {
    id: 'antares',
    name: 'Antares',
    classification: 'Red Supergiant (M1.5Iab)',
    massKg: 2.386e31,
    radiusM: 4.924e11,
    rsM: 35436.0,
    displayRadius: 6.6,
    position: [-140, -8, 110],
    rotationSpeed: 0.025,
    luminous: true,
    surfaceType: 'star',
    palette: ['#f0552c', '#8a200d'],
    glowColor: '#ff5a36',
    starSeed: 909,
    granulation: 0.5,
    noLight: true,
    description:
      'The red heart of Scorpius. A supergiant so bloated that, in the Sun\u2019s place, it would swallow the orbit of Mars.',
  },
  {
    id: 'deneb',
    name: 'Deneb',
    classification: 'Blue-White Supergiant (A2Ia)',
    massKg: 3.778e31,
    radiusM: 1.412e11,
    rsM: 56109.5,
    displayRadius: 6.2,
    position: [110, 14, -170],
    rotationSpeed: 0.03,
    luminous: true,
    surfaceType: 'star',
    palette: ['#f4f7ff', '#8eaae6'],
    glowColor: '#d2e0ff',
    starSeed: 1010,
    granulation: 0.6,
    noLight: true,
    description:
      'One of the most luminous stars known, shining from thousands of light-years away. About 19 solar masses and 200 times the Sun\u2019s width.',
  },
  /* ---------- black hole case studies (radius = event horizon = 2GM/c²) ---------- */
  {
    id: 'sag-a',
    name: 'Sagittarius A*',
    classification: 'Milky Way Supermassive Black Hole',
    massKg: 8.54e36,
    radiusM: 1.26833e10,
    rsM: 1.26833e10,
    displayRadius: 5.5,
    position: [20, -14, 190],
    rotationSpeed: 0,
    luminous: false,
    surfaceType: 'blackhole',
    glowColor: '#ffaa44',
    blackHole: true,
    collapsed: true,
    description:
      'The supermassive black hole at the centre of the Milky Way. About 4.3 million solar masses packed inside a horizon smaller than Mercury\u2019s orbit.',
  },
  {
    id: 'm87-star',
    name: 'M87*',
    classification: 'Messier 87 Supermassive Black Hole',
    massKg: 1.29e40,
    radiusM: 1.91586e13,
    rsM: 1.91586e13,
    displayRadius: 7,
    position: [-190, 16, -170],
    rotationSpeed: 0,
    luminous: false,
    surfaceType: 'blackhole',
    glowColor: '#ff8c24',
    blackHole: true,
    collapsed: true,
    description:
      'The first black hole ever photographed. Roughly 6.5 billion solar masses, with an event horizon far wider than our whole solar system.',
  },
  {
    id: 'cygnus-x1',
    name: 'Cygnus X-1',
    classification: 'Stellar-Mass Black Hole',
    massKg: 4.22e31,
    radiusM: 62674.0,
    rsM: 62674.0,
    displayRadius: 3,
    position: [185, -12, 20],
    rotationSpeed: 0,
    luminous: false,
    surfaceType: 'blackhole',
    glowColor: '#88c0ff',
    blackHole: true,
    collapsed: true,
    description:
      'The first object widely accepted to be a black hole. About 21 solar masses, steadily pulling gas off a blue supergiant companion.',
  },
];

/** Angular speed (rad/s) for a body's orbit around the Sun, Kepler-flavored. */
export function orbitAngularSpeed(body: CelestialBody): number {
  if (!body.orbitRadius) return 0;
  return 0.05 * Math.pow(18 / body.orbitRadius, 1.5);
}

/* ---------- formatting ---------- */

export function formatMass(kg: number): string {
  // supermassive black holes: too many digits to read, so scientific notation
  if (kg / EARTH_MASS >= 1e9) return `${(kg / EARTH_MASS).toExponential(3)} M\u2295`;
  return `${(kg / EARTH_MASS).toLocaleString('en-US', { maximumFractionDigits: 3 })} M\u2295`;
}

export function formatRadius(m: number): string {
  return `${(m / EARTH_RADIUS).toLocaleString('en-US', { maximumFractionDigits: 3 })} R\u2295`;
}

export function formatGravity(ms2: number): string {
  // extreme values (black-hole horizons) stay readable in scientific notation
  if (ms2 >= 1e6) {
    return `${ms2.toExponential(4)} m/s\u00B2 (${(ms2 / 9.80665).toExponential(3)} g)`;
  }
  // never round a non-zero value to zero: small values get scientific notation
  if (ms2 > 0 && ms2 < 0.001) {
    const gs = ms2 / 9.80665;
    return `${ms2.toExponential(4)} m/s\u00B2 (${gs.toExponential(3)} g)`;
  }
  const digits = ms2 < 0.1 ? 4 : 2;
  const gs = ms2 / 9.80665;
  return `${ms2.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })} m/s\u00B2 (${gs.toLocaleString('en-US', { maximumFractionDigits: digits === 4 ? 4 : 2 })} g)`;
}

export function formatEscape(ms: number): string {
  return `${(ms / 1000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km/s`;
}

export function formatClock(speed: number): string {
  const frac = 1 - speed;
  if (frac <= 0) return '1.000000000 \u00D7 (ideal clock)';
  const sci = frac < 1e-6;
  const pct = frac * 100;
  const shown = sci ? frac.toExponential(3) : pct.toFixed(9);
  return `${speed.toFixed(9)} \u00D7 Earth (${shown}${sci ? ' s/s slower' : '% slower'})`;
}

/** Adaptive precision for a time lag in seconds. */
export function formatLag(seconds: number): string {
  const a = Math.abs(seconds);
  if (a === 0) return '0 s';
  if (a >= 1) return `${seconds.toLocaleString('en-US', { maximumFractionDigits: 3 })} s`;
  if (a >= 0.001) return `${(seconds * 1000).toLocaleString('en-US', { maximumFractionDigits: 3 })} ms`;
  if (a >= 1e-6) return `${(seconds * 1e6).toLocaleString('en-US', { maximumFractionDigits: 3 })} \u00B5s`;
  return `${seconds.toExponential(3)} s`;
}

/** Compact elapsed-clock readout: Dd HH:MM:SS.mmm */
export function formatElapsed(seconds: number): string {
  const s = Math.max(0, seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 1000);
  const pad = (n: number, w = 2) => n.toString().padStart(w, '0');
  return `${d > 0 ? `${d}d ` : ''}${pad(h)}:${pad(m)}:${pad(sec)}.${pad(ms, 3)}`;
}

/** Schwarzschild radius with a unit that fits its size (km, m, mm). */
export function formatSchwarzschild(m: number): string {
  const fmt = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 });
  if (m >= 1e12) return `${(m / 1000).toExponential(3)} km`;
  if (m >= 1000) return `${fmt(m / 1000)} km`;
  if (m >= 1) return `${fmt(m)} m`;
  if (m >= 0.001) return `${fmt(m * 1000)} mm`;
  return `${m.toExponential(3)} m`;
}

/* ---------- collapse transition ---------- */

/** Length of the collapse animation; collapseProgress runs 0 → 1 over this time. */
export const COLLAPSE_DURATION_MS = 2500;
/** A black hole preset's formation replay starts with a core this many Rs wide. */
export const PRESET_COLLAPSE_START_RS = 100;

/** Clamps to 0–1; anything unusable counts as finished (1). */
export function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
}

/** Ease-in-out curve for collapseProgress (0 → 0, 1 → 1, no sudden starts or stops). */
export function collapseEase(progress: number): number {
  const p = clamp01(progress);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

/** Core radius during collapse: eased, on a logarithmic scale, from the start radius down to Rs. */
export function collapseRadius(startRadiusM: number, rsM: number, progress: number): number {
  if (!Number.isFinite(rsM) || rsM <= 0) return 0;
  const start = Number.isFinite(startRadiusM) && startRadiusM > rsM ? startRadiusM : rsM;
  const e = collapseEase(progress);
  return e >= 1 ? rsM : start * Math.pow(rsM / start, e);
}

/* ---------- reference check ---------- */

export interface ReferenceCheck {
  rsM: number;
  probeRadiusM: number;
  /** √(1 − Rs/r) at the probe. */
  factor: number;
  redshift: number;
}

/** Rs and the time-dilation factor at the probe radius; every value is finite. */
export function referenceCheck(rsM: number, radiusM: number, probeDistance: number): ReferenceCheck {
  const pos = (v: number, fallback: number) => (Number.isFinite(v) && v > 0 ? v : fallback);
  const rs = pos(rsM, 0);
  const probeRadiusM = pos(radiusM, 0) * pos(probeDistance, 1);
  if (rs <= 0 || probeRadiusM <= 0) return { rsM: rs, probeRadiusM, factor: 1, redshift: 0 };
  return {
    rsM: rs,
    probeRadiusM,
    factor: dilationFactor(rs, probeRadiusM),
    redshift: redshift(rs, probeRadiusM),
  };
}

/** Scientific notation for the reference line; never prints NaN or Infinity. */
export function formatExact(v: number, digits: number = 4): string {
  return Number.isFinite(v) ? v.toExponential(digits) : '\u2014';
}

/** Dilation factor to 12 decimals; never prints NaN or Infinity. */
export function formatFactor(v: number): string {
  return Number.isFinite(v) ? v.toFixed(12) : '\u2014';
}

/* ---------- stellar mass & collapse sandbox ---------- */

/**
 * How a sandbox star's radius follows its mass: R = catalog radius × (M / catalog M)^exponent.
 * 0 keeps the catalog radius fixed until the star collapses.
 */
export const SANDBOX_RADIUS_EXPONENT = 0;

export const SANDBOX_MIN_MSUN = 1;
export const SANDBOX_MAX_MSUN = 40;
/** Above this a star ends in a core-collapse supernova. */
export const MASSIVE_STAR_MSUN = 8;
export const SUPERGIANT_MSUN = 20;
/** At and above this the collapsing core becomes a black hole. */
export const BLACK_HOLE_MSUN = 25;

/** A black hole's horizon is drawn at this fraction of its display radius (the rest is disk and glow). */
export const BLACK_HOLE_DISPLAY_SCALE = 0.45;

export interface SandboxState {
  bodyId: string;
  solarMass: number;
  collapsed: boolean;
}

/** Keeps a slider value inside 1–40 M☉; anything unusable falls back to the given value. */
export function clampSolarMass(value: number, fallback: number = SANDBOX_MIN_MSUN): number {
  const v = Number.isFinite(value) ? value : fallback;
  const safe = Number.isFinite(v) ? v : SANDBOX_MIN_MSUN;
  return Math.min(SANDBOX_MAX_MSUN, Math.max(SANDBOX_MIN_MSUN, safe));
}

export interface StellarStage {
  key: 'stable' | 'massive' | 'supergiant' | 'black-hole';
  label: string;
  detail: string;
}

export function stellarStage(solarMass: number, collapsed: boolean): StellarStage {
  if (collapsed) {
    return {
      key: 'black-hole',
      label: 'Black Hole',
      detail:
        'The core has collapsed past its Schwarzschild radius. Nothing escapes the event horizon, and clocks slow to a halt as the probe approaches it.',
    };
  }
  if (solarMass >= SUPERGIANT_MSUN) {
    return {
      key: 'supergiant',
      label: 'Supergiant',
      detail: `On the brink: at ${BLACK_HOLE_MSUN} M\u2609 the core can no longer hold itself up and collapses into a black hole.`,
    };
  }
  if (solarMass >= MASSIVE_STAR_MSUN) {
    return {
      key: 'massive',
      label: 'Massive Star',
      detail: `Past the ${MASSIVE_STAR_MSUN} M\u2609 threshold: this star will end in a core-collapse supernova, leaving a neutron star behind.`,
    };
  }
  return {
    key: 'stable',
    label: 'Stable Star',
    detail: `Below ${MASSIVE_STAR_MSUN} M\u2609: too light for core collapse. It will fade into a white dwarf.`,
  };
}

/**
 * The selected star with its mass replaced by the sandbox value.
 * massKg = solarMass × M_SUN_KG and Rs = 2GM/c². While it is still a star it keeps its
 * catalog radius (see SANDBOX_RADIUS_EXPONENT); once collapsed its radius is Rs.
 * While the collapse transition runs (progress below 1) the core radius contracts
 * smoothly from the star's size toward Rs, so dilation and redshift change without a jump.
 */
export function sandboxBody(
  body: CelestialBody,
  solarMass: number,
  collapsed: boolean,
  progress: number = 1,
): CelestialBody {
  const catalogSolarMass = body.massKg / M_SUN_KG;
  const m = clampSolarMass(solarMass, catalogSolarMass);
  const massKg = m * M_SUN_KG;
  const rsM = schwarzschildRadius(massKg);
  if (collapsed && clamp01(progress) < 1) {
    const starRadiusM = body.radiusM * Math.pow(m / catalogSolarMass, SANDBOX_RADIUS_EXPONENT);
    return {
      ...body,
      massKg,
      rsM,
      radiusM: collapseRadius(starRadiusM, rsM, progress),
      classification: 'Collapsing Core',
      description: `The core of ${body.name} can no longer hold itself up and is falling inward toward its Schwarzschild radius of ${formatSchwarzschild(rsM)}.`,
    };
  }
  if (collapsed) {
    return {
      ...body,
      massKg,
      rsM,
      radiusM: rsM,
      collapsed: true,
      classification: 'Black Hole',
      description: `What remains of ${body.name} after core collapse: ${m.toFixed(1)} solar masses crushed inside an event horizon ${formatSchwarzschild(rsM)} in radius.`,
    };
  }
  const radiusM = body.radiusM * Math.pow(m / catalogSolarMass, SANDBOX_RADIUS_EXPONENT);
  return { ...body, massKg, rsM, radiusM };
}

/** A catalog black hole while its formation replay runs: the core contracts toward Rs. */
export function presetCollapseBody(body: CelestialBody, progress: number): CelestialBody {
  if (!body.blackHole || clamp01(progress) >= 1) return body;
  return {
    ...body,
    radiusM: collapseRadius(body.rsM * PRESET_COLLAPSE_START_RS, body.rsM, progress),
    collapsed: false,
  };
}

/** How much larger or smaller the star is drawn at a sandbox mass (1 = catalog size). */
export function sandboxDisplayScale(body: CelestialBody, solarMass: number): number {
  if (SANDBOX_RADIUS_EXPONENT === 0) return 1;
  const m = clampSolarMass(solarMass, body.massKg / M_SUN_KG);
  const s = 1 + (0.5 * Math.log(m / (body.massKg / M_SUN_KG))) / Math.log(SANDBOX_MAX_MSUN);
  return Math.min(1.5, Math.max(0.5, s));
}

/** Drawn radius of the event horizon for a collapsed sandbox star. */
export function horizonDisplayRadius(body: CelestialBody, solarMass: number): number {
  const m = clampSolarMass(solarMass, body.massKg / M_SUN_KG);
  return body.displayRadius * (0.22 + (0.33 * m) / SANDBOX_MAX_MSUN);
}
