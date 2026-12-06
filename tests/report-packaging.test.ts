import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { PDFParse } from "pdf-parse";
import { describe, expect, it } from "vitest";
import { FIXED } from "../src/content/rules";
import { reportToDocxBlob } from "../src/docx/build-docx";
import { NEVER_WAIVE_FIELDS } from "../src/engine/credits";
import { evaluate } from "../src/engine/evaluate";
import { buildReport, documentView } from "../src/engine/report";
import { READINESS_LABEL, readiness, summarySentences } from "../src/engine/summary";
import { buildExample } from "../src/examples/build";
import { EXAMPLES } from "../src/examples/catalog";
import { reportToPdfBytes } from "../src/pdf/build-pdf";
import { buildScenario } from "../src/scenarios/build";
import { SCENARIOS } from "../src/scenarios/catalog";

const BANNER = "Agency draft — not approval. Send DoIT the signed Executive Summary.";

const INVENTORY_FIELDS = [
  "Name of the system",
  "Vendor",
  "Capabilities",
  "Purpose and intended uses",
  "Impact assessment before deployment",
  "Decision role",
  "Summary of this impact assessment",
];

function example(id: string) {
  const spec = EXAMPLES.find((item) => item.id === id);
  expect(spec, id).toBeTruthy();
  return buildExample(spec!);
}

function sentences(value: string): string[] {
  return value.split(/(?<=[.!?])\s+/).filter(Boolean);
}

function scenario(id: string) {
  const spec = SCENARIOS.find((item) => item.id === id);
  expect(spec, id).toBeTruthy();
  return buildScenario(spec!);
}

