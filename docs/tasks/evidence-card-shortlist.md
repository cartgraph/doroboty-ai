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

### Stage 3 — moderator, event log, CSV and analysis

- `/#/app/badanie` (operator persona): participant code (Zod, no names), technical/non-technical role, U1–U4 order. The suggestion takes the least used slot among active and complete sessions, ties in U1→U4 order; this equals the plain cycle and refills slots of deleted or interrupted sessions. Duplicate codes are rejected. „Przekaż uczestnikowi” switches to the recruiter persona and opens the round instructions; „Przekaż prowadzącemu” on the final screen ends the session and returns to the operator. Early end needs confirmation and marks the session interrupted; single-session delete and „Usuń wszystkie dane badania” need confirmation and move focus to the sessions heading. An unreadable save is kept and can be downloaded before clearing.
- Instructions before each round describe the assigned view (A or B); round 2 notes that labels A–H are different people.
- Event CSV (`csv.ts`): every cell quoted, UTF-8 BOM, formula-like text prefixed with `'`; no outcome key. Summary CSV and `/#/app/badanie/analiza` come from `analysis.ts`, the only importer of `outcomes.json`. The analysis page is a lazy route: after `npm run build`, all 16 key entries are in `analysis-page-*.js` and none in the main chunk (the main chunk holds only the schema's field names). Anyone with the URL can still load that chunk; this separates screens, it is not access control.
- Analysis per round: time, opens (A: detail opened; B: full text expanded), distinct people opened, returns, chosen labels, chosen people who continued. Summaries by view, role × view and set × view count complete sessions only.
- Unit tests: `model.test.ts`, `csv.test.ts`, `analysis.test.ts`, `storage.test.ts`, slot suggestion in `assignment.test.ts`; `npm test` 59 passed.
- Manual Playwright walk against `npm run dev`: R01 (U1) through both rounds and back to the operator, CSV download (23 lines, BOM, no "continue"/"reject"), return flags for a reopened application (A) and a re-expanded full text (B), R02 interrupted, duplicate code rejected, analysis numbers match the scripted choices and survive reload, summary CSV, delete focus. No horizontal overflow at 1280/390/320, no page errors, no external requests. Axe (wcag2a/wcag2aa and best-practice) on both operator pages at 1280 and 390: no violations apart from the existing shell top bar `region` notice. Two fixes came out of this walk: screen-reader text inside a scroll container widened the page on mobile, and table regions duplicated their section names.
- „Usuń wszystkie dane badania” was briefly outlined because the shared destructive variant had 4.39:1 contrast; after `docs/tasks/destructive-button-contrast.md` it uses the corrected destructive variant again.
- `npm run build`, existing `npx playwright test --trace off` (34 passed), typecheck, ESLint and `prettier --check .` passed.
- `FEATURES.md` is updated in stage 4 together with the end-to-end test of the full session, as planned.

### Stage 4 — end-to-end trial session, register and review

- The prompt's stage 4 (deploy to Vercel, store the trial session in Supabase) is replaced by an automated trial session in the browser, following the decision to keep the project stack; the quest does not require a separate address.
- `tests/e2e/evidence-study.spec.ts` (4 Chromium journeys):
  - Full U1 session: operator → recruiter → operator, view A on set 1 and view B on set 2. Checks label and evidence order, keyboard tab and invite operation, the three-person limit with its reason, submit gating, a reload mid-round, return flags in the event CSV, no key words in it, analysis rows and summary CSV, and Axe on every screen. No external requests. The `analysis-page` chunk is requested only once the operator opens the analysis.
  - Demo mode for both sets: the Polish decimal score, focus after removing people, and no sessions saved.
  - Recovery of an unreadable save: download, no overwrite, explicit clear.
  - No horizontal overflow at 390 and 320px on the operator pages, view B with expanded text and the view A detail.
- Mutation check: forcing `isReturn` to false made the session journey fail on the event CSV; the model was restored.
- `FEATURES.md`: new EMP-11 (`/#/app/wybor`) and OPS-12 (`/#/app/badanie`); OPS-10 was already taken by a removed entry. OPS-07 notes the decimal format. Sources and limits mention the study. `HOST-COMPONENTS.md` documents EvidenceStatus, the decision toggles, SelectionPanel and the study tables; `STATUS.md` has one row. The kit is unchanged.
- Quest material (screenshot and Circle post draft) is kept outside the repository.
- Separate review (an independent agent read the branch diff; no blocking defects). The five findings were checked and handled:
  1. View A opens were logged only from the list link, so back/forward to a detail was not counted. The detail screen now logs every display once per history entry; a ref keyed by `location.key` stops StrictMode's repeated effect from logging twice. In dev, one click logged one open and a back navigation one return; the journey asserts click, reload, back and re-click for C.
  2. Focus fell to `<body>` after „Zakończ sesję” because its panel disappears. Focus now moves to the „Nowa sesja” heading, both directly and after the confirmation dialog (journey assertion).
  3. A clock corrected backwards could make the round duration negative and block submission. The duration is clamped at 0 (unit test). The event cap was raised from 2000 to 10,000 per session; the existing 2 MB storage message still applies.
  4. A failed download of the lazy analysis chunk unmounted the whole app. `ChunkBoundary` now shows a reload notice inside the shell (journey with the chunk request aborted).
  5. The demo "logs nothing" checks could not fail without an active session. A unit test now runs demo actions during an active session; removing the scope guard makes it fail (mutation checked).
- Final `./scripts/verify`: formatting, design-system check (67 files, 6 kit tests), ESLint, types, 61 unit tests, baseline packet, build and 40 Chromium journeys passed. After the build, all 16 key entries are in `analysis-page-*.js` and none in the main chunk.
- Not covered: human sessions with recruiters, CI, publishing and course review.
