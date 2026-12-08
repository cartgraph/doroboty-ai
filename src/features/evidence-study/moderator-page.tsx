import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice } from "@/features/prototype/shell";
import { downloadText } from "@/features/prototype/settings";
import { usePrototype } from "@/features/prototype/store";
import {
  assignmentSlots,
  roundsForSlot,
  slotName,
  suggestSlot,
  type SlotIndex,
} from "./assignment";
import { csvFileName, eventsCsv } from "./csv";
import {
  activeSession,
  participantCodeSchema,
  participantRoleLabels,
  participantRoles,
  sessionPhase,
  sessionStatus,
  type ParticipantRole,
  type Session,
  type SessionStatus,
  type StudyState,
} from "./model";
import { useStudy } from "./store";

/** Seeded personas from src/features/prototype/data/people.json. */
export const RECRUITER_PERSONA = "employer-brightlabs";

const dateTime = new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short" });

export function planText(slot: SlotIndex) {
  return roundsForSlot(slot)
    .map((r, i) => `runda ${i + 1}: widok ${r.view}, zestaw ${r.set}`)
    .join(" → ");
}

const statusText: Record<SessionStatus, string> = {
  active: "Trwa",
  complete: "Zakończona",
  interrupted: "Przerwana",
};

function phaseText(session: Session) {
  const number = session.currentRound + 1;
  switch (sessionPhase(session)) {
    case "instructions":
      return `Runda ${number}: instrukcja przed startem`;
    case "round":
      return `Runda ${number} trwa`;
    case "break":
      return "Przerwa po rundzie 1";
    case "done":
      return "Obie rundy zatwierdzone";
  }
}

/** Slots of sessions that count for counterbalancing: active or complete. */
function usedSlots(state: StudyState) {
  return state.sessions.filter((s) => sessionStatus(state, s) !== "interrupted").map((s) => s.slot);
}

