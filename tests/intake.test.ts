import { describe, expect, it } from "vitest";
import { BUILDERS, LEVELS, METHODS } from "../src/content/catalog";
import { activeSections, visibleFieldIds } from "../src/content/form";
import { FORM_VERSION, RULES_VERSION, SCHEMA_VERSION, type AnswerFile } from "../src/content/types";
import type { Answers } from "../src/engine/answers";
import { Ritm } from "../src/engine/ritm";
import { appendixAnswer, buildReport } from "../src/engine/report";
import { ScopingAudit } from "../src/engine/scoping";
import { threatApplies } from "../src/engine/visibility";

function file(answers: Answers): AnswerFile {
  return {
    schema_version: SCHEMA_VERSION,
    form_version: FORM_VERSION,
    rules_version: RULES_VERSION,
    answers,
  };
}

function scoped(builder: string, level: string): Answers {
  return {
    q5_builder: builder,
    q6_method: "statistical",
    q13_level: level,
    q6_capabilities: ["classifies_scores"],
  };
}

const VENDOR_SECTIONS = [
  "intake",
  "about",
  "system",
  "decisions",
  "data",
  "vendor-terms",
  "vendor-certs",
  "status",
  "risks",
  "attest",
];

const STATE_SECTIONS = [
  "intake",
  "about",
  "system",
  "decisions",
  "data",
  "status",
  "risks",
  "attest",
];

describe("high-risk intake", () => {
  it("accepts a ServiceNow request number and prints it in the summary and the appendix", () => {
    expect(Ritm.valid("RITM0012345")).toBe(true);
    expect(Ritm.valid("ritm0012345")).toBe(true);
    expect(Ritm.problem("")).toBe("");
    expect(Ritm.problem("RITM0012345")).toBe("");
    expect(Ritm.problem("EXAMPLE-HR-2026")).toContain("RITM0012345");
    expect(Ritm.display("ritm0001234")).toBe("RITM0001234");
    expect(Ritm.display("not-a-number")).toContain("not a ServiceNow request number");
    expect(Ritm.example("vendor-call-summary")).toMatch(/^RITM\d{7}$/);

    const answers = { q1_intake: "ritm0001234", q4_name: "Desk tool (fictional)" };
    expect(appendixAnswer(answers, 1)).toContain("RITM0001234");
    const report = buildReport(file(answers));
    const summary = report.documents.find((item) => item.key === "executive");
    const text = summary?.blocks.map((block) => block.text).join("\n") ?? "";
    expect(text).toContain("ServiceNow request number (RITM): RITM0001234");
    expect(text).not.toContain("not a ServiceNow request number");
    const table = summary?.blocks.find(
      (block) => block.type === "table" && block.columns?.[0] === "Field",
    );
    expect(table?.rows?.map((row) => row.cells[0]?.text)).toEqual([
      "Name of the system",
      "Vendor",
      "Capabilities",
      "Purpose and intended uses",
      "Impact assessment before deployment",
      "Decision role",
      "Summary of this impact assessment",
    ]);
    expect(appendixAnswer({ q1_intake: "ABC" }, 1)).toContain(
      "ABC (not a ServiceNow request number)",
    );
  });

  it("shows vendor certifications only for a vendor product, at every data level", () => {
    for (const level of LEVELS) {
      const vendor = activeSections(scoped("vendor_product", level.id)).map(
        (section) => section.id,
      );
      const changed = activeSections(scoped("vendor_product_agency_changed", level.id)).map(
        (section) => section.id,
      );
      const state = activeSections(scoped("state_built", level.id)).map((section) => section.id);
      expect(vendor, level.id).toEqual(VENDOR_SECTIONS);
      expect(changed, level.id).toEqual(VENDOR_SECTIONS);
      expect(state, level.id).toEqual(STATE_SECTIONS);

      const vendorFields = visibleFieldIds(scoped("vendor_product", level.id));
      const stateFields = visibleFieldIds(scoped("state_built", level.id));
      expect(vendorFields, level.id).toContain("q16_assurances");
      expect(stateFields, level.id).not.toContain("q16_assurances");
      expect(stateFields, level.id).not.toContain("st16a");
      expect(stateFields, level.id).not.toContain("st16b");

      const encryption = level.id !== "L1";
      const privacy = level.id === "L3" || level.id === "L4" || level.id === "unknown";
      expect(vendorFields.includes("st15a"), `${level.id} encryption`).toBe(encryption);
      expect(vendorFields.includes("st15c"), `${level.id} privacy`).toBe(privacy);
      expect(stateFields.includes("st15a"), `${level.id} state encryption`).toBe(encryption);
      expect(stateFields.includes("st15c"), `${level.id} state privacy`).toBe(privacy);
    }
  });

  it("keeps contract terms for an outside model and hides certifications", () => {
    for (const builder of ["state_built_outside_model", "unknown"] as const) {
      const ids = activeSections(scoped(builder, "L3")).map((section) => section.id);
      expect(ids, builder).toContain("vendor-terms");
      expect(ids, builder).not.toContain("vendor-certs");
      const fields = visibleFieldIds(scoped(builder, "L3"));
      expect(fields).toContain("st16a");
      expect(fields).not.toContain("q16_assurances");
    }
    expect(BUILDERS.map((item) => item.id)).toContain("vendor_product");
    expect(METHODS.map((item) => item.id)).toContain("llm");
  });

  it("uses the AI type to show or hide security threats, and keeps the risks section", () => {
    const shared = {
      q5_builder: "state_built",
      q13_level: "L2",
      q6_capabilities: ["classifies_scores"],
      q6_design_facts: ["public_inputs_only"],
    };
    const statistical = { ...shared, q6_method: "statistical" };
    const llm = { ...shared, q6_method: "llm" };
    expect(activeSections(statistical).map((section) => section.id)).toContain("risks");
    expect(activeSections(llm).map((section) => section.id)).toContain("risks");
    expect(threatApplies("prompt_injection", statistical)).toBe(false);
    expect(threatApplies("poisoned_data", statistical)).toBe(false);
    expect(threatApplies("prompt_injection", llm)).toBe(true);
    expect(threatApplies("poisoned_data", llm)).toBe(true);
  });

  it("fails the build check when a scoping answer drives nothing", () => {
    expect(ScopingAudit.problems()).toEqual([]);
    expect(ScopingAudit.drives("q5_builder", "vendor_product")).toBe(true);
    expect(ScopingAudit.drives("q5_builder", "state_built")).toBe(true);
    expect(ScopingAudit.drives("q6_method", "statistical")).toBe(true);
    expect(ScopingAudit.drives("q6_method", "llm")).toBe(true);
    for (const level of LEVELS) expect(ScopingAudit.drives("q13_level", level.id)).toBe(true);
    expect(ScopingAudit.drives("not_a_field", "unused")).toBe(false);
  });
});
