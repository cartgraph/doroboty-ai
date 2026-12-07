import { slotName, type SlotIndex } from "./assignment";
import { toCsv } from "./csv";
import outcomes from "./data/outcomes.json" with { type: "json" };
import {
  invitedLabels,
  roundDurationMs,
  sessionStatus,
  type ParticipantRole,
  type SessionStatus,
  type StudyState,
} from "./model";
import { outcomeKeySchema, type StudySetId, type StudyView } from "./schema";

// The only module allowed to read the outcome key (see data.test.ts). It is loaded with the
// lazy operator analysis route, so recruiter screens and the event CSV never include it.
const key = outcomeKeySchema.parse(outcomes);

export function continuesAfterInterview(set: StudySetId, label: string) {
  const outcomesForSet: Record<string, string> = set === 1 ? key.zestaw_1 : key.zestaw_2;
  return outcomesForSet[label] === "continue";
}

export function continuedInSet(set: StudySetId) {
  return Object.values(set === 1 ? key.zestaw_1 : key.zestaw_2).filter((v) => v === "continue")
    .length;
}

export type RoundMetrics = {
  sessionId: string;
  participantCode: string;
  participantRole: ParticipantRole;
  slot: SlotIndex;
  status: SessionStatus;
  round: 1 | 2;
  view: StudyView;
  set: StudySetId;
  startedAt: string | null;
  submittedAt: string | null;
  durationMs: number | null;
  /** View A: application detail opened. View B: full text expanded. */
  opens: number;
  uniqueOpened: number;
  returns: number;
  invited: string[];
  /** Invited people who continued after the first interview; null until the round is submitted. */
  continued: number | null;
};

export function roundMetrics(state: StudyState): RoundMetrics[] {
  return state.sessions.flatMap((session) =>
    session.rounds.map((round, index) => {
      const number = (index + 1) as 1 | 2;
      const openType = round.view === "A" ? "application_open" : "full_text_expand";
      const opens = session.events.filter((e) => e.round === number && e.type === openType);
      const submitted = round.submittedAt !== null;
      const invited = submitted ? invitedLabels(round) : [];
      return {
        sessionId: session.id,
        participantCode: session.participantCode,
        participantRole: session.participantRole,
        slot: session.slot,
        status: sessionStatus(state, session),
        round: number,
        view: round.view,
        set: round.set,
        startedAt: round.startedAt,
        submittedAt: round.submittedAt,
        durationMs: roundDurationMs(round),
        opens: opens.length,
        uniqueOpened: (round.view === "A" ? round.opened : round.expanded).length,
        returns: opens.filter((e) => e.isReturn).length,
        invited,
        continued: submitted
          ? invited.filter((label) => continuesAfterInterview(round.set, label)).length
          : null,
      };
    }),
  );
}

export type GroupSummary = {
  id: string;
  label: string;
  rounds: number;
  meanDurationMs: number | null;
  medianDurationMs: number | null;
  meanOpens: number | null;
  meanReturns: number | null;
  meanContinued: number | null;
  continued: number;
  invited: number;
};

export function mean(values: readonly number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

export function median(values: readonly number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarize(id: string, label: string, rows: readonly RoundMetrics[]): GroupSummary {
  return {
    id,
    label,
    rounds: rows.length,
    meanDurationMs: mean(rows.map((r) => r.durationMs ?? 0)),
    medianDurationMs: median(rows.map((r) => r.durationMs ?? 0)),
    meanOpens: mean(rows.map((r) => r.opens)),
    meanReturns: mean(rows.map((r) => r.returns)),
    meanContinued: mean(rows.map((r) => r.continued ?? 0)),
    continued: rows.reduce((sum, r) => sum + (r.continued ?? 0), 0),
    invited: rows.reduce((sum, r) => sum + r.invited.length, 0),
  };
}

export type SummarySection = { id: string; title: string; groups: GroupSummary[] };

const roleNames: Record<ParticipantRole, string> = {
  techniczna: "Techniczna",
  nietechniczna: "Nietechniczna",
};

/** Summaries count only sessions with both rounds submitted, so each person adds one A and one B. */
export function summaries(rows: readonly RoundMetrics[]): SummarySection[] {
  const complete = rows.filter((r) => r.status === "complete" && r.submittedAt !== null);
  const views: StudyView[] = ["A", "B"];
  const roles: ParticipantRole[] = ["techniczna", "nietechniczna"];
  const sets: StudySetId[] = [1, 2];
  return [
    {
      id: "view",
      title: "Widok A i widok B",
      groups: views.map((view) =>
        summarize(
          view,
          `Widok ${view}`,
          complete.filter((r) => r.view === view),
        ),
      ),
    },
    {
      id: "role",
      title: "Rola i widok",
      groups: roles.flatMap((role) =>
        views.map((view) =>
          summarize(
            `${role}-${view}`,
            `${roleNames[role]} · ${view}`,
            complete.filter((r) => r.participantRole === role && r.view === view),
          ),
        ),
      ),
    },
    {
      id: "set",
      title: "Zestaw i widok",
      groups: sets.flatMap((set) =>
        views.map((view) =>
          summarize(
            `${set}-${view}`,
            `Zestaw ${set} · ${view}`,
            complete.filter((r) => r.set === set && r.view === view),
          ),
        ),
      ),
    },
  ];
}

export const summaryColumns = [
  "session_id",
  "participant_code",
  "participant_role",
  "assignment",
  "session_status",
  "round",
  "view",
  "set",
  "started_at",
  "submitted_at",
  "duration_ms",
  "duration_s",
  "opens",
  "unique_opened",
  "returns",
  "invited",
  "continued",
] as const;

/** One row per participant round, including the continued count from the key. */
export function summaryCsv(rows: readonly RoundMetrics[]) {
  return toCsv(
    summaryColumns,
    rows.map((r) => [
      r.sessionId,
      r.participantCode,
      r.participantRole,
      slotName(r.slot),
      r.status,
      r.round,
      r.view,
      r.set,
      r.startedAt,
      r.submittedAt,
      r.durationMs,
      r.durationMs === null ? null : Math.round(r.durationMs / 1000),
      r.opens,
      r.uniqueOpened,
      r.returns,
      r.invited.map((label) => label.slice(-1)).join(" "),
      r.continued,
    ]),
  );
}
