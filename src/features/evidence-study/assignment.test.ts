import { describe, expect, it } from "vitest";
import { roundsForSlot, slotForSequence, slotName } from "./assignment";

const describeSlot = (sequence: number) => {
  const slot = slotForSequence(sequence);
  return `${slotName(slot)}: ${roundsForSlot(slot)
    .map((r) => `${r.view}+${r.set}`)
    .join(" → ")}`;
};

describe("counterbalanced assignment", () => {
  it("follows the U1–U4 scheme and repeats the cycle", () => {
    expect([1, 2, 3, 4, 5, 6].map(describeSlot)).toEqual([
      "U1: A+1 → B+2",
      "U2: B+1 → A+2",
      "U3: A+2 → B+1",
      "U4: B+2 → A+1",
      "U1: A+1 → B+2",
      "U2: B+1 → A+2",
    ]);
  });

  it("gives every participant both views and both sets", () => {
    for (const sequence of [1, 2, 3, 4]) {
      const rounds = roundsForSlot(slotForSequence(sequence));
      expect(rounds.map((r) => r.view).sort()).toEqual(["A", "B"]);
      expect(rounds.map((r) => r.set).sort()).toEqual([1, 2]);
    }
  });

  it("rejects sequences that do not start at 1", () => {
    expect(() => slotForSequence(0)).toThrow();
    expect(() => slotForSequence(1.5)).toThrow();
  });
});
