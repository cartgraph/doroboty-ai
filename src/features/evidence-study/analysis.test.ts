import { describe, expect, it } from "vitest";
import {
  continuedInSet,
  continuesAfterInterview,
  median,
  roundMetrics,
  summaries,
  summaryColumns,
  summaryCsv,
} from "./analysis";
import { emptyStudyState, studyTransition, type StudyAction, type StudyState } from "./model";

let clock = 0;
function play(state: StudyState, actions: StudyAction[], stepMs = 1000) {
  return actions.reduce((s, action) => {
    clock += stepMs;
    return studyTransition(s, action, new Date(Date.UTC(2026, 11, 1) + clock).toISOString());
  }, state);
}

const choose = (letters: string[]): StudyAction[] => [
  ...letters.map((l): StudyAction => ({
    type: "decide",
    scope: "session",
    label: `Kandydat ${l}`,
    decision: "invited",
  })),
  ...letters.map((l): StudyAction => ({
    type: "set_question",
    scope: "session",
    label: `Kandydat ${l}`,
    question: "Co zrobiłeś sam?",
  })),
  { type: "submit_round", scope: "session" },
];
const open = (l: string): StudyAction => ({
  type: "open_application",
  scope: "session",
  label: `Kandydat ${l}`,
});
const expand = (l: string): StudyAction => ({
  type: "expand_full_text",
  scope: "session",
  label: `Kandydat ${l}`,
});

function twoSessions() {
  clock = 0;
  let s = emptyStudyState();
  // R01, U1: A+1 then B+2, both rounds submitted.
  s = play(s, [
    {
      type: "create_session",
      id: "s1",
      participantCode: "R01",
      participantRole: "techniczna",
      slot: 0,
    },
    { type: "start_round" },
    open("C"),
    open("D"),
    open("C"),
    ...choose(["G", "C", "A"]),
    { type: "next_round" },
    { type: "start_round" },
    expand("F"),
    ...choose(["A", "B", "F"]),
    { type: "end_session" },
  ]);
  // R02, U2: B+1 then A+2, interrupted after the first round.
  s = play(s, [
    {
      type: "create_session",
      id: "s2",
      participantCode: "R02",
      participantRole: "nietechniczna",
      slot: 1,
    },
    { type: "start_round" },
    ...choose(["F", "A", "B"]),
    { type: "end_session" },
  ]);
  return s;
}

describe("study analysis", () => {
  it("reads the fictional key: two continuations per set", () => {
    expect(continuedInSet(1)).toBe(2);
    expect(continuedInSet(2)).toBe(2);
    expect(continuesAfterInterview(1, "Kandydat C")).toBe(true);
    expect(continuesAfterInterview(1, "Kandydat A")).toBe(false);
    expect(continuesAfterInterview(2, "Kandydat A")).toBe(true);
  });

  it("computes time, opens, returns and continued invitations per round", () => {
    const rows = roundMetrics(twoSessions());
    expect(rows).toHaveLength(4);
    const [a1, b2, b1, a2] = rows;
    expect(a1).toMatchObject({
      participantCode: "R01",
      status: "complete",
      round: 1,
      view: "A",
      set: 1,
      opens: 3,
      uniqueOpened: 2,
      returns: 1,
      invited: ["Kandydat A", "Kandydat C", "Kandydat G"],
      continued: 2,
      // start_round, 3 opens, 3 invites, 3 questions, submit: ten one-second steps.
      durationMs: 10_000,
    });
    expect(b2).toMatchObject({ view: "B", set: 2, opens: 1, returns: 0, continued: 2 });
    expect(b1).toMatchObject({ status: "interrupted", view: "B", set: 1, continued: 0 });
    expect(a2).toMatchObject({ durationMs: null, continued: null, invited: [] });
  });

  it("summarises only complete sessions by view, role and set", () => {
    const [byView, byRole, bySet] = summaries(roundMetrics(twoSessions()));
    expect(byView.groups.map((g) => [g.label, g.rounds, g.meanContinued])).toEqual([
      ["Widok A", 1, 2],
      ["Widok B", 1, 2],
    ]);
    expect(byView.groups[0]).toMatchObject({
      meanDurationMs: 10_000,
      medianDurationMs: 10_000,
      meanOpens: 3,
      meanReturns: 1,
      continued: 2,
      invited: 3,
    });
    expect(byRole.groups.map((g) => [g.label, g.rounds])).toEqual([
      ["Techniczna · A", 1],
      ["Techniczna · B", 1],
      ["Nietechniczna · A", 0],
      ["Nietechniczna · B", 0],
    ]);
    expect(byRole.groups[2].meanDurationMs).toBeNull();
    expect(bySet.groups.map((g) => [g.label, g.rounds])).toEqual([
      ["Zestaw 1 · A", 1],
      ["Zestaw 1 · B", 0],
      ["Zestaw 2 · A", 0],
      ["Zestaw 2 · B", 1],
    ]);
  });

  it("uses the middle value for medians", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it("exports one summary row per participant round", () => {
    const csv = summaryCsv(roundMetrics(twoSessions()));
    const lines = csv
      .replace(/^\uFEFF/, "")
      .trim()
      .split("\n");
    expect(lines[0]).toBe(summaryColumns.map((c) => `"${c}"`).join(","));
    expect(lines).toHaveLength(5);
    expect(lines[1]).toContain('"R01","techniczna","U1","complete","1","A","1"');
    expect(lines[1]).toMatch(/"10000","10","3","2","1","A C G","2"$/);
    expect(lines[4]).toMatch(/"interrupted","2","A","2","","","","","0","0","0","",""$/);
  });
});
