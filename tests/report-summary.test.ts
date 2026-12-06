import { describe, expect, it } from "vitest";
import { APPROVAL_BANNED, PROHIBITED } from "../src/content/rules";
import type { AnswerFile } from "../src/content/types";
import { evaluate } from "../src/engine/evaluate";
import {
  NEXT_STEPS_HEADING,
  SUMMARY_HEADING,
  blockAnchors,
  buildReport,
  contentsEntries,
  type Block,
} from "../src/engine/report";
import {
  READINESS_LABEL,
  TOP_GAPS,
  followSteps,
  openGaps,
  prohibitedFlag,
  readiness,
  summarySentences,
} from "../src/engine/summary";
import { loadExampleFile } from "../src/examples/load";
import { buildScenario } from "../src/scenarios/build";
import { SCENARIOS } from "../src/scenarios/catalog";

function sentences(value: string): string[] {
  return value.split(/(?<=[.!?])\s+/).filter(Boolean);
}

function scenario(id: string): AnswerFile {
  const spec = SCENARIOS.find((item) => item.id === id);
  expect(spec, id).toBeTruthy();
  return buildScenario(spec!);
}

function partialS01(): AnswerFile {
  const file = scenario("S01");
  file.answers.st11a = "sample";
  delete file.answers.st11a__evidence;
  return file;
}

function executiveBlocks(file: AnswerFile): Block[] {
  const executive = buildReport(file).documents.find((item) => item.key === "executive");
  expect(executive).toBeTruthy();
  return executive!.blocks;
}

function section(blocks: Block[], heading: string): Block[] {
  const start = blocks.findIndex((block) => block.type === "h2" && block.text === heading);
  expect(start, heading).toBeGreaterThanOrEqual(0);
  const end = blocks.findIndex((block, index) => index > start && block.type === "h2");
  return blocks.slice(start + 1, end === -1 ? undefined : end);
}

const STALE = /\bpath\b|single most important reason|department classified|intake|\bQ1\b/i;

