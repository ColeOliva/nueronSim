# NeuronSim

NeuronSim is an interactive neuron explorer. The prototype lets you inspect a
labeled, illustrative neuron in 3D, select its main structures, switch to a
schematic view, and run a stochastic single-compartment membrane simulation.

## Is it feasible?

Yes, if the project grows in layers. A useful single-neuron experience is
achievable; a scientifically detailed, real-time simulation of many neurons is
a much larger undertaking. The key is to separate what is *shown* from what is
*simulated*: a neuron can look richly detailed while its first simulation uses
a deliberately small, documented model.

Start with one neuron and a morphology made of connected compartments. The
current prototype separates an illustrative visual model from a documented
single-compartment electrical model; it does not yet simulate signal
propagation through the illustrated axon. Add biological detail only when it
can be validated and explained. Treat visual detail as illustrative unless it
is backed by data.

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
between 3D and schematic views. In the signal lab, play the voltage trace,
change the stimulus or effective patch area, and run repeatable seeded trials.
The math panel shows live gate-transition rates and probabilities.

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

### 3. Propagate activity through one neuron

- Divide the morphology into electrically coupled compartments.
- Propagate voltage through the compartment graph using a documented
  multi-compartment model.
- Check numerical behavior against small, known reference cases before adding
  more channels or detail.
- Expose model parameters and explain how changing them affects the result.

### 4. Improve biological detail and usability

- Add optional channel types, synaptic input, and more realistic morphology
  where there is data and a validation strategy.
- Improve accessibility, performance, educational explanations, and
  presentation of model uncertainty.
- Profile the simulation and rendering separately; simplify display geometry
  without silently changing simulation resolution.

### 5. Consider networks only after the single-neuron foundation

- Define what “scale” means for the next goal: number of neurons, compartments,
  model detail, or visual detail.
- Add a small network with explicit connectivity and synaptic behavior.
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

The signal lab uses a classic Hodgkin–Huxley membrane patch with
voltage-dependent sodium activation/inactivation and potassium activation
gates. Each gate switches stochastically with transition probabilities
`1 - exp(-rate × Δt)`; channel conductance depends on the sampled open-channel
count. A fixed-seed pseudorandom generator makes a trial reproducible. The
current model uses a 0.01 ms Euler time step and a brief current pulse, with
live voltage and ionic-current traces.

This is a teaching model, not a reconstruction of the displayed morphology.
The effective patch-area control scales channel counts and capacitance
together while holding maximum conductance density constant. Its channel
density is illustrative and is not fitted to the displayed cell. Voltage
colors the soma to show the modeled membrane state; it is **not** a propagating
action potential. Spatial cable propagation, synapses, and neuron-specific
channel distributions remain future work.

## Initial success criteria

- A user can identify the soma, dendrites, axon, and terminals in the 3D view.
- The view remains navigable when zoomed in or out, and selecting a structure
  gives a useful explanation.
- A user can run and repeat a basic stimulus experiment and see its voltage
  trace and corresponding visual activity.
- Model assumptions and limitations are discoverable, and core simulation
  behavior has focused validation tests.

## Scope and scientific note

The first version should be an educational and exploratory tool, not a medical
or research instrument. A realistic-looking rendering does not by itself make a
biophysical model accurate. Any claims of scientific validity should be tied
to model documentation, source data, and validation results.
