import { z } from "zod";
import { roundsForSlot, type SlotIndex } from "./assignment";
import { candidateLabel, studySetIds, studyViews, type StudySetId, type StudyView } from "./schema";

// Browser-local state of the moderated study. It is separate from the prototype
// scenario (doroboty.prototype.v1) and from the historical baseline packet.

export const INVITE_LIMIT = 3;
export const participantRoles = ["techniczna", "nietechniczna"] as const;
export type ParticipantRole = (typeof participantRoles)[number];
export const participantRoleLabels: Record<ParticipantRole, string> = {
  techniczna: "Techniczna",
  nietechniczna: "Nietechniczna",
};
export const decisions = ["invited", "set_aside"] as const;
export type Decision = (typeof decisions)[number];

const iso = z.iso.datetime();
const setId = z.union([z.literal(studySetIds[0]), z.literal(studySetIds[1])]);
const question = z.string().max(1000);

export const participantCodeSchema = z
  .string()
  .trim()
  .min(1, "Wpisz kod uczestnika, np. R01.")
  .max(20, "Kod może mieć najwyżej 20 znaków.")
  .regex(/^[A-Za-z0-9_-]+$/, "Użyj liter, cyfr, „-” lub „_” (bez imion i spacji).");

export const studyEventSchema = z.strictObject({
  at: iso,
  round: z.union([z.literal(1), z.literal(2)]),
  type: z.enum([
    "round_start",
    "application_open",
    "full_text_expand",
    "invite",
    "set_aside",
    "clear_decision",
    "submit",
    "question",
  ]),
  label: candidateLabel.optional(),
  isReturn: z.boolean().optional(),
  durationMs: z.number().int().min(0).optional(),
  question: question.optional(),
});
export type StudyEvent = z.infer<typeof studyEventSchema>;

export const roundSchema = z.strictObject({
  view: z.enum(studyViews),
  set: setId,
  startedAt: iso.nullable(),
  submittedAt: iso.nullable(),
  decisions: z.record(candidateLabel, z.enum(decisions)),
  questions: z.record(candidateLabel, question),
  opened: z.array(candidateLabel).max(8),
  expanded: z.array(candidateLabel).max(8),
});
export type Round = z.infer<typeof roundSchema>;

export const sessionSchema = z.strictObject({
  id: z.string().min(1).max(60),
  participantCode: participantCodeSchema,
  participantRole: z.enum(participantRoles),
  slot: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  createdAt: iso,
  currentRound: z.union([z.literal(0), z.literal(1)]),
  rounds: z.tuple([roundSchema, roundSchema]),
  events: z.array(studyEventSchema).max(10_000),
  endedAt: iso.nullable(),
});
export type Session = z.infer<typeof sessionSchema>;

export const studyStateSchema = z
  .strictObject({
    version: z.literal(1),
    sessions: z.array(sessionSchema).max(200),
    activeSessionId: z.string().nullable(),
    demo: roundSchema.nullable(),
  })
  .superRefine((s, ctx) => {
    if (s.activeSessionId !== null && !s.sessions.some((x) => x.id === s.activeSessionId))
      ctx.addIssue({ code: "custom", message: "Active session does not exist." });
    if (new Set(s.sessions.map((x) => x.id)).size !== s.sessions.length)
      ctx.addIssue({ code: "custom", message: "Duplicate session id." });
  });
export type StudyState = z.infer<typeof studyStateSchema>;

export function emptyStudyState(): StudyState {
  return { version: 1, sessions: [], activeSessionId: null, demo: null };
}

export function newRound(view: StudyView, set: StudySetId, startedAt: string | null = null): Round {
  return {
    view,
    set,
    startedAt,
    submittedAt: null,
    decisions: {},
    questions: {},
    opened: [],
    expanded: [],
  };
}

export type Scope = "session" | "demo";
export type StudyAction =
  | {
      type: "create_session";
      id: string;
      participantCode: string;
      participantRole: ParticipantRole;
      slot: SlotIndex;
    }
  | { type: "start_round" }
  | { type: "open_application"; scope: Scope; label: string }
  | { type: "expand_full_text"; scope: Scope; label: string }
  | { type: "decide"; scope: Scope; label: string; decision: Decision | null }
  | { type: "set_question"; scope: Scope; label: string; question: string }
  | { type: "submit_round"; scope: Scope }
  | { type: "next_round" }
  | { type: "end_session" }
  | { type: "delete_session"; id: string }
  | { type: "start_demo"; view: StudyView; set: StudySetId }
  | { type: "reset_demo" }
  | { type: "clear_all" };

export class StudyError extends Error {}

export function invitedLabels(round: Round) {
  return Object.entries(round.decisions)
    .filter(([, d]) => d === "invited")
    .map(([label]) => label)
    .sort((a, b) => a.localeCompare(b, "pl"));
}

/** Reason the round cannot be submitted yet, or null when it is ready. */
export function submitBlocker(round: Round): string | null {
  const invited = invitedLabels(round);
  if (invited.length < INVITE_LIMIT) {
    const missing = INVITE_LIMIT - invited.length;
    return missing === 1 ? "Wybierz jeszcze 1 osobę." : `Wybierz jeszcze ${missing} osoby.`;
  }
  const empty = invited.filter((label) => !round.questions[label]?.trim());
  if (empty.length) return `Wpisz pytanie przy: ${empty.join(", ")}.`;
  return null;
}

export function activeSession(state: StudyState) {
  return state.sessions.find((s) => s.id === state.activeSessionId);
}

export type SessionPhase = "instructions" | "round" | "break" | "done";
export function sessionPhase(session: Session): SessionPhase {
  const round = session.rounds[session.currentRound];
  if (session.currentRound === 1 && round.submittedAt) return "done";
  if (round.submittedAt) return "break";
  return round.startedAt ? "round" : "instructions";
}

