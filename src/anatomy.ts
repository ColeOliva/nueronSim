export type PartId = "dendrites" | "soma" | "axon" | "myelin" | "terminals";

export type NeuronPart = {
  id: PartId;
  name: string;
  shortName: string;
  description: string;
  role: string;
  color: string;
  location: string;
};

export const neuronParts: NeuronPart[] = [
  {
    id: "dendrites",
    name: "Dendrites",
    shortName: "Dendrites",
    description:
      "Branching extensions that receive signals from other cells. Their many branches give the neuron a large surface area for incoming connections.",
    role: "Receive incoming signals",
    color: "#64d7c5",
    location: "The branching structures around the cell body",
  },
  {
    id: "soma",
    name: "Cell body · soma",
    shortName: "Soma",
    description:
      "The cell body contains the nucleus and most of the cell's machinery. It integrates incoming activity before signals continue toward the axon.",
    role: "Maintain the cell and integrate input",
    color: "#f5b96e",
    location: "The rounded central region",
  },
  {
    id: "axon",
    name: "Axon",
    shortName: "Axon",
    description:
      "A long projection that carries electrical activity away from the cell body toward other neurons, muscles, or glands.",
    role: "Carry signals away from the soma",
    color: "#a99bff",
    location: "The long fiber extending to the right",
  },
  {
    id: "myelin",
    name: "Myelin sheath",
    shortName: "Myelin",
    description:
      "Insulating segments wrapped around many axons. Gaps between segments are called nodes of Ranvier; this illustration is schematic.",
    role: "Insulate the axon",
    color: "#82aaff",
    location: "The segmented blue wrapping along the axon",
  },
  {
    id: "terminals",
    name: "Axon terminals",
    shortName: "Terminals",
    description:
      "Small branches at the end of the axon form communication sites. Chemical messengers can cross the synapse to a target cell.",
    role: "Pass signals to target cells",
    color: "#ff8ba7",
    location: "The fine branches at the far end of the axon",
  },
];
