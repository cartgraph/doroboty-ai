import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MatchScore } from "@/features/prototype/match-score";
import { shortRequirementName, sortByEvidence, sourceLabels } from "./cards";
import type { StudyCandidate, StudySet } from "./content";
import { EvidenceStatus } from "./evidence-status";
import { labelSlug, seniorityLabel } from "./labels";
import { INVITE_LIMIT, invitedLabels, type Decision, type Round, type Scope } from "./model";
import { useStudy } from "./store";

/** View B: the same eight people ordered by requirements confirmed with a concrete example. */
export function EvidenceList({ set, round, scope }: { set: StudySet; round: Round; scope: Scope }) {
  const full = invitedLabels(round).length >= INVITE_LIMIT;
  return (
    <ol className="study-list">
      {sortByEvidence(set.candidates).map((candidate) => (
        <li key={candidate.label}>
          <EvidenceCard
            candidate={candidate}
            decision={round.decisions[candidate.label] ?? null}
            inviteBlocked={full}
            scope={scope}
          />
        </li>
      ))}
    </ol>
  );
}

function EvidenceCard({
  candidate,
  decision,
  inviteBlocked,
  scope,
}: {
  candidate: StudyCandidate;
  decision: Decision | null;
  inviteBlocked: boolean;
  scope: Scope;
}) {
  const { run } = useStudy();
  const { card, label } = candidate;
  const slug = labelSlug(label);
  const invited = decision === "invited";
  const setAside = decision === "set_aside";
  const blocked = inviteBlocked && !invited;
  const toggle = (next: Decision) =>
    run({ type: "decide", scope, label, decision: decision === next ? null : next });
  return (
    <article className="evidence-card" aria-labelledby={`card-${slug}`} data-decision={decision}>
      <header className="evidence-head">
        <div className="evidence-identity">
          <h3 id={`card-${slug}`}>{label}</h3>
          <p className="evidence-meta">
            <span>Poziom deklarowany: {seniorityLabel(candidate.seniority_declared)}</span>
            <MatchScore score={candidate.match_score} />
          </p>
        </div>
        <p className="evidence-count">
          <strong>
            {card.confirmed_by_example} z {card.requirements.length}
          </strong>
          <span>wymagań potwierdzonych konkretnym przykładem</span>
        </p>
      </header>
      <ol className="evidence-requirements" aria-label={`Wymagania z briefu: ${label}`}>
        {card.requirements.map((requirement) => (
          <li key={requirement.id} className="evidence-requirement">
            <div className="evidence-requirement-head">
              <h4>
                <span className="study-requirement-id">{requirement.id}</span>
                {shortRequirementName(requirement.requirement)}
              </h4>
              <EvidenceStatus status={requirement.status} />
            </div>
            <div className="evidence-requirement-body">
              {requirement.quote && requirement.source ? (
                <figure className="evidence-quote">
                  <blockquote>
                    <p>„{requirement.quote}”</p>
                  </blockquote>
                  <figcaption>Źródło: {sourceLabels[requirement.source]}</figcaption>
                </figure>
              ) : (
                <p className="evidence-empty">Brak cytatu w zgłoszeniu.</p>
              )}
              {requirement.note && <p className="evidence-note">Uwaga: {requirement.note}</p>}
            </div>
          </li>
        ))}
      </ol>
      <div className="evidence-extra">
        <section>
          <h4>Materiał z portfolio</h4>
          <p>{card.material}</p>
        </section>
        <section>
          <h4>Braki</h4>
          {card.gaps.length ? (
            <ul>
              {card.gaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          ) : (
            <p>Brak.</p>
          )}
        </section>
        <section>
          <h4>Pytanie na pierwszą rozmowę</h4>
          <p>{card.interview_question}</p>
        </section>
      </div>
      <details
        className="study-disclosure"
        onToggle={(e) => {
          if (e.currentTarget.open) run({ type: "expand_full_text", scope, label });
        }}
      >
        <summary>
          Pełny tekst zgłoszenia
          <ChevronDown aria-hidden="true" size={17} />
        </summary>
        <div className="study-fulltext">
          <h4>Odpowiedź na ogłoszenie</h4>
          <p className="study-reading">{candidate.application_answer_final}</p>
          <h4>Profil</h4>
          <p className="study-reading">{candidate.candidate_profile_raw}</p>
          <h4>Portfolio</h4>
          <p className="study-reading">{candidate.portfolio_raw}</p>
        </div>
      </details>
      <footer className="evidence-actions">
        <div className="study-decisions" role="group" aria-label={`Decyzja: ${label}`}>
          <Button
            variant="outline"
            className="study-toggle"
            aria-label={`Zapraszam – ${label}`}
            aria-pressed={invited}
            aria-describedby={blocked ? `limit-${slug}` : undefined}
            disabled={blocked}
            focusableWhenDisabled
            onClick={() => toggle("invited")}
          >
            Zapraszam
          </Button>
          <Button
            variant="outline"
            className="study-toggle"
            aria-label={`Odkładam – ${label}`}
            aria-pressed={setAside}
            onClick={() => toggle("set_aside")}
          >
            Odkładam
          </Button>
        </div>
        {blocked && (
          <p className="record-caption" id={`limit-${slug}`}>
            Masz już {INVITE_LIMIT} osoby. Usuń kogoś z wyboru, aby zaprosić tę osobę.
          </p>
        )}
      </footer>
    </article>
  );
}
