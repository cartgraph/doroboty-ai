import { Link } from "react-router";
import { MatchScore } from "@/features/prototype/match-score";
import { sortByLabel } from "./cards";
import type { StudySet } from "./content";
import { labelSlug, seniorityLabel } from "./labels";
import type { Round, Scope } from "./model";
import { useStudy } from "./store";

/** View A: today's list — labels A–H, score and declared level; details open on a new screen. */
export function ScoreList({ set, round, scope }: { set: StudySet; round: Round; scope: Scope }) {
  const { run } = useStudy();
  return (
    <ol className="study-list">
      {sortByLabel(set.candidates).map((candidate) => {
        const slug = labelSlug(candidate.label);
        const invited = round.decisions[candidate.label] === "invited";
        return (
          <li key={candidate.label}>
            <article className="study-row" aria-labelledby={`row-${slug}`}>
              <div className="study-row-main">
                <h3 id={`row-${slug}`} className="study-row-title">
                  <Link
                    to={`/app/wybor/kandydat/${slug}`}
                    onClick={() => run({ type: "open_application", scope, label: candidate.label })}
                  >
                    {candidate.label}
                  </Link>
                </h3>
                <p className="study-row-facts">
                  Poziom deklarowany: {seniorityLabel(candidate.seniority_declared)}
                </p>
                <p className="study-row-excerpt">{candidate.application_answer_final}</p>
              </div>
              <div className="study-row-side">
                <MatchScore score={candidate.match_score} />
                {invited && <span className="study-decision-fact">Wybrano do rozmowy</span>}
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
