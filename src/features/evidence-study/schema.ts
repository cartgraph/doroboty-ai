import { z } from "zod";

// Static content of the moderated "evidence card" study. The texts are fictional,
// authored for the recruiter test and kept verbatim; see data.test.ts.

export const studySetIds = [1, 2] as const;
export type StudySetId = (typeof studySetIds)[number];
export const studyViews = ["A", "B"] as const;
export type StudyView = (typeof studyViews)[number];

export const evidenceStatuses = ["konkretny przykład", "tylko deklaracja", "brak"] as const;
export type EvidenceStatus = (typeof evidenceStatuses)[number];
export const quoteSources = ["profil", "odpowiedź"] as const;
export type QuoteSource = (typeof quoteSources)[number];

const setId = z.union([z.literal(1), z.literal(2)]);
const text = z.string().min(1).max(4000);
export const candidateLabel = z.string().regex(/^Kandydat [A-H]$/);
const requirementId = z.enum(["R1", "R2", "R3", "R4"]);
const seniority = z.enum(["junior", "mid", "senior", "lead"]);

export const studyApplicationSchema = z.strictObject({
  label: candidateLabel,
  match_score: z.number().min(0).max(100),
  seniority_declared: seniority,
  application_answer_final: text,
  candidate_profile_raw: text,
  portfolio_raw: text,
});

export const studyPublicationSchema = z.strictObject({
  job_text_final: text,
  seniority_required: seniority,
  work_mode: z.string().min(1).max(40),
  contract_type: z.string().min(1).max(40),
  location: z.string().min(1).max(80),
});

export const studySetSchema = z.strictObject({
  set: setId,
  publication: studyPublicationSchema,
  screening_criteria_text: text,
  applications: z.array(studyApplicationSchema).length(8),
  area: z.string().min(1).max(80),
});

export const requirementSchema = z.strictObject({ id: requirementId, text });

export const cardRequirementSchema = z
  .strictObject({
    id: requirementId,
    requirement: text,
    status: z.enum(evidenceStatuses),
    quote: text.nullable(),
    source: z.enum(quoteSources).nullable(),
    note: z.string().min(1).max(200).optional(),
  })
  .refine((r) => (r.quote === null) === (r.source === null), {
    message: "A quote and its source must be both present or both null.",
  });

export const evidenceCardSchema = z.strictObject({
  label: candidateLabel,
  confirmed_by_example: z.number().int().min(0).max(4),
  requirements: z.array(cardRequirementSchema).length(4),
  material: text,
  gaps: z.array(z.string().min(1).max(200)).max(4),
  interview_question: text,
});

export const cardSetSchema = z.strictObject({
  set: setId,
  requirements: z.array(requirementSchema).length(4),
  cards: z.array(evidenceCardSchema).length(8),
});

export const outcomeKeySchema = z.strictObject({
  zestaw_1: z.record(candidateLabel, z.enum(["continue", "reject"])),
  zestaw_2: z.record(candidateLabel, z.enum(["continue", "reject"])),
});

export type StudyApplication = z.infer<typeof studyApplicationSchema>;
export type StudyPublication = z.infer<typeof studyPublicationSchema>;
export type Requirement = z.infer<typeof requirementSchema>;
export type CardRequirement = z.infer<typeof cardRequirementSchema>;
export type EvidenceCard = z.infer<typeof evidenceCardSchema>;
export type OutcomeKey = z.infer<typeof outcomeKeySchema>;
