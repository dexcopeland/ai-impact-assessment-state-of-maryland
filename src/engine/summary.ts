import type { Evaluation } from "./model";

export interface FollowStep {
  text: string;
  link: string;
}

/** Readiness of the coded safeguards. None of these is an authorization to deploy. */
export type Readiness = "ready" | "conditions" | "not_ready";

export const READINESS_LABEL: Record<Readiness, string> = {
  ready: "Ready",
  conditions: "Ready with conditions",
  not_ready: "Not ready",
};

/** The summary names at most this many gaps, then counts the rest. */
export const TOP_GAPS = 3;

const CROSS_STEPS: Record<string, string> = {
  "status-conflict":
    "Resolve the clash between the deployment status and the start date in Section 4.",
  "outside-people": "Align who is affected in Section 4, where the group answers disagree.",
  "info-only-acts":
    "Resolve the clash in Section 4 between information-only use and output sent to other systems.",
  "level-mismatch":
    "Confirm the highest data level in High-risk intake and apply the higher safeguards until it is confirmed.",
  "info-only-auto":
    "Resolve the clash in Section 4 between information-only use and outputs with no review.",
};

const FOLLOW_STEPS: Record<number, FollowStep> = {
  1: { link: "sec_1", text: "Record the ServiceNow request number (RITM) in Section 1." },
  7: { link: "sec_4", text: "Say whether a prohibited use applies, as Section 4 records." },
  9: { link: "check_C5", text: "Name the affected groups for C5." },
  10: { link: "check_C4", text: "State the decision role for C4." },
  11: { link: "check_C9", text: "Name who reviews the output for C9." },
  13: { link: "check_C10", text: "Assign the data level for C10." },
  18: { link: "sec_4", text: "Record when the system was procured, as Section 4 uses that date." },
  19: {
    link: "sec_4",
    text: "Record whether an impact assessment was done before deployment, as Section 4 states.",
  },
};

export function plainName(name: string): string {
  if (/^[A-Z][a-z]/.test(name)) return name.charAt(0).toLowerCase() + name.slice(1);
  return name;
}

function actionKind(status: string): "fail" | "partial" | null {
  if (status === "Gap" || status === "Not yet") return "fail";
  if (status === "Partial" || status === "Partly in place") return "partial";
  return null;
}

function actionChecks(result: Evaluation) {
  return [...result.criteria, ...result.rp].filter(
    (item) => /^C(?:[4-9]|1[0-2])$/.test(item.id) || /^RP\d+$/.test(item.id),
  );
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** Open items in plain words. Checks not in place come first, then partial checks, then other open conditions. */
export function openGaps(result: Evaluation): string[] {
  const checks = actionChecks(result);
  const gaps = (["fail", "partial"] as const).flatMap((kind) =>
    checks
      .filter((item) => actionKind(item.status) === kind)
      .map((item) => `${plainName(item.name)} (${item.id})`),
  );
  if (result.crossChecks.length > 0) gaps.push("answers that disagree with each other");
  if (result.priorUnanswered) gaps.push("whether an impact assessment was done before deployment");
  if (result.speech) gaps.push("legal authority for a speech, assembly or religion use");
  if (result.unansweredQuestions) gaps.push("questions answered Unknown or left blank");
  if (!result.attestation) gaps.push("the attestation");
  if (gaps.length === 0 && result.mitigations.some((item) => item.id !== "M-ONGOING"))
    gaps.push("the open mitigations in the risk table");
  return gaps;
}

export function readiness(result: Evaluation): Readiness {
  if (result.prohibited) return "not_ready";
  if (actionChecks(result).some((item) => actionKind(item.status) === "fail")) return "not_ready";
  return openGaps(result).length > 0 ? "conditions" : "ready";
}

function gapSentence(gaps: string[]): string {
  const shown = gaps.slice(0, TOP_GAPS);
  const more = gaps.length - shown.length;
  const tail = more > 0 ? `, plus ${more} more` : "";
  return shown.length === 1
    ? `The main gap is ${shown[0]}${tail}.`
    : `The main gaps are ${joinList(shown)}${tail}.`;
}

/**
 * Readiness and the main gaps, in one or two sentences. A prohibited use leads, because the
 * agency must stop that use whatever else is open.
 */
export function summarySentences(result: Evaluation): string[] {
  const status = readiness(result);
  const lead = `Status: ${READINESS_LABEL[status]}.`;
  if (result.prohibited) {
    return [
      lead,
      `The agency flagged a prohibited use, ${joinList(result.prohibitedNames)}, and must stop that use and consult DoIT.`,
    ];
  }
  if (status === "ready")
    return [lead, "The coded safeguards are in place, but this is not an authorization to deploy."];
  return [lead, gapSentence(openGaps(result))];
}

/** The red-flag finding. It names the use and the action. It is not an approval or a rejection. */
export function prohibitedFlag(result: Evaluation): string {
  return `Red flag: prohibited use. The agency selected ${joinList(result.prohibitedNames)}, which the Responsible AI Policy prohibits [P1]. The agency must stop that use and consult DoIT. This form does not approve or reject the system.`;
}

export function followSteps(result: Evaluation): FollowStep[] {
  const steps: FollowStep[] = [];
  const seen = new Set<string>();
  const add = (text: string, link: string) => {
    const key = `${link}|${text}`;
    if (seen.has(key)) return;
    seen.add(key);
    steps.push({ text, link });
  };
  const linked = (link: string) => steps.some((step) => step.link === link);

  if (result.prohibited) {
    const index = result.mitigations.findIndex((item) => item.id === "M-PROHIBITED");
    if (index >= 0)
      add("Stop the prohibited use and consult DoIT before any use.", `mit_${index + 1}`);
    else
      add("Stop the prohibited use named in Section 4 and consult DoIT before any use.", "sec_4");
  }

  const checks = actionChecks(result);
  for (const kind of ["fail", "partial"] as const) {
    for (const item of checks) {
      if (actionKind(item.status) !== kind) continue;
      const text =
        kind === "fail"
          ? `Close ${item.id}, ${plainName(item.name)}, which is not in place.`
          : `Finish ${item.id}, ${plainName(item.name)}, which is only partly in place.`;
      add(text, `check_${item.id}`);
    }
  }

  result.mitigations.forEach((mitigation, index) => {
    if (mitigation.id === "M-ONGOING" || mitigation.id === "M-PROHIBITED") return;
    if (mitigation.covers.some((id) => linked(`check_${id}`))) return;
    add(
      `Complete the safeguard M${index + 1}, ${plainName(mitigation.title)}.`,
      `mit_${index + 1}`,
    );
  });

  for (const check of result.crossChecks) {
    add(CROSS_STEPS[check.id] ?? `Resolve the ${check.id} note in Section 4.`, "sec_4");
  }
  if (result.priorUnanswered) {
    add(
      "Record whether an impact assessment was done before deployment, as Section 4 states.",
      "sec_4",
    );
  }
  if (result.speech) {
    add(
      "Get named legal authority for this speech, assembly or religion use in Section 4.",
      "sec_4",
    );
  }
  if (!result.attestation)
    add("Confirm the attestation and sign the Agency Lead acknowledgment.", "sec_9");

  for (const item of result.followups) {
    const mapped = FOLLOW_STEPS[item.q];
    if (!mapped) continue;
    if (mapped.link.startsWith("check_") && linked(mapped.link)) continue;
    add(mapped.text, mapped.link);
  }

  return steps;
}
