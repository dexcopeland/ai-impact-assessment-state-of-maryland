import type { AnswerFile } from "../content/types";
import { certCreditSnapshot } from "./credits";

/** Store the certificate credit state on the draft. Scoring still uses the answers. */
export function stampAssessment(file: AnswerFile): AnswerFile {
  return {
    ...file,
    cert_credits: certCreditSnapshot(file.answers ?? {}),
  };
}
