import type { StudyCandidate } from "./content";
import type { CardRequirement, EvidenceStatus, QuoteSource, StudyApplication } from "./schema";

export const CONFIRMED: EvidenceStatus = "konkretny przykład";

/** "Własny komponent: kandydat sam…" → "Własny komponent" (the name used in the gaps list). */
export function shortRequirementName(requirement: string) {
  return requirement.split(":")[0].trim();
}

export function countConfirmed(requirements: readonly CardRequirement[]) {
  return requirements.filter((r) => r.status === CONFIRMED).length;
}

export function sourceText(application: StudyApplication, source: QuoteSource) {
  return source === "profil"
    ? application.candidate_profile_raw
    : application.application_answer_final;
}

const byLabel = (a: StudyCandidate, b: StudyCandidate) => a.label.localeCompare(b.label, "pl");

/** View A keeps today's order: labels A–H, no ranking. */
export function sortByLabel(candidates: readonly StudyCandidate[]) {
  return [...candidates].sort(byLabel);
}

/** View B: most requirements confirmed by a concrete example first; ties keep label order. */
export function sortByEvidence(candidates: readonly StudyCandidate[]) {
  return [...candidates].sort(
    (a, b) => b.card.confirmed_by_example - a.card.confirmed_by_example || byLabel(a, b),
  );
}

export const sourceLabels: Record<QuoteSource, string> = {
  profil: "profil",
  odpowiedź: "odpowiedź na ogłoszenie",
};
