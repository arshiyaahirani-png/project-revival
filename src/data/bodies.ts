export type SurfaceType =
  | 'star'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'gas'
  | 'ice';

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
  description: string;
}

const G = 6.674e-11; // m^3 kg^-1 s^-2
const C = 299792458; // m/s
export const EARTH_MASS = 5.972e24;
export const EARTH_RADIUS = 6.371e6;
export const EARTH_RS = 0.00887;
export const EARTH_G = (G * EARTH_MASS) / (EARTH_RADIUS * EARTH_RADIUS);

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
];

/** Angular speed (rad/s) for a body's orbit around the Sun, Kepler-flavored. */
export function orbitAngularSpeed(body: CelestialBody): number {
  if (!body.orbitRadius) return 0;
  return 0.05 * Math.pow(18 / body.orbitRadius, 1.5);
}

/* ---------- formatting ---------- */

export function formatMass(kg: number): string {
  return `${(kg / EARTH_MASS).toLocaleString('en-US', { maximumFractionDigits: 3 })} M\u2295`;
}

export function formatRadius(m: number): string {
  return `${(m / EARTH_RADIUS).toLocaleString('en-US', { maximumFractionDigits: 3 })} R\u2295`;
}

export function formatGravity(ms2: number): string {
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
