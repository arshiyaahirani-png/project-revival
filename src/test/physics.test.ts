import { describe, expect, it } from "vitest";

import {
  BODIES,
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
