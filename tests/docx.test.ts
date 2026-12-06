import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { reportToDocxBlob } from "../src/docx/build-docx";
import { buildReport, documentView, type ReportDocument } from "../src/engine/report";
import { buildScenario } from "../src/scenarios/build";
import { SCENARIOS } from "../src/scenarios/catalog";

async function documentXml(scenarioId: string, key: ReportDocument["key"]): Promise<string> {
  const scenario = SCENARIOS.find((item) => item.id === scenarioId);
  expect(scenario).toBeTruthy();
  const report = buildReport(buildScenario(scenario!));
  const part = report.documents.find((item) => item.key === key);
  expect(part).toBeTruthy();
  const blob = await reportToDocxBlob(documentView(report, part!));
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  return strFromU8(files["word/document.xml"]);
}

describe("Word report", () => {
  it("keeps Arial, real bullets, and boxed content controls for sign-off", async () => {
    const scenario = SCENARIOS.find((item) => item.id === "S01");
    expect(scenario).toBeTruthy();
    const report = buildReport(buildScenario(scenario!));
    const part = report.documents.find((item) => item.key === "executive");
    expect(part).toBeTruthy();
    const blob = await reportToDocxBlob(documentView(report, part!));
    const packed = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const xml = strFromU8(packed["word/document.xml"]);
    const footer = Object.entries(packed)
      .filter(([name]) => name.startsWith("word/footer"))
      .map(([, bytes]) => strFromU8(bytes))
      .join("\n");
    expect(footer).toContain("Maryland Department of Information Technology");
    expect(footer).toContain("PAGE");
    expect(footer).toContain("NUMPAGES");
    expect(Object.keys(packed).some((name) => name.startsWith("word/media/"))).toBe(true);
    expect(xml).toContain("a:blip");
    const evidence = await documentXml("S01", "evidence");
    expect(xml).toContain("Arial");
    expect(xml).not.toContain('w:sz w:val="24"');
    expect(xml).toContain("w:hyperlink");
    expect(xml).toContain('w:anchor="sec_summary"');
    expect(xml).toContain('w:anchor="sec_next"');
    expect(xml).not.toContain("sec_bluf");
    expect(xml).toContain("Contents");
    expect(xml).toContain("EFF6FB");
    expect(xml).toContain("162E51");
    expect(xml).toContain("Status: Ready.");
    expect(xml).toContain("Next steps");
    expect(xml).not.toContain("Bottom line up front");
    expect(xml).not.toContain("F4E3DB");
    expect(xml).toContain("No follow-up step is open.");
    expect(evidence).toContain("w:numPr");
    expect(xml).not.toContain("________");
    expect(xml).not.toContain("{{cc|");
    const fields = report.blocks.flatMap((block) => block.fields ?? []);
    expect((xml.match(/<w:sdt>/g) ?? []).length).toBe(fields.length);
    expect(xml).toContain('w:tag w:val="lead_signature"');
    expect(xml).not.toContain('w:alias w:val="Comment"');
    expect(xml).toContain('w:alias w:val="Agency Lead signature"');
    expect(xml).toContain("Alex Example");
    expect(xml).toContain("Program director");
    expect(xml).toContain("alex.example@example.gov");
    expect(xml).not.toContain('w:alias w:val="Yes ack_1"');
    expect(xml).not.toContain('w:alias w:val="No ack_1"');
    expect(xml).not.toContain("<w14:checkbox>");
    expect(xml).toContain("Priority");
    expect(xml).toContain("Recommended Practice");
    expect(xml).toContain("<w:tbl>");
  });

  it("shades the prohibited-use red flag as a danger alert", async () => {
    const xml = await documentXml("S20", "executive");
    expect(xml).toContain("Red flag: prohibited use.");
    expect(xml).toContain("The agency must stop that use and consult DoIT.");
    expect(xml).toContain("F4E3DB");
    expect(xml).toContain("B50909");
    expect(xml.indexOf("Red flag: prohibited use.")).toBeLessThan(
      xml.indexOf("Status: Not ready."),
    );
  });

  it("uses real Word heading styles, in document order", async () => {
    const xml = await documentXml("S01", "executive");
    const styles = [...xml.matchAll(/<w:pStyle w:val="(Title|Heading1|Heading2)"/g)].map(
      (match) => match[1],
    );
    expect(styles[0]).toBe("Title");
    expect(styles).toContain("Heading1");
    const evidence = await documentXml("S01", "evidence");
    const evidenceStyles = [
      ...evidence.matchAll(/<w:pStyle w:val="(Title|Heading1|Heading2)"/g),
    ].map((match) => match[1]);
    expect(evidenceStyles).toContain("Heading1");
    expect(evidenceStyles).toContain("Heading2");
    expect(evidenceStyles.indexOf("Heading2")).toBeGreaterThan(evidenceStyles.indexOf("Heading1"));
  });

  it("links each follow-up step to a bookmark in the same file", async () => {
    const evidence = await documentXml("S02", "evidence");
    const followup = await documentXml("S02", "followup");
    const bookmarks = new Set([...evidence.matchAll(/w:name="([^"]+)"/g)].map((match) => match[1]));
    expect(bookmarks.has("check_C9")).toBe(true);
    expect(bookmarks.has("sec_4")).toBe(true);
    expect(followup).toContain("Close C9, human oversight, which is not in place (Evidence, C9).");
    expect(followup).toContain("Owner:");
  });
});
