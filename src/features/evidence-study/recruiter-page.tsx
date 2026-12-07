import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Notice } from "@/features/prototype/shell";
import { usePrototype } from "@/features/prototype/store";
import { studySets, type StudySet } from "./content";
import { EvidenceList } from "./evidence-list";
import { JobBrief } from "./job-brief";
import { formatDuration, setName, viewLabels } from "./labels";
import { invitedLabels, roundDurationMs, type Round, type Scope } from "./model";
import { ScoreList } from "./score-list";
import { SelectionPanel } from "./selection-panel";
import { studyViews, type StudySetId, type StudyView } from "./schema";
import { useCurrentRound } from "./use-round";

export const TASK_TEXT =
  "Wybierz 3 osoby, które zaprosisz na pierwszą rozmowę. Przy każdej wpisz, o co zapytasz najpierw.";

/** Focus the screen heading when a phase replaces the previous one on the same route. */
function useHeadingFocus() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return heading;
}

export function RecruiterPage() {
  const current = useCurrentRound();
  const { session, phase, round, set, scope, issue } = current;
  const notice = issue ? <Notice>{issue}</Notice> : null;
  if (session) {
    const number = session.currentRound + 1;
    if (phase === "instructions")
      return <Instructions number={number} view={round.view} key={`i${number}`} />;
    if (phase === "break") return <Break key="break" />;
    if (phase === "done") return <Done key="done" />;
  } else if (!round) {
    return (
      <>
        {notice}
        <DemoPicker />
      </>
    );
  } else if (round.submittedAt) {
    return <DemoResult round={round} />;
  }
  if (!round || !set) return null;
  return (
    <>
      {notice}
      <RoundScreen
        key={`${scope}-${round.set}-${round.view}`}
        round={round}
        set={set}
        scope={scope}
        caption={session ? `Runda ${session.currentRound + 1} z 2` : undefined}
      />
    </>
  );
}

function RoundScreen({
  round,
  set,
  scope,
  caption,
}: {
  round: Round;
  set: StudySet;
  scope: Scope;
  caption?: string;
}) {
  const { run, error } = useCurrentRound();
  const heading = useHeadingFocus();
  const demo = scope === "demo";
  return (
    <div className="study-round">
      <div className="page-heading study-heading">
        <div>
          <p className="study-eyebrow">
            {caption ?? `Tryb pokazowy · ${setName(set.id)} · ${viewLabels[round.view]}`}
          </p>
          <h1 ref={heading} tabIndex={-1}>
            Wybór do rozmowy
          </h1>
        </div>
        {demo && (
          <Button variant="outline" size="sm" onClick={() => run({ type: "reset_demo" })}>
            Zmień zestaw lub widok
          </Button>
        )}
      </div>
      <p className="study-task">{TASK_TEXT}</p>
      {error && (
        <p className="prototype-error" role="alert">
          {error}
        </p>
      )}
      <JobBrief set={set} showRequirements={round.view === "B"} />
      <div className="study-layout">
        <section className="study-candidates" aria-labelledby="study-candidates-heading">
          <div className="study-candidates-heading">
            <h2 id="study-candidates-heading">Zgłoszenia ({set.candidates.length})</h2>
            <p className="record-caption">
              {round.view === "B"
                ? "Kolejność: najpierw osoby z największą liczbą wymagań potwierdzonych konkretnym przykładem."
                : "Otwórz zgłoszenie, aby przeczytać odpowiedź, profil i portfolio."}
            </p>
          </div>
          {round.view === "A" ? (
            <ScoreList set={set} round={round} scope={scope} />
          ) : (
            <EvidenceList set={set} round={round} scope={scope} />
          )}
        </section>
        <aside className="study-aside" aria-label="Panel zaproszeń">
          <SelectionPanel round={round} scope={scope} />
        </aside>
      </div>
    </div>
  );
}

