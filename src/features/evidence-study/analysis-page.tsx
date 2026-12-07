import { useMemo } from "react";
import { BackLink } from "@/components/back-link";
import { Button } from "@/components/ui/button";
import { Notice } from "@/features/prototype/shell";
import { downloadText } from "@/features/prototype/settings";
import {
  continuedInSet,
  roundMetrics,
  summaries,
  summaryCsv,
  type GroupSummary,
  type RoundMetrics,
} from "./analysis";
import { slotName } from "./assignment";
import { csvFileName } from "./csv";
import { formatDuration } from "./labels";
import { participantRoleLabels } from "./model";
import { useStudy } from "./store";

// Lazy route chunk: this page is the only UI that reaches the outcome key through analysis.ts.

const decimal = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2 });
const number = (value: number | null) => (value === null ? "–" : decimal.format(value));
const duration = (ms: number | null) => (ms === null ? "–" : formatDuration(ms));

const statusText: Record<RoundMetrics["status"], string> = {
  active: "Trwa",
  complete: "Zakończona",
  interrupted: "Przerwana",
};

export default function AnalysisPage() {
  const { state } = useStudy();
  const rows = useMemo(() => roundMetrics(state), [state]);
  const sections = useMemo(() => summaries(rows), [rows]);
  const complete = new Set(rows.filter((r) => r.status === "complete").map((r) => r.sessionId));

  return (
    <div className="study-analysis">
      <BackLink to="/app/badanie">Badanie: karta dowodów</BackLink>
      <div className="page-heading study-heading">
        <div>
          <p className="study-eyebrow">Prowadzący · badanie moderowane</p>
          <h1>Analiza wyników</h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={rows.length === 0}
          onClick={() => downloadText(csvFileName("podsumowanie"), summaryCsv(rows), "text/csv")}
        >
          Pobierz CSV podsumowania
        </Button>
      </div>
      <p className="study-lead">
        Liczby z sesji zapisanych w tej przeglądarce. „Continue” to fikcyjna decyzja menedżera po
        pierwszej rozmowie z klucza badania: w zestawie 1 ma ją {continuedInSet(1)} z 8 osób, w
        zestawie 2 – {continuedInSet(2)} z 8.
      </p>
      <div className="study-moderator-notice">
        <Notice>
          Ekran pokazuje same liczby, bez progów i wniosków. Zestawienia liczą tylko zakończone
          sesje ({complete.size}), więc każda osoba wnosi jedną rundę A i jedną rundę B.
        </Notice>
      </div>

      <section className="study-sessions" aria-labelledby="summary-heading">
        <h2 id="summary-heading">Zestawienia</h2>
        <p className="record-caption">
          Otwarcia: w widoku A otwarcie zgłoszenia, w widoku B rozwinięcie pełnego tekstu. Powrót to
          ponowne otwarcie tej samej osoby w tej samej rundzie. Continue: ilu z trzech wybranych
          zostało zaproszonych dalej po pierwszej rozmowie.
        </p>
        {sections.map((section) => (
          <SummaryTable
            key={section.id}
            id={section.id}
            title={section.title}
            groups={section.groups}
          />
        ))}
      </section>

      <section className="study-sessions" aria-labelledby="rounds-heading">
        <h2 id="rounds-heading">Rundy uczestników</h2>
        {rows.length === 0 ? (
          <p className="study-empty">
            Brak sesji. Rozpocznij sesję na stronie „Badanie: karta dowodów”.
          </p>
        ) : (
          <div
            className="study-table-scroll"
            role="region"
            aria-label="Tabela rund uczestników, przewijana w poziomie"
            tabIndex={0}
          >
            <table className="study-table">
              <thead>
                <tr>
                  <th scope="col">Kod</th>
                  <th scope="col">Rola</th>
                  <th scope="col">Kolejność</th>
                  <th scope="col">Sesja</th>
                  <th scope="col" className="numeric">
                    Runda
                  </th>
                  <th scope="col">Widok</th>
                  <th scope="col" className="numeric">
                    Zestaw
                  </th>
                  <th scope="col" className="numeric">
                    Czas
                  </th>
                  <th scope="col" className="numeric">
                    Otwarcia
                  </th>
                  <th scope="col" className="numeric">
                    Różne osoby
                  </th>
                  <th scope="col" className="numeric">
                    Powroty
                  </th>
                  <th scope="col">Wybrani</th>
                  <th scope="col" className="numeric">
                    Continue
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.sessionId}-${row.round}`}>
                    <th scope="row">{row.participantCode}</th>
                    <td>{participantRoleLabels[row.participantRole]}</td>
                    <td>{slotName(row.slot)}</td>
                    <td>{statusText[row.status]}</td>
                    <td className="numeric">{row.round}</td>
                    <td>{row.view}</td>
                    <td className="numeric">{row.set}</td>
                    <td className="numeric">{duration(row.durationMs)}</td>
                    <td className="numeric">{row.opens}</td>
                    <td className="numeric">{row.uniqueOpened}</td>
                    <td className="numeric">{row.returns}</td>
                    <td>
                      {row.invited.length ? row.invited.map((l) => l.slice(-1)).join(", ") : "–"}
                    </td>
                    <td className="numeric">
                      {row.continued === null ? "–" : `${row.continued} z ${row.invited.length}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryTable({
  id,
  title,
  groups,
}: {
  id: string;
  title: string;
  groups: GroupSummary[];
}) {
  const headingId = `summary-${id}`;
  return (
    <div className="study-summary-table">
      <h3 id={headingId}>{title}</h3>
      <div
        className="study-table-scroll"
        role="region"
        aria-label={`Tabela „${title}”, przewijana w poziomie`}
        tabIndex={0}
      >
        <table className="study-table">
          <thead>
            <tr>
              <th scope="col">Grupa</th>
              <th scope="col" className="numeric">
                Rundy
              </th>
              <th scope="col" className="numeric">
                Średni czas
              </th>
              <th scope="col" className="numeric">
                Mediana czasu
              </th>
              <th scope="col" className="numeric">
                Średnio otwarć
              </th>
              <th scope="col" className="numeric">
                Średnio powrotów
              </th>
              <th scope="col" className="numeric">
                Średnio continue
              </th>
              <th scope="col" className="numeric">
                Continue łącznie
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.id}>
                <th scope="row">{g.label}</th>
                <td className="numeric">{g.rounds}</td>
                <td className="numeric">{duration(g.meanDurationMs)}</td>
                <td className="numeric">{duration(g.medianDurationMs)}</td>
                <td className="numeric">{number(g.meanOpens)}</td>
                <td className="numeric">{number(g.meanReturns)}</td>
                <td className="numeric">{number(g.meanContinued)}</td>
                <td className="numeric">{g.rounds ? `${g.continued} z ${g.invited}` : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
