import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SECTIONS } from "../src/content/form";
import { STATEMENT_BY_ID } from "../src/content/statements";
import { evaluate } from "../src/engine/evaluate";
import { buildReport } from "../src/engine/report";
import { READINESS_LABEL, followSteps, readiness, summarySentences } from "../src/engine/summary";
import { buildExample } from "../src/examples/build";
import { EXAMPLE_GROUP_LABELS, EXAMPLES } from "../src/examples/catalog";
import { exampleIndex, loadExampleFile } from "../src/examples/load";
import { missing } from "../src/ui/app";

const OPEN = new Set(["Gap", "Partial", "Not yet", "Partly in place"]);

function openFindings(id: string): number {
  const result = evaluate(loadExampleFile(`${id}.json`));
  return [...result.criteria, ...result.rp].filter((item) => OPEN.has(item.status)).length;
}

function spec(id: string) {
  const found = EXAMPLES.find((item) => item.id === id);
  expect(found, id).toBeTruthy();
  return found!;
}

describe("loadable examples", () => {
  it("ships four to six examples in the state and vendor groups, titled as in the index", () => {
    expect(EXAMPLES.length).toBeGreaterThanOrEqual(4);
    expect(EXAMPLES.length).toBeLessThanOrEqual(6);
    expect(exampleIndex.groups.map((group) => group.label)).toEqual([
      EXAMPLE_GROUP_LABELS.state,
      EXAMPLE_GROUP_LABELS.vendor,
    ]);
    expect(exampleIndex.groups.map((group) => group.id)).toEqual(["state", "vendor"]);
    const listed = exampleIndex.groups.flatMap((group) => group.examples);
    expect(listed.map((item) => item.id)).toEqual(EXAMPLES.map((item) => item.id));
    for (const item of EXAMPLES) {
      const entry = listed.find((row) => row.id === item.id);
      expect(entry?.title, item.id).toBe(item.title);
      expect(entry?.description, item.id).toBe(item.description);
      expect(item.title, item.id).not.toMatch(/^(High-risk|Prohibited):|path/i);
    }
  });

  it("ends each description with the readiness status its report gives", () => {
    for (const item of EXAMPLES) {
      const status = readiness(evaluate(buildExample(item)));
      expect(item.description, item.id).toMatch(
        new RegExp(`Readiness: ${READINESS_LABEL[status]}\\.$`),
      );
    }
  });

  it("covers state-built and vendor systems and every readiness status, with one red flag", () => {
    const results = EXAMPLES.map((item) => ({ item, result: evaluate(buildExample(item)) }));
    expect(new Set(EXAMPLES.map((item) => item.group))).toEqual(new Set(["state", "vendor"]));
    expect(new Set(results.map(({ result }) => readiness(result)))).toEqual(
      new Set(["ready", "conditions", "not_ready"]),
    );
    const gaps = results.filter(
      ({ result }) => readiness(result) === "not_ready" && !result.prohibited,
    );
    expect(gaps.length).toBeGreaterThan(0);
    expect(results.filter(({ result }) => result.prohibited).map(({ item }) => item.id)).toEqual([
      "vendor-interview-ranker",
    ]);
  });

  it("includes the public website chatbot on Amazon Bedrock and the interview ranker", () => {
    const chatbot = buildExample(spec("state-website-chatbot")).answers;
    expect(spec("state-website-chatbot").group).toBe("state");
    expect(chatbot.q5_builder).toBe("state_built_outside_model");
    expect(`${chatbot.q5_product}`).toContain("Amazon Bedrock");
    expect(chatbot.q6_capabilities).toEqual(expect.arrayContaining(["public_chat"]));
    expect(chatbot.q12_outside).toBe("yes");

    const ranker = buildExample(spec("vendor-interview-ranker")).answers;
    expect(spec("vendor-interview-ranker").group).toBe("vendor");
    expect(ranker.q5_builder).toMatch(/^vendor_product/);
    expect(ranker.q6_capabilities).toEqual(expect.arrayContaining(["generates_text", "ranks"]));
    expect(ranker.q8_areas).toEqual(["jobs"]);
    expect(`${ranker.q6_description}`).toMatch(/records each video interview/);
    expect(`${ranker.q6_description}`).toMatch(/transcript/);
    expect(`${ranker.q6_description}`).toMatch(/strongest to weakest match/);
  });

  it("reloads a fresh copy after an example is edited", () => {
    const first = loadExampleFile("state-website-chatbot.json");
    const originalUnit = first.answers.q2_unit;
    first.answers.q2_unit = "edited unit";
    first.example = false;
    const second = loadExampleFile("state-website-chatbot.json");
    expect(second.answers.q2_unit).toBe(originalUnit);
    expect(second.example).toBe(true);
    expect(first.answers.q2_unit).toBe("edited unit");
  });

  it("loads each saved draft through the same normalizer as Continue a saved draft", () => {
    for (const item of EXAMPLES) {
      const saved = JSON.parse(
        readFileSync(new URL(`../examples/${item.id}.json`, import.meta.url), "utf8"),
      ) as Record<string, unknown>;
      expect(saved, item.id).not.toHaveProperty("assessment_path");
      const loaded = loadExampleFile(`${item.id}.json`);
      expect(loaded).toEqual(buildExample(item));
      expect(loaded).toMatchObject({
        example: true,
        answers: (saved as { answers: unknown }).answers,
      });
      const report = buildReport(loaded);
      const result = evaluate(loaded);
      expect(report.blocks.some((block) => block.text.includes(item.system))).toBe(true);
      expect(result.criteria.map((row) => row.id)).toEqual([
        "C1",
        "C2",
        "C3",
        "C4",
        "C5",
        "C6",
        "C7",
        "C8",
        "C9",
        "C10",
        "C11",
        "C12",
      ]);
      expect(result.rp.map((row) => row.id)).toEqual([
        "RP1",
        "RP2",
        "RP3",
        "RP4",
        "RP5",
        "RP6",
        "RP7",
        "RP8",
      ]);
      const summary = summarySentences(result).join(" ");
      expect(summary, item.id).toMatch(/^Status: (Ready|Ready with conditions|Not ready)\./);
      expect(summary, item.id).not.toMatch(/The path is|department classified|intake|\bQ1\b/i);
      expect(
        report.checks.every((check) => check.ok),
        item.id,
      ).toBe(true);
      expect(
        `${item.title} ${item.description} ${loaded.example_label ?? ""}`.toLowerCase(),
      ).not.toMatch(/\b(good|poor)\b/);
    }
  });

  it("runs from few residual risks to many inside each builder group", () => {
    for (const group of exampleIndex.groups) {
      const rows = group.examples.map((entry) => {
        const result = evaluate(loadExampleFile(entry.file));
        return {
          id: entry.id,
          findings: [...result.criteria, ...result.rp].filter((item) => OPEN.has(item.status))
            .length,
          steps: followSteps(result).length,
          status: readiness(result),
          impact: result.criteria
            .filter((item) => ["C1", "C2", "C3"].includes(item.id))
            .some((item) => item.status === "Impact: Yes"),
        };
      });
      for (let index = 1; index < rows.length; index += 1) {
        expect(rows[index].findings, rows[index].id).toBeGreaterThan(rows[index - 1].findings);
        expect(rows[index].steps, rows[index].id).toBeGreaterThan(rows[index - 1].steps);
      }
      expect(rows[0].status, rows[0].id).not.toBe("not_ready");
      expect(rows[rows.length - 1].status, rows[rows.length - 1].id).toBe("not_ready");
      expect(rows.every((row) => row.impact)).toBe(true);
    }
    const ready = EXAMPLES.filter(
      (item) => readiness(evaluate(buildExample(item))) === "ready",
    ).map((item) => item.id);
    expect(ready).toEqual(["vendor-call-summary"]);
    expect(openFindings("vendor-call-summary")).toBe(0);
    expect(followSteps(evaluate(loadExampleFile("vendor-call-summary.json")))).toEqual([]);
  });

  it("gives the Ready example evidence for every evidence prompt, and thin evidence on the gaps example", () => {
    const strongFile = loadExampleFile("vendor-call-summary.json");
    const strong = evaluate(strongFile);
    const evidenced = strong.items.filter((item) => {
      if (item.q6Excluded || item.notApplicable) return false;
      const choice = STATEMENT_BY_ID[item.statementId]?.choices.find(
        (row) => row.value === item.choiceValue,
      );
      return choice?.asks === "evidence";
    });
    expect(evidenced.length).toBeGreaterThan(5);
    for (const item of evidenced) {
      expect(item.evidenceFailed).toBe(false);
      expect(item.evidence.trim().split(/\s+/).length).toBeGreaterThanOrEqual(5);
    }
    expect(SECTIONS.flatMap((section) => missing(section, strongFile.answers))).toEqual([]);

    const thin = evaluate(loadExampleFile("state-claims-fraud-flag.json"));
    expect(thin.items.some((item) => item.evidenceFailed)).toBe(true);
    expect(thin.items.some((item) => item.choiceValue === "unknown")).toBe(true);
    expect(openFindings("state-claims-fraud-flag")).toBeGreaterThan(
      openFindings("vendor-call-summary"),
    );
  });
});
