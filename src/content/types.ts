export const SCHEMA_VERSION = "1.0.0";
export const FORM_VERSION = "v2-structured-1.0.0";
export const RULES_VERSION = "1.5.0";

export type CriterionStatus = "Met" | "Partial" | "Gap";
export type RpStatus = "In place" | "Partly in place" | "Not yet" | "Not applicable";
export type ItemStatus = CriterionStatus | RpStatus;
export type Track = "C" | "RP";
export type TimingProfile = "TN" | "TW" | "TC" | "TO";
export type Timing = "Before purchase" | "Before use" | "Before deployment" | "Ongoing";

export interface ChoiceDef {
  value: string;
  text: string;
  status: ItemStatus;
  mitigation: string | null;
  setsGate?: "G4";
  asks?: "evidence" | "target_date";
  /** Proposed: required for criterion items, optional for recommended-practice items. */
  evidenceRequired?: boolean;
}

export interface StatementDef {
  id: string;
  legacyQ: number;
  title: string;
  feeds: string[];
  timing: TimingProfile;
  track: Track;
  /** Statement wording is a proposal for DoIT review. */
  proposed: true;
  unknownStatus: ItemStatus;
  /** Null means an unknown answer raises a follow-up and does not add this mitigation. */
  unknownMitigation: string | null;
  choices: ChoiceDef[];
}

export interface MitigationDef {
  id: string;
  title: string;
  action: string;
  owner: string;
  /** MD-AIRF control IDs. The action text is those controls' statements. */
  sources: string[];
  remaining: string;
  /** True when this mitigation exists only because of recommended-practice items. */
  rpOnly: boolean;
  timing: TimingProfile;
  /** Kept even when the cap of 3 applies, in this priority band (lower runs first). */
  capBand: number;
}

export type AnswerValue = string | string[];

/** High-risk, or Prohibited when a listed use is selected. There is no general path. */
export type AssessmentPath = "high" | "prohibited";

/** Saved on the draft so a later report can name the certificate used as evidence. */
export interface CertCreditSnapshot {
  active: boolean;
  certs: string[];
  /** True when the written in-scope statement is present. */
  product_in_scope: boolean;
  /** True when the agency attested that results will be provided to DoIT on request. */
  attested: boolean;
  shortened: string[];
  softened_mitigations: string[];
  scope_statement: string;
}

/**
 * One mitigation acknowledgment saved on an older draft.
 * The report no longer asks for these. A saved date can still fill a follow-up due date.
 */
export interface MitigationAck {
  id: string;
  choice: "" | "yes" | "no";
  /** Calendar date, yyyy-mm-dd. Empty when the lead has not picked one. */
  date: string;
  comment: string;
}

/** Dates, comments, and any Agency Lead name typed on the draft. The signature is never stored. */
export interface ReportSignoff {
  mitigations: MitigationAck[];
  lead_name: string;
  lead_title: string;
  /** Calendar date, yyyy-mm-dd. */
  lead_date: string;
}

export interface AnswerFile {
  schema_version: string;
  form_version: string;
  rules_version: string;
  saved_at?: string;
  example?: boolean;
  example_label?: string;
  answers: Record<string, AnswerValue>;
  signoff?: ReportSignoff;
  assessment_path?: AssessmentPath;
  assessment_path_reasons?: string[];
  cert_credits?: CertCreditSnapshot;
}
