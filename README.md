# NeuronSim

NeuronSim is an interactive neuron explorer. The prototype lets you inspect a
labeled, illustrative neuron in 3D, select its main structures, switch to a
schematic view, and compare a stochastic membrane patch with a propagating
multi-compartment axon simulation.

## Is it feasible?

Yes, if the project grows in layers. A useful single-neuron experience is
achievable; a scientifically detailed, real-time simulation of many neurons is
a much larger undertaking. The key is to separate what is *shown* from what is
*simulated*: a neuron can look richly detailed while its first simulation uses
a deliberately small, documented model.

Start with one neuron and a morphology made of connected compartments. The
current prototype separates illustrative anatomy from two documented
electrical models: a stochastic single-compartment membrane patch and a
deterministic, 40-compartment axon cable. The cable activity is shown on a
second 3D view and shares the signal lab's playback timeline. Add biological
detail only when it can be validated and explained. Treat visual detail as
illustrative unless it is backed by data.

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
patch trace with voltage travelling through the 3D axon cable. Change the
stimulus or effective patch area and run repeatable seeded patch trials. The
math panel shows live gate-transition rates and probabilities for the
stochastic patch.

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

### 3. Propagate activity through one neuron — in progress

- [x] Add a deterministic Hodgkin–Huxley cable with 40 electrically coupled
  axon compartments and a localized input pulse.
- [x] Synchronize cable playback with the patch trace and show propagation in
  a separate 3D view with voltage-colored axon segments.
- [x] Add an axon-soma voltage trace beside the stochastic patch trace.
- [ ] Couple the simulated compartments to a documented neuron morphology.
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

The signal lab juxtaposes two different models on one timeline:

- **Stochastic membrane patch:** a classic single-compartment
  Hodgkin–Huxley model with voltage-dependent sodium activation/inactivation
  and potassium activation gates. Gates switch with probabilities
  `1 - exp(-rate × Δt)`; channel conductance depends on sampled open-channel
  counts. A fixed-seed pseudorandom generator makes each patch trial
  reproducible. The effective patch-area control scales channel counts and
  capacitance together while holding maximum conductance density constant.
- **Deterministic axon cable:** 40 coupled Hodgkin–Huxley compartments
  integrated with explicit Euler steps (`Δt = 0.01 ms`) over 40 ms. A brief
  input is applied to the first compartment from 5 to 7 ms, and an axial
  axial coupling coefficient of 5 mS/cm² links neighboring membrane
  voltages. This model has no stochastic channel noise; it demonstrates
  spatial propagation, not cell-specific physiology.

The shared timeline compares the stochastic patch voltage with the cable's
soma voltage and colors the second 3D neuron's axon segments from the cable
voltage profile. Geometry, coupling, and channel density are illustrative;
the cable is not fitted to the displayed synthetic morphology. Synapses,
myelinated conduction physics, and neuron-specific channel distributions are
not modeled. The original 3D anatomy remains a teaching illustration, not a
reconstruction of the electrical model.

## Initial success criteria

- A user can identify the soma, dendrites, axon, and terminals in the 3D view.
- The view remains navigable when zoomed in or out, and selecting a structure
  gives a useful explanation.
- A user can run and repeat a basic stimulus experiment and see its voltage
  trace, inspect patch-channel probabilities, and follow a propagated cable
  signal on the synchronized timeline.
- Model assumptions and limitations are discoverable, and core simulation
  behavior has focused validation tests.

## Scope and scientific note

The first version should be an educational and exploratory tool, not a medical
or research instrument. A realistic-looking rendering does not by itself make a
biophysical model accurate. Any claims of scientific validity should be tied
to model documentation, source data, and validation results.
