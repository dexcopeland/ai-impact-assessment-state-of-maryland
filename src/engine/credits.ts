import { ASSURANCES, labelOf } from "../content/catalog";
import type { CertCreditSnapshot } from "../content/types";
import type { Answers } from "./answers";
import { has, many, text } from "./answers";
import type { ResolvedItem } from "./model";
import { vendorProduct } from "./visibility";

/** Certificates that can credit overlapping controls. `none` and `unknown` never credit. */
export const CREDITED_CERT_IDS = [
  "soc2",
  "fedramp",
  "stateramp",
  "iso27001",
  "iso42001",
  "aiuc1",
] as const;

export type CreditedCertId = (typeof CREDITED_CERT_IDS)[number];

/**
 * MD-AIRF controls each certificate can credit.
 * The question and mitigation maps below name these same control IDs.
 */
export const CERT_CONTROLS: Record<CreditedCertId, readonly string[]> = {
  soc2: ["AIRF-DAT-04", "AIRF-INC-05", "AIRF-SDL-01", "AIRF-SDL-04"],
  fedramp: ["AIRF-DAT-04", "AIRF-IMP-08", "AIRF-INC-05", "AIRF-SDL-01", "AIRF-SDL-04"],
  stateramp: ["AIRF-DAT-04", "AIRF-IMP-08", "AIRF-INC-05", "AIRF-SDL-01", "AIRF-SDL-04"],
  iso27001: ["AIRF-DAT-04", "AIRF-INC-05", "AIRF-SDL-01", "AIRF-SDL-04"],
  iso42001: [
    "AIRF-GOV-06",
    "AIRF-HUM-05",
    "AIRF-IMP-03",
    "AIRF-INC-04",
    "AIRF-MDL-07",
    "AIRF-TEV-02",
    "AIRF-TEV-04",
  ],
  aiuc1: ["AIRF-GOV-06", "AIRF-HUM-05", "AIRF-IMP-03", "AIRF-INC-04", "AIRF-TEV-04"],
};

/** The one control that credits a question. Never-waive questions are not listed. */
export const QUESTION_CONTROL: Record<string, string> = {
  st11d: "AIRF-GOV-06",
  st15a: "AIRF-DAT-04",
  st15b: "AIRF-DAT-04",
  st15c: "AIRF-IMP-08",
  st15d: "AIRF-DAT-04",
  st20a: "AIRF-IMP-03",
  st21c: "AIRF-TEV-04",
  st21d: "AIRF-INC-05",
  st21e: "AIRF-MDL-07",
  st22: "AIRF-SDL-01",
  st22f: "AIRF-SDL-04",
  st24a: "AIRF-INC-04",
};

/**
 * Soften a mitigation when every control in one group is covered.
 * The mitigation action stays the MD-AIRF statement.
 */
export const MITIGATION_CREDIT: Record<string, readonly (readonly string[])[]> = {
  "M-ENCRYPT": [["AIRF-DAT-04"]],
  "M-SEC": [["AIRF-SDL-01", "AIRF-SDL-04"]],
  "M-LOG": [["AIRF-INC-05"], ["AIRF-TEV-04", "AIRF-MDL-07"]],
  "M-PRIVACY": [["AIRF-IMP-08", "AIRF-DAT-04"]],
  "M-TRAIN": [["AIRF-GOV-06", "AIRF-HUM-05"]],
  "M-IMPACT": [["AIRF-IMP-03"]],
  "M-ACCURACY": [["AIRF-TEV-02"], ["AIRF-TEV-04"]],
};

/**
 * Asked even when a certificate covers nearby controls.
 * Human review, data level, prohibited use, training on State data, retrieval limits,
 * accuracy for this workflow, deployment approval, and the re-check acknowledgement.
 */
export const NEVER_WAIVE_FIELDS = new Set([
  "q7b_prohibited",
  "q8_areas",
  "q8_target",
  "q10_role",
  "q11_reviewer",
  "st11a",
  "q13_level",
  "q14_data_types",
  "q14_overlays",
  "st14c",
  "st16a",
  "st21a",
  "st24a",
  "q17_status",
  "q19_prior",
  "q19_start",
]);

export const CERT_ATTEST_ID = "attest";

export const CERT_RESULTS_SENTENCE =
  "The agency holds the certification results and will provide them to DoIT on request.";

const CERT_ID_SET = new Set<string>(CREDITED_CERT_IDS);

function controlsFor(certs: readonly CreditedCertId[]): Set<string> {
  const covered = new Set<string>();
  for (const cert of certs) {
    for (const id of CERT_CONTROLS[cert]) covered.add(id);
  }
  return covered;
}

function controlCovers(covered: Set<string>, controlId: string): boolean {
  return covered.has(controlId);
}

