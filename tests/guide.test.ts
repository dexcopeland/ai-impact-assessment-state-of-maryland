import { readFileSync } from "node:fs";
import { PDFParse } from "pdf-parse";
import { describe, expect, it } from "vitest";
import { buildReport, reportFileStem } from "../src/engine/report";
import { GUIDE, buildGuide, guideSection } from "../src/guide/guide";
import { parseMarkdown, runsText } from "../src/guide/markdown";
import { guideToPdfBytes } from "../src/pdf/build-guide-pdf";
import { reportToPdfBytes } from "../src/pdf/build-pdf";
import { NEXT_STEPS_TITLE, nextStepsView } from "../src/report/next-steps";
import { buildScenario } from "../src/scenarios/build";
import { SCENARIOS } from "../src/scenarios/catalog";

const markdown = readFileSync(new URL("../docs/user-guide.md", import.meta.url), "utf8");

async function pdfText(bytes: Uint8Array) {
  const parser = new PDFParse({ data: Uint8Array.from(bytes) });
  const text = await parser.getText();
  const info = await parser.getInfo();
  await parser.destroy();
  return {
    flat: text.text.replace(/\s+/g, " "),
    pages: info.total,
    raw: Buffer.from(bytes).toString("latin1"),
  };
}

/** Every sentence of the guide as plain text, with no Markdown. */
function guidePlain(): string {
  return GUIDE.nodes
    .flatMap((node) => {
      if (node.kind === "paragraph") return [runsText(node.runs)];
      if (node.kind === "list") return node.items.map((item) => runsText(item));
      if (node.kind === "table") return node.rows.flat().map((cell) => runsText(cell));
      return [];
    })
    .join("\n");
}

