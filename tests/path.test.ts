import { describe, expect, it } from "vitest";
import { ASSURANCES } from "../src/content/catalog";
import { SECTIONS, activeSections, visibleFieldIds } from "../src/content/form";
import { PROHIBITED, PROPOSED_RULES } from "../src/content/rules";
import { FORM_VERSION, RULES_VERSION, SCHEMA_VERSION, type AnswerFile } from "../src/content/types";
import {
  CERT_ATTEST_ID,
  CERT_CONTROLS,
  CERT_RESULTS_SENTENCE,
  CREDITED_CERT_IDS,
  QUESTION_CONTROL,
} from "../src/engine/credits";
import { evaluate } from "../src/engine/evaluate";
import { deriveAssessmentPath } from "../src/engine/path";
import { appendixAnswer, buildReport } from "../src/engine/report";
import { buildExample } from "../src/examples/build";
import { EXAMPLES } from "../src/examples/catalog";
import { missing } from "../src/ui/app";
import { toggleCheck } from "../src/ui/form-model";

function file(answers: AnswerFile["answers"]): AnswerFile {
  return {
    schema_version: SCHEMA_VERSION,
    form_version: FORM_VERSION,
    rules_version: RULES_VERSION,
    answers,
  };
}

const gate = {
  q6_capabilities: ["predicts"],
  q7b_prohibited: ["none"],
  q8_areas: ["regulatory_inspection"],
  q8_target: "neither",
  q10_role: "info_only",
};

const scope =
  "HoldForecast, the vendor product named in this assessment, is within the scope of the named certifications.";

describe("high-risk path", () => {
  it("treats every assessment as high-risk unless a prohibited use is selected", () => {
    expect(deriveAssessmentPath({}).path).toBe("high");
    expect(deriveAssessmentPath(gate).path).toBe("high");
    expect(deriveAssessmentPath({ ...gate, q8_areas: ["none"] }).path).toBe("high");
    expect(deriveAssessmentPath({ ...gate, q8_areas: ["safety"] }).path).toBe("high");
    expect(deriveAssessmentPath({ ...gate, q10_role: "unknown" }).path).toBe("high");
    expect(deriveAssessmentPath({ ...gate, q13_level: "L4" }).path).toBe("high");
    expect(deriveAssessmentPath({ ...gate, q7b_prohibited: ["unknown"] }).path).toBe("high");
    expect(deriveAssessmentPath({ ...gate, q7b_prohibited: ["social_scoring"] }).path).toBe(
      "prohibited",
    );
    expect(deriveAssessmentPath(gate).reasons.join(" ")).toContain(
      "department classified it before this assessment",
    );
  });

  it("opens the full question set before the path facts are answered", () => {
    const shown = visibleFieldIds({ q5_builder: "state_built" });
    for (const id of ["q1_intake", "q17_status", "st11b", "st22", "q6_method", "st24a"]) {
      expect(shown, id).toContain(id);
    }
    expect(shown).not.toContain("q16_assurances");
    expect(shown).not.toContain("q16_cert_scope");
    expect(shown).not.toContain("q16_cert_attest");
    expect(
      activeSections({ q5_builder: "state_built" }).map((section) => section.id),
    ).not.toContain("vendor-certs");
    expect(activeSections({}).map((section) => section.id)).toContain("status");
    expect(
      SECTIONS.flatMap((section) => section.fields).some((field) => field.id.includes("attach")),
    ).toBe(false);
  });

  it("routes each published prohibited use to Prohibited and keeps None and Unknown off that path", () => {
    expect(PROHIBITED.map((item) => item.id)).toEqual([
      "covert_or_realtime_biometric_id_no_consent",
      "emotion_analysis",
      "fully_automated_unacceptable_risk",
      "social_scoring",
      "cognitive_behavioral_manipulation",
    ]);
    expect(PROPOSED_RULES.map((item) => item.id)).not.toContain("biometric-combo");
    const field = SECTIONS.flatMap((section) => section.fields).find(
      (item) => item.id === "q7b_prohibited",
    );
    expect(field?.options?.map((option) => option.id)).toEqual([
      ...PROHIBITED.map((item) => item.id),
      "none",
      "unknown",
    ]);
    expect(field?.help).toContain(
      "https://doit.maryland.gov/policies/ai/Pages/maryland-responsible-ai-policy.aspx",
    );

    for (const item of PROHIBITED) {
      const answers = { ...gate, q7b_prohibited: [item.id] };
      const result = evaluate(file(answers));
      expect(result.path, item.id).toBe("prohibited");
      expect(result.prohibited, item.id).toBe(true);
      expect(result.mitigations.some((mitigation) => mitigation.id === "M-PROHIBITED")).toBe(true);
    }

    const none = evaluate(file({ ...gate, q7b_prohibited: ["none"] }));
    expect(none.path).toBe("high");
    expect(none.prohibited).toBe(false);
    const unknown = evaluate(file({ ...gate, q7b_prohibited: ["unknown"] }));
    expect(unknown.path).toBe("high");
    expect(unknown.prohibited).toBe(false);
  });

  it("does not treat biometric identification as a prohibited use", () => {
    const answers = {
      ...gate,
      q6_capabilities: ["biometric_id"],
      q8_areas: ["identifying_people"],
      q7b_prohibited: ["none"],
    };
    expect(deriveAssessmentPath(answers).path).toBe("high");
    expect(evaluate(file(answers)).prohibited).toBe(false);
  });

  it("keeps None and Unknown exclusive of a published purpose", () => {
    expect(
      toggleCheck({ q7b_prohibited: ["none"] }, "q7b_prohibited", "social_scoring", true),
    ).toEqual(["social_scoring"]);
    expect(
      toggleCheck({ q7b_prohibited: ["emotion_analysis"] }, "q7b_prohibited", "unknown", true),
    ).toEqual(["unknown"]);
  });

  it("asks whether people are told AI is involved only when people outside the agency are affected", () => {
    expect(visibleFieldIds({ ...gate, q12_outside: "yes" })).toContain("st12a");
    expect(visibleFieldIds({ ...gate, q12_outside: "yes" })).toContain("st12b");
    expect(visibleFieldIds({ ...gate, q12_outside: "no" })).not.toContain("st12a");
    expect(visibleFieldIds({ ...gate, q12_outside: "no" })).not.toContain("st12b");
    expect(visibleFieldIds(gate)).not.toContain("st12d");
    expect(visibleFieldIds(gate)).not.toContain("st12e");
    expect(visibleFieldIds(gate)).not.toContain("st12f");
  });
});

