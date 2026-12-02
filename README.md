# NeuronSim

NeuronSim is an interactive neuron explorer. The prototype lets you inspect a
labeled, illustrative neuron in 3D, select its main structures, switch to a
schematic view, and compare a stochastic membrane patch with a propagating
three-neuron network.

## Is it feasible?

Yes, if the project grows in layers. A useful single-neuron experience is
achievable; a scientifically detailed, real-time simulation of many neurons is
a much larger undertaking. The key is to separate what is *shown* from what is
*simulated*: a neuron can look richly detailed while its first simulation uses
a deliberately small, documented model.

Start with one neuron and a morphology made of connected compartments. The
current prototype separates illustrative anatomy from a stochastic membrane
patch and a deterministic three-neuron network. Each network cell has a
40-compartment Hodgkin–Huxley cable, and explicit synapses connect the cells.
The network activity is shown in a second 3D view on the signal lab's shared
playback timeline. Add biological detail only when it can be validated and
explained. Treat visual detail as illustrative unless it is backed by data.

## Initial goals

- Show one complete neuron in an interactive 3D scene.
- Label major structures and let users select them for concise explanations.
- Support orbit, pan, zoom, reset, and a 2D schematic/overview mode.
- Provide a simple, reproducible signal simulation that can be paused, reset,
  and inspected over time.
- Keep simulation assumptions, units, and limitations visible.

## Suggested project structure

This project uses a small web application so the 3D viewer, controls, and
explanatory content can live together. As it grows, the code can be organized
along these boundaries:

```text
src/
  app/                 # Page layout, navigation, and shared application state
  viewer/              # 3D scene, camera controls, labels, and selection
  morphology/          # Neuron geometry, compartment graph, and loaders
  simulation/          # Electrical model, time stepping, and signal data
  ui/                  # Inspector, playback controls, legends, and charts
  data/                # Example morphology and model parameters
  validation/          # Reference cases and numerical checks
```

Keep the model and renderer independent: the simulator should produce
time-stamped state for compartments, and the viewer should consume that state
to animate signals. This makes it possible to improve the biology or the
presentation without entangling the two.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Drag the model to orbit, scroll or use the
buttons to zoom, select a structure in the guide or on the model, and switch
between 3D and schematic views. Selecting an anatomy structure focuses the
camera; axon, myelin, and terminal selections also show close-up schematics.
In the signal lab, play or scrub the shared timeline to compare the stochastic
patch trace with voltage travelling through the 3D three-neuron circuit.
Change the stimulus or effective patch area and run repeatable seeded patch
trials. The math panel shows live gate-transition rates and probabilities for
the stochastic patch; network labels show synapse type and current conductance.

```sh
npm run build
npm test
```

The production build is written to `dist/`.

## Rough roadmap

### 1. Explore a static neuron — in progress

- [x] Render a first 3D neuron with camera controls, selection, and an
  information panel.
- [x] Add a simple 2D schematic/overview.
- [ ] Choose a documented, manageable single-neuron morphology.
- Represent it as connected sections/compartments with positions, diameters,
  and anatomical labels.

### 2. Add a first electrical simulation — in progress
- [x] Define a documented Hodgkin–Huxley single-compartment model with
  stochastic ion-channel gates.
- [x] Add an input-current control, voltage trace, playback, and scrubber.
- [x] Visualize the membrane voltage on the soma and expose live channel
  counts, currents, rates, and gate-transition probabilities.
- [x] Make trials repeatable through displayed random seeds and configurable
  channel counts.
- [ ] Add further validation against published reference traces and refine
  experiment controls.

### 3. Propagate activity through and between neurons — in progress

- [x] Add a deterministic Hodgkin–Huxley cable with 40 electrically coupled
  axon compartments and a localized input pulse.
- [x] Synchronize cable playback with the patch trace and show propagation in
  3D with voltage-colored axon segments.
- [x] Connect three cable neurons with delayed excitatory and inhibitory
  conductance-based synapses.
