import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIXED, MITIGATIONS, PROHIBITED, PROPOSED_RULES } from "../src/content/rules";
import {
  SECTIONS,
  countVisibleQuestions,
  visibleFieldIds,
  visibleFields,
} from "../src/content/form";
import { FORM_VERSION, RULES_VERSION, SCHEMA_VERSION, type AnswerFile } from "../src/content/types";
import { findingTemplates, q13Lines } from "../src/engine/findings";
import { STATEMENTS } from "../src/content/statements";
import { evaluate } from "../src/engine/evaluate";
import { followSteps, prohibitedFlag, readiness, summarySentences } from "../src/engine/summary";
import {
  dataLevel,
  displayedSamePlace,
  priorAssessment,
  processingPlace,
  showProcessingPlace,
  showStatement,
  statusConflict,
  threatApplies,
} from "../src/engine/visibility";
import { QUESTIONS, appendixAnswer, buildReport } from "../src/engine/report";
import { RecheckAcknowledgement } from "../src/engine/recheck";
import { missing } from "../src/ui/app";
import { normalizeFile } from "../src/ui/storage";
import { buildScenario } from "../src/scenarios/build";
import { SCENARIOS } from "../src/scenarios/catalog";
import { compareScenario } from "../src/scenarios/compare";

function file(answers: AnswerFile["answers"]): AnswerFile {
  return {
    schema_version: SCHEMA_VERSION,
    form_version: FORM_VERSION,
    rules_version: RULES_VERSION,
    example: true,
    example_label: "Unit test example.",
    answers,
  };
}

const base = {
  q4_name: "Example System (fictional)",
  q5_builder: "vendor_product",
  q6_capabilities: ["ranks"],
  q8_areas: ["safety"],
  q8_target: "neither",
  q10_role: "recommends",
  q12_outside: "no",
  q13_level: "L1",
  q14_data_types: ["public_data"],
  q14_overlays: ["none"],
  q17_status: "planning",
  q18_procured: "not_yet",
  q19_prior: "not_applicable",
  q25_confirm: ["confirm"],
  st11a: "unknown",
  st11b: "unknown",
  st11c: "unknown",
  st11d: "unknown",
  st15b: "unknown",
  st15d: "unknown",
  st16a: "unknown",
  st20a: "unknown",
  st21a: "unknown",
  st21b: "vendor_claim",
  st21c: "unknown",
  st21d: "unknown",
  st21e: "unknown",
  st22f: "unknown",
  st23a: "unknown",
  st23b: "unknown",
  st23c: "unknown",
  st24b: "unknown",
};

