import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Activity, AudioLines, Pause, Play, RotateCcw, Sigma } from "lucide-react";
import {
  getGateTransitions,
  simulateNeuron,
  type SimulationOptions,
  type SimulationResult,
  type SimulationSample,
} from "./simulation/hodgkinHuxley";
import {
  simulateNeuronGroup,
  type NetworkResult,
  type NetworkSample,
} from "./simulation/axonCable";
import NeuronScene from "./NeuronScene";
import type { PartId } from "./anatomy";

type SignalLabProps = {
  onVoltageChange: (voltage: number) => void;
};

const INITIAL_OPTIONS: SimulationOptions = {
  seed: 2,
  inputCurrent: 30,
  sodiumChannels: 1200,
  potassiumChannels: 720,
};

const ignoreSelection = (_part: PartId) => {};

const CHART = {
  width: 760,
  height: 245,
  left: 49,
  right: 16,
  top: 16,
  bottom: 30,
  minVoltage: -90,
  maxVoltage: 50,
};

function formatNumber(value: number, decimals = 1) {
  return value.toFixed(decimals);
}

function SignalChart({
  result,
  networkResult,
  sample,
  frame,
  onFrameChange,
}: {
  result: SimulationResult;
  networkResult: NetworkResult;
  sample: SimulationSample;
  frame: number;
  onFrameChange: (frame: number) => void;
}) {
  const plotWidth = CHART.width - CHART.left - CHART.right;
  const plotHeight = CHART.height - CHART.top - CHART.bottom;
  const xForTime = (time: number) => CHART.left + (time / result.duration) * plotWidth;
  const yForVoltage = (voltage: number) =>
    CHART.top + ((CHART.maxVoltage - voltage) / (CHART.maxVoltage - CHART.minVoltage)) * plotHeight;
  const voltagePath = useMemo(() => {
    const points: string[] = [];
    for (let index = 0; index < result.samples.length; index += 4) {
      const current = result.samples[index];
      points.push(`${index === 0 ? "M" : "L"}${xForTime(current.time).toFixed(2)},${yForVoltage(current.voltage).toFixed(2)}`);
    }
    const last = result.samples[result.samples.length - 1];
    points.push(`L${xForTime(last.time).toFixed(2)},${yForVoltage(last.voltage).toFixed(2)}`);
    return points.join(" ");
  }, [result.samples, result.duration]);
  const networkPath = useMemo(() => {
    const points: string[] = [];
    for (let index = 0; index < networkResult.samples.length; index += 4) {
      const current = networkResult.samples[index];
      points.push(`${index === 0 ? "M" : "L"}${xForTime(current.time).toFixed(2)},${yForVoltage(current.voltages[0][0]).toFixed(2)}`);
    }
    const last = networkResult.samples[networkResult.samples.length - 1];
    points.push(`L${xForTime(last.time)},${yForVoltage(last.voltages[0][0])}`);
    return points.join(" ");
  }, [networkResult.samples, result.duration]);

  const currentX = xForTime(sample.time);
  const pulseStart = xForTime(5);
  const pulseEnd = xForTime(7);

  return (
    <div className="chart-wrap">
      <svg className="voltage-chart" viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-label="Membrane voltage over time">
        <defs>
          <linearGradient id="voltage-stroke" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#f4b76b" />
            <stop offset="48%" stopColor="#ffd18a" />
            <stop offset="100%" stopColor="#ff8ba7" />
          </linearGradient>
          <linearGradient id="voltage-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#f4b76b" stopOpacity=".17" />
            <stop offset="100%" stopColor="#f4b76b" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[-80, -40, 0, 40].map((voltage) => (
          <g key={voltage}>
            <line
              x1={CHART.left}
              x2={CHART.width - CHART.right}
              y1={yForVoltage(voltage)}
              y2={yForVoltage(voltage)}
              className="chart-gridline"
            />
            <text x={CHART.left - 9} y={yForVoltage(voltage) + 3} textAnchor="end" className="chart-axis-label">
              {voltage}
            </text>
          </g>
        ))}
        {[0, 10, 20, 30, 40, 50].map((time) => (
          <g key={time}>
            <line
              x1={xForTime(time)}
              x2={xForTime(time)}
              y1={CHART.top}
              y2={CHART.height - CHART.bottom}
              className="chart-gridline chart-gridline-vertical"
            />
            <text x={xForTime(time)} y={CHART.height - 8} textAnchor="middle" className="chart-axis-label">
              {time}
            </text>
          </g>
        ))}
        <rect
          x={pulseStart}
          y={CHART.top}
          width={pulseEnd - pulseStart}
          height={plotHeight}
          className="stimulus-window"
        />
        <text x={pulseStart + 3} y={CHART.top + 10} className="stimulus-label">I<tspan baselineShift="sub">stim</tspan></text>
        <path d={`${voltagePath} L${xForTime(result.duration)},${yForVoltage(CHART.minVoltage)} L${CHART.left},${yForVoltage(CHART.minVoltage)} Z`} fill="url(#voltage-fill)" />
        <path d={networkPath} className="cable-voltage-path" />
        <path d={voltagePath} className="voltage-path" />
        <line x1={currentX} x2={currentX} y1={CHART.top} y2={CHART.height - CHART.bottom} className="chart-cursor" />
        <circle cx={currentX} cy={yForVoltage(networkResult.samples[frame]?.voltages[0][0] ?? -65)} r="3" className="cable-cursor-dot" />
        <circle cx={currentX} cy={yForVoltage(sample.voltage)} r="4" className="chart-cursor-dot" />
        <text x="8" y="12" className="chart-unit-label">mV</text>
        <text x={CHART.width - 9} y={CHART.height - 8} textAnchor="end" className="chart-unit-label">ms</text>
      </svg>
      <label className="timeline-control">
        <span className="sr-only">Simulation time</span>
        <input
          type="range"
          min={0}
          max={result.samples.length - 1}
          value={frame}
          onChange={(event) => onFrameChange(Number(event.currentTarget.value))}
          style={{ "--range-progress": `${(frame / (result.samples.length - 1)) * 100}%` } as CSSProperties}
        />
        <span>{formatNumber(sample.time, 2)} <small>/ {result.duration.toFixed(0)} ms</small></span>
      </label>
    </div>
  );
}

