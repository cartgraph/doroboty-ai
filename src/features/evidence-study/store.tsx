import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import type { StoragePort } from "@/features/prototype/storage";
import { emptyStudyState, studyTransition, type StudyAction, type StudyState } from "./model";
import { readStudy, saveStudy } from "./storage";

function browserStorage(): StoragePort | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function useStudyStore() {
  const [loaded] = useState(() => readStudy(browserStorage()));
  const [state, setState] = useState(loaded.state);
  const [issue, setIssue] = useState(loaded.issue);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(loaded.blocked);
  const [original, setOriginal] = useState(loaded.original);
  const latest = useRef(state);
  const clearError = useCallback(() => setError(""), []);
  function commit(next: StudyState, replace = false) {
    latest.current = next;
    setState(next);
    setError("");
    // An unreadable save is never overwritten until the operator clears it explicitly.
    if (blocked && !replace) return;
    try {
      saveStudy(browserStorage(), next);
      setIssue("");
      if (replace) {
        setBlocked(false);
        setOriginal(null);
      }
    } catch (e) {
      setIssue((e as Error).message);
    }
  }
  function run(action: StudyAction) {
    try {
      commit(studyTransition(latest.current, action), action.type === "clear_all");
      return true;
    } catch (e) {
      setError(
        e instanceof Error && e.name !== "ZodError"
          ? e.message
          : "Sprawdź poprawność i długość wprowadzonych danych.",
      );
      return false;
    }
  }
  return {
    state,
    issue,
    error,
    blocked,
    original,
    run,
    clearError,
    reset: () => commit(emptyStudyState(), true),
  };
}

type StudyStore = ReturnType<typeof useStudyStore>;
const Context = createContext<StudyStore | null>(null);

export function StudyProvider({ children }: { children: ReactNode }) {
  const store = useStudyStore();
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useStudy() {
  const store = useContext(Context);
  if (!store) throw new Error("StudyProvider is required");
  return store;
}
