import { describe, expect, it } from "vitest";
import { MdAirfAudit } from "../src/content/md-airf/audit";
import { MdAirfCatalog } from "../src/content/md-airf/catalog";
import { MITIGATION_BY_ID } from "../src/content/rules";
import { buildReport } from "../src/engine/report";
import { buildExample } from "../src/examples/build";
import { EXAMPLES } from "../src/examples/catalog";

describe("MD-AIRF catalog pin", () => {
  it("fails when an option has no mitigation, a mitigation has no control, or a crosswalk cites an ISO or IEEE clause", () => {
    expect(MdAirfAudit.problems()).toEqual([]);
  });

  it("keeps quality checks and change limits beside the data-quality controls", () => {
    const action = MITIGATION_BY_ID["M-DATAQ"].action;
    expect(action).toContain(MdAirfCatalog.control("AIRF-DAT-01")?.statement);
    expect(action).toContain(MdAirfCatalog.control("AIRF-DAT-05")?.statement);
    expect(action).toContain("check quality on a set schedule");
    expect(action).toContain("let only named roles change");
  });

  it("prints the draft catalog version and MD-AIRF control IDs on the report", () => {
    const spec = EXAMPLES.find((item) => item.id === "state-claims-fraud-flag");
    expect(spec).toBeTruthy();
    const text = buildReport(buildExample(spec!))
      .blocks.map((block) => block.text)
      .join("\n");
    expect(text).toContain(MdAirfCatalog.pinLine());
    expect(text).toContain("draft 0.3.1");
    expect(text).toContain("not released");
    expect(text).toContain("not adopted State of Maryland policy");
    expect(text).toContain("AIRF-HUM-01");
    expect(text).toContain(MdAirfCatalog.practiceHeading());
    expect(text).not.toMatch(/ISO\s*\/?\s*IEC\s*27090|IEEE|\bcl\.\s*\d/);
  });
});
