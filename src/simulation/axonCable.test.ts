import { describe, expect, it } from "vitest";
import { simulateAxon } from "./axonCable";

describe("multicompartment axon cable", () => {
  it("propagates a suprathreshold action potential down the compartment chain", () => {
    const result = simulateAxon(30);
    const arrivalTimes = Array.from({ length: result.compartments }, (_, compartment) =>
      result.samples.find((sample) => sample.voltages[compartment] > 0)?.time,
    );

    expect(result.samples).toHaveLength(4001);
    expect(arrivalTimes.every((time) => time !== undefined)).toBe(true);
    expect(arrivalTimes[0]).toBeGreaterThanOrEqual(5);
    expect(arrivalTimes[0]).toBeLessThan(8);
    expect(arrivalTimes[Math.floor(result.compartments / 2)]).toBeGreaterThan(10);
    expect(arrivalTimes[Math.floor(result.compartments / 2)]).toBeLessThan(12.5);
    expect(arrivalTimes[result.compartments - 1]).toBeLessThan(result.duration);
    for (let compartment = 1; compartment < arrivalTimes.length; compartment += 1) {
      expect(arrivalTimes[compartment]).toBeGreaterThan(arrivalTimes[compartment - 1]!);
    }
  });

  it("remains at rest without a stimulus and rejects invalid input", () => {
    const result = simulateAxon(0);
    let maximumVoltage = -Infinity;
    let minimumVoltage = Infinity;
    for (const sample of result.samples) {
      for (const voltage of sample.voltages) {
        maximumVoltage = Math.max(maximumVoltage, voltage);
        minimumVoltage = Math.min(minimumVoltage, voltage);
      }
    }

    expect(maximumVoltage).toBeLessThan(0);
    expect(maximumVoltage - minimumVoltage).toBeLessThan(0.1);
    expect(() => simulateAxon(31)).toThrow(RangeError);
    expect(() => simulateAxon(-1)).toThrow(RangeError);
    expect(() => simulateAxon(Number.NaN)).toThrow(RangeError);
  });
});
