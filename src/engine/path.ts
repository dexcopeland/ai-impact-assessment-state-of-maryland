import type { AssessmentPath } from "../content/types";
import { PROHIBITED } from "../content/rules";
import type { Answers } from "./answers";
import { many } from "./answers";

export interface PathDerivation {
  path: AssessmentPath;
  reasons: string[];
}

const HIGH_REASON =
  "This use is assessed as high-risk because the department classified it before this assessment.";

/**
 * High or Prohibited. Every assessment is high-risk.
 * A listed prohibited use is the only other path. Certificates do not change it.
 */
export function deriveAssessmentPath(answers: Answers): PathDerivation {
  const picked = many(answers, "q7b_prohibited");
  if (picked.some((id) => PROHIBITED.some((item) => item.id === id))) {
    return { path: "prohibited", reasons: ["A prohibited use is selected."] };
  }
  return { path: "high", reasons: [HIGH_REASON] };
}

export function pathNote(path: AssessmentPath): string {
  switch (path) {
    case "high":
      return "Path: High. This assessment is for a use already classified as high-risk. The full question set is open.";
    case "prohibited":
      return "Path: Prohibited. A listed use applies, so the full question set stays open. This form does not approve or reject the system.";
    default: {
      const never: never = path;
      return never;
    }
  }
}