function newSessionId() {
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

type Pending = { kind: "end" } | { kind: "delete"; id: string; code: string } | { kind: "clear" };

export function ModeratorPage() {
  const study = useStudy();
  const prototype = usePrototype();
  const navigate = useNavigate();
  const sessionsHeading = useRef<HTMLHeadingElement>(null);
  // Where focus goes once the control that triggered an action has disappeared.
  const focusAfterDialog = useRef<"sessions" | "new-session" | null>(null);
  const [focusNewSession, setFocusNewSession] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const active = activeSession(study.state);
  const { clearError } = study;
  // A rejected action's message belongs to this visit only.
  useEffect(() => clearError, [clearError]);
  useEffect(() => {
    if (!focusNewSession) return;
    document.getElementById("new-session-heading")?.focus();
    setFocusNewSession(false);
  }, [focusNewSession]);
  const events = study.state.sessions.reduce((sum, s) => sum + s.events.length, 0);

  function handOver() {
    if (prototype.run({ type: "select_person", id: RECRUITER_PERSONA })) navigate("/app/wybor");
  }

  function confirm() {
    if (!pending) return;
    let ok: boolean;
    if (pending.kind === "end") ok = study.run({ type: "end_session" });
    else if (pending.kind === "delete") ok = study.run({ type: "delete_session", id: pending.id });
    else ok = study.run({ type: "clear_all" });
    focusAfterDialog.current = !ok ? null : pending.kind === "end" ? "new-session" : "sessions";
    setPending(null);
  }

  return (
    <div className="study-moderator">
      <div className="page-heading study-heading">
        <div>
          <p className="study-eyebrow">Prowadzący · badanie moderowane</p>
          <h1>Badanie: karta dowodów</h1>
        </div>
        <Link
          className={buttonVariants({ variant: "outline", size: "sm" })}
          to="/app/badanie/analiza"
        >
          Analiza wyników
        </Link>
      </div>
      <p className="study-lead">
        Każda osoba wykonuje dwie rundy tego samego zadania: raz z listą z wynikiem dopasowania
        (widok A), raz z kartami dowodów (widok B), za każdym razem na innym zestawie ośmiu
        zgłoszeń. Kolejność przydziela schemat U1–U4.
      </p>
      <div className="study-moderator-notice">
        <Notice>
          Sesje zapisują się tylko w tej przeglądarce. Wpisz kod uczestnika, nie imię. Po każdej
          sesji pobierz CSV zdarzeń.
        </Notice>
      </div>
      {study.issue && (
        <div className="prototype-error study-alert" role="alert">
          <p>{study.issue}</p>
          {study.original !== null && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadText(
                  "badanie-karta-dowodow-poprzedni-zapis.txt",
                  study.original!,
                  "text/plain",
                )
              }
            >
              Pobierz poprzedni zapis
            </Button>
          )}
        </div>
      )}
      {study.error && !pending && (
        <p className="prototype-error study-alert" role="alert">
          {study.error}
        </p>
      )}

      {active ? (
        <section className="study-panel" aria-labelledby="active-session-heading">
          <h2 id="active-session-heading">Trwająca sesja</h2>
          <dl className="study-facts">
            <div>
              <dt>Kod</dt>
              <dd>{active.participantCode}</dd>
            </div>
            <div>
              <dt>Rola</dt>
              <dd>{participantRoleLabels[active.participantRole]}</dd>
            </div>
            <div>
              <dt>Kolejność</dt>
              <dd>
                {slotName(active.slot)}: {planText(active.slot)}
              </dd>
            </div>
            <div>
              <dt>Etap</dt>
              <dd>{phaseText(active)}</dd>
            </div>
          </dl>
          <div className="study-actions">
            <Button onClick={handOver}>Przekaż uczestnikowi</Button>
            <Button
              variant="outline"
              onClick={() => {
                if (sessionPhase(active) !== "done") setPending({ kind: "end" });
                else if (study.run({ type: "end_session" })) setFocusNewSession(true);
              }}
            >
              Zakończ sesję
            </Button>
          </div>
          <p className="record-caption">
            „Przekaż uczestnikowi” przełącza prototyp na rekruterkę (Karolina Wiśniewska) i otwiera
            instrukcję rundy. Po drugiej rundzie uczestnik wraca tu przyciskiem „Przekaż
            prowadzącemu”.
          </p>
        </section>
      ) : (
        <NewSessionForm suggested={suggestSlot(usedSlots(study.state))} onStarted={handOver} />
      )}

      <section className="study-sessions" aria-labelledby="sessions-heading">
        <div className="study-section-head">
          <h2 id="sessions-heading" ref={sessionsHeading} tabIndex={-1}>
            Sesje ({study.state.sessions.length})
          </h2>
          <Button
            variant="outline"
            size="sm"
            disabled={events === 0}
            onClick={() =>
              downloadText(csvFileName("zdarzenia"), eventsCsv(study.state), "text/csv")
            }
          >
            Pobierz CSV zdarzeń
          </Button>
        </div>
        {study.state.sessions.length === 0 ? (
          <p className="study-empty">Brak sesji. Pierwsza sesja dostanie kolejność U1.</p>
        ) : (
          <div
            className="study-table-scroll"
            role="region"
            aria-label="Tabela sesji, przewijana w poziomie"
            tabIndex={0}
          >
            <table className="study-table">
              <thead>
                <tr>
                  <th scope="col">Kod</th>
                  <th scope="col">Rola</th>
                  <th scope="col">Kolejność</th>
                  <th scope="col">Status</th>
                  <th scope="col">Start</th>
                  <th scope="col" className="numeric">
                    Zdarzenia
                  </th>
                  <th scope="col">
                    <span className="sr-only">Akcje</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {study.state.sessions.map((session) => (
                  <tr key={session.id}>
                    <th scope="row">{session.participantCode}</th>
                    <td>{participantRoleLabels[session.participantRole]}</td>
                    <td>
                      {slotName(session.slot)} ·{" "}
                      {roundsForSlot(session.slot)
                        .map((r) => `${r.view}${r.set}`)
                        .join(" → ")}
                    </td>
                    <td>{statusText[sessionStatus(study.state, session)]}</td>
                    <td>{dateTime.format(new Date(session.createdAt))}</td>
                    <td className="numeric">{session.events.length}</td>
                    <td>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Usuń sesję ${session.participantCode}`}
                        onClick={() =>
                          setPending({
                            kind: "delete",
                            id: session.id,
                            code: session.participantCode,
                          })
                        }
                      >
                        Usuń
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="record-caption">
          Kolejność: litera to widok, cyfra to zestaw, np. „A1 → B2”. Przerwana sesja nie wchodzi do
          zestawień, a jej kolejność wraca do puli.
        </p>
        {(study.state.sessions.length > 0 || study.blocked) && (
          <Button variant="destructive" onClick={() => setPending({ kind: "clear" })}>
            Usuń wszystkie dane badania
          </Button>
        )}
      </section>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending?.kind === "end"
            ? "Zakończyć sesję przed czasem?"
            : pending?.kind === "delete"
              ? `Usunąć sesję ${pending.code}?`
              : "Usunąć wszystkie dane badania?"
        }
        description={
          pending?.kind === "end"
            ? "Sesja zostanie oznaczona jako przerwana. Jej zdarzenia zostają w CSV, ale zestawienia ją pominą."
            : pending?.kind === "delete"
              ? "Zdarzenia tej sesji znikną z tej przeglądarki. Jeśli chcesz je zachować, najpierw pobierz CSV."
              : "Wszystkie sesje i zdarzenia znikną z tej przeglądarki. Jeśli chcesz je zachować, najpierw pobierz CSV."
        }
        label={
          pending?.kind === "end"
            ? "Zakończ sesję"
            : pending?.kind === "delete"
              ? "Usuń sesję"
              : "Usuń dane"
        }
        pending={false}
        onConfirm={confirm}
        finalFocus={() => {
          const target = focusAfterDialog.current;
          focusAfterDialog.current = null;
          if (target === "sessions") return sessionsHeading.current;
          if (target === "new-session") return document.getElementById("new-session-heading");
          return true;
        }}
      />
    </div>
  );
}

function NewSessionForm({ suggested, onStarted }: { suggested: SlotIndex; onStarted: () => void }) {
  const { run } = useStudy();
  const [code, setCode] = useState("");
  const [role, setRole] = useState<ParticipantRole | null>(null);
  // null follows the suggestion, which changes when sessions are added, ended or deleted.
  const [chosenSlot, setChosenSlot] = useState<SlotIndex | null>(null);
  const slot = chosenSlot ?? suggested;
  const [codeError, setCodeError] = useState("");
  const [roleError, setRoleError] = useState("");
  const codeInput = useRef<HTMLInputElement>(null);
  const firstRole = useRef<HTMLInputElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = participantCodeSchema.safeParse(code);
    const codeMessage = parsed.success ? "" : parsed.error.issues[0].message;
    const roleMessage = role ? "" : "Wybierz rolę uczestnika.";
    setCodeError(codeMessage);
    setRoleError(roleMessage);
    if (codeMessage) return codeInput.current?.focus();
    if (roleMessage || !role || !parsed.success) return firstRole.current?.focus();
    const started = run({
      type: "create_session",
      id: newSessionId(),
      participantCode: parsed.data,
      participantRole: role,
      slot,
    });
    if (started) onStarted();
    else codeInput.current?.focus();
  }

  return (
    <form className="study-panel study-form" onSubmit={submit} noValidate>
      <h2 id="new-session-heading" tabIndex={-1}>
        Nowa sesja
      </h2>
      <div className="field">
        <label htmlFor="participant-code">Kod uczestnika</label>
        <Input
          id="participant-code"
          ref={codeInput}
          value={code}
          maxLength={20}
          autoComplete="off"
          aria-invalid={codeError ? true : undefined}
          aria-describedby={
            codeError ? "participant-code-hint participant-code-error" : "participant-code-hint"
          }
          onChange={(e) => setCode(e.target.value)}
        />
        <p id="participant-code-hint" className="record-caption">
          Np. R01. Bez imienia, nazwiska i spacji.
        </p>
        {codeError && (
          <p id="participant-code-error" className="error-message">
            {codeError}
          </p>
        )}
      </div>
      <fieldset
        className="study-choice"
        aria-describedby={roleError ? "participant-role-error" : undefined}
      >
        <legend>Rola uczestnika</legend>
        {participantRoles.map((value, i) => (
          <label key={value}>
            <input
              ref={i === 0 ? firstRole : undefined}
              type="radio"
              name="participant-role"
              value={value}
              checked={role === value}
              aria-invalid={roleError ? true : undefined}
              onChange={() => {
                setRole(value);
                setRoleError("");
              }}
            />
            <span>{participantRoleLabels[value]}</span>
          </label>
        ))}
        {roleError && (
          <p id="participant-role-error" className="error-message">
            {roleError}
          </p>
        )}
      </fieldset>
      <fieldset className="study-choice">
        <legend>Kolejność rund</legend>
        {assignmentSlots.map((_, i) => {
          const value = i as SlotIndex;
          return (
            <label key={value}>
              <input
                type="radio"
                name="participant-slot"
                value={value}
                checked={slot === value}
                onChange={() => setChosenSlot(value)}
              />
              <span>
                <strong>{slotName(value)}</strong> · {planText(value)}
                {value === suggested ? " (proponowana)" : ""}
              </span>
            </label>
          );
        })}
        <p className="record-caption">
          Propozycja wyrównuje liczbę trwających i zakończonych sesji w każdej kolejności.
        </p>
      </fieldset>
      <Button type="submit">Rozpocznij sesję</Button>
    </form>
  );
}
