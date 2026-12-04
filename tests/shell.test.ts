import { describe, expect, it } from "vitest";
import { SECTIONS, activeSections, samePlaceLabel, visibleFields } from "../src/content/form";
import { STATEMENTS } from "../src/content/statements";
import { ATTESTATION_BLOCK, ATTESTATION_DOWNLOAD } from "../src/ui/report-package";
import { FORM_VERSION, RULES_VERSION, SCHEMA_VERSION, type AnswerFile } from "../src/content/types";
import {
  clusterUsesColumns,
  displayedQuestionNumbers,
  initialMaxReached,
  persistAdvance,
  reachedAfterOpen,
  questionClusters,
  reportCanOpen,
  sectionCanOpen,
} from "../src/ui/shell";

describe("question cards", () => {
  it("groups visible fields that share a question number", () => {
    const intake = SECTIONS.find((section) => section.id === "intake");
    const about = SECTIONS.find((section) => section.id === "about");
    expect(intake).toBeDefined();
    expect(about).toBeDefined();
    const clusters = questionClusters(visibleFields(intake!, {}));
    expect(clusters.map((cluster) => cluster.map((field) => field.id))).toEqual([
      ["q1_intake"],
      ["q5_builder"],
      ["q6_method"],
      ["q13_level"],
    ]);
    expect(
      questionClusters(visibleFields(about!, {})).map((cluster) =>
        cluster.map((field) => field.id),
      ),
    ).toEqual([["q2_agency", "q2_unit", "q2_role"], ["q3_is_lead"]]);
    for (const answer of ["yes", "no"]) {
      const shown = questionClusters(visibleFields(about!, { q3_is_lead: answer })).map((cluster) =>
        cluster.map((field) => field.id),
      );
      expect(shown).toEqual([
        ["q2_agency", "q2_unit", "q2_role"],
        ["q3_is_lead", "q3_lead_name", "q3_lead_role", "q3_email"],
      ]);
    }
  });

  it("keeps each question number in one consecutive run, in numeric order", () => {
    for (const section of SECTIONS) {
      const seen = new Set<number>();
      let previous: number | undefined;
      for (const field of section.fields) {
        if (field.legacyQ === previous) continue;
        expect(seen.has(field.legacyQ), `${section.id} repeats Q${field.legacyQ}`).toBe(false);
        if (previous !== undefined) expect(field.legacyQ).toBeGreaterThan(previous);
        seen.add(field.legacyQ);
        previous = field.legacyQ;
      }
    }
  });

  it("numbers visible cards from 1 in the order shown, and keeps the stored question numbers", () => {
    const intake = SECTIONS.find((section) => section.id === "intake");
    expect(intake?.fields.map((field) => [field.id, field.legacyQ])).toEqual([
      ["q1_intake", 1],
      ["q5_builder", 5],
      ["q6_method", 6],
      ["q13_level", 13],
    ]);

    function numbersFor(builder: string) {
      const answers = { q5_builder: builder };
      return displayedQuestionNumbers(
        activeSections(answers).map((section) => ({
          fields: visibleFields(section, answers),
        })),
      );
    }

    const open = numbersFor("");
    const intakeCards = questionClusters(visibleFields(intake!, {})).map(
      (cluster) => cluster[0]?.id ?? "",
    );
    expect(intakeCards.map((id) => open.get(id))).toEqual([1, 2, 3, 4]);
    const about = SECTIONS.find((section) => section.id === "about");
    const aboutFirst = visibleFields(about!, {})[0]?.id ?? "";
    expect(open.get(aboutFirst)).toBe(5);
    expect([...open.values()]).toEqual([...open.values()].map((_, index) => index + 1));

    const vendor = numbersFor("vendor_product");
    const state = numbersFor("state_built");
    expect(vendor.get("q17_status")).toBeGreaterThan(state.get("q17_status") ?? 0);
    expect(state.has("q16_assurances")).toBe(false);
    expect(vendor.get("q1_intake")).toBe(1);
    expect(state.get("q1_intake")).toBe(1);
  });

  it("names questions in on-screen help instead of a stored question number", () => {
    expect(samePlaceLabel({})).toBe(
      "Is the data processed in the same place it runs (Where it runs)?",
    );
    expect(samePlaceLabel({ q6_hosting: "state_data_center" })).toContain("State data center");
    for (const field of SECTIONS.flatMap((section) => section.fields)) {
      expect(field.help ?? "", field.id).not.toMatch(/\bQ\d+\b/);
    }
    const excused = STATEMENTS.find((item) => item.id === "22")?.choices.find(
      (choice) => choice.value === "does_not_apply",
    );
    expect(excused?.text).toBe("Does not apply, because of a design fact you selected.");
    expect(ATTESTATION_BLOCK).not.toMatch(/\bQ\d+\b/);
    expect(ATTESTATION_DOWNLOAD).toContain("attestation");
    expect(ATTESTATION_DOWNLOAD).not.toMatch(/\bQ\d+\b/);
  });

  it("keeps the system fields grouped by their stored question numbers", () => {
    const section = SECTIONS.find((item) => item.id === "system");
    expect(section).toBeDefined();
    const clusters = questionClusters(visibleFields(section!, { q8_areas: ["safety"] }));
    expect(clusters.map((cluster) => cluster[0]?.legacyQ)).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(clusters.map((cluster) => cluster.map((field) => field.id))).toEqual([
      ["q4_name"],
      ["q5_changes"],
      ["q6_capabilities", "q6_design_facts", "q6_hosting", "q6_description"],
      ["q7_purpose", "q7b_prohibited"],
      ["q8_areas", "q8_target", "q8_how"],
      ["q9_groups", "q9_other"],
      ["q10_role"],
    ]);
    expect(
      SECTIONS.flatMap((item) => item.fields).some((field) => field.id.startsWith("q9_rel__")),
    ).toBe(false);
  });

  it("puts short related answers in columns inside one card", () => {
    expect(clusterUsesColumns([{ type: "short" }, { type: "email" }])).toBe(true);
    expect(clusterUsesColumns([{ type: "short" }])).toBe(false);
    expect(clusterUsesColumns([{ type: "short" }, { type: "paragraph" }])).toBe(false);
  });
});

