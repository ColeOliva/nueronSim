import { useEffect, useRef } from "react";
import * as THREE from "three";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { PartId } from "./anatomy";
import {
  AXON_COMPARTMENTS,
  type SynapseConnection,
} from "./simulation/axonCable";

type NeuronSceneProps = {
  instanceId: "anatomy" | "propagation";
  selectedPart: PartId;
  voltage: number;
  signalVoltages?: Float32Array;
  networkVoltages?: Float32Array[];
  networkConnections?: SynapseConnection[];
  networkSynapticConductances?: Float32Array;
  onSelectPart: (part: PartId) => void;
};

const restingSomaColor = new THREE.Color("#f5b96e");
const activeSomaColor = new THREE.Color("#ff7596");
const restingAxonColor = new THREE.Color("#405775");
const activeAxonColor = new THREE.Color("#ffe18a");

const colors: Record<PartId, string> = {
  dendrites: "#64d7c5",
  soma: "#f5b96e",
  axon: "#a99bff",
  myelin: "#82aaff",
  terminals: "#ff8ba7",
};

function makeLabel(text: string, part: PartId) {
  const element = document.createElement("div");
  element.className = "scene-label";
  element.textContent = text;
  element.style.setProperty("--label-color", colors[part]);
  return new CSS2DObject(element);
}

function addTaperedBranch(
  parent: THREE.Group,
  start: THREE.Vector3,
  direction: THREE.Vector3,
  length: number,
  radius: number,
  depth: number,
  random: () => number,
  part: PartId,
) {
  const axis = direction.clone().normalize();
  const end = start.clone().addScaledVector(axis, length);
  const bend = new THREE.Vector3(
    (random() - 0.5) * length * 0.22,
    (random() - 0.5) * length * 0.18,
    (random() - 0.5) * length * 0.16,
  );
  const middle = start.clone().lerp(end, 0.52).add(bend);
  const curve = new THREE.CatmullRomCurve3([start, middle, end]);
  const radialSegments = 7;
  const tubularSegments = 14;
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const taper = Math.max(0.13, 1 - t * 0.84);
    const ringRadius = radius * taper;
    for (let j = 0; j <= radialSegments; j += 1) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const normal = frames.normals[i]
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(frames.binormals[i], Math.sin(angle));
      positions.push(
        center.x + normal.x * ringRadius,
        center.y + normal.y * ringRadius,
        center.z + normal.z * ringRadius,
      );
      if (i < tubularSegments && j < radialSegments) {
        const a = i * (radialSegments + 1) + j;
        const b = a + radialSegments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: colors[part],
    roughness: 0.43,
    metalness: 0.03,
    emissive: colors[part],
    emissiveIntensity: 0.035,
  });
  const branch = new THREE.Mesh(geometry, material);
  branch.userData.partId = part;
  branch.castShadow = true;
  parent.add(branch);

  if (depth <= 0) return;

  const reference = Math.abs(axis.y) < 0.88
    ? new THREE.Vector3(0, 1, 0)
    : new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3().crossVectors(axis, reference).normalize();
  const childCount = depth > 2 ? 2 : 2 + Math.floor(random() * 2);
  for (let child = 0; child < childCount; child += 1) {
    const spread = childCount === 2 ? (child === 0 ? -1 : 1) : child - 1;
    const nextDirection = axis
      .clone()
      .addScaledVector(side, spread * (0.34 + random() * 0.22))
      .addScaledVector(reference, (random() - 0.5) * 0.46)
      .normalize();
    addTaperedBranch(
      parent,
      end,
      nextDirection,
      length * (0.62 + random() * 0.1),
      radius * 0.64,
      depth - 1,
      random,
      part,
    );
  }
}