export function questionsForControls(covered: ReadonlySet<string>): string[] {
  return Object.entries(QUESTION_CONTROL)
    .filter(([fieldId, controlId]) => covered.has(controlId) && !NEVER_WAIVE_FIELDS.has(fieldId))
    .map(([fieldId]) => fieldId)
    .sort();
}

export function mitigationsForControls(covered: ReadonlySet<string>): string[] {
  return Object.entries(MITIGATION_CREDIT)
    .filter(([, groups]) => groups.some((group) => group.every((id) => covered.has(id))))
    .map(([id]) => id)
    .sort();
}

export function selectedCertIds(answers: Answers): CreditedCertId[] {
  if (!vendorProduct(answers)) return [];
  return many(answers, "q16_assurances").filter((id): id is CreditedCertId => CERT_ID_SET.has(id));
}

export function assuranceSelected(answers: Answers): boolean {
  return selectedCertIds(answers).length > 0;
}

/** Values from the old yes/no/unknown scope question. They are not a written statement. */
const LEGACY_SCOPE_VALUES = new Set(["yes", "no", "unknown"]);

export function scopeStatement(answers: Answers): string {
  const value = text(answers, "q16_cert_scope").trim();
  if (LEGACY_SCOPE_VALUES.has(value.toLowerCase())) return "";
  return value;
}

/** Drop a saved radio answer so the agency must write a new in-scope statement. */
export function dropLegacyScopeAnswer(answers: Answers): void {
  if (text(answers, "q16_cert_scope").trim() && scopeStatement(answers) === "") {
    delete answers.q16_cert_scope;
  }
}

export function certAttested(answers: Answers): boolean {
  return has(answers, "q16_cert_attest", CERT_ATTEST_ID);
}

/** Credit applies only for a vendor product, a named certificate, an in-scope statement, and the attestation. */
export function certCreditActive(answers: Answers): boolean {
  return (
    vendorProduct(answers) &&
    selectedCertIds(answers).length > 0 &&
    scopeStatement(answers).length > 0 &&
    certAttested(answers)
  );
}

export function shortenedFieldIds(answers: Answers): string[] {
  if (!certCreditActive(answers)) return [];
  return questionsForControls(controlsFor(selectedCertIds(answers)));
}

export function certsCoveringField(fieldId: string, answers: Answers): CreditedCertId[] {
  if (!certCreditActive(answers) || NEVER_WAIVE_FIELDS.has(fieldId)) return [];
  const controlId = QUESTION_CONTROL[fieldId];
  if (!controlId) return [];
  return selectedCertIds(answers).filter((cert) => controlCovers(controlsFor([cert]), controlId));
}

function statementFieldId(statementId: string): string {
  return `st${statementId}`;
}

export function certCreditSnapshot(answers: Answers): CertCreditSnapshot {
  const certs = selectedCertIds(answers);
  const active = certCreditActive(answers);
  const covered = active ? controlsFor(certs) : new Set<string>();
  const asked = certs.length > 0;
  const statement = asked ? scopeStatement(answers) : "";
  return {
    active,
    certs,
    product_in_scope: statement.length > 0,
    attested: asked && certAttested(answers),
    shortened: active ? questionsForControls(covered) : [],
    softened_mitigations: active ? mitigationsForControls(covered) : [],
    scope_statement: statement,
  };
}

export function certCreditLabels(certs: readonly string[]): string {
  const labels = certs.map((id) => labelOf(ASSURANCES, id));
  if (labels.length === 0) return "the named certificate";
  if (labels.length === 1) return labels[0] ?? "the named certificate";
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, and ${labels[labels.length - 1]}`;
}

export function creditedStatus(certs: readonly string[]): string {
  return `Credited (${certCreditLabels(certs)})`;
}

/** One step softer. A certificate does not mark the control met. The action text is unchanged. */
export function applyCertCredit(item: ResolvedItem, answers: Answers): ResolvedItem {
  const certs = certsCoveringField(statementFieldId(item.statementId), answers);
  if (certs.length === 0 || item.notApplicable || item.q6Excluded) return item;
  const next: ResolvedItem = { ...item, credited: true, creditCerts: [...certs] };
  if (next.status === "Gap") next.status = "Partial";
  else if (next.status === "Not yet") next.status = "Partly in place";
  if (next.status === "Met" || next.status === "In place") next.mitigation = null;
  else {
    next.needsFollowup = false;
    next.unanswered = false;
  }
  return next;
}

export function mitigationCreditCerts(
  mitigationId: string,
  triggers: ResolvedItem[],
  answers: Answers,
): CreditedCertId[] {
  if (!certCreditActive(answers)) return [];
  if (!triggers.some((item) => item.credited)) return [];
  const groups = MITIGATION_CREDIT[mitigationId];
  if (!groups) return [];
  return selectedCertIds(answers).filter((cert) => {
    const covered = controlsFor([cert]);
    return groups.some((group) => group.every((id) => covered.has(id)));
  });
}