describe("readiness status", () => {
  it("is Ready when every coded safeguard is in place, and says that is not an authorization", () => {
    const result = evaluate(scenario("S01"));
    expect(readiness(result)).toBe("ready");
    expect(openGaps(result)).toEqual([]);
    expect(summarySentences(result)).toEqual([
      "Status: Ready.",
      "The coded safeguards are in place, but this is not an authorization to deploy.",
    ]);
    expect(followSteps(result)).toEqual([]);
  });

  it("is Ready with conditions when a safeguard is only partly in place", () => {
    const result = evaluate(partialS01());
    expect(readiness(result)).toBe("conditions");
    const summary = summarySentences(result);
    expect(summary[0]).toBe("Status: Ready with conditions.");
    expect(summary[1]).toBe(
      "The main gaps are decision and automation level (C4) and human oversight (C9).",
    );
    expect(summary.join(" ")).not.toMatch(STALE);
  });

  it("is Ready with conditions when only a non-check item is open", () => {
    const file = scenario("S01");
    delete file.answers.q25_confirm;
    const result = evaluate(file);
    expect(readiness(result)).toBe("conditions");
    expect(summarySentences(result)).toEqual([
      "Status: Ready with conditions.",
      "The main gap is the attestation.",
    ]);
  });

  it("treats a stated No on the prior assessment as answered, and a blank one as open", () => {
    const stated = scenario("S01");
    stated.answers.q19_prior = "no";
    const answered = evaluate(stated);
    expect(answered.priorDeployment).toContain("No impact assessment was done before deployment");
    expect(answered.priorUnanswered).toBe(false);
    expect(readiness(answered)).toBe("ready");
    expect(followSteps(answered).some((step) => step.text.includes("before deployment"))).toBe(
      false,
    );

    const blank = scenario("S01");
    blank.answers.q19_prior = "unknown";
    const open = evaluate(blank);
    expect(open.priorUnanswered).toBe(true);
    expect(readiness(open)).toBe("conditions");
    expect(summarySentences(open)[1]).toBe(
      "The main gap is whether an impact assessment was done before deployment.",
    );
    expect(followSteps(open).some((step) => step.text.includes("before deployment"))).toBe(true);
  });

  it("does not call thin evidence an Unknown or blank answer", () => {
    const file = scenario("S01");
    file.answers.st11a__evidence = "see above";
    const result = evaluate(file);
    expect(result.followups.length).toBeGreaterThan(0);
    expect(result.unansweredQuestions).toBe(false);
    expect(openGaps(result)).not.toContain("questions answered Unknown or left blank");
    expect(summarySentences(result)[1]).toContain("human oversight (C9)");

    const unknown = scenario("S01");
    unknown.answers.st11a = "unknown";
    expect(openGaps(evaluate(unknown))).toContain("questions answered Unknown or left blank");
  });

  it("is Not ready when a check is not in place, and names at most three gaps by check name", () => {
    const result = evaluate(scenario("S02"));
    expect(readiness(result)).toBe("not_ready");
    const gaps = openGaps(result);
    expect(gaps.length).toBeGreaterThan(TOP_GAPS);
    const summary = summarySentences(result);
    expect(summary).toHaveLength(2);
    expect(summary[0]).toBe("Status: Not ready.");
    expect(summary[1]).toBe(
      `The main gaps are decision and automation level (C4), bias testing (C6), and notice (C7), plus ${gaps.length - TOP_GAPS} more.`,
    );
    for (const gap of gaps.slice(0, TOP_GAPS))
      expect(gap).toMatch(/^[a-z][a-z ,-]+ \((C|RP)\d+\)$/);
  });

  it("is Not ready with a red flag for a prohibited use, even when every safeguard is in place", () => {
    const file = scenario("S01");
    file.answers.q7b_prohibited = ["social_scoring"];
    const result = evaluate(file);
    expect(result.prohibited).toBe(true);
    expect(readiness(result)).toBe("not_ready");
    expect(summarySentences(result)).toEqual([
      "Status: Not ready.",
      "The agency flagged a prohibited use, social scoring, and must stop that use and consult DoIT.",
    ]);
    const flag = prohibitedFlag(result);
    expect(flag).toMatch(/^Red flag: prohibited use\./);
    expect(flag).toContain("social scoring");
    expect(flag).toContain("The agency must stop that use and consult DoIT.");
    expect(flag).toContain("This form does not approve or reject the system.");
    expect(flag).not.toMatch(/\b(approved|rejected|denied)\b/i);
    expect(followSteps(result)[0]?.text).toMatch(/^Stop the prohibited use/);
  });

  it("gives every status a distinct label", () => {
    expect(Object.values(READINESS_LABEL)).toEqual(["Ready", "Ready with conditions", "Not ready"]);
  });
});

