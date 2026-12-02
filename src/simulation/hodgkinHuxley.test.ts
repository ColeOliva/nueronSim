import { describe, expect, it } from "vitest";
import { getGateTransitions, simulateNeuron } from "./hodgkinHuxley";

const testOptions = {
  seed: 3,
  inputCurrent: 12,
  sodiumChannels: 1200,
  potassiumChannels: 720,
};

describe("stochastic Hodgkin–Huxley membrane model", () => {
  it("keeps gate transition rates and probabilities finite at rate singularities", () => {
    const transitions = getGateTransitions(-40, 0.01);
    const sodiumActivation = transitions.find((gate) => gate.name === "m");

    expect(sodiumActivation?.alpha).toBe(1);
    for (const gate of transitions) {
      expect(Number.isFinite(gate.alpha)).toBe(true);
      expect(Number.isFinite(gate.beta)).toBe(true);
      expect(gate.openProbability).toBeGreaterThanOrEqual(0);
      expect(gate.openProbability).toBeLessThanOrEqual(1);
      expect(gate.closeProbability).toBeGreaterThanOrEqual(0);
      expect(gate.closeProbability).toBeLessThanOrEqual(1);
    }
  });

  it("repeats seeded trials and responds to a brief suprathreshold stimulus", () => {
    const stimulated = simulateNeuron(testOptions);
    const repeated = simulateNeuron(testOptions);
    const unstimulated = simulateNeuron({ ...testOptions, inputCurrent: 0 });
    const stimulatedPeak = Math.max(
      ...stimulated.samples
        .filter((sample) => sample.time >= 5 && sample.time <= 10)
        .map((sample) => sample.voltage),
    );
    const unstimulatedPeak = Math.max(...unstimulated.samples.map((sample) => sample.voltage));

    expect(stimulated.samples).toEqual(repeated.samples);
    expect(stimulated.samples).toHaveLength(5001);
    expect(stimulated.samples[0].voltage).toBe(-65);
    expect(stimulatedPeak).toBeGreaterThan(0);
    expect(unstimulatedPeak).toBeLessThan(0);
    expect(stimulated.samples.every((sample) => Number.isFinite(sample.voltage))).toBe(true);
  });

  it("rejects invalid simulation inputs", () => {
    expect(() => simulateNeuron({ ...testOptions, inputCurrent: 31 })).toThrow(RangeError);
    expect(() => getGateTransitions(-65, 0)).toThrow(RangeError);
  });
});
