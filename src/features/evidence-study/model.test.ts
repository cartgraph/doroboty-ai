import { describe, expect, it } from "vitest";
import {
  emptyStudyState,
  sessionPhase,
  sessionStatus,
  studyTransition,
  submitBlocker,
  type StudyAction,
  type StudyState,
} from "./model";

const start = Date.parse("2026-12-01T10:00:00.000Z");

/** Applies actions one second apart, so durations are easy to read. */
function play(actions: StudyAction[], state = emptyStudyState(), from = 0) {
  return actions.reduce(
    (s, action, i) => studyTransition(s, action, new Date(start + (from + i) * 1000).toISOString()),
    state,
  );
}

const create = (code = "R01", slot: 0 | 1 | 2 | 3 = 0): StudyAction => ({
  type: "create_session",
  id: `s-${code}`,
  participantCode: code,
  participantRole: "techniczna",
  slot,
});
const invite = (letter: string, scope: "session" | "demo" = "session"): StudyAction => ({
  type: "decide",
  scope,
  label: `Kandydat ${letter}`,
  decision: "invited",
});
const ask = (letter: string, scope: "session" | "demo" = "session"): StudyAction => ({
  type: "set_question",
  scope,
  label: `Kandydat ${letter}`,
  question: `Pytanie do ${letter}`,
});
const completeRound = (letters = ["A", "C", "G"]): StudyAction[] => [
  ...letters.map((l) => invite(l)),
  ...letters.map((l) => ask(l)),
  { type: "submit_round", scope: "session" },
];
const session = (state: StudyState) => state.sessions[0];