describe("progress rail", () => {
  it("opens the working section, completed sections, and anything already reached", () => {
    expect(initialMaxReached([1, 1, 1])).toBe(0);
    expect(initialMaxReached([0, 0, 2])).toBe(2);
    expect(initialMaxReached([0, 0, 0])).toBe(2);
    expect(initialMaxReached([])).toBe(0);

    const prior = { maxReached: 1, complete: false, reportOpen: false, navigationEnabled: true };
    expect(sectionCanOpen(1, prior)).toBe(true);
    expect(sectionCanOpen(2, prior)).toBe(false);
    expect(sectionCanOpen(4, { ...prior, complete: true })).toBe(true);
    expect(sectionCanOpen(4, { ...prior, reportOpen: true })).toBe(true);
    expect(sectionCanOpen(0, { ...prior, navigationEnabled: false })).toBe(false);
    expect(reportCanOpen({ navigationEnabled: true, reportUnlocked: true })).toBe(true);
    expect(reportCanOpen({ navigationEnabled: true, reportUnlocked: false })).toBe(false);
    expect(reportCanOpen({ navigationEnabled: false, reportUnlocked: true })).toBe(false);
  });

  it("keeps a later section open after a rail visit even when that section becomes incomplete", () => {
    const restored = initialMaxReached([2, 0, 0]);
    expect(restored).toBe(0);
    const later = {
      maxReached: restored,
      complete: true,
      reportOpen: false,
      navigationEnabled: true,
    };
    expect(sectionCanOpen(2, later)).toBe(true);

    const visited = reachedAfterOpen(restored, 2);
    expect(visited).toBe(2);
    const cleared = {
      maxReached: visited,
      complete: false,
      reportOpen: false,
      navigationEnabled: true,
    };
    expect(sectionCanOpen(2, cleared)).toBe(true);
    expect(sectionCanOpen(1, cleared)).toBe(true);
  });
});

describe("advance autosave", () => {
  it("persists the current answers when the draft advances", () => {
    const draft: AnswerFile = {
      schema_version: "0.9.0",
      form_version: "old-form",
      rules_version: "old-rules",
      saved_at: "2020-01-01T00:00:00.000Z",
      example: true,
      example_label: "Keep the label",
      answers: { q2_agency: "Department of Example" },
      signoff: { mitigations: [], lead_name: "Program manager", lead_title: "", lead_date: "" },
    };
    const saved: AnswerFile[] = [];
    const { file: next, persisted } = persistAdvance(
      draft,
      (file) => {
        saved.push(file);
        return true;
      },
      "2026-11-05T00:00:00.000Z",
    );

    expect(persisted).toBe(true);
    expect(saved).toEqual([next]);
    expect(next.answers.q2_agency).toBe("Department of Example");
    expect(next.example_label).toBe("Keep the label");
    expect(next.signoff?.lead_name).toBe("Program manager");
    expect(next.saved_at).toBe("2026-11-05T00:00:00.000Z");
    expect(next.schema_version).toBe(SCHEMA_VERSION);
    expect(next.form_version).toBe(FORM_VERSION);
    expect(next.rules_version).toBe(RULES_VERSION);
  });

  it("keeps the stamped file even when the save reports failure", () => {
    const draft: AnswerFile = {
      schema_version: SCHEMA_VERSION,
      form_version: FORM_VERSION,
      rules_version: RULES_VERSION,
      answers: {},
    };
    const { file: next, persisted } = persistAdvance(
      draft,
      () => false,
      "2026-11-05T00:00:00.000Z",
    );

    expect(next.saved_at).toBe("2026-11-05T00:00:00.000Z");
    expect(next.rules_version).toBe(RULES_VERSION);
    expect(persisted).toBe(false);
  });
});