- [x] Show synapse type, conductance, and each cell's compartment voltages.
- [ ] Couple the simulated compartments to a documented neuron morphology.
- [ ] Validate cable and synapse parameters against reference cases and test
  time-step convergence before adding more cells.
- Expose model parameters and explain how changing them affects the result.

### 4. Improve biological detail and usability

- Expand synaptic/channel types and add more realistic morphology where there
  is data and a validation strategy.
- Improve accessibility, performance, educational explanations, and
  presentation of model uncertainty.
- Profile the simulation and rendering separately; simplify display geometry
  without silently changing simulation resolution.

### 5. Scale networks only after the single-neuron foundation

- Define what “scale” means for the next goal: number of neurons, compartments,
  model detail, or visual detail.
- Profile the three-neuron prototype and validate its synaptic interactions.
- Measure performance and scientific fidelity before increasing network size.

## Key design decisions to make during implementation

- **Model fidelity:** Start with the simplest model that demonstrates the
  intended behavior; document what it omits.
- **Morphology source:** Prefer a traceable, licensed reconstruction or a
  clearly identified synthetic example.
- **Time stepping:** Choose and validate a numerical method and step size for
  the selected model rather than optimizing prematurely.
- **Scale:** Keep display mesh resolution separate from the number of simulated
  compartments. Increasing either has different costs and implications.
- **Units and provenance:** Record units, parameter sources, assumptions, and
  applicable licenses alongside morphology and model data.

## Current simulation scope

The signal lab juxtaposes a stochastic patch experiment with a deterministic
three-neuron network on one timeline:

- **Stochastic membrane patch:** a classic single-compartment
  Hodgkin–Huxley model with voltage-dependent sodium activation/inactivation
  and potassium activation gates. Gates switch with probabilities
  `1 - exp(-rate × Δt)`; channel conductance depends on sampled open-channel
  counts. A fixed-seed pseudorandom generator makes each patch trial
  reproducible. The effective patch-area control scales channel counts and
  capacitance together while holding maximum conductance density constant.
- **Deterministic network:** three 40-compartment Hodgkin–Huxley cables
  integrated with explicit Euler steps (`Δt = 0.01 ms`) over 50 ms. A brief
  input is applied to cell A from 5 to 7 ms. An effective axial coupling
  coefficient (`κ = 5 mS/cm²`) links neighboring compartments; it is
  illustrative, not derived from compartment dimensions or intracellular
  resistivity. A terminal voltage crossing triggers a delayed synaptic
  conductance: A excites B, B excites C, and A inhibits C. Excitatory
  synapses use `E = 0 mV`, `g_peak = 0.5 mS/cm²`, a 0.5 ms delay, and a 2 ms
  decay constant. The inhibitory synapse uses `E = −75 mV`,
  `g_peak = 0.35 mS/cm²`, a 0.5 ms delay, and a 4 ms decay constant. Synaptic
  current is `I_syn = g_syn(V − E_syn)`. Channel gating and synaptic release
  are deterministic.

The shared timeline compares the stochastic patch voltage with cell A's soma
voltage and colors each network neuron's 3D axon from its voltage profile.
Geometry, coupling, and channel density are illustrative; the network is not
fitted to the displayed synthetic morphology. Myelinated conduction physics,
stochastic synaptic release, and neuron-specific channel distributions are
not modeled. The original anatomy remains a teaching illustration, not a
reconstruction of the electrical model.

## Initial success criteria

- A user can identify the soma, dendrites, axon, and terminals in the 3D view.
- The view remains navigable when zoomed in or out, and selecting a structure
  gives a useful explanation.
- A user can run and repeat a stimulus experiment, inspect patch-channel
  probabilities, and follow activity through connected neurons on the
  synchronized timeline.
- Model assumptions and limitations are discoverable, and core simulation
  behavior has focused validation tests.

## Scope and scientific note

The first version should be an educational and exploratory tool, not a medical
or research instrument. A realistic-looking rendering does not by itself make a
biophysical model accurate. Any claims of scientific validity should be tied
to model documentation, source data, and validation results.
