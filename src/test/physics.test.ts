import { describe, expect, it } from "vitest";

import {
  BLACK_HOLE_MSUN,
  BODIES,
  COLLAPSE_DURATION_MS,
  M_SUN_KG,
  clampSolarMass,
  collapseEase,
  collapseRadius,
  formatExact,
  formatFactor,
  presetCollapseBody,
  referenceCheck,
  sandboxBody,
  schwarzschildRadius,
  stellarStage,
  EARTH_MASS,
  EARTH_RADIUS,
  dilationFactor,
  escapeVelocity,
  formatLag,
  orbitAngularSpeed,
  redshift,
  surfaceGravity,
} from "@/data/bodies";

describe("spacetime physics", () => {
  it("computes surface gravity as GM/r²", () => {
    expect(surfaceGravity(EARTH_MASS, EARTH_RADIUS)).toBeCloseTo(9.82, 2);
  });

  it("computes escape velocity as √(2GM/r)", () => {
    expect(escapeVelocity(EARTH_MASS, EARTH_RADIUS) / 1000).toBeCloseTo(11.19, 1);
  });

  it("computes time dilation as √(1 − Rs/r)", () => {
    expect(dilationFactor(1, 4)).toBeCloseTo(Math.sqrt(0.75), 12);
  });

  it("never returns NaN, even inside the Schwarzschild radius", () => {
    expect(dilationFactor(10, 1)).toBeCloseTo(0.001, 12);
    expect(Number.isFinite(redshift(10, 1))).toBe(true);
  });

  it("computes redshift as (1 − Rs/r)^(−1/2) − 1", () => {
    expect(redshift(1, 4)).toBeCloseTo(1 / Math.sqrt(0.75) - 1, 12);
  });

  it("makes inner planets orbit faster than outer ones", () => {
    const speed = (id: string) => orbitAngularSpeed(BODIES.find((b) => b.id === id)!);
    expect(speed("mercury")).toBeGreaterThan(speed("earth"));
    expect(speed("earth")).toBeGreaterThan(speed("neptune"));
    expect(speed("sun")).toBe(0);
  });

  it("formats time lag adaptively from seconds down to scientific notation", () => {
    expect(formatLag(2)).toBe("2 s");
    expect(formatLag(0.002)).toBe("2 ms");
    expect(formatLag(0.000002)).toBe("2 µs");
    expect(formatLag(2e-9)).toBe("2.000e-9 s");
  });
});

describe("star catalog", () => {
  const catalog: Array<[string, number, number]> = [
    ["rigel", 4.176e31, 5.157e10],
    ["canopus", 1.69e31, 4.938e10],
    ["alpha-centauri-a", 2.187e30, 8.485e8],
    ["arcturus", 2.148e30, 1.767e10],
    ["vega", 4.255e30, 1.642e9],
    ["capella", 5.11e30, 8.332e9],
    ["aldebaran", 2.307e30, 3.074e10],
    ["spica", 2.038e31, 5.195e9],
    ["antares", 2.386e31, 4.924e11],
    ["deneb", 3.778e31, 1.412e11],
  ];

  it.each(catalog)("lists %s with the exact SI mass and radius", (id, massKg, radiusM) => {
    const star = BODIES.find((b) => b.id === id);
    expect(star?.massKg).toBe(massKg);
    expect(star?.radiusM).toBe(radiusM);
  });

  it("keeps the Sun, Sirius A and Betelgeuse unchanged", () => {
    const pick = (id: string) => BODIES.find((b) => b.id === id);
    expect(pick("sun")).toMatchObject({ massKg: 1.9885e30, radiusM: 6.9634e8, rsM: 2953 });
    expect(pick("sirius")).toMatchObject({ massKg: 4.018e30, radiusM: 1.19e9, rsM: 5968 });
    expect(pick("betelgeuse")).toMatchObject({ massKg: 3.28e31, radiusM: 6.17e11, rsM: 48715 });
  });

  it("hardcodes every star's Schwarzschild radius as 2GM/c²", () => {
    for (const star of BODIES.filter((b) => b.luminous)) {
      const expected = schwarzschildRadius(star.massKg);
      expect(Math.abs(star.rsM - expected) / expected).toBeLessThan(0.0002);
    }
  });
});

