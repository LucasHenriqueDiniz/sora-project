import { Phase } from "../../lib/types/game";
import { phase1 } from "./phase1";
import { phase2 } from "./phase2";

// Array of phases in chronological order
const phasesInOrder: Phase[] = [
  phase1,
  phase2,
  // Add more phases here
];

export const phases: Record<string, Phase> = phasesInOrder.reduce(
  (acc, phase) => {
    acc[phase.id] = phase;
    return acc;
  },
  {} as Record<string, Phase>
);

export const getPhasesInOrder = () => phasesInOrder;
