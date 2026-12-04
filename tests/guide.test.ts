import { readFileSync } from "node:fs";
import { PDFParse } from "pdf-parse";
import { describe, expect, it } from "vitest";
import { GUIDE, buildGuide } from "../src/guide/guide";
import { parseMarkdown } from "../src/guide/markdown";
import { guideToPdfBytes } from "../src/pdf/build-guide-pdf";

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
    expect(pdf.flat).toContain("What you will see");
    expect(pdf.raw).toContain("LiberationSans");
    expect(pdf.raw).toContain("/Outlines");
    expect(pdf.raw).toContain("/Subtype /Image");
    expect(pdf.raw).toContain("https://doit.maryland.gov/policies/ai/");
    expect(pdf.raw).toContain("/Dest");
  }, 30000);
});