describe("Summary section", () => {
  it("opens the Executive Summary with readiness, the main gaps, and what the agency does next", () => {
    for (const [file, status] of [
      [scenario("S01"), "Ready"],
      [partialS01(), "Ready with conditions"],
      [scenario("S02"), "Not ready"],
    ] as const) {
      const report = buildReport(file);
      const blocks = report.documents.find((item) => item.key === "executive")!.blocks;
      const headings = blocks.filter((block) => block.type === "h2").map((block) => block.text);
      expect(headings[0]).toBe(SUMMARY_HEADING);
      expect(headings).not.toContain("Bottom line up front");
      expect(headings).toContain(NEXT_STEPS_HEADING);
      expect(blocks.find((block) => block.text === SUMMARY_HEADING)?.anchor).toBe("sec_summary");
      expect(blocks.find((block) => block.text === NEXT_STEPS_HEADING)?.anchor).toBe("sec_next");

      const summary = section(blocks, SUMMARY_HEADING);
      expect(summary.some((block) => block.type === "step")).toBe(false);
      expect(summary.some((block) => block.type === "alert")).toBe(false);
      const paragraph = summary.find((block) => block.anchor === "summary");
      expect(paragraph?.type).toBe("p");
      const lines = sentences(paragraph!.text);
      expect(lines.length).toBeLessThanOrEqual(3);
      expect(lines[0]).toBe(`Status: ${status}.`);
      expect(lines[lines.length - 1]).toMatch(/^Next, /);
      expect(lines[lines.length - 1]).toContain("have the Agency Lead sign the acknowledgment");
      expect(lines[lines.length - 1]).toContain(
        "send DoIT a copy of the signed Executive Summary.",
      );
      expect(paragraph!.text).not.toMatch(STALE);
      expect(report.checks.find((check) => check.id === "summary")?.ok).toBe(true);
      expect(report.checks.find((check) => check.id === "links")?.ok).toBe(true);
    }
  });

  it("lists the follow-up steps once, under Next steps, each linked to its check", () => {
    const report = buildReport(partialS01());
    const blocks = report.documents.find((item) => item.key === "executive")!.blocks;
    const next = section(blocks, NEXT_STEPS_HEADING);
    const steps = next.filter((block) => block.type === "step");
    expect(steps.length).toBeGreaterThan(0);
    expect(blocks.filter((block) => block.type === "step")).toEqual(steps);
    expect(steps.every((step) => (step.text.match(/[.!?]/g) ?? []).length === 1)).toBe(true);
    const c9 = steps.find((step) => step.link === "check_C9");
    expect(c9?.text).toContain("C9");
    expect(c9?.text.length).toBeLessThan(160);
    const anchors = new Set(report.blocks.flatMap((block) => blockAnchors(block)));
    for (const step of steps) expect(anchors.has(step.link!)).toBe(true);
    expect(next.some((block) => block.text === "No follow-up step is open.")).toBe(false);
    expect(next.some((block) => block.text.startsWith("Assign an owner and a target date"))).toBe(
      true,
    );

    const clean = section(executiveBlocks(scenario("S01")), NEXT_STEPS_HEADING);
    expect(clean.some((block) => block.type === "step")).toBe(false);
    expect(clean.some((block) => block.text === "No follow-up step is open.")).toBe(true);
  });

  it("links the contents to the Summary and Next steps sections", () => {
    const report = buildReport(scenario("S02"));
    const executive = report.documents.find((item) => item.key === "executive")!;
    expect(executive.blocks.some((block) => block.type === "toc")).toBe(true);
    const links = contentsEntries(executive.blocks).map((item) => item.anchor);
    expect(links).toContain("sec_summary");
    expect(links).toContain("sec_next");
    expect(links).not.toContain("sec_bluf");
    expect(report.blocks.some((block) => blockAnchors(block).includes("sec_bluf"))).toBe(false);
  });

  it("uses the same readiness sentences in the inventory summary row", () => {
    for (const file of [scenario("S01"), partialS01(), scenario("S02"), scenario("S20")]) {
      const result = evaluate(file);
      const blocks = executiveBlocks(file);
      const inventory = blocks.find(
        (block) => block.type === "table" && block.columns?.[0] === "Field",
      );
      const row = inventory?.rows?.find(
        (item) => item.cells[0]?.text === "Summary of this impact assessment",
      );
      expect(row?.cells[1]?.text).toBe(summarySentences(result).join(" "));
      expect(row?.cells[1]?.text).not.toMatch(STALE);
    }
  });

  it("shows a prominent red flag for a prohibited use without approval language", () => {
    const file = scenario("S20");
    const report = buildReport(file);
    const result = evaluate(file);
    const body = report.blocks.map((block) => block.text).join("\n");
    const executive = report.documents.find((item) => item.key === "executive")!;
    expect(result.prohibited).toBe(true);
    expect(readiness(result)).toBe("not_ready");
    expect(result.mitigations.some((item) => item.id === "M-PROHIBITED")).toBe(true);

    const summary = section(executive.blocks, SUMMARY_HEADING);
    expect(summary[0]?.type).toBe("alert");
    expect(summary[0]?.variant).toBe("danger");
    expect(summary[0]?.text).toBe(prohibitedFlag(result));
    const published = PROHIBITED.find(
      (item) => item.id === "covert_or_realtime_biometric_id_no_consent",
    );
    expect(published).toBeTruthy();
    expect(summary[0]?.text).toContain(published!.name);
    expect(body).toContain(published!.label);
    const paragraph = summary.find((block) => block.anchor === "summary");
    expect(sentences(paragraph!.text)[0]).toBe("Status: Not ready.");
    expect(paragraph!.text).toContain("must stop that use and consult DoIT");
    expect(report.checks.find((check) => check.id === "summary")?.ok).toBe(true);

    const riskCells = executive.blocks
      .filter((block) => block.type === "table")
      .flatMap((block) => block.rows ?? [])
      .flatMap((row) => row.cells);
    expect(riskCells.some((cell) => cell.text.includes("[P1]"))).toBe(true);
    const policy = executive.blocks.find((block) => block.text.startsWith("[P1] "));
    expect(policy?.text).toContain("Responsible AI Policy");
    expect(policy?.text).toContain(
      "https://doit.maryland.gov/policies/ai/Pages/maryland-responsible-ai-policy.aspx",
    );

    expect(body).not.toMatch(/\bApproved\b/);
    for (const phrase of APPROVAL_BANNED) expect(body).not.toContain(phrase);
    expect(body).not.toContain("________");
    expect(result).not.toHaveProperty("path");

    const steps = report.blocks.filter((block) => block.type === "step");
    const stop = steps.find((step) => step.text.toLowerCase().includes("prohibited"));
    expect(stop?.text).toContain("consult DoIT");
    expect(stop?.text).toContain("(Evidence, Prohibited use).");
    expect(stop?.text).not.toContain("Evidence, M");
    const evidence = report.documents.find((item) => item.key === "evidence");
    const heading = evidence?.blocks.findIndex(
      (block) => block.text === "Prohibited use" && block.anchor === "prohibited",
    );
    expect(heading).toBeGreaterThanOrEqual(0);
    expect(
      evidence!.blocks
        .slice(heading! + 1, heading! + 4)
        .some((block) => block.text.includes("The agency must stop that use and consult DoIT.")),
    ).toBe(true);
    expect(
      steps.every(
        (step) =>
          step.link && report.blocks.some((block) => blockAnchors(block).includes(step.link!)),
      ),
    ).toBe(true);
  });

  it("shows no red flag when no prohibited use is selected", () => {
    for (const file of [scenario("S01"), scenario("S02")]) {
      const blocks = executiveBlocks(file);
      expect(blocks.some((block) => block.variant === "danger")).toBe(false);
      expect(blocks.some((block) => block.text.startsWith("Red flag"))).toBe(false);
    }
  });

  it("does not treat a blank request number as a reason in the summary", () => {
    const file = loadExampleFile("state-claims-fraud-flag.json");
    expect(file.answers.q1_intake).toBe("");
    const result = evaluate(file);
    expect(summarySentences(result).join(" ")).not.toMatch(STALE);
    expect(followSteps(result).some((step) => step.text.includes("RITM"))).toBe(true);
  });
});

