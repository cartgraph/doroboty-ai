import { getStudySet } from "./content";
import { activeSession, sessionPhase, type Scope } from "./model";
import { useStudy } from "./store";

/** The round the recruiter is working on: the active session's round, else the demo round. */
export function useCurrentRound() {
  const study = useStudy();
  const session = activeSession(study.state);
  if (session) {
    const round = session.rounds[session.currentRound];
    return {
      ...study,
      session,
      phase: sessionPhase(session),
      scope: "session" as Scope,
      round,
      set: getStudySet(round.set),
    };
  }
  const round = study.state.demo;
  return {
    ...study,
    session: undefined,
    phase: round ? (round.submittedAt ? "done" : "round") : null,
    scope: "demo" as Scope,
    round,
    set: round ? getStudySet(round.set) : null,
  };
}