function createNeuron(scene: THREE.Scene) {
  const neuron = new THREE.Group();
  scene.add(neuron);
  let seed = 41;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const somaGroup = new THREE.Group();
  somaGroup.userData.partId = "soma";
  neuron.add(somaGroup);

  const somaMaterial = new THREE.MeshPhysicalMaterial({
    color: colors.soma,
    roughness: 0.31,
    metalness: 0.02,
    clearcoat: 0.45,
    clearcoatRoughness: 0.3,
    emissive: colors.soma,
    emissiveIntensity: 0.055,
  });
  const soma = new THREE.Mesh(new THREE.IcosahedronGeometry(0.86, 5), somaMaterial);
  soma.scale.set(1, 0.92, 0.78);
  soma.userData.partId = "soma";
  soma.userData.isVoltageDriven = true;
  soma.castShadow = true;
  somaGroup.add(soma);

  const nucleusMaterial = new THREE.MeshStandardMaterial({
    color: "#d68d58",
    roughness: 0.5,
    emissive: "#7b3b24",
    emissiveIntensity: 0.11,
  });
  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 24), nucleusMaterial);
  nucleus.position.set(-0.06, 0.02, 0.59);
  nucleus.userData.partId = "soma";
  somaGroup.add(nucleus);

  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2 + 0.18;
    const direction = new THREE.Vector3(
      Math.cos(angle) * (0.78 + random() * 0.22),
      Math.sin(angle) * (0.64 + random() * 0.36),
      (random() - 0.5) * 0.75,
    ).normalize();
    const start = direction.clone().multiplyScalar(0.73);
    addTaperedBranch(
      neuron,
      start,
      direction,
      1.42 + random() * 0.3,
      0.155,
      3,
      random,
      "dendrites",
    );
  }

  const axonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.76, -0.22, 0),
    new THREE.Vector3(2.2, -0.45, 0.02),
    new THREE.Vector3(4.5, -0.14, 0),
    new THREE.Vector3(7.2, -0.37, -0.03),
    new THREE.Vector3(8.15, -0.28, 0),
  ]);
  const axonMaterial = new THREE.MeshStandardMaterial({
    color: colors.axon,
    roughness: 0.38,
    emissive: colors.axon,
    emissiveIntensity: 0.075,
  });
  for (let compartment = 0; compartment < AXON_COMPARTMENTS; compartment += 1) {
    const startT = compartment / AXON_COMPARTMENTS;
    const endT = (compartment + 1) / AXON_COMPARTMENTS;
    const segmentCurve = new THREE.CatmullRomCurve3([
      axonCurve.getPointAt(startT),
      axonCurve.getPointAt((startT + endT) * 0.5),
      axonCurve.getPointAt(endT),
    ]);
    const segment = new THREE.Mesh(
      new THREE.TubeGeometry(segmentCurve, 6, 0.095, 12, false),
      axonMaterial.clone(),
    );
    segment.userData.partId = "axon";
    segment.userData.axonPosition = (startT + endT) * 0.5;
    segment.castShadow = true;
    neuron.add(segment);
  }

  const myelinMaterial = new THREE.MeshPhysicalMaterial({
    color: colors.myelin,
    roughness: 0.26,
    metalness: 0.05,
    clearcoat: 0.7,
    clearcoatRoughness: 0.22,
    emissive: colors.myelin,
    emissiveIntensity: 0.065,
  });
  const sheathCount = 8;
  for (let i = 0; i < sheathCount; i += 1) {
    const startT = 0.07 + (i / sheathCount) * 0.88;
    const endT = startT + 0.075;
    const start = axonCurve.getPointAt(startT);
    const end = axonCurve.getPointAt(endT);
    const center = start.clone().lerp(end, 0.5);
    const direction = end.clone().sub(start);
    const sheath = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, direction.length(), 20, 1),
      myelinMaterial.clone(),
    );
    sheath.position.copy(center);
    sheath.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    sheath.userData.partId = "myelin";
    sheath.userData.axonPosition = (startT + endT) * 0.5;
    sheath.castShadow = true;
    neuron.add(sheath);
  }

  const terminalMaterial = new THREE.MeshStandardMaterial({
    color: colors.terminals,
    roughness: 0.38,
    emissive: colors.terminals,
    emissiveIntensity: 0.07,
  });
  const terminalRoot = axonCurve.getPointAt(1);
  const terminalDirections = [
    new THREE.Vector3(0.82, 0.65, 0.24),
    new THREE.Vector3(0.88, 0.14, -0.12),
    new THREE.Vector3(0.72, -0.52, 0.3),
    new THREE.Vector3(0.34, 0.85, -0.22),
    new THREE.Vector3(0.4, -0.82, -0.26),
  ];
  for (const direction of terminalDirections) {
    const end = terminalRoot.clone().add(direction.clone().normalize().multiplyScalar(1.05));
    const curve = new THREE.CatmullRomCurve3([
      terminalRoot,
      terminalRoot.clone().lerp(end, 0.52).add(new THREE.Vector3(0, 0, 0.1)),
      end,
    ]);
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 18, 0.045, 8, false),
      terminalMaterial.clone(),
    );
    mesh.userData.partId = "terminals";
    mesh.userData.axonPosition = 1;
    neuron.add(mesh);

    const bouton = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 12),
      terminalMaterial.clone(),
    );
    bouton.position.copy(end);
    bouton.userData.partId = "terminals";
    bouton.userData.axonPosition = 1;
    neuron.add(bouton);
  }

  const labels: Array<{ text: string; part: PartId; at: THREE.Vector3 }> = [
    { text: "DENDRITES", part: "dendrites", at: new THREE.Vector3(-3.7, 2.45, 0) },
    { text: "SOMA", part: "soma", at: new THREE.Vector3(-0.15, -1.45, 0) },
    { text: "MYELIN", part: "myelin", at: new THREE.Vector3(4.55, 0.58, 0) },
    { text: "AXON TERMINALS", part: "terminals", at: new THREE.Vector3(8.9, 1.05, 0) },
  ];
  for (const label of labels) {
    const object = makeLabel(label.text, label.part);
    object.position.copy(label.at);
    neuron.add(object);
  }

  const dispose = () => {
    neuron.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    axonMaterial.dispose();
    myelinMaterial.dispose();
    terminalMaterial.dispose();
  };

  return { neuron, dispose };
}

