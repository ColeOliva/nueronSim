export type SimulationSample = {
  time: number;
  voltage: number;
  stimulus: number;
  sodiumCurrent: number;
  potassiumCurrent: number;
  leakCurrent: number;
  sodiumOpenChannels: number;
  potassiumOpenChannels: number;
  sodiumOpenProbability: number;
  potassiumOpenProbability: number;
  mFraction: number;
  hFraction: number;
  nFraction: number;
};

export type SimulationOptions = {
  seed: number;
  inputCurrent: number;
  sodiumChannels: number;
  potassiumChannels: number;
};

export type SimulationResult = {
  dt: number;
  duration: number;
  seed: number;
  options: SimulationOptions;
  samples: SimulationSample[];
};

export type GateTransition = {
  name: string;
  alpha: number;
  beta: number;
  openProbability: number;
  closeProbability: number;
};

const DT = 0.01;
const DURATION = 50;
const CAPACITANCE = 1;
const MAX_SODIUM_CONDUCTANCE = 120;
const MAX_POTASSIUM_CONDUCTANCE = 36;
const SODIUM_REVERSAL = 50;
const POTASSIUM_REVERSAL = -77;
const LEAK_REVERSAL = -54.4;
const LEAK_CONDUCTANCE = 0.3;
const PULSE_START = 5;
const PULSE_END = 7;

function vtrap(value: number, scale: number) {
  if (Math.abs(value) < 1e-6) return scale;
  return value / Math.expm1(value / scale);
}

function gateRates(voltage: number) {
  const relativeVoltage = voltage + 65;
  return {
    m: {
      alpha: 0.1 * vtrap(25 - relativeVoltage, 10),
      beta: 4 * Math.exp(-relativeVoltage / 18),
    },
    h: {
      alpha: 0.07 * Math.exp(-relativeVoltage / 20),
      beta: 1 / (Math.exp((30 - relativeVoltage) / 10) + 1),
    },
    n: {
      alpha: 0.01 * vtrap(10 - relativeVoltage, 10),
      beta: 0.125 * Math.exp(-relativeVoltage / 80),
    },
  };
}

export function getHhGateRates(voltage: number) {
  if (!Number.isFinite(voltage)) throw new RangeError("Voltage must be finite.");
  return gateRates(voltage);
}

export function getGateTransitions(voltage: number, dt: number): GateTransition[] {
  if (!Number.isFinite(voltage)) throw new RangeError("Voltage must be finite.");
  if (!Number.isFinite(dt) || dt <= 0) throw new RangeError("Time step must be positive and finite.");
  const rates = gateRates(voltage);
  return (["m", "h", "n"] as const).map((name) => {
    const { alpha, beta } = rates[name];
    return {
      name,
      alpha,
      beta,
      openProbability: 1 - Math.exp(-alpha * dt),
      closeProbability: 1 - Math.exp(-beta * dt),
    };
  });
}

function makeRandom(seed: number) {
  let state = seed >>> 0;
  if (state === 0) state = 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function initializeGates(count: number, openProbability: number, random: () => number) {
  const gates = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    gates[i] = random() < openProbability ? 1 : 0;
  }
  return gates;
}

function steadyState(alpha: number, beta: number) {
  return alpha / (alpha + beta);
}

