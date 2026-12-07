import type { StoragePort } from "@/features/prototype/storage";
import { emptyStudyState, studyStateSchema, type StudyState } from "./model";

export const STUDY_STORAGE_KEY = "doroboty.evidence-study.v1";
const MAX_BYTES = 2_000_000;

export type StudyLoad = { state: StudyState; issue: string; blocked: boolean };

export function readStudy(storage: StoragePort | null): StudyLoad {
  if (!storage)
    return {
      state: emptyStudyState(),
      issue: "Zapis w przeglądarce jest niedostępny. Pobierz CSV przed zamknięciem strony.",
      blocked: false,
    };
  try {
    const raw = storage.getItem(STUDY_STORAGE_KEY);
    return {
      state: raw ? studyStateSchema.parse(JSON.parse(raw)) : emptyStudyState(),
      issue: "",
      blocked: false,
    };
  } catch {
    return {
      state: emptyStudyState(),
      issue:
        "Nie udało się odczytać zapisanych sesji badania. Nie nadpisujemy ich; wyczyść dane badania u prowadzącego, aby zacząć od nowa.",
      blocked: true,
    };
  }
}

export function saveStudy(storage: StoragePort | null, state: StudyState) {
  if (!storage) throw new Error("Zapis w przeglądarce jest niedostępny. Pobierz CSV z sesjami.");
  const raw = JSON.stringify(state);
  if (new TextEncoder().encode(raw).length > MAX_BYTES)
    throw new Error("Dane badania przekraczają 2 MB. Pobierz CSV i usuń stare sesje.");
  try {
    storage.setItem(STUDY_STORAGE_KEY, raw);
  } catch {
    throw new Error("Nie udało się zapisać badania w przeglądarce. Pobierz CSV z sesjami.");
  }
}
