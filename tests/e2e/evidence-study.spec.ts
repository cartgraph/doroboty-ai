import { test, expect, type Download, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import {
  emptyStudyState,
  studyTransition,
  type StudyAction,
} from "../../src/features/evidence-study/model";
import { STUDY_STORAGE_KEY } from "../../src/features/evidence-study/storage";

// Recruiter evidence-card study: moderated session, demo mode, recovery and narrow layouts.

async function choose(page: Page, name: string) {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: `Wejdź jako ${name}`, exact: true }).click();
}

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function text(download: Download) {
  return readFile((await download.path())!, "utf8");
}

function trackRequests(page: Page) {
  const external: string[] = [];
  const analysisChunks: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (/\/analysis-page-[^/]*\.js$/.test(url)) analysisChunks.push(url);
    if (
      !url.startsWith("http://127.0.0.1:3106") &&
      !url.startsWith("data:") &&
      !url.startsWith("blob:")
    )
      external.push(url);
  });
  return { external, analysisChunks };
}

const headings = (page: Page) =>
  page
    .locator(".study-list h3")
    .allInnerTexts()
    .then((names) => names.map((name) => name.slice(-1)).join(""));

test("moderated U1 session runs both rounds, survives reload and feeds CSV and analysis", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const requests = trackRequests(page);
  await choose(page, "Prowadzący");
  await page.goto("/#/app/badanie");
  await page.getByLabel("Kod uczestnika").fill("R01");
  await page.getByRole("radio", { name: "Techniczna", exact: true }).check();
  await expect(page.getByRole("radio", { name: /^U1 · .*\(proponowana\)$/ })).toBeChecked();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Rozpocznij sesję", exact: true }).click();

  // Round 1: view A, set 1.
  await expect(page).toHaveURL(/#\/app\/wybor$/);
  // A route change focuses <main> (Shell); phase changes within the route focus the heading.
  await expect(page.locator("main")).toBeFocused();
  await expect(page.getByRole("heading", { name: "Zadanie", level: 1 })).toBeVisible();
  await expect(page.getByText("Runda 1 z 2", { exact: true })).toBeVisible();
  await expect(page.locator(".study-steps")).toContainText("wynik dopasowania (Match Score)");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Rozpocznij rundę 1", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wybór do rozmowy", level: 1 })).toBeFocused();
  expect(await headings(page)).toBe("ABCDEFGH");
  await expectAccessible(page);

  await page.getByRole("link", { name: "Kandydat C", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kandydat C", level: 1 })).toBeVisible();
  const answerTab = page.getByRole("tab", { name: "Odpowiedź", exact: true });
  await answerTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Profil", exact: true })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Profil", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const pick = page.getByRole("button", { name: "Wybierz do rozmowy", exact: true });
  await pick.click();
  await expect(pick).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("textbox", { name: /Kandydat C/ })
    .fill("Kto utrzymywał moduł wyszukiwania po wdrożeniu?");
  await expectAccessible(page);

  // The round, the choice and the question survive a reload.
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "Wybrano" })).toHaveText("Wybrano 1 z 3");
  await expect(page.getByRole("textbox", { name: /Kandydat C/ })).toHaveValue(
    "Kto utrzymywał moduł wyszukiwania po wdrożeniu?",
  );
  await page.getByRole("link", { name: "Wróć do listy", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wybór do rozmowy", level: 1 })).toBeVisible();
  // History navigation back to a detail is another open of the same person.
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Kandydat C", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Wróć do listy", exact: true }).click();

  for (const letter of ["G", "A"]) {
    await page.getByRole("link", { name: `Kandydat ${letter}`, exact: true }).click();
    await page.getByRole("button", { name: "Wybierz do rozmowy", exact: true }).click();
    await page
      .getByRole("textbox", { name: new RegExp(`Kandydat ${letter}`) })
      .fill(`Co dokładnie zrobiła osoba ${letter} sama?`);
    await page.getByRole("link", { name: "Wróć do listy", exact: true }).click();
  }
  await page.getByRole("link", { name: "Kandydat C", exact: true }).click();
  await page.getByRole("link", { name: "Wróć do listy", exact: true }).click();
  await page.getByRole("button", { name: "Zatwierdź wybór", exact: true }).click();

  // Break and round 2: view B, set 2.
  await expect(page.getByRole("heading", { name: "Przerwa", level: 1 })).toBeFocused();
  await page.getByRole("button", { name: "Przejdź do rundy 2", exact: true }).click();
  await expect(page.getByText("Runda 2 z 2", { exact: true })).toBeVisible();
  await expect(page.locator(".study-steps")).toContainText("kartę dowodów");
  await page.getByRole("button", { name: "Rozpocznij rundę 2", exact: true }).click();
  expect(await headings(page)).toBe("AFGBCHDE");
  for (const letter of ["A", "B"]) {
    await page.getByRole("button", { name: `Zapraszam – Kandydat ${letter}`, exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: `Zapraszam – Kandydat ${letter}`, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByRole("button", { name: "Zapraszam – Kandydat F", exact: true }).click();
  const fourth = page.getByRole("button", { name: "Zapraszam – Kandydat G", exact: true });
  await expect(fourth).toHaveAttribute("aria-disabled", "true");
  await expect(page.locator("#limit-g")).toContainText("Masz już 3 osoby");
  const submit = page.getByRole("button", { name: "Zatwierdź wybór", exact: true });
  await expect(submit).toBeDisabled();
  await expect(page.locator("#selection-hint")).toHaveText(
    "Wpisz pytanie przy: Kandydat A, Kandydat B, Kandydat F.",
  );
  const fullText = page
    .getByRole("article", { name: "Kandydat F" })
    .locator("summary", { hasText: "Pełny tekst zgłoszenia" });
  await fullText.click();
  await fullText.click();
  await fullText.click();
  for (const letter of ["A", "B", "F"])
    await page
      .getByRole("textbox", { name: new RegExp(`Kandydat ${letter}`) })
      .fill(`Jak "sprawdzałaś/eś" wyniki ${letter}?`);
  await expect(submit).toBeEnabled();
  await expectAccessible(page);
  await submit.click();

  // Hand back to the operator.
  await expect(page.getByRole("heading", { name: "Dziękujemy", level: 1 })).toBeFocused();
  expect(requests.analysisChunks).toEqual([]);
  await page.getByRole("button", { name: "Przekaż prowadzącemu", exact: true }).click();
  await expect(page).toHaveURL(/#\/app\/badanie$/);
  await expect(page.locator(".study-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".study-table tbody tr")).toContainText("Zakończona");
  await expectAccessible(page);

  const eventsDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz CSV zdarzeń", exact: true }).click();
  const events = await text(await eventsDownload);
  expect(events.charCodeAt(0)).toBe(0xfeff);
  expect(events.split("\n")[0]).toBe(
    '﻿"session_id","participant_code","participant_role","assignment","round","view","set","at","type","label","is_return","duration_ms","question"',
  );
  expect(events).toMatch(/"1","A","1","[^"]+","application_open","Kandydat C","true"/);
  expect(events).toMatch(/"2","B","2","[^"]+","full_text_expand","Kandydat F","true"/);
  // C: click, reload, back navigation and a later click; every one after the first is a return.
  const opensOfC = events
    .split("\n")
    .filter((line) => line.includes('"application_open","Kandydat C"'));
  expect(opensOfC.map((line) => line.match(/"(true|false)","",""$/)?.[1])).toEqual([
    "false",
    "true",
    "true",
    "true",
  ]);
  expect(events).toContain('"Jak ""sprawdzałaś/eś"" wyniki F?"');
  expect(events).not.toMatch(/continue|reject/i);
  expect(requests.analysisChunks).toEqual([]);

  // Analysis: the only screen that loads the outcome key.
  await page.getByRole("link", { name: "Analiza wyników", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Analiza wyników", level: 1 })).toBeVisible();
  expect(requests.analysisChunks).toHaveLength(1);
  const rounds = page.getByRole("region", { name: /Tabela rund uczestników/ }).locator("tbody tr");
  await expect(rounds.nth(0)).toContainText("A, C, G");
  await expect(rounds.nth(0).locator("td").last()).toHaveText("2 z 3");
  await expect(rounds.nth(1)).toContainText("A, B, F");
  await expect(rounds.nth(1).locator("td").last()).toHaveText("2 z 3");
  const byView = page.getByRole("region", { name: /Widok A i widok B/ }).locator("tbody tr");
  await expect(byView.nth(0).locator("td").first()).toHaveText("1");
  await expect(byView.nth(1).locator("td").last()).toHaveText("2 z 3");
  await expectAccessible(page);
  const summaryDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz CSV podsumowania", exact: true }).click();
  const summary = await text(await summaryDownload);
  expect(summary.split("\n")[0]).toContain('"invited","continued"');
  expect(summary).toMatch(/"R01","techniczna","U1","complete","1","A","1",.*"A C G","2"/);
  expect(requests.external).toEqual([]);
});

test("demo mode shows both sets and views, keeps focus on removal and logs nothing", async ({
  page,
}) => {
  await choose(page, "Karolina Wiśniewska");
  await page.goto("/#/app/wybor");
  await page.getByRole("radio", { name: /^Zestaw 2/ }).check();
  await page.getByRole("radio", { name: /^A · / }).check();
  await page.getByRole("button", { name: "Otwórz listę", exact: true }).click();
  expect(await headings(page)).toBe("ABCDEFGH");
  await expect(page.getByText("Match Score: 63,7%", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Zmień zestaw lub widok", exact: true }).click();
  await page.getByRole("radio", { name: /^Zestaw 1/ }).check();
  await page.getByRole("radio", { name: /^B · / }).check();
  await page.getByRole("button", { name: "Otwórz listę", exact: true }).click();
  expect(await headings(page)).toBe("FACEGBDH");
  for (const letter of ["F", "A", "C"])
    await page.getByRole("button", { name: `Zapraszam – Kandydat ${letter}`, exact: true }).click();

  // Invited people are listed A, C, F; removing one focuses the next, then the previous one.
  await page.getByRole("button", { name: "Usuń z wyboru: Kandydat C", exact: true }).click();
  await expect(page.locator("#question-f")).toBeFocused();
  await page.getByRole("button", { name: "Usuń z wyboru: Kandydat F", exact: true }).click();
  await expect(page.locator("#question-a")).toBeFocused();
  await page.getByRole("button", { name: "Usuń z wyboru: Kandydat A", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Zaproszenia na rozmowę" })).toBeFocused();

  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    STUDY_STORAGE_KEY,
  );
  expect(saved.sessions).toEqual([]);
  expect(saved.demo).toMatchObject({ view: "B", set: 1 });
  expect(saved.demo.decisions).toEqual({});
});

test("an unreadable study save is kept for download until the operator clears it", async ({
  page,
}) => {
  const broken = '{"version":1,"sessions":"uszkodzony zapis"}';
  await choose(page, "Prowadzący");
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [STUDY_STORAGE_KEY, broken],
  );
  await page.goto("/#/app/badanie");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Nie nadpisujemy");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz poprzedni zapis", exact: true }).click();
  expect(await text(await download)).toBe(broken);

  // Starting a session works in memory but does not overwrite the unreadable save.
  await page.getByLabel("Kod uczestnika").fill("R09");
  await page.getByRole("radio", { name: "Nietechniczna", exact: true }).check();
  await page.getByRole("button", { name: "Rozpocznij sesję", exact: true }).click();
  await expect(page).toHaveURL(/#\/app\/wybor$/);
  expect(await page.evaluate((key) => localStorage.getItem(key), STUDY_STORAGE_KEY)).toBe(broken);

  await choose(page, "Prowadzący");
  await page.goto("/#/app/badanie");
  await page.getByRole("button", { name: "Zakończ sesję", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Zakończ sesję", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Nowa sesja" })).toBeFocused();
  await page.getByRole("button", { name: "Usuń wszystkie dane badania", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Usuń dane", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Sesje (0)" })).toBeFocused();
  expect(
    JSON.parse((await page.evaluate((key) => localStorage.getItem(key), STUDY_STORAGE_KEY))!),
  ).toEqual(emptyStudyState());
});

test("study screens reflow at 390px and 320px", async ({ page }) => {
  const actions: StudyAction[] = [
    {
      type: "create_session",
      id: "s-seeded",
      participantCode: "R-DLUGI-KOD-2026",
      participantRole: "nietechniczna",
      slot: 3,
    },
    { type: "start_round" },
    ...["A", "B", "C"].flatMap((letter): StudyAction[] => [
      { type: "decide", scope: "session", label: `Kandydat ${letter}`, decision: "invited" },
      {
        type: "set_question",
        scope: "session",
        label: `Kandydat ${letter}`,
        question: "Jak sprawdzano wyniki i kto podejmował decyzje w tym projekcie?",
      },
    ]),
    { type: "submit_round", scope: "session" },
    { type: "end_session" },
  ];
  const seeded = actions.reduce(
    (state, action, i) =>
      studyTransition(state, action, new Date(Date.UTC(2026, 5, 1, 10, 0, i * 7)).toISOString()),
    emptyStudyState(),
  );
  await choose(page, "Prowadzący");
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [STUDY_STORAGE_KEY, JSON.stringify(seeded)],
  );
  await page.reload();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await choose(page, "Prowadzący");
    for (const route of ["/#/app/badanie", "/#/app/badanie/analiza"]) {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      await expectNoHorizontalScroll(page);
    }
    await choose(page, "Karolina Wiśniewska");
    await page.goto("/#/app/wybor");
    await page.getByRole("radio", { name: /^Zestaw 1/ }).check();
    await page.getByRole("radio", { name: /^B · / }).check();
    await page.getByRole("button", { name: "Otwórz listę", exact: true }).click();
    await page.getByRole("button", { name: "Zapraszam – Kandydat F", exact: true }).click();
    await page
      .getByRole("article", { name: "Kandydat F" })
      .locator("summary", { hasText: "Pełny tekst zgłoszenia" })
      .click();
    await expectNoHorizontalScroll(page);
    await page.getByRole("button", { name: "Zmień zestaw lub widok", exact: true }).click();
    await page.getByRole("radio", { name: /^A · / }).check();
    await page.getByRole("button", { name: "Otwórz listę", exact: true }).click();
    await page.getByRole("link", { name: "Kandydat C", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Kandydat C", level: 1 })).toBeVisible();
    await page.getByRole("tab", { name: "Portfolio", exact: true }).click();
    await expectNoHorizontalScroll(page);
    await page.getByRole("button", { name: "Wybierz do rozmowy", exact: true }).click();
    await expectNoHorizontalScroll(page);
    await page.getByRole("link", { name: "Wróć do listy", exact: true }).click();
    await page.getByRole("button", { name: "Zmień zestaw lub widok", exact: true }).click();
  }
});

test("a failed analysis download keeps the operator workspace usable", async ({ page }) => {
  await page.route("**/analysis-page-*.js", (route) => route.abort());
  await choose(page, "Prowadzący");
  await page.goto("/#/app/badanie");
  await page.getByRole("link", { name: "Analiza wyników", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Nie udało się wczytać ekranu „Analiza wyników”",
  );
  await expect(page.getByRole("button", { name: "Odśwież stronę", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Badanie: karta dowodów" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Badanie: karta dowodów", level: 1 }),
  ).toBeVisible();
});