describe("stellar mass & collapse sandbox", () => {
  const sun = BODIES.find((b) => b.id === "sun")!;

  it("sets mass to solarMass × M_SUN_KG and recomputes Rs = 2GM/c²", () => {
    const star = sandboxBody(sun, 20, false);
    expect(star.massKg).toBe(20 * M_SUN_KG);
    expect(star.rsM).toBeCloseTo(schwarzschildRadius(20 * M_SUN_KG), 6);
    expect(star.rsM).toBeCloseTo(59065.02, 1);
  });

  it("keeps a star's catalog radius while only its mass changes", () => {
    const rigel = BODIES.find((b) => b.id === "rigel")!;
    for (const m of [1, 8, 20, 24.9]) {
      expect(sandboxBody(rigel, m, false).radiusM).toBe(rigel.radiusM);
    }
    // collapse starts from that same radius and ends at Rs
    expect(sandboxBody(rigel, 30, true, 0).radiusM).toBe(rigel.radiusM);
    expect(sandboxBody(rigel, 30, true, 1).radiusM).toBe(schwarzschildRadius(30 * M_SUN_KG));
  });

  it("keeps the slider inside 1–40 solar masses and survives bad input", () => {
    expect(clampSolarMass(0)).toBe(1);
    expect(clampSolarMass(99)).toBe(40);
    expect(clampSolarMass(Number.NaN, 2.5)).toBe(2.5);
    expect(clampSolarMass(Number.NaN, Number.NaN)).toBe(1);
  });

  it("names the stage from the mass thresholds", () => {
    expect(stellarStage(1, false).key).toBe("stable");
    expect(stellarStage(8, false).key).toBe("massive");
    expect(stellarStage(20, false).key).toBe("supergiant");
    expect(stellarStage(BLACK_HOLE_MSUN, true).key).toBe("black-hole");
  });

  it("turns a collapsed star into a horizon at Rs with finite time dilation for the probe", () => {
    const hole = sandboxBody(sun, 40, true);
    expect(hole.radiusM).toBe(hole.rsM);
    expect(hole.collapsed).toBe(true);
    // closest probe distance on the slider is 1.2 radii
    const factor = dilationFactor(hole.rsM, hole.radiusM * 1.2);
    expect(factor).toBeCloseTo(Math.sqrt(1 - 1 / 1.2), 12);
    expect(Number.isFinite(redshift(hole.rsM, hole.radiusM * 1.2))).toBe(true);
    // even exactly on the horizon nothing divides by zero
    expect(Number.isFinite(dilationFactor(hole.rsM, hole.radiusM))).toBe(true);
    expect(Number.isFinite(redshift(hole.rsM, hole.radiusM))).toBe(true);
  });

  it("leaves the catalog body untouched so Reset Body restores it", () => {
    const before = { ...sun };
    sandboxBody(sun, 40, true);
    expect(sun).toEqual(before);
  });
});

describe("black hole case studies", () => {
  const presets: Array<[string, number]> = [
    ["sag-a", 8.54e36],
    ["m87-star", 1.29e40],
    ["cygnus-x1", 4.22e31],
  ];

  it.each(presets)("lists %s with its exact mass and a radius equal to Rs = 2GM/c²", (id, massKg) => {
    const hole = BODIES.find((b) => b.id === id);
    expect(hole?.massKg).toBe(massKg);
    expect(hole?.blackHole).toBe(true);
    expect(hole?.radiusM).toBe(hole?.rsM);
    const expected = schwarzschildRadius(massKg);
    expect(Math.abs((hole?.rsM ?? 0) - expected) / expected).toBeLessThan(0.0002);
  });

  it.each(presets)("gives %s finite time dilation and redshift for the probe", (id) => {
    const hole = BODIES.find((b) => b.id === id)!;
    expect(dilationFactor(hole.rsM, hole.radiusM * 1.2)).toBeCloseTo(Math.sqrt(1 - 1 / 1.2), 12);
    expect(Number.isFinite(redshift(hole.rsM, hole.radiusM))).toBe(true);
    expect(Number.isFinite(surfaceGravity(hole.massKg, hole.radiusM))).toBe(true);
  });

  it("offers no mass sandbox for black holes (only luminous stars get it)", () => {
    expect(BODIES.filter((b) => b.blackHole).every((b) => !b.luminous)).toBe(true);
  });
});