describe("sign-off boxes", () => {
  it("keeps the Agency Lead signature and drops per-mitigation sign-offs", () => {
    const report = buildReport(scenario("S02"));
    const signs = report.blocks.filter((block) => block.type === "sign");
    expect(signs).toHaveLength(1);
    const lead = signs[0];
    expect(lead?.signId).toBe("lead");
    expect(lead?.fields?.map((field) => field.label)).toEqual([
      "Name",
      "Title (printed role)",
      "Email",
      "Date",
      "Agency Lead signature",
    ]);
    expect(lead?.fields?.find((field) => field.name === "lead_name")?.value).toBe("Alex Example");
    expect(lead?.fields?.find((field) => field.name === "lead_title")?.value).toBe(
      "Program director",
    );
    expect(lead?.fields?.find((field) => field.name === "lead_email")?.value).toBe(
      "alex.example@example.gov",
    );
    expect(lead?.fields?.every((field) => field.boxed)).toBe(true);
    expect(lead?.fields?.find((field) => field.label === "Agency Lead signature")?.kind).toBe(
      "signature",
    );
    const body = report.blocks.map((block) => block.text).join("\n");
    expect(body).not.toContain("________");
    expect(body).not.toContain("Our plan and target date");
    expect(body).not.toContain("Acknowledged (Yes / No)");
    expect(report.checks.find((check) => check.id === "section9")).toBeUndefined();
    expect(report.blocks.some((block) => block.signId && block.signId !== "lead")).toBe(false);
  });
});
