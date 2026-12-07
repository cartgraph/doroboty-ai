# Recruiter shortlist with evidence cards (moderated A/B study)

## Discovery → problem → solution

- **Problem (recruiter / employer persona).** Since applicants use writing assistants, recruiters receive about twice as many applications that sound equally good. The text-based match score no longer separates the people an employer continues with after the first conversation. Recruiters do not know where to start and reread each application several times. Signal from discovery: _"Jeśli widzę tylko 87 punktów, to nadal nie wiem, o co oprzeć następne pytanie."_
- **Solution to test.** Next to each application, an evidence card: for each of four requirements derived from the recruiting brief it shows a verbatim fragment written by the candidate, labelled „konkretny przykład”, „tylko deklaracja” or „brak”, plus the list of gaps and one question for the first conversation. The list is ordered by the number of requirements confirmed by a concrete example, not by score.
- **What we want to learn.** Whether recruiters (technical and non-technical) choose three people to invite faster, with fewer reopenings, and with more people who actually continued after the conversation, and what first questions they write. No success thresholds; numbers only.

## Decisions

- Stay on the project stack (Vite, React, hash routes, Zod, Base UI, localStorage). The second-brain prompt asked for Next.js, Supabase and Vercel; those are not used. Sessions are stored in the moderator's browser (`doroboty.evidence-study.v1`) and exported as CSV.
- The recruiter screens run as the existing employer persona; the moderator start screen and analysis run as the existing operator persona ("Prowadzący"). Role selection stays a simulation, no password.
- The outcome key (continue/reject after the first conversation) ships in the app on the user's request so the analysis screen can count continuations. Only `analysis.ts` may import it (unit-tested); recruiter views and the event CSV do not contain it. This is not access control.
- View A keeps today's order (labels A–H, no ranking, like `/#/app/kandydaci`). View B orders by `confirmed_by_example`, ties by label.
- Visual direction is the repository's required Poster People system, not the "Redakcja 2.0" style named in the prompt.
- The recruiter's question field starts empty in both views; the card's suggested question is visible in view B but not prefilled.

## Data

- `src/features/evidence-study/data/sets.json`: two fictional June 2026 Build publications with eight applications each, copied verbatim from the test author's brief.
- `data/cards.json`: evidence cards written by hand by the test author without seeing the key. They are prepared content, not model output.
- `data/outcomes.json`: the fictional manager decision after the first conversation.
- Labels „Kandydat A–H” are independent per set. Scores are not rescaled: set 1 spans 70.5–90.3 and set 2 spans 63.7–78.5, so set 2 does not meet the "match_score 80–90" selection note from the discovery's first step. Recorded, not changed.
- This study data is separate from the prototype scenario state and from the historical baseline packet in `docs/case/baseline`.

## Acceptance criteria

1. Every card quote is a verbatim substring of the cited candidate text (profil → `candidate_profile_raw`, odpowiedź → `application_answer_final`); materials come from `portfolio_raw`; `confirmed_by_example` and gaps are consistent with the statuses.
2. As the employer persona, `/#/app/wybor` shows the job publication and brief for the assigned set, then view A (labels, score, declared seniority; details with Odpowiedź/Profil/Portfolio tabs and „Wybierz do rozmowy”) or view B (evidence cards with statuses, verbatim quotes and sources, notes, material, gaps, interview question, expandable full text, „Zapraszam / Odkładam” in place, score secondary).
3. Both views show „Wybrano X z 3”, a first-question field for each selected person, and „Zatwierdź wybór” enabled only with three people and three questions.
4. As the operator persona, `/#/app/badanie` starts a session (participant code, technical/non-technical role, automatic U1–U4 counterbalancing), shows instructions before each round and a break between rounds.
5. Events are stored locally: round start, application opened (with return flag), full text expanded in view B, select/set aside/deselect, submission with round duration and question texts. All sessions export to CSV without the key.
6. `/#/app/badanie/analiza` shows, per participant and round, time, opens, returns and the number of chosen people who continued; A vs B and technical vs non-technical summaries. Numbers only.
7. Existing employer, candidate and operator journeys keep working; `FEATURES.md` describes the new behaviour; `./scripts/verify` passes; a separate review pass is recorded.

## What is real and what is prepared

- Real: the interface, selection rules, local event log, timings, CSV export and the arithmetic on the analysis screen.
- Prepared: application texts, evidence cards and statuses (written by hand by the test author), suggested interview questions, match scores and the continue/reject key. No AI model runs; the cards do not demonstrate model quality or hiring probability.

## Validation and review

### Stage 1 — data and verbatim test

- `npx vitest run src/features/evidence-study`: 2 files, 12 tests passed (51 quotes checked against the cited text, card consistency, ordering, key completeness, key import boundary, U1–U4 cycle).
- Mutation check: changing one character of a quote in `cards.json` made the verbatim test fail; the file was restored and the tests passed again.
- `npm test` (39 tests), `npm run typecheck`, ESLint and Prettier on the new folder passed.

### Stage 2 — views A and B in demo mode

- Routes `/#/app/wybor` and `/#/app/wybor/kandydat/:slug` (employer persona) with a demo picker (set 1/2, view A/B). Demo rounds are stored in `doroboty.evidence-study.v1` but never written to the event log.
- Manual Playwright run against `npm run dev` at 1280, 390 and 320 px: no horizontal overflow and no page errors. View B blocks a fourth invite (`aria-disabled`, visible reason); „Zatwierdź wybór” stays disabled with the reason "Wpisz pytanie przy: …" until all three questions are filled; view A detail toggles „Wybierz do rozmowy” (`aria-pressed`). After opening the list, focus lands on the page heading.
- `MatchScore` now formats decimals in `pl-PL` (82.1 → „82,1%”); whole numbers render as before.
- `npm run build` and the existing `npx playwright test --trace off` suite: 34 passed. `npm test` (39), `npm run typecheck`, ESLint and `prettier --check .` passed.
- Not yet covered: dedicated e2e for the new routes, Axe on the new screens, moderator sessions (stages 3–4).