describe("user guide source", () => {
  it("parses every line of docs/user-guide.md with no unsupported Markdown", () => {
    expect(GUIDE.issues).toEqual([]);
    expect(GUIDE.title).toBe("How to Use This Tool");
    const sections = markdown
      .split("\n")
      .filter((line) => /^##\s/.test(line))
      .map((line) => line.replace(/^##\s+/, ""))
      .filter((text) => text !== "Contents");
    expect(GUIDE.headings.filter((item) => item.level === 2).map((item) => item.text)).toEqual(
      sections,
    );
    const subsections = markdown.split("\n").filter((line) => /^###\s/.test(line)).length;
    expect(GUIDE.headings.filter((item) => item.level === 3)).toHaveLength(subsections);
    expect(GUIDE.nodes.filter((node) => node.kind === "contents")).toHaveLength(1);
  });

  it("names the problems a test should catch", () => {
    const guide = buildGuide(
      [
        "# Title",
        "",
        "## Contents",
        "",
        "- [One](#one)",
        "",
        "## One",
        "",
        "See [nowhere](#missing) and *this*.",
        "",
        "## Two",
        "",
        "![Alt](images/unknown.png)",
        "",
        "#### Too deep",
      ].join("\n"),
    );
    expect(guide.issues).toEqual([
      "Unsupported inline Markdown: and *this*.",
      "Heading deeper than level 3: #### Too deep",
      expect.stringContaining("The Contents list does not match the level 2 headings"),
      "Link to a missing heading: #missing",
      "Image not in GUIDE_IMAGES: images/unknown.png",
    ]);
  });

  it("uses GitHub heading ids, so the Markdown Contents links match", () => {
    const parsed = parseMarkdown(
      "## Who should use it, and when\n\n## Who should use it, and when",
    );
    expect(parsed.nodes.map((node) => (node.kind === "heading" ? node.id : ""))).toEqual([
      "who-should-use-it-and-when",
      "who-should-use-it-and-when-1",
    ]);
    expect(GUIDE.headings[0]).toEqual({
      id: "guide-what-this-tool-is-for",
      text: "What this tool is for",
      level: 2,
    });
  });
});

describe("guide PDF", () => {
  it("builds a letter-size PDF of the same guide with a contents list and bookmarks", async () => {
    const { bytes, missing } = await guideToPdfBytes(GUIDE, "4 December 2026");
    expect(missing).toEqual([]);
    expect(Buffer.from(bytes.subarray(0, 5)).toString("utf8")).toBe("%PDF-");
    const pdf = await pdfText(bytes);
    expect(pdf.pages).toBeGreaterThan(3);
    expect(pdf.flat).toContain(GUIDE.title);
    expect(pdf.flat).toContain("Page 1 of");
    expect(pdf.flat).toContain("Maryland Department of Information Technology");
    expect(pdf.flat).toContain("4 December 2026");
    expect(pdf.flat).toContain("Maryland Algorithmic Impact Assessment · How to Use This Tool");
    expect(pdf.flat).toContain(GUIDE.contentsTitle);
    for (const heading of GUIDE.headings) expect(pdf.flat).toContain(heading.text);
    expect(pdf.flat).toContain(
      "Start a new assessment. This clears the copy stored in this browser.",
    );
    expect(pdf.flat).toContain("Ready with conditions");
    expect(pdf.raw).toContain("LiberationSans");
    expect(pdf.raw).toContain("/Outlines");
    expect(pdf.raw).toContain("/Subtype /Image");
    expect(pdf.raw).toContain("https://doit.maryland.gov/policies/ai/");
    expect(pdf.raw).toContain("/Dest");
  }, 30000);
});

describe("What to Do Next", () => {
  const scenario = SCENARIOS.find((item) => item.id === "S01");
  const report = buildReport(buildScenario(scenario!));
  const stem = reportFileStem(report.systemName);
  const names = [
    `${stem}-0-What-to-Do-Next.pdf`,
    `${stem}-1-Executive-Summary.pdf`,
    `${stem}-1-Executive-Summary.docx`,
  ];
  const listed = ["0-What-to-Do-Next.pdf", "1-Executive-Summary.pdf and 1-Executive-Summary.docx"];

  it("takes every sentence about the files, sending, keeping, and reassessing from the guide", () => {
    const view = nextStepsView(report, names);
    expect(view.documentTitle).toBe(NEXT_STEPS_TITLE);
    const plain = guidePlain();
    const table = view.blocks.find((block) => block.type === "table");
    expect(table?.columns).toEqual(["Document", "What it is", "What to do with it"]);
    expect(table?.rows?.map((row) => row.cells[0].text)).toEqual(
      report.documents.map((part) => part.title),
    );
    for (const row of table?.rows ?? []) {
      for (const cell of row.cells.slice(1)) expect(plain).toContain(cell.text);
    }
    const fromGuide = view.blocks.filter(
      (block) => block.type === "step" || (block.type === "bullet" && !listed.includes(block.text)),
    );
    expect(fromGuide.length).toBeGreaterThan(8);
    for (const block of fromGuide) expect(plain).toContain(block.text);
    expect(
      view.blocks.filter((block) => block.type === "bullet").map((block) => block.text),
    ).toEqual([
      ...listed,
      ...guideSection(GUIDE, "When to reassess").flatMap((node) =>
        node.kind === "list" ? node.items.map((item) => runsText(item)) : [],
      ),
    ]);
  });

  it("builds a short PDF that covers the files, who gets them, and the reassessment triggers", async () => {
    const { bytes, warnings } = await reportToPdfBytes(nextStepsView(report, names));
    expect(warnings).toEqual([]);
    const pdf = await pdfText(bytes);
    expect(pdf.pages).toBeLessThanOrEqual(3);
    expect(pdf.flat).toContain(`${NEXT_STEPS_TITLE}: ${report.systemName}`);
    expect(pdf.flat).toContain(
      "Agency draft — not approval. Send DoIT the signed Executive Summary.",
    );
    expect(pdf.flat).toContain("Files in this zip");
    expect(pdf.flat).toContain(`File names. Each starts with ${stem}.`);
    for (const line of listed) expect(pdf.flat).toContain(line);
    expect(pdf.flat).toContain("Send DoIT a copy of the signed Executive Summary.");
    expect(pdf.flat).toContain("Keep it in the agency's records.");
    expect(pdf.flat).toContain("When to reassess");
    for (const trigger of [
      "The model version",
      "The data",
      "The tools or permissions",
      "The use",
      "at least once a year, within 12 months of the last assessment",
    ]) {
      expect(pdf.flat).toContain(trigger);
    }
    expect(pdf.flat).toContain("Page 1 of");
    expect(pdf.flat).toContain(report.reportDate);
  }, 30000);
});
