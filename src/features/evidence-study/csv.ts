import { slotName } from "./assignment";
import type { StudyState } from "./model";

// CSV for spreadsheets: every cell quoted (as in scripts/verify-participant.mjs), a UTF-8 BOM so
// Polish characters survive Excel, and free text that starts like a formula prefixed with "'".
type Cell = string | number | boolean | null | undefined;

const formulaStart = /^[=+\-@\t\r]/;

export function csvCell(value: Cell) {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && formulaStart.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsv(columns: readonly string[], rows: readonly Cell[][]) {
  const lines = [columns.map(csvCell), ...rows.map((row) => row.map(csvCell))];
  return "\uFEFF" + lines.map((line) => line.join(",")).join("\n") + "\n";
}

export const eventColumns = [
  "session_id",
  "participant_code",
  "participant_role",
  "assignment",
  "round",
  "view",
  "set",
  "at",
  "type",
  "label",
  "is_return",
  "duration_ms",
  "question",
] as const;

/** Every logged event of every session. The outcome key is deliberately not part of this file. */
export function eventsCsv(state: StudyState) {
  const rows = state.sessions.flatMap((session) =>
    session.events.map((event) => {
      const round = session.rounds[event.round - 1];
      return [
        session.id,
        session.participantCode,
        session.participantRole,
        slotName(session.slot),
        event.round,
        round.view,
        round.set,
        event.at,
        event.type,
        event.label,
        event.isReturn,
        event.durationMs,
        event.question,
      ];
    }),
  );
  return toCsv(eventColumns, rows);
}

export function csvFileName(kind: string, now = new Date()) {
  return `badanie-karta-dowodow-${kind}-${now.toISOString().slice(0, 10)}.csv`;
}
