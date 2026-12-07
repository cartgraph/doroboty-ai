import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { INVITE_LIMIT, invitedLabels, submitBlocker, type Round, type Scope } from "./model";
import { useStudy } from "./store";
import { labelSlug } from "./labels";

/** Shared by views A and B so the task, counter and submit rule are identical in both. */
export function SelectionPanel({ round, scope }: { round: Round; scope: Scope }) {
  const { run } = useStudy();
  const invited = invitedLabels(round);
  const blocker = submitBlocker(round);
  const heading = useRef<HTMLHeadingElement>(null);
  const fields = useRef(new Map<string, HTMLTextAreaElement>());
  const [focusAfterRemoval, setFocusAfterRemoval] = useState<string | null | undefined>();

  useEffect(() => {
    if (focusAfterRemoval === undefined) return;
    const target = focusAfterRemoval ? fields.current.get(focusAfterRemoval) : heading.current;
    target?.focus();
    setFocusAfterRemoval(undefined);
  }, [focusAfterRemoval]);

  function remove(label: string, index: number) {
    if (!run({ type: "decide", scope, label, decision: null })) return;
    // Focus the next survivor, then the previous one, then the panel heading.
    const rest = invited.filter((x) => x !== label);
    setFocusAfterRemoval(rest[index] ?? rest[index - 1] ?? null);
  }

  return (
    <section className="selection-panel" aria-labelledby="selection-heading">
      <h2 id="selection-heading" ref={heading} tabIndex={-1}>
        Zaproszenia na rozmowę
      </h2>
      <p className="selection-count" role="status">
        Wybrano <strong>{invited.length}</strong> z {INVITE_LIMIT}
      </p>
      {invited.length === 0 ? (
        <p className="record-caption">
          Wybierz {INVITE_LIMIT} osoby. Przy każdej wpiszesz, o co zapytasz najpierw.
        </p>
      ) : (
        <ol className="selection-list">
          {invited.map((label, index) => {
            const id = `question-${labelSlug(label)}`;
            return (
              <li key={label}>
                <label htmlFor={id}>
                  <strong>{label}</strong>
                  <span>O co zapytasz najpierw?</span>
                </label>
                <Textarea
                  id={id}
                  ref={(node) => {
                    if (node) fields.current.set(label, node);
                    else fields.current.delete(label);
                  }}
                  value={round.questions[label] ?? ""}
                  maxLength={1000}
                  onChange={(e) =>
                    run({ type: "set_question", scope, label, question: e.target.value })
                  }
                />
                <Button
                  variant="ghost"
                  size="xs"
                  className="selection-remove"
                  onClick={() => remove(label, index)}
                >
                  Usuń z wyboru: {label}
                </Button>
              </li>
            );
          })}
        </ol>
      )}
      <p className="selection-hint" id="selection-hint">
        {blocker ?? "Gotowe. Możesz zatwierdzić wybór."}
      </p>
      <Button
        className="selection-submit"
        disabled={blocker !== null}
        aria-describedby="selection-hint"
        onClick={() => run({ type: "submit_round", scope })}
      >
        Zatwierdź wybór
      </Button>
    </section>
  );
}