describe("collapse transition", () => {
  const sun = BODIES.find((b) => b.id === "sun")!;

  it("runs collapseProgress over about 2.5 seconds", () => {
    expect(COLLAPSE_DURATION_MS).toBe(2500);
  });

  it("contracts the core from the star's radius to Rs without a jump", () => {
    expect(collapseRadius(1e9, 1e4, 0)).toBe(1e9);
    expect(collapseRadius(1e9, 1e4, 1)).toBe(1e4);
    let last = Infinity;
    for (let i = 0; i <= 50; i++) {
      const r = collapseRadius(1e9, 1e4, i / 50);
      expect(r).toBeLessThanOrEqual(last);
      // no step shrinks the core by more than half: smooth, not a pop
      if (i > 0) expect(r / last).toBeGreaterThan(0.5);
      last = r;
    }
  });

  it("never returns NaN for bad input", () => {
    expect(collapseRadius(Number.NaN, 1e4, 0.5)).toBe(1e4);
    expect(collapseRadius(1e9, 0, 0.5)).toBe(0);
    expect(Number.isFinite(collapseRadius(1e9, 1e4, Number.NaN))).toBe(true);
    expect(collapseEase(-3)).toBe(0);
    expect(collapseEase(9)).toBe(1);
  });

  it("slows the probe clock and raises redshift steadily while a star collapses", () => {
    let lastFactor = 1;
    let lastZ = -1;
    for (let i = 0; i <= 20; i++) {
      const b = sandboxBody(sun, 30, true, i / 20);
      const f = dilationFactor(b.rsM, b.radiusM * 4);
      const z = redshift(b.rsM, b.radiusM * 4);
      expect(Number.isFinite(f) && Number.isFinite(z)).toBe(true);
      expect(f).toBeLessThanOrEqual(lastFactor);
      expect(z).toBeGreaterThanOrEqual(lastZ);
      lastFactor = f;
      lastZ = z;
    }
    expect(sandboxBody(sun, 30, true, 0.5).collapsed).toBeUndefined();
    expect(sandboxBody(sun, 30, true, 1).collapsed).toBe(true);
    expect(lastFactor).toBeCloseTo(Math.sqrt(0.75), 12);
  });

  it("replays a black hole preset's formation down to its catalog horizon", () => {
    const hole = BODIES.find((b) => b.id === "cygnus-x1")!;
    expect(presetCollapseBody(hole, 0).radiusM).toBeCloseTo(hole.rsM * 100, 3);
    expect(presetCollapseBody(hole, 1)).toBe(hole);
    expect(presetCollapseBody(sun, 0.3)).toBe(sun);
  });
});

describe("reference check", () => {
  it("reports Rs and √(1 − Rs/r) at the probe radius", () => {
    const sun = BODIES.find((b) => b.id === "sun")!;
    const ref = referenceCheck(sun.rsM, sun.radiusM, 4);
    expect(ref.rsM).toBe(2953);
    expect(ref.probeRadiusM).toBe(6.9634e8 * 4);
    expect(ref.factor).toBeCloseTo(Math.sqrt(1 - 2953 / (6.9634e8 * 4)), 15);
  });

  it("never shows NaN or Infinity, for every body and for broken input", () => {
    for (const b of BODIES) {
      for (const d of [1.2, 4, 60]) {
        const ref = referenceCheck(b.rsM, b.radiusM, d);
        const text = [formatExact(ref.rsM), formatExact(ref.probeRadiusM), formatFactor(ref.factor), formatExact(ref.redshift)].join(" ");
        expect(text).not.toMatch(/NaN|Infinity/);
      }
    }
    const bad = referenceCheck(Number.NaN, 0, Number.POSITIVE_INFINITY);
    expect(bad).toEqual({ rsM: 0, probeRadiusM: 0, factor: 1, redshift: 0 });
    expect(formatFactor(Number.NaN) + formatExact(Number.POSITIVE_INFINITY)).not.toMatch(/NaN|Infinity/);
  });
});