export type SessionStatus = "active" | "complete" | "interrupted";
/** Interrupted sessions ended before both rounds were submitted; analysis summaries skip them. */
export function sessionStatus(state: StudyState, session: Session): SessionStatus {
  if (state.activeSessionId === session.id) return "active";
  return session.rounds.every((r) => r.submittedAt) ? "complete" : "interrupted";
}

export function roundDurationMs(round: Round) {
  if (!round.startedAt || !round.submittedAt) return null;
  // A clock corrected backwards during a round must not block the submission.
  return Math.max(0, Date.parse(round.submittedAt) - Date.parse(round.startedAt));
}

function knownLabel(label: string) {
  if (!candidateLabel.safeParse(label).success) throw new StudyError("Nieznana osoba.");
}

export function studyTransition(
  state: StudyState,
  action: StudyAction,
  at = new Date().toISOString(),
): StudyState {
  const s = structuredClone(state);
  const session = activeSession(s);
  const log = (event: Omit<StudyEvent, "at" | "round">) => {
    if (!session) return;
    session.events.push({ at, round: (session.currentRound + 1) as 1 | 2, ...event });
  };
  const openRound = (scope: Scope) => {
    const round = scope === "demo" ? s.demo : session?.rounds[session.currentRound];
    if (!round) throw new StudyError("Brak otwartej rundy.");
    if (!round.startedAt || round.submittedAt)
      throw new StudyError("Ta runda nie jest teraz aktywna.");
    return round;
  };
  // Demo rounds are never logged; only the active session's round is.
  const logFor = (scope: Scope, event: Omit<StudyEvent, "at" | "round">) => {
    if (scope === "session") log(event);
  };

  switch (action.type) {
    case "create_session": {
      if (activeSession(s)) throw new StudyError("Najpierw zakończ trwającą sesję.");
      if (s.sessions.some((x) => x.id === action.id)) throw new StudyError("Sesja już istnieje.");
      const code = participantCodeSchema.parse(action.participantCode);
      if (s.sessions.some((x) => x.participantCode.toLowerCase() === code.toLowerCase()))
        throw new StudyError(`Kod ${code} ma już sesję. Użyj innego kodu albo usuń tamtą sesję.`);
      const [first, second] = roundsForSlot(action.slot);
      s.sessions.push({
        id: action.id,
        participantCode: code,
        participantRole: action.participantRole,
        slot: action.slot,
        createdAt: at,
        currentRound: 0,
        rounds: [newRound(first.view, first.set), newRound(second.view, second.set)],
        events: [],
        endedAt: null,
      });
      s.activeSessionId = action.id;
      // A leftover demo round must not reappear for the next person after the session.
      s.demo = null;
      break;
    }
    case "start_round": {
      if (!session) throw new StudyError("Brak aktywnej sesji.");
      const round = session.rounds[session.currentRound];
      if (round.startedAt) throw new StudyError("Runda już trwa.");
      round.startedAt = at;
      log({ type: "round_start" });
      break;
    }
    case "open_application":
    case "expand_full_text": {
      knownLabel(action.label);
      const round = openRound(action.scope);
      const list = action.type === "open_application" ? round.opened : round.expanded;
      const isReturn = list.includes(action.label);
      if (!isReturn) list.push(action.label);
      logFor(action.scope, {
        type: action.type === "open_application" ? "application_open" : "full_text_expand",
        label: action.label,
        isReturn,
      });
      break;
    }
    case "decide": {
      knownLabel(action.label);
      const round = openRound(action.scope);
      const previous = round.decisions[action.label] ?? null;
      if (previous === action.decision) break;
      if (action.decision === "invited" && invitedLabels(round).length >= INVITE_LIMIT)
        throw new StudyError("Masz już 3 osoby. Usuń kogoś z wyboru, aby zaprosić inną osobę.");
      if (action.decision === null) delete round.decisions[action.label];
      else round.decisions[action.label] = action.decision;
      if (action.decision !== "invited") delete round.questions[action.label];
      logFor(action.scope, {
        type:
          action.decision === "invited"
            ? "invite"
            : action.decision === "set_aside"
              ? "set_aside"
              : "clear_decision",
        label: action.label,
      });
      break;
    }
    case "set_question": {
      knownLabel(action.label);
      const round = openRound(action.scope);
      if (round.decisions[action.label] !== "invited")
        throw new StudyError("Pytanie można wpisać tylko przy wybranej osobie.");
      round.questions[action.label] = question.parse(action.question);
      break;
    }
    case "submit_round": {
      const round = openRound(action.scope);
      const blocker = submitBlocker(round);
      if (blocker) throw new StudyError(blocker);
      round.submittedAt = at;
      if (action.scope === "session") {
        log({ type: "submit", durationMs: roundDurationMs(round) ?? 0 });
        for (const label of invitedLabels(round))
          log({ type: "question", label, question: round.questions[label].trim() });
      }
      break;
    }
    case "next_round": {
      if (!session || sessionPhase(session) !== "break")
        throw new StudyError("Przerwa nie jest teraz aktywna.");
      session.currentRound = 1;
      break;
    }
    case "end_session": {
      if (!session) throw new StudyError("Brak aktywnej sesji.");
      session.endedAt = at;
      s.activeSessionId = null;
      break;
    }
    case "delete_session": {
      s.sessions = s.sessions.filter((x) => x.id !== action.id);
      if (s.activeSessionId === action.id) s.activeSessionId = null;
      break;
    }
    case "start_demo":
      s.demo = newRound(action.view, action.set, at);
      break;
    case "reset_demo":
      s.demo = null;
      break;
    case "clear_all":
      return emptyStudyState();
  }
  return studyStateSchema.parse(s);
}