function CurrentReadout({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="current-readout">
      <span className="current-label"><i style={{ backgroundColor: tone }} />{label}</span>
      <strong>{value >= 0 ? "+" : ""}{formatNumber(value, 2)} <small>µA/cm²</small></strong>
    </div>
  );
}

function signalColor(voltage: number) {
  const activity = Math.max(0, Math.min(1, (voltage + 65) / 95));
  const start = [64, 87, 117];
  const end = [255, 225, 138];
  const channels = start.map((value, index) => Math.round(value + (end[index] - value) * activity));
  return `rgb(${channels.join(",")})`;
}

export default function SignalLab({ onVoltageChange }: SignalLabProps) {
  const [options, setOptions] = useState(INITIAL_OPTIONS);
  const [patchArea, setPatchArea] = useState(20);
  const [seed, setSeed] = useState(INITIAL_OPTIONS.seed);
  const [trial, setTrial] = useState(1);
  const [result, setResult] = useState(() => simulateNeuron(INITIAL_OPTIONS));
  const [networkResult, setNetworkResult] = useState(() => simulateNeuronGroup(INITIAL_OPTIONS.inputCurrent));
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showMath, setShowMath] = useState(true);
  const sample = result.samples[frame] ?? result.samples[0];
  const networkSample: NetworkSample = networkResult.samples[frame] ?? networkResult.samples[0];
  const transitions = getGateTransitions(sample.voltage, result.dt);
  const parametersChanged =
    options.inputCurrent !== result.options.inputCurrent
    || options.sodiumChannels !== result.options.sodiumChannels
    || options.potassiumChannels !== result.options.potassiumChannels;

  useEffect(() => {
    onVoltageChange(sample.voltage);
  }, [onVoltageChange, sample.voltage]);

  useEffect(() => {
    if (!playing) return;
    const finalFrame = result.samples.length - 1;
    const timer = window.setInterval(() => {
      setFrame((currentFrame) => Math.min(currentFrame + 25, finalFrame));
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing, result]);

  useEffect(() => {
    if (playing && frame >= result.samples.length - 1) setPlaying(false);
  }, [frame, playing, result.samples.length]);

  const runTrial = () => {
    const nextSeed = seed + 1;
    setResult(simulateNeuron({ ...options, seed: nextSeed }));
    setNetworkResult(simulateNeuronGroup(options.inputCurrent));
    setSeed(nextSeed);
    setTrial((currentTrial) => currentTrial + 1);
    setFrame(0);
    setPlaying(true);
  };

  const togglePlayback = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (frame >= result.samples.length - 1) setFrame(0);
    setPlaying(true);
  };

  const updateOption = (key: keyof Omit<SimulationOptions, "seed">, value: number) => {
    setOptions((current) => ({ ...current, [key]: value }));
  };

  const updatePatchArea = (area: number) => {
    setPatchArea(area);
    setOptions((current) => ({
      ...current,
      sodiumChannels: area * 60,
      potassiumChannels: area * 36,
    }));
  };

  return (
    <section className="signal-lab" aria-labelledby="signal-lab-title">
      <header className="signal-lab-header">
        <div>
          <span className="lab-eyebrow"><span /> ELECTRICAL ACTIVITY · PATCH + NETWORK</span>
          <h2 id="signal-lab-title">Watch signals move between neurons.</h2>
          <p>Compare a stochastic membrane patch with a connected, deterministic three-neuron circuit.</p>
        </div>
        <div className="trial-controls">
          <span className="trial-id">TRIAL {String(trial).padStart(2, "0")} <i /> SEED {result.seed}{parametersChanged && <><i /> PARAMS CHANGED</>}</span>
          <button className="run-button" onClick={runTrial}><RotateCcw size={14} /> RUN NEW TRIAL</button>
        </div>
      </header>

      <div className="lab-grid">
        <div className="lab-observation">
          <div className="signal-readout">
            <div className="voltage-live">
              <span className="readout-label"><Activity size={13} /> MEMBRANE VOLTAGE</span>
              <strong>{formatNumber(sample.voltage, 1)}<small>mV</small></strong>
            </div>
            <div className="open-count">
              <span className="readout-label">OPEN CHANNELS · Na⁺</span>
              <strong>{sample.sodiumOpenChannels}<small> / {result.options.sodiumChannels}</small></strong>
              <span className="open-expected">expected ≈ {formatNumber(sample.sodiumOpenProbability * result.options.sodiumChannels, 1)}</span>
            </div>
            <div className="open-count">
              <span className="readout-label">OPEN CHANNELS · K⁺</span>
              <strong>{sample.potassiumOpenChannels}<small> / {result.options.potassiumChannels}</small></strong>
              <span className="open-expected">expected ≈ {formatNumber(sample.potassiumOpenProbability * result.options.potassiumChannels, 1)}</span>
            </div>
            <button className="play-button" onClick={togglePlayback} aria-label={playing ? "Pause signal" : "Play signal"}>
              {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
              {playing ? "PAUSE" : frame >= result.samples.length - 1 ? "REPLAY" : "PLAY SIGNAL"}
            </button>
          </div>

          <div className="plot-heading">
            <div><span className="plot-overline">RESPONSE TRACE</span><h3>Membrane voltage <span>Vₘ</span></h3></div>
            <span className="trace-legend">
              <span><i className="patch-trace-key" /> PATCH · STOCHASTIC</span>
              <span><i className="cable-trace-key" /> CELL A SOMA · NETWORK MODEL</span>
            </span>
          </div>
          <SignalChart result={result} networkResult={networkResult} sample={sample} frame={frame} onFrameChange={(nextFrame) => {
            setPlaying(false);
            setFrame(nextFrame);
          }} />

          <section className="propagation-panel network-panel" aria-labelledby="propagation-title">
            <header className="propagation-heading">
              <div><span>3D SIGNAL PROPAGATION</span><h3 id="propagation-title">Three-neuron circuit</h3></div>
              <span className="propagation-meta">{networkResult.compartments} COMPARTMENTS / CELL <i /> κ {networkResult.axialCoupling.toFixed(1)}</span>
            </header>
            <div className="propagation-stage network-stage">
              <div className="propagation-grid" />
              <NeuronScene
                instanceId="propagation"
                selectedPart="soma"
                voltage={networkSample.voltages[0][0]}
                networkVoltages={networkSample.voltages}
                networkConnections={networkResult.connections}
                networkSynapticConductances={networkSample.synapticConductances}
                onSelectPart={ignoreSelection}
              />
              <span className="propagation-source">INPUT · CELL A</span>
              <span className="propagation-clock">{formatNumber(networkSample.time, 2)} ms</span>
              <div className="network-cell-tags" aria-hidden="true">
                <span>CELL A</span><span>CELL B</span><span>CELL C</span>
              </div>
            </div>
            <div className="network-cell-strips">
              {networkSample.voltages.map((voltages, neuron) => (
                <div className="network-cell-strip" key={neuron}>
                  <span>CELL {String.fromCharCode(65 + neuron)}</span>
                  <div className="compartment-strip" role="img" aria-label={`Cell ${String.fromCharCode(65 + neuron)} axon voltage by compartment`}>
                    {Array.from(voltages, (membraneVoltage, compartment) => (
                      <span
                        key={compartment}
                        title={`Cell ${String.fromCharCode(65 + neuron)}, compartment ${compartment + 1}: ${formatNumber(membraneVoltage)} mV`}
                        style={{ backgroundColor: signalColor(membraneVoltage) }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="network-synapse-readouts">
              {networkResult.connections.map((connection, index) => (
                <span
                  className={`${connection.type} ${networkSample.synapticConductances[index] > 0.02 ? "active" : ""}`}
                  key={`${connection.source}-${connection.target}-${connection.type}`}
                >
                  <i /> {String.fromCharCode(65 + connection.source)} → {String.fromCharCode(65 + connection.target)} {connection.type}
                  <small>{formatNumber(networkSample.synapticConductances[index], 2)} mS/cm²</small>
                </span>
              ))}
            </div>
            <p className="propagation-note">Terminal spikes trigger delayed conductance synapses: A excites B, B excites C, and A inhibits C. Synapse current follows I<sub>syn</sub> = g<sub>syn</sub>(V − E<sub>syn</sub>); release is deterministic.</p>
          </section>

          <div className="current-row">
            <CurrentReadout label="I Na" value={sample.sodiumCurrent} tone="#64d7c5" />
            <CurrentReadout label="I K" value={sample.potassiumCurrent} tone="#a99bff" />
            <CurrentReadout label="I leak" value={sample.leakCurrent} tone="#8491a4" />
            <CurrentReadout label="I stimulus" value={sample.stimulus} tone="#f5b96e" />
          </div>

          <div className="stimulation-controls">
            <div className="controls-heading">
              <span><AudioLines size={14} /> EXPERIMENT PARAMETERS</span>
              <span>pulse at 5 ms · duration 2 ms</span>
            </div>
            <label className="slider-control">
              <span>Input current <b>{options.inputCurrent} <small>µA/cm²</small></b></span>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={options.inputCurrent}
                onChange={(event) => updateOption("inputCurrent", Number(event.currentTarget.value))}
                style={{ "--range-progress": `${(options.inputCurrent / 30) * 100}%` } as CSSProperties}
              />
            </label>
            <div className="channel-sliders">
              <label className="slider-control patch-area-control">
                <span>Effective patch area <b>{patchArea} <small>µm²</small></b></span>
                <input
                  type="range"
                  min={2}
                  max={40}
                  step={2}
                  value={patchArea}
                  onChange={(event) => updatePatchArea(Number(event.currentTarget.value))}
                  style={{ "--range-progress": `${((patchArea - 2) / 38) * 100}%` } as CSSProperties}
                />
                <small className="channel-count-hint">{options.sodiumChannels} Na⁺ · {options.potassiumChannels} K⁺ channels</small>
              </label>
            </div>
            <p className="parameter-note">Patch size scales channel count and capacitance together. Smaller patches show larger noise; changes apply on the next trial.</p>
          </div>
        </div>

        <aside className="math-panel">
          <header className="math-panel-heading">
            <div><span><Sigma size={14} /> UNDER THE HOOD</span><h3>How the model works</h3></div>
            <button className="math-toggle" onClick={() => setShowMath((open) => !open)} aria-expanded={showMath}>
              {showMath ? "HIDE" : "SHOW"}
            </button>
          </header>
          {showMath && (
            <div className="math-content">
              <div className="model-tag"><span /> STOCHASTIC HODGKIN–HUXLEY</div>
              <p className="math-intro">A Na⁺ channel opens when three m and one h gates are open; a K⁺ channel needs four n gates. Gate states set membrane conductance.</p>

              <div className="equation-card">
                <span>MEMBRANE VOLTAGE</span>
                <div className="equation">C<sub>m</sub> <span className="fraction"><i>dV</i><b>dt</b></span> = I<sub>stim</sub> − I<sub>Na</sub> − I<sub>K</sub> − I<sub>L</sub></div>
                <small>Euler integration · C<sub>m</sub> = 1 µF/cm² · Δt = {result.dt.toFixed(2)} ms</small>
              </div>
              <div className="equation-card current-equation">
                <span>IONIC CURRENT</span>
                <div className="equation">I<sub>ion</sub> = ḡ · <span className="fraction"><i>N<sub>open</sub></i><b>N<sub>total</sub></b></span> · (V − E<sub>ion</sub>)</div>
                <small>Reversal potentials: E<sub>Na</sub> = +50 · E<sub>K</sub> = −77 · E<sub>L</sub> = −54.4 mV</small>
              </div>

              <div className="gate-section">
                <div className="gate-heading"><span>GATE TRANSITIONS AT Vₘ</span><b>{formatNumber(sample.voltage)} mV</b></div>
                <p>At each time step, closed/open gates switch with these probabilities:</p>
                <div className="probability-formula">P(open) = 1 − e<sup>−αΔt</sup><span>·</span>P(close) = 1 − e<sup>−βΔt</sup></div>
                <table className="gate-table">
                  <thead><tr><th>Gate</th><th>α ms⁻¹</th><th>β ms⁻¹</th><th>P open</th><th>P close</th></tr></thead>
                  <tbody>
                    {transitions.map((gate) => (
                      <tr key={gate.name}>
                        <th>{gate.name}<small>{gate.name === "m" ? "Na activate" : gate.name === "h" ? "Na inactivate" : "K activate"}</small></th>
                        <td>{formatNumber(gate.alpha, 3)}</td>
                        <td>{formatNumber(gate.beta, 3)}</td>
                        <td>{formatNumber(gate.openProbability, 4)}</td>
                        <td>{formatNumber(gate.closeProbability, 4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="gate-rates-equation">
                  <span>CLASSIC HH RATE FUNCTIONS · v = Vₘ + 65 mV</span>
                  <p>α<sub>m</sub> = 0.1(25−v)/(e<sup>(25−v)/10</sup>−1) · β<sub>m</sub> = 4e<sup>−v/18</sup></p>
                  <p>α<sub>h</sub> = 0.07e<sup>−v/20</sup> · β<sub>h</sub> = 1/(e<sup>(30−v)/10</sup>+1)</p>
                  <p>α<sub>n</sub> = 0.01(10−v)/(e<sup>(10−v)/10</sup>−1) · β<sub>n</sub> = 0.125e<sup>−v/80</sup></p>
                </div>
              </div>

              <div className="open-probabilities">
                <div><span>Na⁺ channel open</span><b>m³h <i>≈</i> {formatNumber(sample.sodiumOpenProbability * 100, 2)}%</b></div>
                <div><span>K⁺ channel open</span><b>n⁴ <i>≈</i> {formatNumber(sample.potassiumOpenProbability * 100, 2)}%</b></div>
              </div>
              <p className="stochastic-note"><b>Why “≈”?</b> Gate fractions estimate the chance a channel is open. The displayed open-channel count is sampled, so it fluctuates around that expectation.</p>
            </div>
          )}
        </aside>
      </div>

      <footer className="lab-footnote">
        <span><AudioLines size={13} /> MODEL SCOPE</span>
        <p>The trace compares a stochastic membrane patch with a deterministic 40-compartment HH cable. Cable coupling and morphology are illustrative, not fitted to the 3D shape or a specific cell. Synapses and biological channel distributions are not modeled.</p>
        <span className="footnote-citation">HODGKIN &amp; HUXLEY · 1952</span>
      </footer>
    </section>
  );
}
