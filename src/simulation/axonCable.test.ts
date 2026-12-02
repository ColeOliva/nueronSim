import { describe, expect, it } from "vitest";
import { simulateAxon, simulateNeuronGroup } from "./axonCable";

describe("multicompartment axon cable", () => {
  it("propagates a suprathreshold action potential down the compartment chain", () => {
    const result = simulateAxon(30);
    const arrivalTimes = Array.from({ length: result.compartments }, (_, compartment) =>
      result.samples.find((sample) => sample.voltages[compartment] > 0)?.time,
    );

    expect(result.samples).toHaveLength(5001);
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

  it("passes excitation through a three-neuron circuit with a direct inhibitory branch", () => {
    const result = simulateNeuronGroup(30);
    const arrivalTimes = Array.from({ length: result.samples[0].voltages.length }, (_, neuron) =>
      result.samples.find((sample) => sample.voltages[neuron].some((voltage) => voltage > 0))?.time,
    );
    const excitatoryEvents = result.connections
      .map((connection, index) => ({ connection, index }))
      .filter(({ connection }) => connection.type === "excitatory")
      .map(({ index }) => result.samples.some((sample) => sample.synapticConductances[index] > 0));
    const inhibitoryIndex = result.connections.findIndex((connection) => connection.type === "inhibitory");
    const terminalSpikeTime = result.samples.find((sample) => sample.voltages[0][result.compartments - 1] > 0)?.time;
    const firstExcitatoryEventTime = result.samples.find((sample) => sample.synapticConductances[0] > 0)?.time;

    expect(arrivalTimes).toHaveLength(3);
    expect(arrivalTimes.every((time) => time !== undefined)).toBe(true);
    expect(arrivalTimes[1]).toBeGreaterThan(arrivalTimes[0]!);
    expect(arrivalTimes[2]).toBeGreaterThan(arrivalTimes[1]!);
    expect(excitatoryEvents).toEqual([true, true]);
    expect(result.samples.some((sample) => sample.synapticConductances[inhibitoryIndex] > 0)).toBe(true);
    expect(terminalSpikeTime).toBeDefined();
    expect(firstExcitatoryEventTime! - terminalSpikeTime!).toBeCloseTo(result.connections[0].delay, 1);
  });

  it("remains at rest without a stimulus and rejects invalid input", () => {
    const result = simulateAxon(0);
    const network = simulateNeuronGroup(0);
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
    expect(network.samples.every((sample) =>
      sample.voltages.every((voltages) => Array.from(voltages).every((voltage) => voltage < 0))
      && Array.from(sample.synapticConductances).every((conductance) => conductance === 0),
    )).toBe(true);
    expect(() => simulateAxon(31)).toThrow(RangeError);
    expect(() => simulateAxon(-1)).toThrow(RangeError);
    expect(() => simulateAxon(Number.NaN)).toThrow(RangeError);
  });
});