describe("vendor certification credit", () => {
  const vendor = {
    ...gate,
    q5_builder: "vendor_product",
    q13_level: "L2",
    q6_capabilities: ["predicts", "retrieves_documents"],
    q12_outside: "yes",
  };

  it("keys credit to MD-AIRF control IDs", () => {
    expect(ASSURANCES.map((item) => item.id)).toEqual([...CREDITED_CERT_IDS, "none", "unknown"]);
    expect(QUESTION_CONTROL.st15a).toBe("AIRF-DAT-04");
    expect(CERT_CONTROLS.soc2).toContain("AIRF-DAT-04");
    expect(CERT_CONTROLS.iso42001).toContain("AIRF-GOV-06");
    expect(CERT_CONTROLS.soc2).not.toContain("AIRF-IMP-08");
    expect(CERT_CONTROLS.fedramp).toContain("AIRF-IMP-08");
  });

  it("gives credit when the product is in scope and the attestation is checked", () => {
    const answers = {
      ...vendor,
      q16_assurances: ["soc2", "iso27001"],
      q16_cert_scope: scope,
      q16_cert_attest: [CERT_ATTEST_ID],
      st15a: "none",
      st11a: "none",
    };
    const shown = visibleFieldIds(answers);
    expect(shown).not.toContain("st15a");
    expect(shown).not.toContain("st22");
    expect(shown).toContain("st11a");
    expect(shown).toContain("st16a");
    expect(shown).toContain("q16_credit_note");
    for (const id of ["st11a", "q7b_prohibited", "q13_level", "st21a"]) {
      expect(shown, id).toContain(id);
    }
    const result = evaluate(file(answers));
    const encrypt = result.items.find((item) => item.statementId === "15a");
    const review = result.items.find((item) => item.statementId === "11a");
    expect(encrypt?.credited).toBe(true);
    expect(encrypt?.status).toBe("Partial");
    expect(encrypt?.creditCerts).toEqual(expect.arrayContaining(["soc2", "iso27001"]));
    expect(review?.credited).toBeUndefined();
    expect(review?.status).toBe("Gap");
    const mitigation = result.mitigations.find((item) => item.id === "M-ENCRYPT");
    expect(mitigation?.softened).toBe(true);
    expect(mitigation?.action).toContain("Use encryption");
    expect(mitigation?.action).not.toMatch(/ISO\/IEC|SOC 2/);
    expect(mitigation?.remaining).not.toMatch(/ISO\/IEC|SOC 2/);
    expect(result.certCredits.active).toBe(true);
    expect(result.path).toBe("high");
    const evidence = buildReport(file(answers))
      .documents.find((item) => item.key === "evidence")
      ?.blocks.map((block) => block.text)
      .join("\n");
    expect(evidence).toContain("Credited (SOC 2 and ISO/IEC 27001).");
    expect(evidence).toContain(CERT_RESULTS_SENTENCE);
    expect(evidence).not.toMatch(/attachment/i);
  });

  it("does not treat a saved yes, no, or unknown as the in-scope statement", () => {
    for (const legacy of ["yes", "no", "unknown"]) {
      const answers = {
        ...vendor,
        q16_assurances: ["soc2"],
        q16_cert_scope: legacy,
        q16_cert_attest: [CERT_ATTEST_ID],
        st15a: "none",
      };
      const result = evaluate(file(answers));
      expect(result.certCredits.active, legacy).toBe(false);
      expect(result.certCredits.scope_statement, legacy).toBe("");
      expect(result.items.find((item) => item.statementId === "15a")?.credited).toBeUndefined();
      expect(visibleFieldIds(answers)).toContain("st15a");
    }
  });

  it("gives no credit when the attestation is missing", () => {
    const named = {
      ...vendor,
      q16_assurances: ["soc2"],
      q16_cert_scope: scope,
    };
    expect(visibleFieldIds(named)).toContain("st15a");
    expect(visibleFieldIds(named)).toContain("q16_cert_attest");
    expect(visibleFieldIds(named)).not.toContain("q16_credit_note");
    const result = evaluate(file({ ...named, st15a: "none" }));
    expect(result.items.find((item) => item.statementId === "15a")?.credited).toBeUndefined();
    expect(result.items.find((item) => item.statementId === "15a")?.status).toBe("Gap");
    expect(result.certCredits.active).toBe(false);
    expect(result.certCredits.attested).toBe(false);
  });

  it("hides the certification section and grants no credit for a state-built system", () => {
    const stateBuilt = {
      ...vendor,
      q5_builder: "state_built",
      q16_assurances: ["soc2", "iso27001"],
      q16_cert_scope: scope,
      q16_cert_attest: [CERT_ATTEST_ID],
      st15a: "none",
    };
    const shown = visibleFieldIds(stateBuilt);
    expect(shown).not.toContain("q16_assurances");
    expect(shown).not.toContain("q16_cert_scope");
    expect(shown).not.toContain("q16_cert_attest");
    expect(shown).toContain("st15a");
    expect(shown).not.toContain("q16_note");
    expect(activeSections(stateBuilt).map((section) => section.id)).not.toContain("vendor-certs");
    expect(activeSections(stateBuilt).map((section) => section.id)).not.toContain("vendor-terms");
    const result = evaluate(file(stateBuilt));
    expect(result.certCredits.active).toBe(false);
    expect(result.certCredits.certs).toEqual([]);
    expect(result.certCredits.attested).toBe(false);
    expect(result.certCredits.scope_statement).toBe("");
    expect(result.items.find((item) => item.statementId === "15a")?.credited).toBeUndefined();
    expect(result.items.find((item) => item.statementId === "15a")?.status).toBe("Gap");
    const record = appendixAnswer(stateBuilt, 16);
    expect(record).toContain("Not applicable");
    expect(record).not.toContain(CERT_RESULTS_SENTENCE);
    expect(record).not.toContain("within the scope");
  });
});

