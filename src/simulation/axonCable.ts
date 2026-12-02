import { getHhGateRates } from "./hodgkinHuxley";

export type CableSample = {
  time: number;
  voltages: Float32Array;
};

export type CableResult = {
  dt: number;
  duration: number;
  compartments: number;
  axialCoupling: number;
  samples: CableSample[];
};

export const AXON_COMPARTMENTS = 40;

const DT = 0.01;
const DURATION = 40;
const COMPARTMENTS = AXON_COMPARTMENTS;
const AXIAL_COUPLING = 5;
const CAPACITANCE = 1;
const SODIUM_CONDUCTANCE = 120;
const POTASSIUM_CONDUCTANCE = 36;
const LEAK_CONDUCTANCE = 0.3;
const SODIUM_REVERSAL = 50;
const POTASSIUM_REVERSAL = -77;
const LEAK_REVERSAL = -54.4;
const STIMULUS_START = 5;
const STIMULUS_END = 7;

function steadyState(alpha: number, beta: number) {
  return alpha / (alpha + beta);
}

export function simulateAxon(inputCurrent: number): CableResult {
  if (!Number.isFinite(inputCurrent) || inputCurrent < 0 || inputCurrent > 30) {
    throw new RangeError("Input current must be between 0 and 30 µA/cm².");
  }

  const voltage = new Float64Array(COMPARTMENTS).fill(-65);
  const m = new Float64Array(COMPARTMENTS);
  const h = new Float64Array(COMPARTMENTS);
  const n = new Float64Array(COMPARTMENTS);
  const initialRates = getHhGateRates(-65);
  m.fill(steadyState(initialRates.m.alpha, initialRates.m.beta));
  h.fill(steadyState(initialRates.h.alpha, initialRates.h.beta));
  n.fill(steadyState(initialRates.n.alpha, initialRates.n.beta));

  const nextVoltage = new Float64Array(COMPARTMENTS);
  const samples: CableSample[] = [];
  const stepCount = Math.round(DURATION / DT);

  for (let step = 0; step <= stepCount; step += 1) {
    const time = step * DT;
    samples.push({ time, voltages: Float32Array.from(voltage) });
    if (step === stepCount) break;

    for (let compartment = 0; compartment < COMPARTMENTS; compartment += 1) {
      const currentVoltage = voltage[compartment];
      const rates = getHhGateRates(currentVoltage);
      const sodiumCurrent = SODIUM_CONDUCTANCE * m[compartment] ** 3 * h[compartment]
        * (currentVoltage - SODIUM_REVERSAL);
      const potassiumCurrent = POTASSIUM_CONDUCTANCE * n[compartment] ** 4
        * (currentVoltage - POTASSIUM_REVERSAL);
      const leakCurrent = LEAK_CONDUCTANCE * (currentVoltage - LEAK_REVERSAL);
      const leftVoltage = compartment > 0 ? voltage[compartment - 1] : currentVoltage;
      const rightVoltage = compartment < COMPARTMENTS - 1
        ? voltage[compartment + 1]
        : currentVoltage;
      const axialCurrent = AXIAL_COUPLING * (leftVoltage - 2 * currentVoltage + rightVoltage);
      const stimulus = compartment === 0 && time >= STIMULUS_START && time < STIMULUS_END
        ? inputCurrent
        : 0;

      nextVoltage[compartment] = currentVoltage + (DT / CAPACITANCE)
        * (stimulus - sodiumCurrent - potassiumCurrent - leakCurrent + axialCurrent);
      m[compartment] += DT * (
        rates.m.alpha * (1 - m[compartment]) - rates.m.beta * m[compartment]
      );
      h[compartment] += DT * (
        rates.h.alpha * (1 - h[compartment]) - rates.h.beta * h[compartment]
      );
      n[compartment] += DT * (
        rates.n.alpha * (1 - n[compartment]) - rates.n.beta * n[compartment]
      );
    }

    voltage.set(nextVoltage);
  }

  return {
    dt: DT,
    duration: DURATION,
    compartments: COMPARTMENTS,
    axialCoupling: AXIAL_COUPLING,
    samples,
  };
}