describe("report packaging", () => {
  it("uses one agency draft banner and drops DoIT-review framing", () => {
    expect(FIXED.draftBanner).toBe(BANNER);
    const report = buildReport(example("state-claims-fraud-flag"));
    for (const part of report.documents) {
      const alerts = part.blocks.filter((block) => block.type === "alert");
      expect(alerts[0]?.text).toBe(BANNER);
      expect(alerts[0]?.variant).toBe("info");
      expect(part.blocks.filter((block) => block.text === BANNER)).toHaveLength(1);
    }
    const sources = [
      "../src/ui/AssessmentApp.tsx",
      "../src/ui/screens.tsx",
      "../src/engine/report.ts",
      "../src/content/rules.ts",
    ];
    for (const path of sources) {
      const text = readFileSync(new URL(path, import.meta.url), "utf8");
      expect(text, path).not.toContain("Draft for DoIT AI Governance review");
      expect(text, path).not.toContain("for DoIT AI Governance review");
    }
    expect(readFileSync(new URL("../src/ui/AssessmentApp.tsx", import.meta.url), "utf8")).toContain(
      "{FIXED.draftBanner}",
    );
    expect(readFileSync(new URL("../src/ui/screens.tsx", import.meta.url), "utf8")).toContain(
      "{FIXED.draftBanner}",
    );
  });

  it("states the executive purpose for the agency, separate from the system purpose", () => {
    const file = example("state-claims-fraud-flag");
    const report = buildReport(file);
    const executive = report.documents.find((item) => item.key === "executive");
    expect(executive).toBeTruthy();
    const purpose = FIXED.purpose[0];
    expect(purpose).toContain("This summary is for the agency.");
    expect(purpose).toContain("It is not an approval.");
    expect(purpose).toContain("Keep the full report package in the agency's records.");
    expect(sentences(purpose).every((line) => line.split(/\s+/).length <= 20)).toBe(true);
    expect(executive!.blocks.some((block) => block.text === purpose)).toBe(true);
    const systemPurpose = executive!.blocks.find((block) => block.text.startsWith("Purpose:"));
    expect(systemPurpose?.text).toContain(String(file.answers.q7_purpose));
    expect(systemPurpose?.text).not.toContain("This summary is for the agency.");
    const about = executive!.blocks.findIndex((block) => block.text === "About this summary");
    const system = executive!.blocks.findIndex((block) => block.text === "The AI system");
    expect(about).toBeGreaterThanOrEqual(0);
    expect(system).toBeGreaterThan(about);
    const body = executive!.blocks.map((block) => block.text).join("\n");
    expect(body.split("Send DoIT a copy of the signed Executive Summary").length - 1).toBe(0);
    expect(body).toContain("send DoIT a copy of the signed Executive Summary.");
    expect(body).toContain(FIXED.draftBanner);
  });

  it("states readiness and the main gaps in at most two sentences for every status", () => {
    const partial = scenario("S01");
    partial.answers.st11a = "sample";
    delete partial.answers.st11a__evidence;
    const cases = [
      { file: example("vendor-interview-ranker"), status: "not_ready", flagged: true },
      { file: scenario("S02"), status: "not_ready", flagged: false },
      { file: partial, status: "conditions", flagged: false },
      { file: scenario("S01"), status: "ready", flagged: false },
    ] as const;
    for (const item of cases) {
      const result = evaluate(item.file);
      expect(readiness(result), item.status).toBe(item.status);
      expect(result.prohibited, item.status).toBe(item.flagged);
      const summary = summarySentences(result);
      expect(summary, item.status).toHaveLength(2);
      expect(summary[0], item.status).toBe(`Status: ${READINESS_LABEL[item.status]}.`);
      expect(summary.join(" "), item.status).not.toMatch(
        /The path is|single most important reason|department classified|The risk level is High-risk|intake|\bQ1\b/i,
      );
      const report = buildReport(item.file);
      expect(report.checks.find((check) => check.id === "summary")?.ok, item.status).toBe(true);
    }
  });

  it("prints the § 3.5-803(b) inventory on its own page, including when a prohibited use is flagged", () => {
    const high = buildReport(example("state-claims-fraud-flag"));
    const executive = high.documents.find((item) => item.key === "executive");
    expect(executive).toBeTruthy();
    const heading = executive!.blocks.findIndex(
      (block) => block.text === "Inventory under SF&P § 3.5-803(b)",
    );
    expect(heading).toBeGreaterThan(0);
    expect(executive!.blocks[heading - 1]?.type).toBe("break");
    const table = executive!.blocks[heading + 1];
    expect(table?.type).toBe("table");
    expect(table?.text).toBe("Fields and values for this AI system.");
    expect(table?.text).not.toBe(executive!.blocks[heading]?.text);
    expect(
      executive!.blocks.filter((block) => block.text === "Inventory under SF&P § 3.5-803(b)"),
    ).toHaveLength(1);
    expect(table?.columns).toEqual(["Field", "Value"]);
    expect(table?.rows?.map((row) => row.cells[0]?.text)).toEqual(INVENTORY_FIELDS);
    expect(
      table?.rows?.find((row) => row.cells[0]?.text === "Name of the system")?.cells[1]?.text,
    ).toBe("Claims Fraud-Risk Flag (fictional)");
    expect(table?.rows?.find((row) => row.cells[0]?.text === "Vendor")?.cells[1]?.text).toBe(
      "Not applicable. Built by the State.",
    );
    expect(
      table?.rows?.find((row) => row.cells[0]?.text === "Capabilities")?.cells[1]?.text,
    ).toContain("Classifies, scores or flags");
    expect(
      table?.rows?.find((row) => row.cells[0]?.text === "Summary of this impact assessment")
        ?.cells[1]?.text,
    ).toMatch(/^Status: Not ready\. The main gaps are /);
    expect(executive!.blocks.some((block) => block.text.startsWith("Capabilities:"))).toBe(true);

    const prohibited = buildReport(example("vendor-interview-ranker"));
    const prohibitedBlocks =
      prohibited.documents.find((item) => item.key === "executive")?.blocks ?? [];
    expect(
      prohibitedBlocks.filter((block) => block.text === "Inventory under SF&P § 3.5-803(b)"),
    ).toHaveLength(1);
    const prohibitedInventory = prohibitedBlocks.find(
      (block) => block.type === "table" && block.columns?.[0] === "Field",
    );
    expect(
      prohibitedInventory?.rows?.find(
        (row) => row.cells[0]?.text === "Summary of this impact assessment",
      )?.cells[1]?.text,
    ).toContain("flagged a prohibited use, emotion analysis");
    expect(
      prohibitedBlocks.some((block) => block.type === "table" && block.columns?.[0] === "Priority"),
    ).toBe(true);
  });

  it("renders the inventory as a Field | Value table in PDF and Word", async () => {
    const report = buildReport(example("state-claims-fraud-flag"));
    const part = report.documents.find((item) => item.key === "executive");
    expect(part).toBeTruthy();
    const view = documentView(report, part!);
    const { bytes, warnings } = await reportToPdfBytes(view);
    expect(warnings).toEqual([]);
    const parser = new PDFParse({ data: Uint8Array.from(bytes) });
    const text = await parser.getText();
    await parser.destroy();
    const flat = text.text.replace(/\s+/g, " ");
    expect(flat).toContain("Inventory under SF&P § 3.5-803(b)");
    expect(flat).toContain("Field");
    expect(flat).toContain("Value");
    expect(flat).toContain("Name of the system");
    expect(flat).toContain("Claims Fraud-Risk Flag (fictional)");

    const blob = await reportToDocxBlob(view);
    const xml = strFromU8(unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/document.xml"]);
    expect(xml).toContain('w:type="page"');
    expect(xml).toContain("Inventory under SF&amp;P § 3.5-803(b)");
    expect(xml).toContain("Field");
    expect(xml).toContain("Value");
    expect(xml).toContain("Name of the system");
    expect(xml).toContain("<w:tbl>");
  });

  it("continues an inventory answer that is taller than one page", async () => {
    const file = example("state-claims-fraud-flag");
    const start = "INVENTORY-START";
    const end = "INVENTORY-END";
    const filler = "The fictional purpose sentence stays on the record. ";
    file.answers.q7_purpose = `${start} ${filler.repeat(400)} ${end}`;
    const report = buildReport(file);
    const part = report.documents.find((item) => item.key === "executive");
    expect(part).toBeTruthy();
    const view = documentView(report, part!);
    const { bytes, warnings } = await reportToPdfBytes(view);
    expect(warnings).toEqual([]);
    const parser = new PDFParse({ data: Uint8Array.from(bytes) });
    const text = await parser.getText();
    await parser.destroy();
    const startPage = text.pages.find((page) => page.text.includes(start))?.num;
    const endPage = text.pages.find((page) => page.text.includes(end))?.num;
    expect(startPage).toBeGreaterThan(0);
    expect(endPage).toBeGreaterThan(startPage ?? 0);

    const blob = await reportToDocxBlob(view);
    const xml = strFromU8(unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/document.xml"]);
    const inventory = xml
      .split("<w:tbl>")
      .slice(1)
      .map((tableXml) => tableXml.split("</w:tbl>")[0])
      .find((tableXml) => tableXml.includes(start));
    expect(inventory).toBeTruthy();
    expect(inventory).toContain(end);
    expect(inventory!.match(/<w:cantSplit/g) ?? []).toHaveLength(1);
  });

  it("shows Credited (in-scope certificate) in Evidence and does not call a certificate Met by the agency", () => {
    expect(NEVER_WAIVE_FIELDS.has("st11a")).toBe(true);
    expect(NEVER_WAIVE_FIELDS.has("st15a")).toBe(false);
    const file = example("vendor-call-summary");
    file.answers.st15a = "none";
    delete file.answers.st15a__evidence;
    const result = evaluate(file);
    const encrypt = result.items.find((item) => item.statementId === "15a");
    const review = result.items.find((item) => item.statementId === "11a");
    expect(encrypt?.credited).toBe(true);
    expect(encrypt?.status).toBe("Partial");
    expect(review?.credited).toBeUndefined();
    expect(review?.status).not.toBe("Met by agency");
    const evidence = buildReport(file).documents.find((item) => item.key === "evidence");
    expect(evidence).toBeTruthy();
    const blocks = evidence!.blocks;
    const text = blocks.map((block) => block.text).join("\n");
    expect(text).toContain("Credited (SOC 2 and ISO/IEC 27001).");
    expect(text).toContain(
      "The agency holds the certification results and will provide them to DoIT on request.",
    );
    expect(text).not.toContain("Met by agency");
    const encryption = blocks.findIndex(
      (block) =>
        block.type === "bullet" && block.text.startsWith("Encryption at rest and in transit:"),
    );
    expect(encryption).toBeGreaterThan(0);
    const encryptionFollows = blocks.slice(encryption + 1, encryption + 4);
    expect(
      encryptionFollows.some((block) => block.text === "Credited (SOC 2 and ISO/IEC 27001)."),
    ).toBe(true);
    const human = blocks.findIndex(
      (block) =>
        block.type === "bullet" &&
        block.text.startsWith("Human review before an output takes effect:"),
    );
    expect(human).toBeGreaterThan(0);
    const nextBullet = blocks.findIndex((block, index) => index > human && block.type === "bullet");
    const humanFollows = blocks.slice(human + 1, nextBullet === -1 ? undefined : nextBullet);
    expect(humanFollows.some((block) => block.text.startsWith("Credited ("))).toBe(false);
    const practice = blocks.find(
      (block) => block.type === "label" && block.text.startsWith("RP5 "),
    );
    expect(practice?.text).toContain("Credited (");
    expect(practice?.text).not.toContain("Met");
  });
});
