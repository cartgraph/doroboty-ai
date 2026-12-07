import { describe, expect, it } from "vitest";
import { emptyStudyState, studyTransition } from "./model";
import { readStudy, saveStudy, STUDY_STORAGE_KEY } from "./storage";

function memory(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[STUDY_STORAGE_KEY, initial]]);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("study storage", () => {
  it("round-trips a saved session under its own key", () => {
    const storage = memory();
    const state = studyTransition(emptyStudyState(), {
      type: "create_session",
      id: "s1",
      participantCode: "R01",
      participantRole: "techniczna",
      slot: 0,
    });
    saveStudy(storage, state);
    expect(readStudy(storage)).toEqual({ state, issue: "", blocked: false, original: null });
  });

  it("blocks overwriting an unreadable save and keeps it for download", () => {
    const load = readStudy(memory('{"version":1,"sessions":"broken"}'));
    expect(load.blocked).toBe(true);
    expect(load.state).toEqual(emptyStudyState());
    expect(load.original).toBe('{"version":1,"sessions":"broken"}');
    expect(load.issue).toMatch(/Nie nadpisujemy/);
  });

  it("reports missing storage instead of failing", () => {
    expect(readStudy(null).issue).toMatch(/niedostępny/);
    expect(() => saveStudy(null, emptyStudyState())).toThrow(/Pobierz CSV/);
  });
});
