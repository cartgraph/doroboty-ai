import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import outcomes from "./data/outcomes.json" with { type: "json" };
import { studySets } from "./content";
import {
  countConfirmed,
  shortRequirementName,
  sortByEvidence,
  sortByLabel,
  sourceText,
} from "./cards";
import { outcomeKeySchema } from "./schema";

const labels = "ABCDEFGH".split("").map((letter) => `Kandydat ${letter}`);
const everyCard = studySets.flatMap((set) =>
  set.candidates.map((candidate) => ({ set, candidate, card: candidate.card })),
);

describe("evidence study content", () => {
  it("loads two sets with eight distinct candidates A–H each", () => {
    expect(studySets.map((s) => s.id)).toEqual([1, 2]);
    for (const set of studySets) {
      expect(set.candidates.map((c) => c.label)).toEqual(labels);
      expect(set.requirements.map((r) => r.id)).toEqual(["R1", "R2", "R3", "R4"]);
    }
  });

  it("keeps the published match score ranges without rescaling", () => {
    const range = (id: number) => {
      const scores = studySets.find((s) => s.id === id)!.candidates.map((c) => c.match_score);
      return [Math.min(...scores), Math.max(...scores)];
    };
    expect(range(1)).toEqual([70.5, 90.3]);
    expect(range(2)).toEqual([63.7, 78.5]);
  });

  it("uses only verbatim fragments of the candidate's own texts as quotes", () => {
    let checked = 0;
    for (const { set, candidate, card } of everyCard) {
      for (const requirement of card.requirements) {
        if (requirement.quote === null) continue;
        const where = `set ${set.id}, ${candidate.label}, ${requirement.id}`;
        expect(requirement.source, where).not.toBeNull();
        expect(sourceText(candidate, requirement.source!), where).toContain(requirement.quote);
        checked++;
      }
      expect(candidate.portfolio_raw, `${candidate.label} material`).toContain(card.material);
    }
    expect(checked).toBe(51);
  });

  it("pairs a quote with a source and only notes a different area", () => {
    for (const { set, card } of everyCard) {
      for (const requirement of card.requirements) {
        expect(requirement.quote === null).toBe(requirement.source === null);
        if (requirement.note === undefined) continue;
        const area = requirement.note.replace(/^inny obszar: /, "");
        expect(requirement.note).toMatch(/^inny obszar: /);
        expect(area).not.toBe(set.area);
        expect(requirement.quote).toContain(area);
      }
    }
  });

  it("matches each card's requirement rows to the set's requirements", () => {
    for (const { set, card } of everyCard)
      expect(card.requirements.map((r) => [r.id, r.requirement])).toEqual(
        set.requirements.map((r) => [r.id, r.text]),
      );
  });

  it("derives the confirmed count and the gaps list from the statuses", () => {
    for (const { candidate, card } of everyCard) {
      expect(card.confirmed_by_example, candidate.label).toBe(countConfirmed(card.requirements));
      const missing = card.requirements
        .filter((r) => r.status !== "konkretny przykład")
        .map((r) => shortRequirementName(r.requirement));
      expect([...card.gaps].sort(), candidate.label).toEqual(missing.sort());
    }
  });

  it("orders view A by label and view B by confirmed examples, ties by label", () => {
    const order = (id: number, sort: typeof sortByLabel) =>
      sort(studySets.find((s) => s.id === id)!.candidates).map((c) => c.label.slice(-1));
    expect(order(1, sortByLabel).join("")).toBe("ABCDEFGH");
    expect(order(1, sortByEvidence).join("")).toBe("FACEGBDH");
    expect(order(2, sortByEvidence).join("")).toBe("AFGBCHDE");
  });

  it("has a complete outcome key with two or three continuations per set", () => {
    const key = outcomeKeySchema.parse(outcomes);
    for (const set of [key.zestaw_1, key.zestaw_2]) {
      expect(Object.keys(set).sort()).toEqual(labels);
      const continued = Object.values(set).filter((v) => v === "continue").length;
      expect(continued).toBeGreaterThanOrEqual(2);
      expect(continued).toBeLessThanOrEqual(3);
    }
  });

  it("keeps the outcome key out of every module except the operator analysis", () => {
    const root = join(process.cwd(), "src");
    const files: string[] = [];
    const visit = (folder: string) => {
      for (const name of readdirSync(folder)) {
        const path = join(folder, name);
        if (statSync(path).isDirectory()) visit(path);
        else if (/\.tsx?$/.test(name) && !name.endsWith(".test.ts")) files.push(path);
      }
    };
    visit(root);
    const importers = files
      .filter((file) => /["'][^"']*outcomes\.json["']/.test(readFileSync(file, "utf8")))
      .map((file) => relative(process.cwd(), file));
    for (const file of importers) expect(file).toBe("src/features/evidence-study/analysis.ts");
  });
});