describe("path examples", () => {
  it("loads a High, Prohibited, and attested certification draft with no blank required answers", () => {
    const expected = {
      "path-high-benefits": "high",
      "path-prohibited-score": "prohibited",
      "path-cert-vendor": "high",
    } as const;
    for (const [id, path] of Object.entries(expected)) {
      const spec = EXAMPLES.find((item) => item.id === id);
      expect(spec, id).toBeTruthy();
      const draft = buildExample(spec!);
      expect(draft.assessment_path).toBe(path);
      expect(evaluate(draft).path).toBe(path);
      expect(SECTIONS.flatMap((section) => missing(section, draft.answers))).toEqual([]);
    }
    const credited = buildExample(EXAMPLES.find((item) => item.id === "path-cert-vendor")!);
    expect(credited.cert_credits?.active).toBe(true);
    expect(credited.cert_credits?.attested).toBe(true);
    expect(visibleFieldIds(credited.answers)).not.toContain("st15a");
    expect(visibleFieldIds(credited.answers)).toContain("st16a");
    expect(visibleFieldIds(credited.answers)).toContain("st11a");
    const state = buildExample(EXAMPLES.find((item) => item.id === "path-high-benefits")!);
    expect(visibleFieldIds(state.answers)).not.toContain("q16_assurances");
  });
});