function DemoPicker() {
  const { run } = useCurrentRound();
  const heading = useHeadingFocus();
  const [set, setSet] = useState<StudySetId>(1);
  const [view, setView] = useState<StudyView>("B");
  function submit(e: FormEvent) {
    e.preventDefault();
    run({ type: "start_demo", set, view });
  }
  return (
    <section className="study-stage">
      <div className="page-heading">
        <h1 ref={heading} tabIndex={-1}>
          Wybór do rozmowy
        </h1>
      </div>
      <p className="study-lead">
        Lista zgłoszeń z kartą dowodów: przy każdym wymaganiu z briefu widać dosłowny fragment od
        kandydata i ocenę „konkretny przykład”, „tylko deklaracja” albo „brak”.
      </p>
      <Notice>
        Tryb pokazowy na fikcyjnych danych. Wybory nie trafiają do analizy badania; sesję badania
        uruchamia prowadzący.
      </Notice>
      <form className="study-picker" onSubmit={submit}>
        <fieldset className="study-choice">
          <legend>Zestaw zgłoszeń</legend>
          {studySets.map((s) => (
            <label key={s.id}>
              <input
                type="radio"
                name="study-set"
                value={s.id}
                checked={set === s.id}
                onChange={() => setSet(s.id)}
              />
              <span>
                <strong>{setName(s.id)}</strong> · {s.area} · {s.publication.location},{" "}
                {s.publication.contract_type}
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset className="study-choice">
          <legend>Widok</legend>
          {studyViews.map((v) => (
            <label key={v}>
              <input
                type="radio"
                name="study-view"
                value={v}
                checked={view === v}
                onChange={() => setView(v)}
              />
              <span>
                <strong>{v}</strong> · {viewLabels[v]}
                {v === "A" ? " (dzisiejszy portal)" : ""}
              </span>
            </label>
          ))}
        </fieldset>
        <Button type="submit">Otwórz listę</Button>
      </form>
    </section>
  );
}

function DemoResult({ round }: { round: Round }) {
  const { run } = useCurrentRound();
  const heading = useHeadingFocus();
  return (
    <section className="study-stage">
      <p className="study-eyebrow">
        Tryb pokazowy · {setName(round.set)} · {viewLabels[round.view]}
      </p>
      <h1 ref={heading} tabIndex={-1}>
        Wybór zatwierdzony
      </h1>
      <p className="study-lead">
        Czas od otwarcia listy do zatwierdzenia: {formatDuration(roundDurationMs(round))}.
      </p>
      <ol className="study-summary">
        {invitedLabels(round).map((label) => (
          <li key={label}>
            <strong>{label}</strong>
            <span>Pierwsze pytanie: „{round.questions[label]?.trim()}”</span>
          </li>
        ))}
      </ol>
      <Button onClick={() => run({ type: "reset_demo" })}>Zacznij od nowa</Button>
    </section>
  );
}

const viewInstructions: Record<StudyView, string> = {
  A: "Lista pokazuje wynik dopasowania (Match Score) i deklarowany poziom. Otwórz zgłoszenie, aby przeczytać odpowiedź, profil i portfolio, i wybierz osobę przyciskiem „Wybierz do rozmowy”.",
  B: "Przy każdym zgłoszeniu zobaczysz kartę dowodów: cztery wymagania z briefu, dosłowny fragment od kandydata i ocenę „konkretny przykład”, „tylko deklaracja” albo „brak”. Zapraszasz lub odkładasz osobę bezpośrednio na karcie.",
};

function Instructions({ number, view }: { number: number; view: StudyView }) {
  const { run, error } = useCurrentRound();
  const heading = useHeadingFocus();
  return (
    <section className="study-stage">
      <p className="study-eyebrow">Runda {number} z 2</p>
      <h1 ref={heading} tabIndex={-1}>
        Zadanie
      </h1>
      <p className="study-lead">{TASK_TEXT}</p>
      <ol className="study-steps">
        <li>Przeczytaj ogłoszenie i brief rekrutacyjny na górze ekranu.</li>
        <li>{viewInstructions[view]}</li>
        <li>Przejrzyj zgłoszenia ośmiu osób w taki sposób, w jaki robisz to na co dzień.</li>
        <li>Wybierz 3 osoby i przy każdej wpisz, o co zapytasz najpierw.</li>
        <li>Kliknij „Zatwierdź wybór”. Czas liczymy od rozpoczęcia rundy do zatwierdzenia.</li>
      </ol>
      {number === 2 && (
        <p className="record-caption">
          To inny zestaw ośmiu zgłoszeń. Etykiety „Kandydat A–H” oznaczają tu inne osoby niż w
          pierwszej rundzie.
        </p>
      )}
      {error && (
        <p className="prototype-error" role="alert">
          {error}
        </p>
      )}
      <Button onClick={() => run({ type: "start_round" })}>Rozpocznij rundę {number}</Button>
    </section>
  );
}

function Break() {
  const { run } = useCurrentRound();
  const heading = useHeadingFocus();
  return (
    <section className="study-stage">
      <p className="study-eyebrow">Runda 1 z 2 zakończona</p>
      <h1 ref={heading} tabIndex={-1}>
        Przerwa
      </h1>
      <p className="study-lead">
        Dziękujemy. Zrób krótką przerwę. Druga runda ma ten sam cel i inny zestaw zgłoszeń.
      </p>
      <Button onClick={() => run({ type: "next_round" })}>Przejdź do rundy 2</Button>
    </section>
  );
}

function Done() {
  const { run } = useCurrentRound();
  const prototype = usePrototype();
  const navigate = useNavigate();
  const heading = useHeadingFocus();
  return (
    <section className="study-stage">
      <p className="study-eyebrow">Sesja zakończona</p>
      <h1 ref={heading} tabIndex={-1}>
        Dziękujemy
      </h1>
      <p className="study-lead">Obie rundy są zapisane. Przekaż komputer prowadzącemu.</p>
      <Button
        onClick={() => {
          if (!run({ type: "end_session" })) return;
          if (prototype.run({ type: "select_person", id: "operator" })) navigate("/app/badanie");
        }}
      >
        Przekaż prowadzącemu
      </Button>
    </section>
  );
}