describe("study session model", () => {
  it("walks a session through instructions, two rounds, the break and the end", () => {
    let s = play([create("R01", 2)]);
    expect(session(s).rounds.map((r) => `${r.view}+${r.set}`)).toEqual(["A+2", "B+1"]);
    expect(sessionPhase(session(s))).toBe("instructions");
    s = play([{ type: "start_round" }], s, 1);
    expect(sessionPhase(session(s))).toBe("round");
    s = play(completeRound(), s, 2);
    expect(sessionPhase(session(s))).toBe("break");
    expect(() => play([{ type: "start_round" }], s)).toThrow();
    s = play([{ type: "next_round" }], s, 20);
    expect(sessionPhase(session(s))).toBe("instructions");
    s = play([{ type: "start_round" }, ...completeRound(["B", "D", "F"])], s, 30);
    expect(sessionPhase(session(s))).toBe("done");
    expect(sessionStatus(s, session(s))).toBe("active");
    s = play([{ type: "end_session" }], s, 60);
    expect(s.activeSessionId).toBeNull();
    expect(sessionStatus(s, session(s))).toBe("complete");
  });

  it("flags returns to an application already opened in the same round", () => {
    const open = (letter: string): StudyAction => ({
      type: "open_application",
      scope: "session",
      label: `Kandydat ${letter}`,
    });
    const s = play([create(), { type: "start_round" }, open("C"), open("D"), open("C")]);
    const opens = session(s).events.filter((e) => e.type === "application_open");
    expect(opens.map((e) => [e.label, e.isReturn])).toEqual([
      ["Kandydat C", false],
      ["Kandydat D", false],
      ["Kandydat C", true],
    ]);
    expect(session(s).rounds[0].opened).toEqual(["Kandydat C", "Kandydat D"]);
  });

  it("logs full text expansion with a return flag", () => {
    const expand: StudyAction = {
      type: "expand_full_text",
      scope: "session",
      label: "Kandydat F",
    };
    const s = play([create("R02", 1), { type: "start_round" }, expand, expand]);
    expect(
      session(s)
        .events.filter((e) => e.type === "full_text_expand")
        .map((e) => e.isReturn),
    ).toEqual([false, true]);
  });

  it("allows three invitations and submission only with three questions", () => {
    let s = play([create(), { type: "start_round" }, invite("A"), invite("B")]);
    expect(submitBlocker(session(s).rounds[0])).toBe("Wybierz jeszcze 1 osobę.");
    s = play([invite("C")], s, 4);
    expect(() => play([invite("D")], s)).toThrow(/Masz już 3 osoby/);
    expect(submitBlocker(session(s).rounds[0])).toBe(
      "Wpisz pytanie przy: Kandydat A, Kandydat B, Kandydat C.",
    );
    expect(() => play([{ type: "submit_round", scope: "session" }], s)).toThrow();
    s = play(
      [
        ask("A"),
        ask("B"),
        { type: "set_question", scope: "session", label: "Kandydat C", question: "   " },
      ],
      s,
      5,
    );
    expect(submitBlocker(session(s).rounds[0])).toBe("Wpisz pytanie przy: Kandydat C.");
    s = play([ask("C")], s, 8);
    expect(submitBlocker(session(s).rounds[0])).toBeNull();
  });

  it("drops a question when the person is set aside or deselected and logs each decision", () => {
    let s = play([create(), { type: "start_round" }, invite("A"), ask("A")]);
    s = play(
      [{ type: "decide", scope: "session", label: "Kandydat A", decision: "set_aside" }],
      s,
      4,
    );
    expect(session(s).rounds[0].questions).toEqual({});
    s = play([{ type: "decide", scope: "session", label: "Kandydat A", decision: null }], s, 5);
    expect(session(s).rounds[0].decisions).toEqual({});
    expect(session(s).events.map((e) => e.type)).toEqual([
      "round_start",
      "invite",
      "set_aside",
      "clear_decision",
    ]);
    expect(() => play([ask("A")], s)).toThrow(/tylko przy wybranej osobie/);
  });

  it("records the round duration and the trimmed questions on submission", () => {
    const s = play([
      create(),
      { type: "start_round" },
      invite("A"),
      invite("C"),
      invite("G"),
      ask("A"),
      ask("C"),
      {
        type: "set_question",
        scope: "session",
        label: "Kandydat G",
        question: "  Co mierzyłeś?  ",
      },
      { type: "submit_round", scope: "session" },
    ]);
    const events = session(s).events;
    const submit = events.find((e) => e.type === "submit");
    expect(submit?.durationMs).toBe(7000);
    expect(events.filter((e) => e.type === "question").map((e) => [e.label, e.question])).toEqual([
      ["Kandydat A", "Pytanie do A"],
      ["Kandydat C", "Pytanie do C"],
      ["Kandydat G", "Co mierzyłeś?"],
    ]);
  });

  it("keeps demo actions out of the log even while a session is active", () => {
    let s = play([create(), { type: "start_round" }, { type: "start_demo", view: "B", set: 2 }]);
    s = play(
      [invite("A", "demo"), { type: "expand_full_text", scope: "demo", label: "Kandydat A" }],
      s,
      3,
    );
    expect(s.demo?.decisions).toEqual({ "Kandydat A": "invited" });
    expect(session(s).events.map((e) => e.type)).toEqual(["round_start"]);
    expect(session(s).rounds[0].decisions).toEqual({});
  });

  it("does not block submission when the clock moved backwards during the round", () => {
    const s = [
      create(),
      { type: "start_round" } as StudyAction,
      ...completeRound().slice(0, -1),
    ].reduce(
      (state, action, i) =>
        studyTransition(state, action, new Date(start + i * 1000).toISOString()),
      emptyStudyState(),
    );
    const submitted = studyTransition(
      s,
      { type: "submit_round", scope: "session" },
      new Date(start - 60_000).toISOString(),
    );
    expect(session(submitted).events.find((e) => e.type === "submit")?.durationMs).toBe(0);
  });

  it("never logs the demo round and clears it when a session starts", () => {
    let s = play([
      { type: "start_demo", view: "B", set: 1 },
      invite("F", "demo"),
      { type: "expand_full_text", scope: "demo", label: "Kandydat F" },
    ]);
    expect(s.demo?.decisions).toEqual({ "Kandydat F": "invited" });
    s = play([create()], s, 3);
    expect(s.demo).toBeNull();
    expect(session(s).events).toEqual([]);
  });

  it("validates participant codes and rejects a second session with the same code", () => {
    expect(() => play([create("Anna Nowak")])).toThrow();
    expect(() => play([create("")])).toThrow();
    const s = play([create("R01"), { type: "end_session" }]);
    expect(sessionStatus(s, session(s))).toBe("interrupted");
    expect(() => play([{ ...create("r01"), id: "another" } as StudyAction], s)).toThrow(
      /ma już sesję/,
    );
    expect(() => play([create("R02")], play([create("R01")]))).toThrow(/zakończ trwającą sesję/);
  });

  it("deletes one session or clears all study data", () => {
    let s = play([create("R01"), { type: "end_session" }, create("R02")]);
    s = play([{ type: "delete_session", id: "s-R02" }], s, 3);
    expect(s.sessions.map((x) => x.participantCode)).toEqual(["R01"]);
    expect(s.activeSessionId).toBeNull();
    expect(play([{ type: "clear_all" }], s)).toEqual(emptyStudyState());
  });
});
