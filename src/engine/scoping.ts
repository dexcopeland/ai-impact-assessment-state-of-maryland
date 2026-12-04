import { SECTIONS, activeSections, visibleFieldIds } from "../content/form";
import { THREATS } from "../content/statements";
import { FORM_VERSION, RULES_VERSION, SCHEMA_VERSION, type AnswerFile } from "../content/types";
import type { Answers } from "./answers";
import { evaluate } from "./evaluate";
import { appendixAnswer } from "./report";
import { threatApplies } from "./visibility";

const SCOPING_IDS = ["q5_builder", "q6_method", "q13_level"] as const;

/**
 * Each option of the three intake answers must change a section, a visible field,
 * a threat row, a mitigation, a follow-up, or a report line. `npm run validate` fails otherwise.
 */
export class ScopingAudit {
  static problems(): string[] {
    const problems: string[] = [];
    for (const fieldId of SCOPING_IDS) {
      const field = SECTIONS.flatMap((section) => section.fields).find(
        (item) => item.id === fieldId,
      );
      const options = field?.options ?? [];
      if (options.length === 0) {
        problems.push(`${fieldId} has no options.`);
        continue;
      }
      for (const option of options) {
        if (!ScopingAudit.drives(fieldId, option.id)) {
          problems.push(`${fieldId} option "${option.id}" drives nothing.`);
        }
      }
    }
    return problems;
  }

  /** True when setting this answer changes something the form, the score, or the report uses. */
  static drives(fieldId: string, optionId: string): boolean {
    return ScopingAudit.fingerprint({}) !== ScopingAudit.fingerprint({ [fieldId]: optionId });
  }

  private static fingerprint(answers: Answers): string {
    const file: AnswerFile = {
      schema_version: SCHEMA_VERSION,
      form_version: FORM_VERSION,
      rules_version: RULES_VERSION,
      answers,
    };
    const result = evaluate(file);
    const sections = activeSections(answers).map((section) => section.id);
    const fields = visibleFieldIds(answers);
    const threats = THREATS.filter((threat) => threatApplies(threat.id, answers)).map(
      (threat) => threat.id,
    );
    const mitigations = result.mitigations.map((item) => item.id);
    const followups = result.followups.map(
      (item) => `${item.q}:${item.mitigationId ?? ""}:${item.text}`,
    );
    const report = [5, 6, 13].map((n) => appendixAnswer(answers, n));
    return JSON.stringify({ sections, fields, threats, mitigations, followups, report });
  }
}
