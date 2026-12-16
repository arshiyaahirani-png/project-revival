import * as THREE from 'three';

/** '#rrggbb' -> [r, g, b] (0-255). */
function hexRgb(hex: string | undefined): [number, number, number] {
  const h = hex ?? '#000000';
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

/** Simple value-noise helper: smooth pseudo-random field sampled with bilinear interpolation. */
function makeNoise(seed: number) {
  const perm = new Uint8Array(512);
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 512; i++) perm[i] = i & 255;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const swap = perm[i] ?? 0;
    perm[i] = perm[j] ?? 0;
    perm[j] = swap;
  }
  const grid = (x: number, y: number) => (perm[((perm[x & 255] ?? 0) + (y & 255)) & 255] ?? 0) / 255;
  return function noise(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = grid(xi, yi), b = grid(xi + 1, yi), c = grid(xi, yi + 1), d = grid(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

function fbm(noise: (x: number, y: number) => number, x: number, y: number, octaves = 5): number {
  let val = 0, amp = 0.5, freq = 1;
  for (let o = 0; o < octaves; o++) {
    val += amp * noise(x * freq, y * freq);
    amp *= 0.5;
    freq *= 2;
  }
  return val;
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Draws pixel data on top of what is already on the canvas (putImageData would replace it). */
function overlay(ctx: CanvasRenderingContext2D, data: ImageData) {
  const layer = document.createElement('canvas');
  layer.width = data.width;
  layer.height = data.height;
  layer.getContext('2d')!.putImageData(data, 0, 0);
  ctx.drawImage(layer, 0, 0);
}

const T = 1024, H = 512;

/* ---------------- Rocky planets ---------------- */

function rockyTexture(
  base: string[],
  opts: { craters?: number; caps?: string; cratersColor?: string; darkPatches?: string[]; canyons?: number }
): THREE.CanvasTexture {
  const noise = makeNoise(1234 + base.length);
  return canvasTexture(T, H, (ctx) => {
    // base gradient fill
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, base[0] ?? '#000000');
    grad.addColorStop(1, base[base.length - 1] ?? '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, T, H);

    // large-scale mottling
    const img = ctx.getImageData(0, 0, T, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < T; x++) {
        const n = fbm(noise, (x / T) * 12, (y / H) * 6, 5);
        const idx = (y * T + x) * 4;
        const shade = 0.75 + n * 0.5;
        img.data[idx] = Math.min(255, (img.data[idx] ?? 0) * shade);
        img.data[idx + 1] = Math.min(255, (img.data[idx + 1] ?? 0) * shade);
        img.data[idx + 2] = Math.min(255, (img.data[idx + 2] ?? 0) * shade);
      }
    }
    ctx.putImageData(img, 0, 0);

    // dark volcanic / albedo patches
    if (opts.darkPatches) {
      for (let i = 0; i < 40; i++) {
        const x = noise(i, 0) * T, y = noise(i, 7) * H;
        const r = 30 + noise(i, 13) * 120;
        const g2 = ctx.createRadialGradient(x, y, 0, x, y, r);
        g2.addColorStop(0, opts.darkPatches[i % opts.darkPatches.length] + '55');
        g2.addColorStop(1, 'transparent');
        ctx.fillStyle = g2;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }

    // canyon streaks (Mars-style fissures)
    if (opts.canyons) {
      for (let i = 0; i < opts.canyons; i++) {
        let cx = noise(i + 200, 2) * T;
        let cy = noise(i + 200, 9) * H;
        ctx.strokeStyle = 'rgba(40,16,8,0.3)';
        ctx.lineWidth = 2 + noise(i + 200, 4) * 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let seg = 0; seg < 6; seg++) {
          cx += (noise(i + 200, 20 + seg) - 0.5) * 160;
          cy += (noise(i + 200, 40 + seg) - 0.5) * 60;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    }

    // craters
    if (opts.craters) {
      for (let i = 0; i < opts.craters; i++) {
        const x = noise(i + 50, 1) * T, y = noise(i + 50, 3) * H;
        const r = 2 + Math.pow(noise(i + 50, 5), 3) * 26;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = opts.cratersColor ?? 'rgba(0,0,0,0.22)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // polar caps
    if (opts.caps) {
      const cg = ctx.createLinearGradient(0, 0, 0, H);
      cg.addColorStop(0, opts.caps);
      cg.addColorStop(0.12, 'transparent');
      cg.addColorStop(0.88, 'transparent');
      cg.addColorStop(1, opts.caps);
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, T, H);
    }
  });
}

/* ---------------- Earth ---------------- */

function earthTexture(): THREE.CanvasTexture {
  const n1 = makeNoise(42);
  const n2 = makeNoise(777);
  const n3 = makeNoise(314);
  return canvasTexture(T, H, (ctx) => {
    // ocean base with depth variation
    const oc = ctx.createLinearGradient(0, 0, 0, H);
    oc.addColorStop(0, '#0d3054');
    oc.addColorStop(0.5, '#1b5c8a');
    oc.addColorStop(1, '#0d3054');
    ctx.fillStyle = oc;
    ctx.fillRect(0, 0, T, H);

    // continents via thresholded fbm
    const land = ctx.createImageData(T, H);
    for (let y = 0; y < H; y++) {
      const lat = Math.abs(y / H - 0.5) * 2; // 0 equator, 1 poles
      for (let x = 0; x < T; x++) {
        const e = fbm(n1, (x / T) * 9, (y / H) * 4.5, 6);
        const edge = fbm(n2, (x / T) * 20, (y / H) * 10, 3) * 0.12;
        const h = e + edge - 0.52;
        if (h > 0) {
          const idx = (y * T + x) * 4;
          // green at equator/temperate, tundra near poles, mountains white
          const mountain = h > 0.16;
          if (mountain) {
            land.data[idx] = 225; land.data[idx + 1] = 226; land.data[idx + 2] = 228;
          } else if (lat > 0.78) {
            land.data[idx] = 208; land.data[idx + 1] = 214; land.data[idx + 2] = 218;
          } else if (lat < 0.16) {
            land.data[idx] = 54; land.data[idx + 1] = 110; land.data[idx + 2] = 46;
          } else {
            // mix green/brown terrain (forests vs arid land)
            const dry = fbm(n3, (x / T) * 6, (y / H) * 3, 3);
            land.data[idx] = 62 + dry * 70;
            land.data[idx + 1] = 124 + dry * 20;
            land.data[idx + 2] = 58;
          }
          land.data[idx + 3] = 255;
        }
      }
    }
    overlay(ctx, land);

    // subtle ocean shading
    const shade = ctx.createImageData(T, H);
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < T; x += 1) {
        const n = fbm(n2, (x / T) * 30, (y / H) * 15, 2);
        const idx = (y * T + x) * 4;
        if (land.data[idx + 3] === 0 && n > 0.72) {
          shade.data[idx] = 200; shade.data[idx + 1] = 225; shade.data[idx + 2] = 240;
          shade.data[idx + 3] = 26;
        }
      }
    }
    overlay(ctx, shade);
  });
}

function earthCloudTexture(): THREE.CanvasTexture {
  const n = makeNoise(2024);
  return canvasTexture(T, H, (ctx) => {
    const img = ctx.createImageData(T, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < T; x++) {
        const swirlX = x + Math.sin((y / H) * Math.PI * 3) * 24;
        const c = fbm(n, (swirlX / T) * 10, (y / H) * 5, 5);
        const a = Math.max(0, c - 0.55) * 2.2;
        const idx = (y * T + x) * 4;
        img.data[idx] = 255; img.data[idx + 1] = 255; img.data[idx + 2] = 255;
        img.data[idx + 3] = Math.min(230, a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

/* ---------------- Gas giants ---------------- */

function gasGiantTexture(palette: string[], spot: boolean, turbulence: number): THREE.CanvasTexture {
  const n = makeNoise(palette.length * 313 + (spot ? 5 : 0));
  return canvasTexture(T, H, (ctx) => {
    const img = ctx.createImageData(T, H);
    for (let y = 0; y < H; y++) {
      // band index drifts with noise for wavy edges
      const wobble = fbm(n, 3.7, (y / H) * 8, 3) * turbulence;
      const band = (y / H) * palette.length * 2.6 + wobble;
      const b0 = palette[Math.floor(band) % palette.length];
      const b1 = palette[(Math.floor(band) + 1) % palette.length];
      const f = band - Math.floor(band);
      const mix = (i: number) => {
        const cc0 = hexRgb(b0);
        const cc1 = hexRgb(b1);
        return (cc0[i] ?? 0) * (1 - f) + (cc1[i] ?? 0) * f;
      };
      for (let x = 0; x < T; x++) {
        const grain = fbm(n, (x / T) * 40, (y / H) * 90, 3) * 0.22 + 0.89;
        const idx = (y * T + x) * 4;
        img.data[idx] = Math.min(255, mix(0) * grain);
        img.data[idx + 1] = Math.min(255, mix(1) * grain);
        img.data[idx + 2] = Math.min(255, mix(2) * grain);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    if (spot) {
      const x = T * 0.3, y = H * 0.63, rx = 90, ry = 42;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      sg.addColorStop(0, 'rgba(178,64,38,0.95)');
      sg.addColorStop(0.7, 'rgba(178,64,38,0.55)');
      sg.addColorStop(1, 'rgba(178,64,38,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      // inner swirl
      ctx.strokeStyle = 'rgba(230,150,110,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  });
}

/* ---------------- Ice giants ---------------- */

function iceGiantTexture(palette: string[]): THREE.CanvasTexture {
  const n = makeNoise(palette.length * 97 + 11);
  return canvasTexture(T, H, (ctx) => {
    const img = ctx.createImageData(T, H);
    for (let y = 0; y < H; y++) {
      const band = (y / H) * palette.length;
      const b0 = palette[Math.floor(band) % palette.length];
      const b1 = palette[(Math.floor(band) + 1) % palette.length];
      const f = band - Math.floor(band);
      const cc0 = hexRgb(b0);
      const cc1 = hexRgb(b1);
      for (let x = 0; x < T; x++) {
        const streak = fbm(n, (x / T) * 14, (y / H) * 3, 4) * 0.3 + 0.85;
        const idx = (y * T + x) * 4;
        img.data[idx] = Math.min(255, (cc0[0] * (1 - f) + cc1[0] * f) * streak);
        img.data[idx + 1] = Math.min(255, (cc0[1] * (1 - f) + cc1[1] * f) * streak);
        img.data[idx + 2] = Math.min(255, (cc0[2] * (1 - f) + cc1[2] * f) * streak);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

/* ---------------- Stars (animated) ---------------- */

export interface StarMaterialHandles {
  onUpdate: (t: number) => void;
}

function starTexture(seed: number): { tex: THREE.CanvasTexture; cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; n: (x: number, y: number) => number } {
  const cv = document.createElement('canvas');
  cv.width = T; cv.height = H;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(T, H);
  const n = makeNoise(seed);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return { tex, cv, ctx, img, n };
}

function animateStar(
  star: ReturnType<typeof starTexture>,
  palette: string[],
  t: number,
  turbulence: number
) {
  const { ctx, img, n, cv } = star;
  const [cA, cB] = palette;
  const a = hexRgb(cA);
  const b = hexRgb(cB);
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < T; x += 2) {
      // time-scrolling turbulent plasma
      const q = fbm(n, (x / T) * 14 + t * 0.25, (y / H) * 7 + Math.sin(t * 0.3) * 0.4, 4);
      const granule = fbm(n, (x / T) * 60 - t * 0.5, (y / H) * 30, 2);
      const m = Math.min(1, Math.max(0, q * 0.75 + granule * turbulence));
      const idx = (y * T + x) * 4;
      const r = a[0] * (1 - m) + b[0] * m;
      const g = a[1] * (1 - m) + b[1] * m;
      const bl = a[2] * (1 - m) + b[2] * m;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i2 = ((y + dy) * T + (x + dx)) * 4;
          img.data[i2] = r; img.data[i2 + 1] = g; img.data[i2 + 2] = bl; img.data[i2 + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  star.tex.needsUpdate = true;
}

/* ---------------- Emissive glow sprite ---------------- */

export function glowSpriteTexture(color: string): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, color + 'cc');
    g.addColorStop(0.35, color + '55');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
}

/* ---------------- Black hole ---------------- */

/** Thin bright photon ring just outside the horizon (sprite spans ±1.6 horizon radii). */
export function photonRingTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (ctx) => {
    const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.62, 'rgba(0,0,0,0)');
    g.addColorStop(0.66, 'rgba(255,244,220,1)');
    g.addColorStop(0.7, 'rgba(255,190,110,0.75)');
    g.addColorStop(0.8, 'rgba(255,120,40,0.22)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  });
}

/** Radial strip for the accretion disk: x = distance from the inner edge. */
export function accretionDiskTexture(): THREE.CanvasTexture {
  const n = makeNoise(4242);
  return canvasTexture(512, 8, (ctx) => {
    for (let x = 0; x < 512; x++) {
      const f = x / 511;
      const streak = fbm(n, f * 34, 0.5, 4);
      const heat = Math.pow(1 - f, 1.6);
      const r = 255;
      const g = Math.round(110 + 140 * heat);
      const b = Math.round(30 + 200 * heat * heat);
      const edge = Math.min(1, f * 14) * Math.pow(1 - f, 1.3);
      const alpha = Math.max(0, Math.min(1, edge * (0.55 + streak * 0.9)));
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
      ctx.fillRect(x, 0, 1, 8);
    }
  });
}

/* ---------------- Ring texture (Saturn) ---------------- */

function ringTexture(): THREE.CanvasTexture {
  const n = makeNoise(8888);
  return canvasTexture(512, 8, (ctx) => {
    // horizontal strips: x = radius across ring
    for (let x = 0; x < 512; x++) {
      const bandN = fbm(n, x / 512 * 40, 0.5, 4);
      const gaps = Math.sin((x / 512) * 90) * 0.5 + 0.5;
      const alpha = Math.max(0, Math.min(1, bandN * 1.3 * (0.35 + gaps * 0.65)));
      const tone = 190 + bandN * 60;
      ctx.fillStyle = `rgba(${tone},${tone * 0.92},${tone * 0.78},${alpha.toFixed(3)})`;
      ctx.fillRect(x, 0, 1, 8);
    }
  });
}

/* ---------------- public API ---------------- */

export interface BodyVisuals {
  map?: THREE.CanvasTexture;
  cloudMap?: THREE.CanvasTexture;
  starAnim?: { update: (t: number) => void };
}

interface SurfaceSpec {
  surfaceType: string;
  palette?: string[];
  spot?: boolean;
  rings?: boolean;
  clouds?: boolean;
  starSeed?: number;
  granulation?: number;
}

export function buildBodyVisuals(spec: SurfaceSpec): BodyVisuals {
  switch (spec.surfaceType) {
    case 'earth': {
      const map = earthTexture();
      return spec.clouds ? { map, cloudMap: earthCloudTexture() } : { map };
    }
    case 'gas':
      return { map: gasGiantTexture(spec.palette!, !!spec.spot, 1.6) };
    case 'ice':
      return { map: iceGiantTexture(spec.palette!) };
    case 'mercury':
      return { map: rockyTexture(['#8a8580', '#6b6660', '#4d4a45'], { craters: 260, darkPatches: ['#3a3833'] }) };
    case 'venus':
      return { map: rockyTexture(['#e0c68e', '#c9a15e', '#b28747'], { darkPatches: ['#8a6a3a'] }) };
    case 'mars':
      return {
        map: rockyTexture(['#c1613b', '#9a4a2c', '#7a3a22'], {
          craters: 130,
          cratersColor: 'rgba(60,25,12,0.25)',
          darkPatches: ['#5e2c18', '#4a2413'],
          canyons: 14,
          caps: 'rgba(240,238,232,0.85)',
        }),
      };
    case 'star': {
      const pal = spec.palette ?? ['#ff9d20', '#ff5c07'];
      const seed = spec.starSeed ?? (spec.spot ? 555 : 31415 + pal.length);
      const star = starTexture(seed);
      // Betelgeuse = smoother, Sun/Sirius = more granulation
      const turbulence = spec.granulation ?? (spec.spot ? 0.55 : 0.9);
      return {
        map: star.tex,
        starAnim: {
          update: (t: number) => animateStar(star, pal, t, turbulence),
        },
      };
    }
    default:
      return {};
  }
}

export { ringTexture };