export default function NeuronScene({
  instanceId,
  selectedPart,
  voltage,
  signalVoltages,
  networkVoltages,
  networkConnections,
  networkSynapticConductances,
  onSelectPart,
}: NeuronSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef(onSelectPart);
  selectRef.current = onSelectPart;
  const sceneState = useRef<{
    neurons: THREE.Group[];
    synapseMaterials: THREE.MeshStandardMaterial[];
    focusPart: (part: PartId) => void;
  } | null>(null);
  const lastFocusedPart = useRef<PartId>("soma");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 1.2, 22.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = "neuron-canvas";
    renderer.domElement.setAttribute("aria-label", "Interactive 3D neuron model");
    container.appendChild(renderer.domElement);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.domElement.className = "label-layer";
    container.appendChild(labelRenderer.domElement);

    scene.add(new THREE.AmbientLight("#a9b8d4", 1.45));
    const keyLight = new THREE.DirectionalLight("#fff1da", 3.2);
    keyLight.position.set(-3, 5, 9);
    scene.add(keyLight);
    const fillLight = new THREE.PointLight("#667aff", 38, 22);
    fillLight.position.set(3, -3, 3);
    scene.add(fillLight);
    const rimLight = new THREE.PointLight("#50d8c7", 25, 18);
    rimLight.position.set(-7, 1, -3);
    scene.add(rimLight);

    const neuronCount = networkVoltages && networkVoltages.length > 1 ? networkVoltages.length : 1;
    const networkMode = neuronCount > 1;
    const neuronDisposers: Array<() => void> = [];
    const neurons = Array.from({ length: neuronCount }, (_, index) => {
      const { neuron, dispose } = createNeuron(scene);
      neuronDisposers.push(dispose);
      if (networkMode) {
        neuron.scale.setScalar(0.5);
        neuron.position.x = (index - (neuronCount - 1) / 2) * 7.5;
        neuron.traverse((object) => {
          if (object instanceof CSS2DObject) object.element.style.display = "none";
        });
      }
      neuron.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial) {
            material.userData.baseEmissiveIntensity = material.emissiveIntensity;
          }
        }
      });
      return neuron;
    });

    const synapseMaterials: THREE.MeshStandardMaterial[] = [];
    const synapseMeshes: THREE.Mesh[] = [];
    if (networkMode) {
      neurons.forEach((neuron) => neuron.updateMatrixWorld(true));
      for (const connection of networkConnections ?? []) {
        const source = neurons[connection.source];
        const target = neurons[connection.target];
        if (!source || !target) continue;
        const start = source.localToWorld(new THREE.Vector3(8.15, -0.28, 0));
        const end = target.localToWorld(new THREE.Vector3(0, 0, 0));
        const midpoint = start.clone().lerp(end, 0.5);
        midpoint.y += connection.type === "inhibitory" ? -2.2 : 0.65;
        const curve = new THREE.CatmullRomCurve3([start, midpoint, end]);
        const color = connection.type === "inhibitory" ? "#b59aff" : "#62d8e6";
        const material = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.15,
          roughness: 0.38,
        });
        const link = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.045, 8, false), material);
        scene.add(link);
        synapseMaterials.push(material);
        synapseMeshes.push(link);

        const labelElement = document.createElement("div");
        labelElement.className = "network-synapse-label";
        labelElement.textContent = connection.type === "inhibitory" ? "INHIBITORY" : "EXCITATORY";
        labelElement.style.setProperty("--synapse-color", color);
        const label = new CSS2DObject(labelElement);
        label.position.copy(curve.getPoint(0.5));
        scene.add(label);
      }
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.minDistance = 9;
    controls.maxDistance = 31;
    controls.target.set(0, 0, 0);
    if (networkMode) camera.position.set(0, 2, 27);
    else controls.target.set(0.15, 0, 0);
    controls.update();

    const focusPart = (part: PartId) => {
      if (networkMode) {
        controls.target.set(0, 0, 0);
        camera.position.set(0, 2, 27);
        controls.update();
        return;
      }
      const targets: Record<PartId, { point: THREE.Vector3; distance: number }> = {
        dendrites: { point: new THREE.Vector3(-3.5, 0.4, 0), distance: 14 },
        soma: { point: new THREE.Vector3(0, 0, 0), distance: 14 },
        axon: { point: new THREE.Vector3(4.5, -0.3, 0), distance: 12 },
        myelin: { point: new THREE.Vector3(4.9, -0.3, 0), distance: 8 },
        terminals: { point: new THREE.Vector3(8.7, -0.25, 0), distance: 9 },
      };
      const { point, distance } = targets[part];
      const direction = camera.position.clone().sub(controls.target).normalize();
      controls.target.copy(point);
      camera.position.copy(point).addScaledVector(direction, distance);
      controls.update();
    };
    sceneState.current = { neurons, synapseMaterials, focusPart };

    const resetCamera = () => {
      camera.position.set(0, networkMode ? 2 : 1.2, networkMode ? 27 : 22.5);
      controls.target.set(networkMode ? 0 : 0.15, 0, 0);
      controls.update();
    };
    const onZoom = (event: Event) => {
      const detail = (event as CustomEvent<{ instanceId: string; amount: number }>).detail;
      if (detail.instanceId !== instanceId) return;
      const offset = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(
        offset.length() - detail.amount,
        controls.minDistance,
        controls.maxDistance,
      );
      camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(distance));
      controls.update();
    };
    const onReset = (event: Event) => {
      const detail = (event as CustomEvent<{ instanceId: string }>).detail;
      if (detail.instanceId === instanceId) resetCamera();
    };
    window.addEventListener("neuronsim:zoom", onZoom);
    window.addEventListener("neuronsim:reset", onReset);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDown: { x: number; y: number } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      pointerDown = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!pointerDown || Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 5) {
        pointerDown = null;
        return;
      }
      pointerDown = null;
      const bounds = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(neurons.flatMap((neuron) => neuron.children), true)[0];
      let target: THREE.Object3D | null = hit?.object ?? null;
      while (target && !target.userData.partId) target = target.parent;
      if (target?.userData.partId) selectRef.current(target.userData.partId as PartId);
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      labelRenderer.setSize(width, height);
    });
    resizeObserver.observe(container);

    let frame = 0;
    const animate = () => {
      frame = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      controls.dispose();
      window.removeEventListener("neuronsim:zoom", onZoom);
      window.removeEventListener("neuronsim:reset", onReset);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      for (const dispose of neuronDisposers) dispose();
      for (const link of synapseMeshes) {
        link.geometry.dispose();
        const materials = Array.isArray(link.material) ? link.material : [link.material];
        materials.forEach((material) => material.dispose());
      }
      renderer.dispose();
      labelRenderer.domElement.remove();
      renderer.domElement.remove();
      sceneState.current = null;
    };
  }, []);

  useEffect(() => {
    if (lastFocusedPart.current === selectedPart) return;
    lastFocusedPart.current = selectedPart;
    sceneState.current?.focusPart(selectedPart);
  }, [selectedPart]);

  useEffect(() => {
    const state = sceneState.current;
    if (!state) return;
    state.neurons.forEach((neuron, index) => {
      neuron.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        const active = object.userData.partId === selectedPart;
        const hasSignalProfile = signalVoltages || networkVoltages?.[index];
        if (object.userData.isVoltageDriven || hasSignalProfile && object.userData.axonPosition !== undefined) return;
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial) {
            material.emissiveIntensity = active
              ? 0.32
              : material.userData.baseEmissiveIntensity ?? 0.055;
          }
        }
      });
    });
  }, [selectedPart, signalVoltages, networkVoltages]);

  useEffect(() => {
    const state = sceneState.current;
    if (!state) return;
    state.neurons.forEach((neuron, index) => {
      const membraneVoltage = networkVoltages?.[index]?.[0] ?? (index === 0 ? voltage : -65);
      const activity = THREE.MathUtils.clamp((membraneVoltage + 65) / 95, 0, 1);
      neuron.traverse((object) => {
        if (!object.userData.isVoltageDriven || !(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!(material instanceof THREE.MeshStandardMaterial)) continue;
          material.emissive.copy(restingSomaColor).lerp(activeSomaColor, activity);
          material.emissiveIntensity = 0.055 + activity * 1.4 + (selectedPart === "soma" ? 0.18 : 0);
        }
      });
    });
  }, [selectedPart, networkVoltages, voltage]);

  useEffect(() => {
    const profiles = networkVoltages ?? (signalVoltages ? [signalVoltages] : []);
    if (profiles.length === 0) return;
    const state = sceneState.current;
    if (!state) return;
    profiles.forEach((profile, index) => {
      const neuron = state.neurons[index];
      if (!neuron) return;
      neuron.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || object.userData.axonPosition === undefined) return;
        const position = object.userData.axonPosition as number;
        const compartment = Math.min(profile.length - 1, Math.floor(position * profile.length));
        const membraneVoltage = profile[compartment];
        const activity = THREE.MathUtils.clamp((membraneVoltage + 65) / 95, 0, 1);
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!(material instanceof THREE.MeshStandardMaterial)) continue;
          material.color.copy(restingAxonColor).lerp(activeAxonColor, activity);
          material.emissive.copy(restingAxonColor).lerp(activeAxonColor, activity);
          material.emissiveIntensity = 0.12 + activity * 2.2;
        }
      });
    });
  }, [signalVoltages, networkVoltages]);

  useEffect(() => {
    const state = sceneState.current;
    if (!state || !networkSynapticConductances) return;
    state.synapseMaterials.forEach((material, index) => {
      const peak = networkConnections?.[index]?.peakConductance ?? 1;
      const activity = THREE.MathUtils.clamp(networkSynapticConductances[index] / peak, 0, 1);
      material.emissiveIntensity = 0.15 + activity * 2.5;
    });
  }, [networkConnections, networkSynapticConductances]);

  return <div className="scene-host" ref={containerRef} />;
}
