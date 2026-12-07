import { seniorityLabels } from "@/features/jobs/presentation";
import type { StudySetId, StudyView } from "./schema";

export const viewLabels: Record<StudyView, string> = {
  A: "Lista z wynikiem dopasowania",
  B: "Lista z kartami dowodów",
};

export function seniorityLabel(value: keyof typeof seniorityLabels) {
  return seniorityLabels[value];
}

/** "Kandydat C" ↔ "c" keeps hash URLs short and readable. */
export function labelSlug(label: string) {
  return label.slice(-1).toLowerCase();
}
export function slugLabel(slug: string | undefined) {
  return slug && /^[a-h]$/.test(slug) ? `Kandydat ${slug.toUpperCase()}` : null;
}

export function setTitle(area: string) {
  return `Osoba do pracy z AI: ${area}`;
}

export function setName(id: StudySetId) {
  return `Zestaw ${id}`;
}

const minutes = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });
export function formatDuration(ms: number | null) {
  if (ms === null) return "–";
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m ? `${m} min ${s.toString().padStart(2, "0")} s` : `${s} s`;
}
export function formatMinutes(ms: number) {
  return `${minutes.format(ms / 60000)} min`;
}
