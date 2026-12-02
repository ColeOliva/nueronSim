import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowLeftRight,
  AudioLines,
  BookOpen,
  CircleHelp,
  Focus,
  MousePointer2,
  RotateCcw,
  Scan,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import NeuronScene from "./NeuronScene";
import SignalLab from "./SignalLab";
import { neuronParts, type PartId } from "./anatomy";

function AnatomyDiagram({ selectedPart }: { selectedPart: PartId }) {
  return (
    <svg className="anatomy-diagram" viewBox="0 0 250 76" role="img" aria-label="Neuron shape overview">
      <path
        className={`diagram-line dendrite-line ${selectedPart === "dendrites" ? "is-selected" : ""}`}
        d="M92 37 C72 37 64 18 45 14 M73 30 C61 22 61 8 50 5 M72 42 C55 46 50 66 35 68 M75 41 C59 53 64 65 54 72 M90 34 C80 22 84 11 76 5"
      />
      <path
        className={`diagram-line soma-line ${selectedPart === "soma" ? "is-selected" : ""}`}
        d="M93 37 C100 21 117 20 124 35 C132 50 117 58 103 54 C91 51 86 43 93 37Z"
      />
      <path
        className={`diagram-line axon-line ${selectedPart === "axon" ? "is-selected" : ""}`}
        d="M123 39 C150 38 169 42 195 38"
      />
      <path className="diagram-myelin" d="M141 33 L153 34 L153 43 L141 42ZM158 34 L171 34 L171 43 L158 43ZM176 34 L188 33 L188 42 L176 43Z" />
      <path
        className={`diagram-line terminal-line ${selectedPart === "terminals" ? "is-selected" : ""}`}
        d="M195 38 C208 35 209 23 222 20 M195 38 C211 38 216 39 230 33 M195 38 C208 43 209 55 223 60 M207 36 C213 29 212 24 217 17"
      />
      <circle cx="107" cy="38" r="4" className={`diagram-nucleus ${selectedPart === "soma" ? "is-selected" : ""}`} />
      <text x="41" y="12">INPUT</text>
      <text x="221" y="72">OUTPUT</text>
    </svg>
  );
}