export function simulateNeuron(options: SimulationOptions): SimulationResult {
  const { seed, inputCurrent, sodiumChannels, potassiumChannels } = options;
  if (!Number.isInteger(seed) || seed < 1 || seed > 0xffffffff) {
    throw new RangeError("Seed must be an integer between 1 and 4294967295.");
  }
  if (!Number.isFinite(inputCurrent) || inputCurrent < 0 || inputCurrent > 30) {
    throw new RangeError("Input current must be between 0 and 30 µA/cm².");
  }
  if (!Number.isInteger(sodiumChannels) || sodiumChannels < 120 || sodiumChannels > 2400) {
    throw new RangeError("Sodium channel count must be between 120 and 2400.");
  }
  if (!Number.isInteger(potassiumChannels) || potassiumChannels < 72 || potassiumChannels > 1440) {
    throw new RangeError("Potassium channel count must be between 72 and 1440.");
  }

  const random = makeRandom(seed);
  const initialRates = gateRates(-65);
  const mGates = initializeGates(sodiumChannels * 3, steadyState(initialRates.m.alpha, initialRates.m.beta), random);
  const hGates = initializeGates(sodiumChannels, steadyState(initialRates.h.alpha, initialRates.h.beta), random);
  const nGates = initializeGates(potassiumChannels * 4, steadyState(initialRates.n.alpha, initialRates.n.beta), random);
  const samples: SimulationSample[] = [];
  const stepCount = Math.round(DURATION / DT);
  let voltage = -65;

  for (let step = 0; step <= stepCount; step += 1) {
    const time = step * DT;
    let sodiumOpenChannels = 0;
    let potassiumOpenChannels = 0;
    let mOpenGates = 0;
    let hOpenGates = 0;
    let nOpenGates = 0;

    for (let channel = 0; channel < sodiumChannels; channel += 1) {
      const base = channel * 3;
      const isOpen = mGates[base] && mGates[base + 1] && mGates[base + 2] && hGates[channel];
      if (isOpen) sodiumOpenChannels += 1;
      mOpenGates += mGates[base] + mGates[base + 1] + mGates[base + 2];
      hOpenGates += hGates[channel];
    }

    for (let channel = 0; channel < potassiumChannels; channel += 1) {
      const base = channel * 4;
      const isOpen = nGates[base] && nGates[base + 1] && nGates[base + 2] && nGates[base + 3];
      if (isOpen) potassiumOpenChannels += 1;
      nOpenGates += nGates[base] + nGates[base + 1] + nGates[base + 2] + nGates[base + 3];
    }

    const mFraction = mOpenGates / (sodiumChannels * 3);
    const hFraction = hOpenGates / sodiumChannels;
    const nFraction = nOpenGates / (potassiumChannels * 4);
    const sodiumOpenProbability = mFraction ** 3 * hFraction;
    const potassiumOpenProbability = nFraction ** 4;
    const sodiumCurrent = MAX_SODIUM_CONDUCTANCE
      * (sodiumOpenChannels / sodiumChannels)
      * (voltage - SODIUM_REVERSAL);
    const potassiumCurrent = MAX_POTASSIUM_CONDUCTANCE
      * (potassiumOpenChannels / potassiumChannels)
      * (voltage - POTASSIUM_REVERSAL);
    const leakCurrent = LEAK_CONDUCTANCE * (voltage - LEAK_REVERSAL);
    const stimulus = time >= PULSE_START && time < PULSE_END ? inputCurrent : 0;

    samples.push({
      time,
      voltage,
      stimulus,
      sodiumCurrent,
      potassiumCurrent,
      leakCurrent,
      sodiumOpenChannels,
      potassiumOpenChannels,
      sodiumOpenProbability,
      potassiumOpenProbability,
      mFraction,
      hFraction,
      nFraction,
    });

    if (step === stepCount) break;

    voltage += (DT / CAPACITANCE)
      * (stimulus - sodiumCurrent - potassiumCurrent - leakCurrent);

    const rates = gateRates(samples[samples.length - 1].voltage);
    const mOpenProbability = 1 - Math.exp(-rates.m.alpha * DT);
    const mCloseProbability = 1 - Math.exp(-rates.m.beta * DT);
    const hOpenProbability = 1 - Math.exp(-rates.h.alpha * DT);
    const hCloseProbability = 1 - Math.exp(-rates.h.beta * DT);
    const nOpenProbability = 1 - Math.exp(-rates.n.alpha * DT);
    const nCloseProbability = 1 - Math.exp(-rates.n.beta * DT);

    for (let gate = 0; gate < mGates.length; gate += 1) {
      const wasOpen = mGates[gate] === 1;
      const transitionProbability = wasOpen ? mCloseProbability : mOpenProbability;
      if (random() < transitionProbability) mGates[gate] = wasOpen ? 0 : 1;
    }
    for (let gate = 0; gate < hGates.length; gate += 1) {
      const wasOpen = hGates[gate] === 1;
      const transitionProbability = wasOpen ? hCloseProbability : hOpenProbability;
      if (random() < transitionProbability) hGates[gate] = wasOpen ? 0 : 1;
    }
    for (let gate = 0; gate < nGates.length; gate += 1) {
      const wasOpen = nGates[gate] === 1;
      const transitionProbability = wasOpen ? nCloseProbability : nOpenProbability;
      if (random() < transitionProbability) nGates[gate] = wasOpen ? 0 : 1;
    }
  }

  return { dt: DT, duration: DURATION, seed, options, samples };
}
