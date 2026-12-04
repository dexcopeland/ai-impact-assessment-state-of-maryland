import type { StatementDef } from "../content/types";
import type { Answers } from "./answers";
import { has } from "./answers";
import type { ResolvedItem } from "./model";

/**
 * Required acknowledgement that replaced the Q24 re-check radio scale.
 * Checked means the re-check practice is in place. Unchecked stays Not yet and
 * keeps the M-CHANGE mitigation. Old radio values are not an acknowledgement.
 */
export class RecheckAcknowledgement {
  static readonly optionId = "ack";
  static readonly fieldId = "st24a";
  static readonly statementId = "24a";
  static readonly wording =
    "I acknowledge that I must complete a reassessment when any of these changes happen: a new model version, new data, new tools or permissions, or a new use. If none of these changes happen, I must still complete a reassessment at least once a year, within 12 months of the last assessment.";
  static readonly followup =
    "Check the acknowledgement that a reassessment is required after a listed change and at least once a year.";
  static readonly legacyValues = new Set(["none", "yearly_only", "some", "all_four", "unknown"]);

  static checked(answers: Answers): boolean {
    return has(answers, this.fieldId, this.optionId);
  }

  /** Drop a saved radio answer. Only the acknowledgement checkbox counts. */
  static migrate(answers: Answers): void {
    const value = answers[this.fieldId];
    if (typeof value === "string") {
      const trimmed = value.trim();
      const acknowledged = trimmed === this.optionId && !this.legacyValues.has(trimmed);
      answers[this.fieldId] = acknowledged ? [this.optionId] : [];
      if (!this.checked(answers)) delete answers[this.fieldId];
      return;
    }
    if (!Array.isArray(value)) return;
    const kept = value.filter((item) => item === this.optionId);
    if (kept.length === 0) delete answers[this.fieldId];
    else answers[this.fieldId] = kept;
  }

  static resolve(def: StatementDef, answers: Answers): ResolvedItem {
    const checked = this.checked(answers);
    return {
      instanceId: def.id,
      statementId: def.id,
      legacyQ: def.legacyQ,
      title: def.title,
      context: "",
      choiceValue: checked ? this.optionId : "",
      choiceText: checked ? this.wording : "The re-check acknowledgement is not checked.",
      status: checked ? "In place" : def.unknownStatus,
      mitigation: checked ? null : def.unknownMitigation,
      evidenceFailed: false,
      needsFollowup: !checked,
      unanswered: !checked,
      notApplicable: false,
      evidence: "",
      targetDate: "",
      feeds: def.feeds,
      track: def.track,
    };
  }

  static appendixLine(answers: Answers): string {
    return this.checked(answers)
      ? "Re-check triggers: Acknowledged."
      : "Re-check triggers: Not acknowledged.";
  }
}
