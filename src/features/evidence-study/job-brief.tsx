import { ChevronDown } from "lucide-react";
import type { StudySet } from "./content";
import { seniorityLabel, setName, setTitle } from "./labels";

export function JobBrief({ set, showRequirements }: { set: StudySet; showRequirements: boolean }) {
  const { publication } = set;
  return (
    <section className="study-brief" aria-labelledby="study-brief-heading">
      <p className="study-eyebrow">Build · {setName(set.id)}</p>
      <h2 id="study-brief-heading">{setTitle(set.area)}</h2>
      <dl className="study-facts">
        <div>
          <dt>Poziom</dt>
          <dd>{seniorityLabel(publication.seniority_required)}</dd>
        </div>
        <div>
          <dt>Tryb pracy</dt>
          <dd>{publication.work_mode}</dd>
        </div>
        <div>
          <dt>Forma współpracy</dt>
          <dd>{publication.contract_type}</dd>
        </div>
        <div>
          <dt>Lokalizacja</dt>
          <dd>{publication.location}</dd>
        </div>
      </dl>
      <div className="study-brief-body" data-columns={showRequirements ? 2 : 1}>
        <section aria-labelledby="study-brief-criteria">
          <h3 id="study-brief-criteria">Brief rekrutacyjny</h3>
          <p className="study-reading">{set.brief}</p>
        </section>
        {showRequirements && (
          <section aria-labelledby="study-brief-requirements">
            <h3 id="study-brief-requirements">Wymagania na kartach</h3>
            <ol className="study-requirement-list">
              {set.requirements.map((r) => (
                <li key={r.id}>
                  <span className="study-requirement-id">{r.id}</span>
                  {r.text}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <details className="study-disclosure">
        <summary>
          Pełna treść ogłoszenia
          <ChevronDown aria-hidden="true" size={17} />
        </summary>
        <p className="study-reading">{publication.job_text_final}</p>
      </details>
    </section>
  );
}
