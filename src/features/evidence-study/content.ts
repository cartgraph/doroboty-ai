import { z } from "zod";
import setsData from "./data/sets.json" with { type: "json" };
import cardsData from "./data/cards.json" with { type: "json" };
import {
  cardSetSchema,
  studySetSchema,
  type EvidenceCard,
  type Requirement,
  type StudyApplication,
  type StudyPublication,
  type StudySetId,
} from "./schema";

// The outcome key (data/outcomes.json) is deliberately not imported here: only the
// operator analysis module reads it, so recruiter screens never bundle it.

export type StudyCandidate = StudyApplication & { card: EvidenceCard };
export type StudySet = {
  id: StudySetId;
  area: string;
  publication: StudyPublication;
  brief: string;
  requirements: Requirement[];
  candidates: StudyCandidate[];
};

export function buildStudySets(rawSets: unknown, rawCards: unknown): StudySet[] {
  const sets = z.array(studySetSchema).parse(rawSets);
  const cardSets = z.array(cardSetSchema).parse(rawCards);
  return sets.map((set) => {
    const cardSet = cardSets.find((c) => c.set === set.set);
    if (!cardSet) throw new Error(`Missing evidence cards for set ${set.set}.`);
    return {
      id: set.set,
      area: set.area,
      publication: set.publication,
      brief: set.screening_criteria_text,
      requirements: cardSet.requirements,
      candidates: set.applications.map((application) => {
        const card = cardSet.cards.find((c) => c.label === application.label);
        if (!card) throw new Error(`Missing card for ${application.label} in set ${set.set}.`);
        return { ...application, card };
      }),
    };
  });
}

export const studySets = buildStudySets(setsData, cardsData);

export function getStudySet(id: StudySetId): StudySet {
  const set = studySets.find((s) => s.id === id);
  if (!set) throw new Error(`Unknown study set ${id}.`);
  return set;
}
