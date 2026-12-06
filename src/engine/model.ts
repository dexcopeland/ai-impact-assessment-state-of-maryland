import type { CertCreditSnapshot, ItemStatus, Timing, Track } from "../content/types";

export interface ResolvedItem {
  instanceId: string;
  statementId: string;
  legacyQ: number;
  title: string;
  context: string;
  choiceValue: string;
  choiceText: string;
  status: ItemStatus;
  mitigation: string | null;
  evidenceFailed: boolean;
  needsFollowup: boolean;
  unanswered: boolean;
  notApplicable: boolean;
  evidence: string;
  targetDate: string;
  feeds: string[];
  track: Track;
  /** Hidden because the Q6 answers do not fit this threat. The saved statement is ignored. */
  q6Excluded?: boolean;
  /** An evidenced certificate covers this control. The status is one step softer and is not marked met. */
  credited?: boolean;
  creditCerts?: string[];
}

export interface GateHit {
  id: string;
  because: string;
}

export interface CrossCheck {
  id: string;
  message: string;
}

export interface LiveMitigation {
  id: string;
  title: string;
  action: string;
  owner: string;
  sources: string[];
  timing: Timing;
  rpOnly: boolean;
  covers: string[];
  quotes: { q: number; text: string }[];
  /** An evidenced certificate covers this safeguard. The action text stays the MD-AIRF statement. */
  creditCerts?: string[];
}

export interface Followup {
  q: number;
  text: string;
  mitigationId: string | null;
}

export interface AnswerLine {
  label: string;
  statement: string;
  evidence: string;
  targetDate: string;
  /** Certificate ids when this line is credited. Empty means it is not credited. */
  creditCerts?: string[];
}

export interface CriterionResult {
  id: string;
  name: string;
  status: string;
  found: string;
  /** Plain join of the answer lines, kept for checks. The report renders answerLines instead. */
  quote: string;
  qRefs: string;
  answerLines: AnswerLine[];
}

export interface Evaluation {
  responseId: string;
  prohibited: boolean;
  prohibitedLabels: string[];
  /** Short names of the selected prohibited uses, for the red-flag finding. */
  prohibitedNames: string[];
  area: { rights: boolean; safety: boolean; label: string };
  speech: boolean;
  gates: GateHit[];
  dataLevel: string;
  dataLevelLabel: string;
  suggestedLevel: string | null;
  overlays: string[];
  privacyTrack: boolean;
  criteria: CriterionResult[];
  rp: CriterionResult[];
  deadlineDate: string | null;
  deadlineLine: string;
  summaryDeadline: string;
  priorDeployment: string | null;
  /** The answers do not say whether an assessment was done before deployment. A stated No is not open. */
  priorUnanswered: boolean;
  /** A statement or form question is Unknown or blank. Thin evidence and missing dates do not count. */
  unansweredQuestions: boolean;
  crossChecks: CrossCheck[];
  items: ResolvedItem[];
  mitigations: LiveMitigation[];
  followups: Followup[];
  wellAnswered: boolean;
  capApplied: boolean;
  attestation: boolean;
  statusConflict: boolean;
  certCredits: CertCreditSnapshot;
}
