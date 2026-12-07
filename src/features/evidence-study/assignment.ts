import type { StudySetId, StudyView } from "./schema";

export type RoundPlan = { view: StudyView; set: StudySetId };

// Counterbalancing from the test plan: U1 A+1 → B+2, U2 B+1 → A+2,
// U3 A+2 → B+1, U4 B+2 → A+1; the fifth participant starts the cycle again.
export const assignmentSlots = [
  [
    { view: "A", set: 1 },
    { view: "B", set: 2 },
  ],
  [
    { view: "B", set: 1 },
    { view: "A", set: 2 },
  ],
  [
    { view: "A", set: 2 },
    { view: "B", set: 1 },
  ],
  [
    { view: "B", set: 2 },
    { view: "A", set: 1 },
  ],
] as const satisfies readonly (readonly [RoundPlan, RoundPlan])[];

export type SlotIndex = 0 | 1 | 2 | 3;

/** Slot for the n-th participant (1-based), cycling through U1–U4. */
export function slotForSequence(sequence: number): SlotIndex {
  if (!Number.isInteger(sequence) || sequence < 1) throw new Error("Sequence starts at 1.");
  return ((sequence - 1) % assignmentSlots.length) as SlotIndex;
}

/**
 * Slot for the next session: the least used one, ties in U1→U4 order. Without deleted or
 * interrupted sessions this is the same cycle as slotForSequence.
 */
export function suggestSlot(used: readonly SlotIndex[]): SlotIndex {
  const counts = assignmentSlots.map(() => 0);
  for (const slot of used) counts[slot]++;
  return counts.indexOf(Math.min(...counts)) as SlotIndex;
}

export function roundsForSlot(slot: SlotIndex): readonly [RoundPlan, RoundPlan] {
  return assignmentSlots[slot];
}

export function slotName(slot: SlotIndex) {
  return `U${slot + 1}`;
}