export default function App() {
  const [selectedPart, setSelectedPart] = useState<PartId>("soma");
  const [membraneVoltage, setMembraneVoltage] = useState(-65);
  const [viewMode, setViewMode] = useState<"3D" | "2D">("3D");
  const [showAbout, setShowAbout] = useState(false);
  const closeAboutRef = useRef<HTMLButtonElement>(null);
  const selected = neuronParts.find((part) => part.id === selectedPart) ?? neuronParts[1];

  useEffect(() => {
    if (!showAbout) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    closeAboutRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowAbout(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      previousFocus?.focus();
    };
  }, [showAbout]);

  const adjustZoom = (amount: number) => {
    window.dispatchEvent(new CustomEvent("neuronsim:zoom", { detail: amount }));
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="NeuronSim home">
          <span className="brand-mark"><Activity size={17} strokeWidth={2.2} /></span>
          <span>neuron<span className="brand-light">sim</span></span>
          <span className="brand-divider" />
          <span className="brand-edition">FIELD NOTES 01</span>
        </a>
        <div className="topbar-right">
          <span className="prototype-status"><span /> EXPLORER · PROTOTYPE</span>
          <button className="icon-button help-button" aria-label="About this prototype" title="About this prototype" onClick={() => setShowAbout(true)}>
            <CircleHelp size={17} />
          </button>
        </div>
      </header>

      <section className="intro">
        <div className="eyebrow"><span className="eyebrow-line" /> A SINGLE NEURON, UP CLOSE</div>
        <div className="intro-row">
          <div>
            <h1>One cell. A world of connections.</h1>
            <p>Explore the structures that let neurons receive, process, and pass along information.</p>
          </div>
          <div className="model-badge"><span className="model-dot" /> ANATOMY MODEL <span className="badge-separator">/</span> NOT TO SCALE</div>
        </div>
      </section>

      <section className="workspace">
        <div className={`viewer-card ${viewMode === "2D" ? "diagram-mode" : ""}`}>
          <div className="viewer-topline">
            <div className="scene-index"><span>01</span> / CELL OVERVIEW</div>
            <div className="view-switch" aria-label="View mode">
              <button className={viewMode === "3D" ? "active" : ""} onClick={() => setViewMode("3D")} aria-pressed={viewMode === "3D"}><Scan size={14} /> 3D VIEW</button>
              <button className={viewMode === "2D" ? "active" : ""} onClick={() => setViewMode("2D")} aria-pressed={viewMode === "2D"}><ArrowLeftRight size={14} /> SCHEMATIC</button>
            </div>
          </div>

          <div className="scene-stage">
            <div className="stage-grid" />
            <div className="stage-glow stage-glow-teal" />
            <div className="stage-glow stage-glow-violet" />
            <div className="stage-vignette" />
            <div className="scene-render">
              <NeuronScene selectedPart={selectedPart} voltage={membraneVoltage} onSelectPart={setSelectedPart} />
            </div>
            <div className="schematic-layer">
              <AnatomyDiagram selectedPart={selectedPart} />
              <span>NEURON · SCHEMATIC OVERVIEW</span>
            </div>
            <div className="axis-marker"><span className="axis-x" /><span className="axis-y" /><span className="axis-z" /><b>XYZ</b></div>
            <div className="scale-marker"><span /> MORPHOLOGY · ILLUSTRATIVE</div>
            <div className="scene-tools">
              <button className="icon-button" onClick={() => adjustZoom(-2)} aria-label="Zoom out" title="Zoom out"><ZoomOut size={15} /></button>
              <button className="icon-button" onClick={() => adjustZoom(2)} aria-label="Zoom in" title="Zoom in"><ZoomIn size={15} /></button>
              <span className="tool-separator" />
              <button className="icon-button" onClick={() => window.dispatchEvent(new Event("neuronsim:reset"))} aria-label="Reset camera" title="Reset camera"><RotateCcw size={14} /></button>
            </div>
            <div className="drag-hint"><MousePointer2 size={13} /> DRAG TO ORBIT <span>·</span> SCROLL TO ZOOM</div>
            <div className="scene-caption" style={{ "--caption-color": selected.color } as CSSProperties}><span className="caption-dot" /> {selected.location}</div>
          </div>
          <div className="viewer-footer">
            <div className="signal-direction">
              <span>INCOMING</span><span className="direction-line" /><ArrowDownRight size={14} /><span>OUTGOING</span>
            </div>
            <span className="footer-note">Simplified anatomy · dimensions not representative</span>
            <span className="frame-number">FIG. 01</span>
          </div>
        </div>

        <aside className="inspector">
          <div className="inspector-heading">
            <div><span className="eyebrow-small">ANATOMY GUIDE</span><h2>Parts of a neuron</h2></div>
            <span className="count-chip">05 PARTS</span>
          </div>
          <div className="part-list" role="list" aria-label="Neuron structures">
            {neuronParts.map((part, index) => (
              <button
                key={part.id}
                className={`part-row ${selectedPart === part.id ? "selected" : ""}`}
                onClick={() => setSelectedPart(part.id)}
                aria-pressed={selectedPart === part.id}
              >
                <span className="part-index">0{index + 1}</span>
                <span className="part-swatch" style={{ "--part-color": part.color } as CSSProperties} />
                <span className="part-label">{part.shortName}<small>{part.role}</small></span>
                <span className="part-chevron">↗</span>
              </button>
            ))}
          </div>

          <div className="detail-card">
            <div className="detail-topline">
              <span className="detail-category"><span style={{ backgroundColor: selected.color }} /> STRUCTURE {String(neuronParts.indexOf(selected) + 1).padStart(2, "0")}</span>
              <BookOpen size={15} />
            </div>
            <h3>{selected.name}</h3>
            <p>{selected.description}</p>
            <div className="detail-location"><Focus size={13} /><span>{selected.location}</span></div>
          </div>

          <div className="mini-map">
            <div className="mini-map-heading"><span>ORIENTATION MAP</span><span>SCHEMATIC</span></div>
            <AnatomyDiagram selectedPart={selectedPart} />
            <div className="map-legend"><span>INPUT</span><span>INTEGRATION</span><span>OUTPUT</span></div>
          </div>

          <div className="model-note">
            <AudioLines size={14} />
            <span><b>Model boundary</b> — The signal lab models one membrane patch; it does not propagate down the axon.</span>
          </div>
        </aside>
      </section>

      <SignalLab onVoltageChange={setMembraneVoltage} />

      <footer className="page-footer">
        <div><span className="footer-logo">N</span> NEURONSIM <span className="footer-divider">/</span> AN INTERACTIVE LEARNING PROTOTYPE</div>
        <div className="footer-right"><span>STRUCTURE BEFORE SIGNAL</span><span className="footer-divider">·</span> <span>BUILD 0.1</span></div>
      </footer>
      {showAbout && (
        <div className="dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShowAbout(false);
        }}>
          <section className="about-dialog" role="dialog" aria-modal="true" aria-labelledby="about-title">
            <button ref={closeAboutRef} className="icon-button dialog-close" onClick={() => setShowAbout(false)} aria-label="Close about dialog">×</button>
            <span className="eyebrow-small">NEURONSIM · BUILD 0.1</span>
            <h2 id="about-title">A model to explore, not a measurement.</h2>
            <p>This milestone combines synthetic, not-to-scale anatomy with a stochastic Hodgkin–Huxley membrane-patch simulation. The voltage is visualized at the soma but is not propagated through the axon.</p>
            <p>The next step is to add documented morphology and validate a spatially distributed model.</p>
          </section>
        </div>
      )}
    </main>
  );
}