describe("evaluation engine", () => {
  it("has one findings template for every status", () => {
    const templates = findingTemplates();
    for (const id of ["C1", "C2", "C3"]) {
      expect(templates.criteria[id]["Impact: Yes"]).toEqual(expect.any(String));
      expect(templates.criteria[id]["Impact: No"]).toEqual(expect.any(String));
    }
    for (const id of ["C4", "C5", "C6", "C9", "C10", "C11", "C12"]) {
      for (const status of ["Met", "Partial", "Gap"])
        expect(templates.criteria[id][status]).toEqual(expect.any(String));
    }
    for (const id of ["C7", "C8"]) {
      for (const status of ["Partial", "Gap"])
        expect(templates.criteria[id][status]).toEqual(expect.any(String));
    }
    for (const id of ["RP1", "RP2", "RP3", "RP4", "RP5", "RP6", "RP7", "RP8"]) {
      for (const status of ["In place", "Partly in place", "Not yet", "Not applicable"]) {
        expect(templates.rp[id][status]).toEqual(expect.any(String));
      }
    }
  });

  it("publishes a rules index that matches the modules", () => {
    const index = JSON.parse(
      readFileSync(new URL("../content/rules-index.json", import.meta.url), "utf8"),
    ) as {
      rules_version: string;
      statement_count: number;
      proposed_rules: { id: string }[];
    };
    expect(index.rules_version).toBe(RULES_VERSION);
    expect(index.statement_count).toBe(STATEMENTS.length);
    expect(index.proposed_rules.map((item) => item.id)).toEqual(
      PROPOSED_RULES.map((item) => item.id),
    );
    expect(index.proposed_rules.map((item) => item.id)).not.toContain("biometric-combo");
  });

  it("scores the re-check acknowledgement and ignores a saved radio answer", () => {
    const open = evaluate(file({ ...base, st24b: "full" }));
    const unanswered = open.items.find((row) => row.statementId === "24a");
    expect(unanswered?.status).toBe("Not yet");
    expect(unanswered?.mitigation).toBe("M-CHANGE");
    expect(unanswered?.choiceValue).toBe("");
    expect(open.rp.find((row) => row.id === "RP8")?.status).toBe("Not yet");
    const change = open.mitigations.find((row) => row.id === "M-CHANGE");
    expect(change?.covers).toContain("RP8");
    expect(change?.sources).toEqual(["AIRF-INC-04", "AIRF-GOV-07", "AIRF-MDL-07"]);
    expect(open.followups.some((row) => row.text.includes(RecheckAcknowledgement.followup))).toBe(
      true,
    );

    const checkedAnswers = { ...base, st24a: [RecheckAcknowledgement.optionId], st24b: "full" };
    const checked = evaluate(file(checkedAnswers));
    const ack = checked.items.find((row) => row.statementId === "24a");
    expect(ack?.status).toBe("In place");
    expect(ack?.mitigation).toBeNull();
    expect(ack?.choiceText).toBe(RecheckAcknowledgement.wording);
    expect(checked.rp.find((row) => row.id === "RP8")?.status).toBe("In place");
    expect(checked.mitigations.some((row) => row.id === "M-CHANGE")).toBe(false);
    expect(appendixAnswer(checkedAnswers, 24)).toContain("Re-check triggers: Acknowledged.");

    for (const legacy of ["none", "yearly_only", "some", "all_four", "unknown"]) {
      const raw = evaluate(file({ ...base, st24a: legacy, st24b: "full" }));
      expect(raw.items.find((row) => row.statementId === "24a")?.status, legacy).toBe("Not yet");
      const loaded = normalizeFile({
        schema_version: SCHEMA_VERSION,
        answers: { st24a: legacy, st24b: "full" },
      });
      expect(loaded.answers.st24a, legacy).toBeUndefined();
      expect(appendixAnswer(loaded.answers, 24)).toContain("Not acknowledged.");
      expect(appendixAnswer(loaded.answers, 24)).not.toMatch(/yearly_only|all_four/);
    }

    const section = SECTIONS.find((item) => item.fields.some((field) => field.id === "st24a"));
    expect(section).toBeTruthy();
    expect(missing(section!, {})).toContain("Re-check triggers");
    expect(missing(section!, { st24a: [RecheckAcknowledgement.optionId] })).not.toContain(
      "Re-check triggers",
    );

    const report = buildReport(file({ ...base, st24b: "full" }));
    const table = report.documents
      .find((item) => item.key === "executive")
      ?.blocks.find((block) => block.columns?.[0] === "Priority");
    const row = table?.rows?.find((item) => item.cells[1]?.text.includes("RP8"));
    expect(row?.cells[0]?.text).toEqual(expect.any(String));
    expect(row?.cells[2]?.text).toContain("reopen the assessment");
    expect(row?.cells[3]?.text).toContain("AIRF-INC-04");
    expect(row?.cells[3]?.text).toContain("AIRF-GOV-07");
    expect(row?.cells[3]?.text).toContain("AIRF-MDL-07");
  });

  it("keeps the re-check acknowledgement required when a certificate covers AIRF-INC-04", () => {
    const credited = {
      q5_builder: "vendor_product",
      q16_assurances: ["iso42001", "aiuc1"],
      q16_cert_scope: "This vendor product is within the scope of the named certifications.",
      q16_cert_attest: ["attest"],
      st24b: "full",
    };
    const section = SECTIONS.find((item) => item.fields.some((field) => field.id === "st24a"));
    expect(section).toBeTruthy();
    expect(visibleFieldIds(credited)).toContain("st24a");
    expect(missing(section!, credited)).toContain("Re-check triggers");

    const open = evaluate(file(credited));
    const hidden = open.items.find((row) => row.statementId === "24a");
    expect(hidden?.status).toBe("Not yet");
    expect(hidden?.credited).toBeUndefined();
    expect(hidden?.mitigation).toBe("M-CHANGE");
    expect(open.followups.some((row) => row.text.includes(RecheckAcknowledgement.followup))).toBe(
      true,
    );
    expect(open.rp.find((row) => row.id === "RP8")?.status).toBe("Not yet");

    const checked = { ...credited, st24a: [RecheckAcknowledgement.optionId] };
    expect(missing(section!, checked)).not.toContain("Re-check triggers");
    const done = evaluate(file(checked));
    const item = done.items.find((row) => row.statementId === "24a");
    expect(item?.status).toBe("In place");
    expect(item?.credited).toBeUndefined();
    expect(done.rp.find((row) => row.id === "RP8")?.status).toBe("In place");
    expect(done.mitigations.some((row) => row.id === "M-CHANGE")).toBe(false);
  });

  it("maps every statement set, including the unknown choice", () => {
    expect(STATEMENTS).toHaveLength(29);
    for (const item of STATEMENTS) {
      expect(item.proposed).toBe(true);
      if (item.id === "24a") {
        expect(item.choices.map((choice) => choice.value)).toEqual(["ack"]);
        continue;
      }
      expect(item.choices.some((choice) => choice.value === "unknown")).toBe(true);
    }
  });

  it("quotes the statement that sets the weakest status when criteria are combined", () => {
    const scenario = SCENARIOS.find((item) => item.id === "S01");
    expect(scenario).toBeTruthy();
    const answers = buildScenario(scenario!);
    answers.answers.st11b = "cannot";
    delete answers.answers.st11b__evidence;
    const result = evaluate(answers);
    const c9 = result.criteria.find((item) => item.id === "C9");
    expect(c9?.status).toBe("Gap");
    expect(c9?.found).toContain("Human oversight is absent or not determined");
    expect(c9?.found).toContain("Power to change or stop");
    expect(c9?.found).not.toContain("cannot change outputs");
    expect(c9?.found).not.toContain("written procedure");
    expect(c9?.answerLines.some((line) => line.statement.includes("cannot change outputs"))).toBe(
      true,
    );
    expect(c9?.answerLines.some((line) => line.statement.includes("written procedure"))).toBe(
      false,
    );
    expect(
      c9?.answerLines.some((line) => line.statement.includes(".;") || line.evidence.includes(".;")),
    ).toBe(false);
    const rp4 = result.rp.find((item) => item.id === "RP4");
    expect(rp4?.status).toBe("Not yet");
    expect(rp4?.answerLines.some((line) => line.statement.includes("cannot change outputs"))).toBe(
      true,
    );
    expect(rp4?.found).not.toContain("cannot change outputs");
  });

  it("separates S01 findings from the verbatim answers", () => {
    const scenario = SCENARIOS.find((item) => item.id === "S01");
    const result = evaluate(buildScenario(scenario!));
    const c9 = result.criteria.find((item) => item.id === "C9");
    const rp1 = result.rp.find((item) => item.id === "RP1");
    const c2 = result.criteria.find((item) => item.id === "C2");
    const c3 = result.criteria.find((item) => item.id === "C3");
    expect(c9?.found).toContain("Human oversight is in place");
    expect(c9?.found).not.toContain("following a written procedure");
    expect(
      c9?.answerLines.some((line) => line.statement.includes("following a written procedure")),
    ).toBe(true);
    expect(c9?.answerLines.some((line) => line.evidence.length > 0)).toBe(true);
    expect(rp1?.found).toContain("in writing");
    expect(rp1?.found).not.toContain("A written analysis covers foreseeable misuse");
    expect(
      rp1?.answerLines.some((line) =>
        line.statement.includes("A written analysis covers foreseeable misuse"),
      ),
    ).toBe(true);
    expect(c2?.found).toContain("Safety is not affected");
    expect(
      c2?.answerLines.some((line) => line.statement.includes("Benefits or public services")),
    ).toBe(true);
    expect(
      c2?.answerLines.some((line) => line.statement.includes("No statement was selected")),
    ).toBe(false);
    expect(
      c3?.answerLines.some((line) => line.statement.includes("Benefits or public services")),
    ).toBe(true);
    expect(
      c3?.answerLines.some((line) => line.statement.includes("No statement was selected")),
    ).toBe(false);
    const report = buildReport(buildScenario(scenario!));
    const body = report.blocks.map((block) => block.text).join("\n");
    expect(body).not.toContain(".;");
    expect(body).not.toContain("..");
    expect(body).not.toContain('.".\n');
    expect(body).toContain("Answer relied on (Q11):");
    expect(
      report.blocks.some(
        (block) =>
          block.type === "bullet" &&
          block.text.startsWith(
            "Human review before an output takes effect: A named role reviews every output before it takes effect, following a written procedure.",
          ),
      ),
    ).toBe(true);
    expect(
      report.blocks
        .filter((block) => block.type === "bullet")
        .every((block) => !block.text.startsWith("- ")),
    ).toBe(true);
    expect(body).toContain(
      "Evidence: Example agency file shows the control for this fictional assessment.",
    );
    const answerLeads = report.blocks.filter((block) => block.text.startsWith("Answer relied on"));
    expect(answerLeads.every((block) => block.text.endsWith("):"))).toBe(true);
    expect(
      report.blocks
        .filter((block) => block.type === "bullet" || block.type === "sub")
        .some((block) => /\(Q\d/.test(block.text)),
    ).toBe(false);
    const rp2 = result.rp.find((item) => item.id === "RP2");
    expect(rp2?.answerLines.map((line) => line.label)).toEqual([
      "Split of responsibilities",
      "Notice of model changes",
      "Notice of AI security incidents",
    ]);
    expect(body).toContain("Answer relied on (Q16):");
    expect(
      report.blocks.some(
        (block) =>
          block.type === "bullet" &&
          block.text.startsWith("Split of responsibilities: It is in the signed contract."),
      ),
    ).toBe(true);
  });

  it("treats an unknown review as a Gap and keeps the S04-like gates and deadline", () => {
    const result = evaluate(
      file({
        ...base,
        q6_capabilities: ["predicts", "acts_in_other_systems"],
        q10_role: "decides",
        q17_status: "procuring",
        st16b__model_change_notice: "requested",
      }),
    );
    expect(result.gates.map((gate) => gate.id)).toEqual(expect.arrayContaining(["G2", "G4"]));
    expect(result.criteria.find((item) => item.id === "C9")?.status).toBe("Gap");
    expect(result.criteria.find((item) => item.id === "C4")?.status).toBe("Gap");
    expect(result.deadlineDate).toBe("31 December 2026");
    expect(result.items.find((item) => item.instanceId === "21b")?.status).toBe("Gap");
    expect(
      result.items.find((item) => item.instanceId === "16b__model_change_notice")?.status,
    ).toBe("Partly in place");
    expect(result.followups.some((item) => item.q === 11)).toBe(true);
    expect(result.prohibited).toBe(false);
  });

  it("drops thin evidence to Partial and does not set G4 when every output is reviewed", () => {
    const result = evaluate(
      file({
        ...base,
        q8_areas: ["benefits_services"],
        q8_target: "places_or_groups",
        q10_role: "recommends",
        q12_outside: "yes",
        q17_status: "live",
        q18_procured: "before_2026_02_01",
        q19_start: "2025-09-01",
        q19_prior: "yes",
        st11a: "every_written",
        st11a__evidence: "Example agency file shows the written review procedure.",
        st21b: "audited",
        st21b__evidence: "yes",
      }),
    );
    expect(result.gates.map((gate) => gate.id)).toEqual(expect.arrayContaining(["G1", "G5"]));
    expect(result.gates.map((gate) => gate.id)).not.toContain("G4");
    expect(result.deadlineDate).toBe("1 July 2027");
    expect(result.items.find((item) => item.instanceId === "11a")?.status).toBe("Met");
    expect(result.items.find((item) => item.instanceId === "21b")?.status).toBe("Partial");
    expect(result.items.find((item) => item.instanceId === "21b")?.evidenceFailed).toBe(true);
  });

  it("does not ask a follow-up when a planned item has a date", () => {
    const dated = evaluate(
      file({ ...base, st11a: "planned", st11a__date: "2026-12-01", q10_role: "recommends" }),
    );
    const open = evaluate(file({ ...base, st11a: "planned", q10_role: "recommends" }));
    expect(dated.items.find((item) => item.instanceId === "11a")?.needsFollowup).toBe(false);
    expect(open.items.find((item) => item.instanceId === "11a")?.needsFollowup).toBe(true);
  });

  it("keeps G5 off for individuals and G3 off for regulatory inspection alone", () => {
    const places = evaluate(
      file({ ...base, q8_target: "individuals", q8_areas: ["regulatory_inspection", "safety"] }),
    );
    expect(places.gates.map((gate) => gate.id)).not.toContain("G5");
    expect(places.gates.map((gate) => gate.id)).not.toContain("G3");
    expect(places.gates.map((gate) => gate.id)).toContain("G2");
  });

  it("opens the privacy track for an unknown level and does not invent one", () => {
    const result = evaluate(
      file({ ...base, q13_level: "unknown", q14_data_types: ["personal_info"] }),
    );
    expect(result.privacyTrack).toBe(true);
    expect(result.criteria.find((item) => item.id === "C10")?.status).toBe("Gap");
    expect(result.criteria.find((item) => item.id === "C10")?.found).toContain(
      "Unknown (not assigned)",
    );
    expect(result.suggestedLevel).toBe("L3");
    expect(
      followSteps(result).some((step) =>
        step.text.includes("highest data level in High-risk intake"),
      ),
    ).toBe(true);
    const sectionFor = (n: number) => QUESTIONS.find((question) => question.n === n)?.section;
    expect(sectionFor(1)).toBe("High-risk intake");
    expect(sectionFor(2)).toBe("About this request");
    expect(sectionFor(5)).toBe("High-risk intake");
    expect(sectionFor(6)).toBe("High-risk intake");
    expect(sectionFor(13)).toBe("High-risk intake");
    expect(sectionFor(14)).toBe("Data");
    expect(sectionFor(16)).toBe("Vendor terms and vendor certifications");
    expect(QUESTIONS.some((question) => question.section.startsWith("Section "))).toBe(false);
  });

  it("uses no date for a State-built system and Not applicable for RP2", () => {
    const answers = file({
      ...base,
      q5_builder: "state_built",
      q17_status: "live",
      q18_procured: "before_2026_02_01",
      q19_start: "2025-05-01",
      q19_prior: "yes",
    });
    const result = evaluate(answers);
    expect(result.deadlineDate).toBeNull();
    expect(result.deadlineLine).toContain("built by the State");
    expect(result.deadlineLine).toContain("Live");
    expect(result.deadlineLine).toContain("2025-05-01");
    expect(result.deadlineLine.toLowerCase()).not.toContain("procurement");
    expect(result.summaryDeadline.toLowerCase()).not.toContain("procurement");
    expect(answers.answers.q18_procured).toBe("before_2026_02_01");
    const report = buildReport(answers);
    const body = report.blocks.map((block) => block.text).join("\n");
    expect(body).not.toContain("Procurement date");
    expect(body).not.toContain("depends on the procurement date");
    expect(body).not.toContain("was procured");
    expect(body).not.toContain("not yet procured");
    expect(body).toContain(
      "Not applicable. Built by the State with no vendor and no outside model.",
    );
    const status = SECTIONS.find((section) => section.id === "status");
    expect(
      visibleFields(status!, answers.answers).some((field) => field.id === "q18_procured"),
    ).toBe(false);
    expect(
      result.mitigations.every((item) => item.timing === "Before use" || item.timing === "Ongoing"),
    ).toBe(true);
    expect(result.rp.find((item) => item.id === "RP2")?.status).toBe("Not applicable");
  });

  it("does not treat an outside model as State-built for RP2", () => {
    const answers = file({
      ...base,
      q5_builder: "state_built_outside_model",
      q18_procured: "state_built",
    });
    const result = evaluate(answers);
    expect(result.rp.find((item) => item.id === "RP2")?.status).not.toBe("Not applicable");
    expect(result.deadlineDate).toBeNull();
    expect(result.deadlineLine).toContain("DoIT AI Governance will confirm it");
    const status = SECTIONS.find((section) => section.id === "status");
    expect(
      visibleFields(status!, answers.answers).some((field) => field.id === "q18_procured"),
    ).toBe(true);
  });

  it("treats planning and procuring as not applicable for Q19 and still flags a saved start date", () => {
    const saved = file({ ...base, q17_status: "planning", q19_start: "", q19_prior: "yes" });
    const result = evaluate(saved);
    expect(priorAssessment(saved.answers)).toBe("not_applicable");
    expect(result.statusConflict).toBe(false);
    expect(result.priorDeployment).toBeNull();
    expect(saved.answers.q19_prior).toBe("yes");
    const status = SECTIONS.find((section) => section.id === "status");
    const shown = visibleFields(status!, saved.answers).map((field) => field.id);
    expect(shown).not.toContain("q19_start");
    expect(shown).not.toContain("q19_prior");
    const report = buildReport(saved);
    const body = report.blocks.map((block) => block.text).join("\n");
    expect(body).toContain(
      "Impact assessment before deployment: Not applicable. Use has not started.",
    );
    expect(body).toContain("Not yet deployed");

    const conflicted = file({
      ...base,
      q17_status: "procuring",
      q19_start: "2025-01-15",
      q19_prior: "unknown",
    });
    const conflict = evaluate(conflicted);
    expect(statusConflict(conflicted.answers)).toBe(true);
    expect(conflict.statusConflict).toBe(true);
    expect(conflict.priorDeployment).toContain("before the stated start date");
    expect(
      visibleFields(status!, conflicted.answers).some((field) => field.id === "q19_start"),
    ).toBe(false);
    expect(conflicted.answers.q19_start).toBe("2025-01-15");
  });

  it("uses Q6 for the processing place unless the agency says no, and keeps an older q15_where", () => {
    const same = file({
      ...base,
      q6_hosting: "agency_network",
      q15_same_place: "yes",
      q15_where: "vendor_cloud",
    });
    expect(processingPlace(same.answers)).toEqual({ id: "agency_network", sameAsRun: true });
    expect(
      buildReport(same)
        .blocks.map((block) => block.text)
        .join("\n"),
    ).toContain("Where processed: Agency network (same place it runs)");

    const different = file({
      ...base,
      q6_hosting: "state_data_center",
      q15_same_place: "no",
      q15_where: "vendor_cloud",
    });
    expect(processingPlace(different.answers).id).toBe("vendor_cloud");
    const data = SECTIONS.find((section) => section.id === "data");
    expect(visibleFields(data!, different.answers).some((field) => field.id === "q15_where")).toBe(
      true,
    );
    expect(visibleFields(data!, same.answers).some((field) => field.id === "q15_where")).toBe(
      false,
    );

    const older = file({ ...base, q6_hosting: "state_data_center", q15_where: "staff_devices" });
    expect(processingPlace(older.answers)).toEqual({ id: "staff_devices", sameAsRun: false });
    expect(displayedSamePlace(older.answers)).toBe("");
    expect(showProcessingPlace(older.answers)).toBe(true);
    expect(visibleFields(data!, older.answers).some((field) => field.id === "q15_where")).toBe(
      true,
    );
    expect(older.answers.q15_where).toBe("staff_devices");
    const matched = file({
      ...base,
      q6_hosting: "state_data_center",
      q15_where: "state_data_center",
    });
    expect(displayedSamePlace(matched.answers)).toBe("yes");
    expect(showProcessingPlace(matched.answers)).toBe(false);
    const fresh = file({ ...base, q6_hosting: "state_data_center" });
    delete fresh.answers.q15_where;
    expect(processingPlace(fresh.answers)).toEqual({ id: "state_data_center", sameAsRun: true });
    expect(displayedSamePlace(fresh.answers)).toBe("yes");
  });

  it("excludes threats that do not fit Q6 and keeps threats whose fit is unclear", () => {
    const scenario = SCENARIOS.find((item) => item.id === "S01");
    expect(scenario).toBeTruthy();
    const answers = buildScenario(scenario!);
    answers.answers.st22__prompt_injection = "none";
    const result = evaluate(answers);
    expect(threatApplies("prompt_injection", answers.answers)).toBe(false);
    expect(threatApplies("poisoned_data", answers.answers)).toBe(false);
    expect(threatApplies("model_theft", answers.answers)).toBe(true);
    expect(threatApplies("output_leakage", answers.answers)).toBe(true);
    expect(threatApplies("unsafe_output_handling", answers.answers)).toBe(true);
    expect(
      result.items.find((item) => item.instanceId === "22__prompt_injection")?.q6Excluded,
    ).toBe(true);
    expect(result.items.find((item) => item.instanceId === "22__prompt_injection")?.status).toBe(
      "Not applicable",
    );
    expect(result.rp.find((item) => item.id === "RP5")?.status).toBe("In place");
    const found = result.rp.find((item) => item.id === "RP5")?.found ?? "";
    expect(found).toContain(
      "excluded because of the Q6 answers, not because the agency selected Does not apply",
    );
    expect(found).not.toContain("There is no protection");
    const risks = SECTIONS.find((section) => section.id === "risks");
    expect(visibleFields(risks!, answers.answers).some((field) => field.id === "st22")).toBe(true);

    const unclear = file({ ...base, q6_capabilities: ["unknown"], q6_method: "unknown" });
    for (const id of [
      "prompt_injection",
      "poisoned_data",
      "model_theft",
      "output_leakage",
      "unsafe_output_handling",
    ]) {
      expect(threatApplies(id, unclear.answers)).toBe(true);
    }
    const empty = file({ ...base, q6_capabilities: [] });
    expect(threatApplies("prompt_injection", empty.answers)).toBe(true);

    const passed = file({
      ...base,
      q6_capabilities: ["ranks"],
      q6_method: "statistical",
      q6_design_facts: ["outputs_not_passed"],
    });
    expect(threatApplies("unsafe_output_handling", passed.answers)).toBe(false);
    const acting = file({
      ...base,
      q6_capabilities: ["ranks", "acts_in_other_systems"],
      q6_method: "statistical",
      q6_design_facts: ["outputs_not_passed"],
    });
    expect(threatApplies("unsafe_output_handling", acting.answers)).toBe(true);

    const generative = file({
      ...base,
      q6_capabilities: ["generates_text", "public_chat", "retrieves_documents"],
      q6_method: "llm",
    });
    expect(threatApplies("prompt_injection", generative.answers)).toBe(true);
    expect(threatApplies("poisoned_data", generative.answers)).toBe(true);

    const publicRank = {
      q6_capabilities: ["ranks"],
      q6_method: "statistical",
      q6_design_facts: ["public_inputs_only"],
      st16a: "allowed",
    };
    expect(
      threatApplies(
        "poisoned_data",
        file({ ...base, ...publicRank, q5_builder: "vendor_product" }).answers,
      ),
    ).toBe(true);
    const stateBuilt = file({ ...base, ...publicRank, q5_builder: "state_built" });
    expect(threatApplies("poisoned_data", stateBuilt.answers)).toBe(false);
    expect(stateBuilt.answers.st16a).toBe("allowed");
    expect(
      evaluate(stateBuilt).items.find((item) => item.instanceId === "22__poisoned_data")
        ?.q6Excluded,
    ).toBe(true);
  });

  it("counts fewer visible questions after the branching rules", () => {
    const s01 = buildScenario(SCENARIOS.find((item) => item.id === "S01")!);
    const s03 = buildScenario(SCENARIOS.find((item) => item.id === "S03")!);
    expect(countVisibleQuestions(s01.answers)).toBe(76);
    expect(countVisibleQuestions(s03.answers)).toBe(69);
  });

  it("flags each published prohibited use without a go or no-go decision", () => {
    for (const item of PROHIBITED) {
      const answers = {
        ...base,
        q7b_prohibited: [item.id],
        q17_status: "live",
        q4_name: "Example Scorer (fictional)",
      };
      const result = evaluate(file(answers));
      expect(result.prohibited, item.id).toBe(true);
      expect(result.prohibitedLabels, item.id).toEqual([item.label]);
      expect(
        result.mitigations.some(
          (mitigation) => mitigation.id === "M-PROHIBITED" && mitigation.timing === "Before use",
        ),
        item.id,
      ).toBe(true);
      expect(readiness(result), item.id).toBe("not_ready");
      expect(summarySentences(result), item.id).toEqual([
        "Status: Not ready.",
        `The agency flagged a prohibited use, ${item.name}, and must stop that use and consult DoIT.`,
      ]);
      const report = buildReport(file(answers));
      const text = report.blocks.map((block) => block.text).join("\n");
      expect(text, item.id).toContain(item.label);
      expect(text, item.id).toContain(prohibitedFlag(result));
      expect(text, item.id).not.toContain("..");
      expect(text, item.id).toContain(FIXED.draftBanner);
      expect(text, item.id).not.toMatch(/\bApproved\b/);
      expect(text, item.id).not.toMatch(/no-go decision/i);
      expect(text, item.id).not.toMatch(/go \/ no-go|go\/no-go/);
      expect(report.checks.find((check) => check.id === "summary")?.ok, item.id).toBe(true);
      expect(report.checks.find((check) => check.id === "approval")?.ok, item.id).toBe(true);
    }
  });

  it("caps mitigations at 3 when nothing is Gap or Not yet", () => {
    const scenario = SCENARIOS.find((item) => item.id === "S01");
    expect(scenario).toBeTruthy();
    const result = evaluate(buildScenario(scenario!));
    expect(result.wellAnswered).toBe(true);
    expect(result.mitigations.length).toBeLessThanOrEqual(3);
    expect(result.mitigations.filter((item) => item.timing === "Ongoing")).toHaveLength(1);
  });

  it("names only mitigations that remain after the cap", () => {
    const scenario = SCENARIOS.find((item) => item.id === "S01");
    expect(scenario).toBeTruthy();
    const answers = buildScenario(scenario!);
    for (const key of ["st11a", "st21a", "st21b", "st23a"]) {
      answers.answers[key] = "planned";
      answers.answers[`${key}__date`] = "2026-12-01";
      delete answers.answers[`${key}__evidence`];
    }
    const result = evaluate(answers);
    expect(result.wellAnswered).toBe(true);
    const keptIds = result.mitigations.map((item) => item.id);
    expect(keptIds).toEqual(expect.arrayContaining(["M-REVIEW", "M-ACCURACY", "M-ONGOING"]));
    expect(keptIds).not.toContain("M-BIAS");
    expect(keptIds).not.toContain("M-OWNER");
    const findings = [...result.criteria, ...result.rp].map((item) => item.found);
    const joined = findings.join("\n");
    for (const mitigation of MITIGATIONS) {
      const named = findings.some(
        (found) =>
          found.includes(`The mitigation ${mitigation.title}`) ||
          found.includes(`${mitigation.title} applies`),
      );
      if (named) expect(keptIds).toContain(mitigation.id);
    }
    expect(joined).toContain(
      "The mitigation Human review of each output before it takes effect applies.",
    );
    expect(joined).toContain("The mitigation Accuracy testing and drift monitoring applies.");
    expect(joined).toContain(
      "Testing whether results differ across groups remains open, and this report does not include a recommended mitigation for it.",
    );
    expect(joined).toContain(
      "Incident and reassessment ownership remains open, and this report does not include a recommended mitigation for it.",
    );
    expect(joined).not.toContain("Bias testing on a Maryland-like population");
    expect(joined).not.toContain("Named incident and reassessment owner");
  });

  it("uses Before use for a live system and Before deployment for planning", () => {
    const live = evaluate(buildScenario(SCENARIOS.find((item) => item.id === "S02")!));
    expect(
      live.mitigations.every((item) => item.timing === "Before use" || item.timing === "Ongoing"),
    ).toBe(true);
    const planning = evaluate(buildScenario(SCENARIOS.find((item) => item.id === "S11")!));
    expect(planning.mitigations.some((item) => item.timing === "Before use")).toBe(false);
  });

  it("marks affected groups met when a group is named and gap when none is named", () => {
    const named = evaluate(
      file({
        ...base,
        q9_groups: ["disabilities"],
        q9_rel__disabilities: "affected_in_general",
        q12_outside: "yes",
      }),
    );
    const c5 = named.criteria.find((item) => item.id === "C5");
    expect(c5?.status).toBe("Met");
    expect(c5?.answerLines.map((line) => line.label)).toContain("People with disabilities");
    expect(
      c5?.answerLines.some((line) => line.statement.includes("affected only in general")),
    ).toBe(true);
    expect(c5?.answerLines.some((line) => line.statement.includes("No answer provided"))).toBe(
      false,
    );
    expect(named.mitigations.some((item) => item.id === "M-ACCESS" || item.id === "M-LANG")).toBe(
      false,
    );
    const unnamed = evaluate(file({ ...base, q9_groups: [], q12_outside: "yes" }));
    expect(unnamed.criteria.find((item) => item.id === "C5")?.status).toBe("Gap");
  });

  it("prints the Agency Lead name, role, and email on both answers", () => {
    const no = buildReport(
      file({
        ...base,
        q2_role: "Program manager",
        q3_is_lead: "no",
        q3_lead_name: "Riley Chen",
        q3_lead_role: "Deputy director",
        q3_email: "riley.chen@example.gov",
        q2_agency: "Example Agency (fictional)",
      }),
    );
    const noText = no.blocks.map((block) => block.text).join("\n");
    expect(noText).toContain("The submitter is not the Agency Lead.");
    expect(noText).toContain("Agency Lead name: Riley Chen");
    expect(noText).toContain("Agency Lead role: Deputy director");
    expect(noText).toContain("Agency Lead email: riley.chen@example.gov");
    expect(noText).toContain("Role: Program manager");
    const noLead = no.blocks.find((block) => block.signId === "lead");
    expect(noLead?.fields?.find((field) => field.name === "lead_name")?.value).toBe("Riley Chen");
    expect(noLead?.fields?.find((field) => field.name === "lead_title")?.value).toBe(
      "Deputy director",
    );
    expect(noLead?.fields?.find((field) => field.name === "lead_email")?.value).toBe(
      "riley.chen@example.gov",
    );
    expect(no.checks.find((check) => check.id === "email")?.ok).toBe(true);
    expect(no.checks.find((check) => check.id === "email")?.detail).toBe(
      "Agency Lead email is in the report.",
    );
    expect(no.checks.find((check) => check.id === "b7")?.ok).toBe(true);
    expect(noText).toContain(
      "Agency draft — not approval. Send DoIT the signed Executive Summary.",
    );

    const yes = buildReport(
      file({
        ...base,
        q2_role: "Program manager",
        q3_is_lead: "yes",
        q3_lead_name: "Jordan Hale",
        q3_lead_role: "Deputy director",
        q3_email: "jordan.hale@example.gov",
      }),
    );
    const yesText = yes.blocks.map((block) => block.text).join("\n");
    expect(yesText).toContain("The submitter is the Agency Lead.");
    expect(yesText).toContain("Agency Lead name: Jordan Hale");
    expect(yesText).toContain("Agency Lead role: Deputy director");
    expect(yesText).toContain("Agency Lead email: jordan.hale@example.gov");
    const yesLead = yes.blocks.find((block) => block.signId === "lead");
    expect(yesLead?.fields?.find((field) => field.name === "lead_email")?.value).toBe(
      "jordan.hale@example.gov",
    );

    const legacy = buildReport(
      file({
        ...base,
        q3_is_lead: "yes",
      }),
    );
    legacy.blocks
      .find((block) => block.signId === "lead")
      ?.fields?.forEach((field) => {
        if (field.name === "lead_name") expect(field.value).toBe("");
      });
    const fromSignoff = {
      ...file({ ...base, q3_is_lead: "yes" }),
      signoff: {
        mitigations: [],
        lead_name: "Alex Example",
        lead_title: "Program director",
        lead_date: "",
      },
    };
    const signed = buildReport(fromSignoff);
    const signedLead = signed.blocks.find((block) => block.signId === "lead");
    expect(signedLead?.fields?.find((field) => field.name === "lead_name")?.value).toBe(
      "Alex Example",
    );
    expect(signedLead?.fields?.find((field) => field.name === "lead_title")?.value).toBe(
      "Program director",
    );

    const cleared = buildReport({
      ...file({
        ...base,
        q3_is_lead: "yes",
        q3_lead_name: "",
        q3_lead_role: "",
      }),
      signoff: {
        mitigations: [],
        lead_name: "Alex Example",
        lead_title: "Program director",
        lead_date: "",
      },
    });
    const clearedLead = cleared.blocks.find((block) => block.signId === "lead");
    expect(clearedLead?.fields?.find((field) => field.name === "lead_name")?.value).toBe("");
    expect(clearedLead?.fields?.find((field) => field.name === "lead_title")?.value).toBe("");
  });
});

describe("non-catalog Q13 values", () => {
  const evidence =
    "Control file CF-14 records the procedure and the last test date for this safeguard.";
  const planted = {
    ...base,
    q7b_prohibited: ["none"],
    q8_areas: ["none"],
    q10_role: "info_only",
    q13_level: "not-a-level",
    st15a: "everywhere",
    st15a__evidence: evidence,
    st15b: "controls",
    st15b__evidence: evidence,
    st15d: "on_schedule",
    st16a: "banned",
    st16a__evidence: evidence,
  };

  it("treats a dummy data-level token as unanswered, shows encryption, and keeps C10 at Gap", () => {
    expect(dataLevel(planted)).toBe("unknown");
    expect(showStatement("15a", planted)).toBe(true);
    const result = evaluate(file(planted));
    expect(result.criteria.find((item) => item.id === "C10")?.status).toBe("Gap");
    expect(result.items.some((item) => item.statementId === "15a")).toBe(true);
    expect(q13Lines(planted)[0]?.statement).toBe("Unknown.");
    expect(appendixAnswer(planted, 13)).not.toContain("not-a-level");
  });

  it("drops the dummy token on load so Q13 is blank again", () => {
    const loaded = normalizeFile({
      schema_version: SCHEMA_VERSION,
      answers: {
        ...planted,
        q8_areas: ["none", "bogus"],
        q12_outside: "n/a",
        q25_confirm: ["confirm"],
      },
    });
    expect(loaded.answers.q13_level).toBeUndefined();
    expect(loaded.answers.q12_outside).toBeUndefined();
    expect(loaded.answers.q8_areas).toEqual(["none"]);
    expect(loaded.answers.q25_confirm).toEqual(["confirm"]);
    const intake = SECTIONS.find((section) => section.id === "intake");
    expect(intake).toBeDefined();
    expect(missing(intake!, loaded.answers)).toContain("Highest data level");
    expect(evaluate(loaded).criteria.find((item) => item.id === "C10")?.status).toBe("Gap");
  });
});

describe("oversight and vendor sentences", () => {
  const evidence =
    "Control file CF-14 records the procedure and the last test date for this safeguard.";
  const answers: AnswerFile["answers"] = {
    q4_name: "Queue Helper",
    q5_builder: "vendor_product",
    q6_capabilities: ["classifies_scores"],
    q7b_prohibited: ["none"],
    q8_areas: ["none"],
    q8_target: "neither",
    q10_role: "recommends",
    q9_groups: ["general_public"],
    q12_outside: "yes",
    q13_level: "L3",
    q14_overlays: ["none"],
    q25_confirm: ["confirm"],
    st11a: "every_written",
    st11a__evidence: evidence,
    st11b: "both",
    st11b__evidence: evidence,
    st11c: "every",
    st11c__evidence: evidence,
    st12a: "at_decision",
    st12a__evidence: evidence,
    st12b: "set_path",
    st12b__evidence: evidence,
    st12c: "reviewed",
    st12c__evidence: evidence,
    st15a: "everywhere",
    st15a__evidence: evidence,
    st15b: "controls",
    st15b__evidence: evidence,
    st16a: "banned",
    st16a__evidence: evidence,
    st16b__responsibilities: "signed",
    st16b__model_change_notice: "signed",
    st16b__incident_notice: "signed",
    st21a: "recorded",
    st21a__evidence: evidence,
    st21b: "audited",
    st21b__evidence: evidence,
    st21c: "threshold",
    st21c__evidence: evidence,
  };

  it("scores oversight, drift, and contract terms, and treats a state-built system as not applicable", () => {
    const high = evaluate(file(answers));
    expect(high.prohibited).toBe(false);
    expect(high.criteria.find((item) => item.id === "C9")?.found).toContain(
      "overrides are recorded",
    );
    expect(high.criteria.find((item) => item.id === "C11")?.found).toContain(
      "tracked against a threshold",
    );
    expect(high.rp.find((item) => item.id === "RP2")?.status).toBe("In place");
    expect(high.rp.find((item) => item.id === "RP2")?.found).not.toContain("built by the State");

    const stateBuilt = evaluate(file({ ...answers, q5_builder: "state_built" }));
    const rp2 = stateBuilt.rp.find((item) => item.id === "RP2");
    expect(rp2?.status).toBe("Not applicable");
    expect(rp2?.found).toContain("built by the State with no outside model or vendor");
  });
});

describe("scenario validation", () => {
  it("runs S01 through S24 and records match or divergence", () => {
    const rows = SCENARIOS.map((scenario) => compareScenario(scenario));
    expect(rows).toHaveLength(24);
    expect(rows.map((row) => row.id)).toEqual(SCENARIOS.map((scenario) => scenario.id));
    const failed = rows.filter((row) => !row.match);
    expect(failed, failed.map((row) => `${row.id}: ${row.lines.join(" | ")}`).join("\n")).toEqual(
      [],
    );
  });
});
