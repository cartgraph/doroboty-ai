import { useEffect, useRef } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { BackLink } from "@/components/back-link";
import { RecordSheet } from "@/components/record-sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { MatchScore } from "@/features/prototype/match-score";
import { seniorityLabel, slugLabel } from "./labels";
import { INVITE_LIMIT, invitedLabels } from "./model";
import { SelectionPanel } from "./selection-panel";
import { useCurrentRound } from "./use-round";

/** View A detail: the full application on its own screen, like today's candidate record. */
export function CandidateDetail() {
  const { slug } = useParams();
  const { round, set, scope, phase, run, error } = useCurrentRound();
  const label = slugLabel(slug);
  const candidate = set?.candidates.find((c) => c.label === label);
  const shown = !!round && phase === "round" && round.view === "A" && !!candidate;
  const { key } = useLocation();
  const loggedEntry = useRef<string | null>(null);
  // Every display of a detail counts as an open, also via back/forward or reload. The ref
  // keeps StrictMode's repeated effect in the same mount from logging the entry twice.
  useEffect(() => {
    if (!shown || !candidate || loggedEntry.current === key) return;
    loggedEntry.current = key;
    run({ type: "open_application", scope, label: candidate.label });
  }, [shown, candidate, key, run, scope]);
  if (!round || !set || !shown || !candidate) return <Navigate to="/app/wybor" replace />;
  const invited = round.decisions[candidate.label] === "invited";
  const blocked = !invited && invitedLabels(round).length >= INVITE_LIMIT;
  return (
    <article className="recruiting-record study-detail">
      <header className="recruiting-header">
        <nav aria-label="Ścieżka nawigacji" className="record-breadcrumb">
          <BackLink to="/app/wybor">Wybór do rozmowy</BackLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{candidate.label}</span>
        </nav>
        <h1>{candidate.label}</h1>
        <div className="record-meta">
          <span>Build · {set.area}</span>
          <span>Poziom deklarowany: {seniorityLabel(candidate.seniority_declared)}</span>
          {/* The shared record-meta mutes its last span; the score keeps its own fact style. */}
          <span>
            <MatchScore score={candidate.match_score} />
          </span>
        </div>
      </header>
      {error && (
        <p className="prototype-error" role="alert">
          {error}
        </p>
      )}
      <div className="study-layout study-detail-layout">
        <RecordSheet
          label={`Zgłoszenie: ${candidate.label}`}
          sections={[
            {
              value: "answer",
              label: "Odpowiedź",
              content: (
                <>
                  <h3>Odpowiedź na ogłoszenie</h3>
                  <p>{candidate.application_answer_final}</p>
                </>
              ),
            },
            {
              value: "profile",
              label: "Profil",
              content: (
                <>
                  <h3>Profil kandydata</h3>
                  <p>{candidate.candidate_profile_raw}</p>
                </>
              ),
            },
            {
              value: "portfolio",
              label: "Portfolio",
              content: (
                <>
                  <h3>Portfolio</h3>
                  <p>{candidate.portfolio_raw}</p>
                </>
              ),
            },
          ]}
          footer={
            <>
              <p className="record-caption" id="detail-decision-hint">
                {blocked
                  ? `Masz już ${INVITE_LIMIT} osoby. Usuń kogoś z wyboru w panelu zaproszeń, aby wybrać tę osobę.`
                  : "Wybrane osoby pojawiają się w panelu zaproszeń, gdzie wpiszesz pierwsze pytanie."}
              </p>
              <div className="record-actions">
                <Button
                  variant="outline"
                  className="study-toggle"
                  aria-pressed={invited}
                  aria-describedby="detail-decision-hint"
                  disabled={blocked}
                  focusableWhenDisabled
                  onClick={() =>
                    run({
                      type: "decide",
                      scope,
                      label: candidate.label,
                      decision: invited ? null : "invited",
                    })
                  }
                >
                  Wybierz do rozmowy
                </Button>
                <Link className={buttonVariants({ variant: "ghost" })} to="/app/wybor">
                  Wróć do listy
                </Link>
              </div>
            </>
          }
        />
        <aside className="study-aside" aria-label="Panel zaproszeń">
          <SelectionPanel round={round} scope={scope} />
        </aside>
      </div>
    </article>
  );
}
