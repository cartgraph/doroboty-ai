import { describe, expect, it } from "vitest";
import { csvCell, eventColumns, eventsCsv, toCsv } from "./csv";
import { emptyStudyState, studyTransition, type StudyAction } from "./model";

function parseCsv(text: string) {
  // Minimal RFC 4180 reader for quoted cells, enough to check round trips in tests.
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const body = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quoted) {
      if (c === '"' && body[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  return rows;
}

describe("study CSV", () => {
  it("quotes cells, doubles quotes and neutralises formula-like text", () => {
    expect(csvCell('Powiedz "dlaczego"')).toBe('"Powiedz ""dlaczego"""');
    expect(csvCell("=HYPERLINK(1)")).toBe(`"'=HYPERLINK(1)"`);
    expect(csvCell("-zakres")).toBe(`"'-zakres"`);
    expect(csvCell(7000)).toBe('"7000"');
    expect(csvCell(null)).toBe('""');
    expect(toCsv(["a"], [["ą"]])).toBe('\uFEFF"a"\n"ą"\n');
  });

  it("exports every event with session context and keeps multi-line questions intact", () => {
    const actions: StudyAction[] = [
      {
        type: "create_session",
        id: "s1",
        participantCode: "R07",
        participantRole: "nietechniczna",
        slot: 1,
      },
      { type: "start_round" },
      { type: "expand_full_text", scope: "session", label: "Kandydat F" },
      ...["A", "C", "F"].map((l): StudyAction => ({
        type: "decide",
        scope: "session",
        label: `Kandydat ${l}`,
        decision: "invited",
      })),
      ...["A", "C", "F"].map((l): StudyAction => ({
        type: "set_question",
        scope: "session",
        label: `Kandydat ${l}`,
        question: l === "F" ? 'Jak "sprawdzałeś"\nwyniki?' : "Co zrobiłeś sam?",
      })),
      { type: "submit_round", scope: "session" },
    ];
    const state = actions.reduce(
      (s, a, i) => studyTransition(s, a, new Date(Date.UTC(2026, 11, 1, 10, 0, i)).toISOString()),
      emptyStudyState(),
    );
    const rows = parseCsv(eventsCsv(state));
    expect(rows[0]).toEqual([...eventColumns]);
    const byType = (type: string) => rows.filter((r) => r[8] === type);
    expect(rows.slice(1).every((r) => r.length === eventColumns.length)).toBe(true);
    expect(byType("full_text_expand")[0]).toEqual([
      "s1",
      "R07",
      "nietechniczna",
      "U2",
      "1",
      "B",
      "1",
      "2026-12-01T10:00:02.000Z",
      "full_text_expand",
      "Kandydat F",
      "false",
      "",
      "",
    ]);
    expect(byType("submit")[0][11]).toBe("8000");
    expect(byType("question").map((r) => r[12])).toEqual([
      "Co zrobiłeś sam?",
      "Co zrobiłeś sam?",
      'Jak "sprawdzałeś"\nwyniki?',
    ]);
    // Kandydat C continued in set 1; the event file must not reveal it.
    expect(eventsCsv(state)).not.toMatch(/continue|reject|outcome/i);
  });
});
