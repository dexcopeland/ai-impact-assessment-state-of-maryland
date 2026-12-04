import { describe, expect, it } from "vitest";
import { MITIGATIONS } from "../src/content/rules";
import type { LiveMitigation } from "../src/engine/model";
import { MitigationPriority } from "../src/engine/mitigation-priority";
import { evaluate } from "../src/engine/evaluate";
import { buildReport } from "../src/engine/report";
import { buildBluf } from "../src/engine/bluf";
import { buildScenario } from "../src/scenarios/build";
import { SCENARIOS } from "../src/scenarios/catalog";

function live(id: string, overrides: Partial<LiveMitigation> = {}): LiveMitigation {
  return {
    id,
    title: id,
    action: "Do this.",
    owner: "Agency Lead",
    sources: [],
    remaining: "",
    timing: "Before deployment",
    rpOnly: MITIGATIONS.find((item) => item.id === id)?.rpOnly ?? false,
    covers: [],
    quotes: [],
    ...overrides,
  };
}

function ids(list: LiveMitigation[], statuses: Record<string, string> = {}): string[] {
  const items = Object.entries(statuses).map(([mitigation, status]) => ({ mitigation, status }));
  return MitigationPriority.sort(list, items).map((item) => item.id);
}

describe("mitigation priority", () => {
  it("puts a prohibited use before every other band", () => {
    const ordered = ids(
      [
        live("M-REVIEW", { covers: ["G4"], timing: "Before use" }),
        live("M-PROHIBITED", { timing: "Ongoing" }),
        live("M-ONGOING", { timing: "Ongoing" }),
      ],
      { "M-REVIEW": "Gap" },
    );
    expect(ordered[0]).toBe("M-PROHIBITED");
    expect(ordered.at(-1)).toBe("M-ONGOING");
    expect(MITIGATIONS.find((item) => item.id === "M-PROHIBITED")?.capBand).toBe(0);
    expect(MITIGATIONS.find((item) => item.id === "M-ONGOING")?.capBand).toBe(9);
  });

  it("puts a required control before a recommended practice in the same band", () => {
    const ordered = ids(
      [
        live("M-TRAIN", { timing: "Before use", covers: [] }),
        live("M-NOTICE", { timing: "Ongoing", covers: [] }),
      ],
      { "M-TRAIN": "Not yet", "M-NOTICE": "Partial" },
    );
    expect(ordered).toEqual(["M-NOTICE", "M-TRAIN"]);
    expect(MITIGATIONS.find((item) => item.id === "M-NOTICE")?.rpOnly).toBe(false);
    expect(MITIGATIONS.find((item) => item.id === "M-TRAIN")?.rpOnly).toBe(true);
  });

  it("puts Gap and Not yet before Partial when the other keys tie", () => {
    const ordered = ids(
      [live("M-NOTICE", { timing: "Before use" }), live("M-ACCURACY", { timing: "Ongoing" })],
      { "M-NOTICE": "Partial", "M-ACCURACY": "Gap" },
    );
    expect(ordered).toEqual(["M-ACCURACY", "M-NOTICE"]);
    expect(MitigationPriority.statusRank("Not yet")).toBe(MitigationPriority.statusRank("Gap"));
    expect(MitigationPriority.statusRank("Partly in place")).toBe(
      MitigationPriority.statusRank("Partial"),
    );
    expect(MitigationPriority.statusRank("Gap")).toBeLessThan(
      MitigationPriority.statusRank("Partial"),
    );
  });

  it("keeps that order on the evaluation and shows every row without a sign-off", () => {
    const spec = SCENARIOS.find((item) => item.id === "S02");
    expect(spec).toBeTruthy();
    const file = buildScenario(spec!);
    file.answers.q7b_prohibited = ["none"];
    file.answers.q12_outside = "yes";
    file.answers.st12a = "general";
    file.answers.st12b = "set_path";
    file.answers.st12b__evidence =
      "Example agency file shows the control for this fictional assessment.";
    file.answers.st11d = "none";
    file.answers.st21a = "vendor_only";
    const result = evaluate(file);
    expect(result.mitigations.map((item) => item.id)).toEqual(
      MitigationPriority.sort(result.mitigations, result.items).map((item) => item.id),
    );
    expect(result.mitigations.at(-1)?.id).toBe("M-ONGOING");
    const notice = result.mitigations.findIndex((item) => item.id === "M-NOTICE");
    const train = result.mitigations.findIndex((item) => item.id === "M-TRAIN");
    const accuracy = result.mitigations.findIndex((item) => item.id === "M-ACCURACY");
    expect(notice).toBeGreaterThanOrEqual(0);
    expect(train).toBeGreaterThan(notice);
    expect(accuracy).toBeGreaterThanOrEqual(0);
    expect(accuracy).toBeLessThan(notice);
    expect(result.mitigations.length).toBeGreaterThan(3);

    file.answers.q7b_prohibited = ["social_scoring"];
    const prohibited = evaluate(file);
    expect(prohibited.mitigations[0]?.id).toBe("M-PROHIBITED");
    expect(buildBluf(prohibited).steps.some((step) => step.link === "mit_1")).toBe(true);

    const report = buildReport(file);
    const executive = report.documents.find((item) => item.key === "executive");
    const table = executive?.blocks.find(
      (block) => block.type === "table" && block.columns?.[0] === "Priority",
    );
    expect(table?.columns).toEqual(["Priority", "Risk", "Recommended Practice", "MD-AIRF IDs"]);
    expect(table?.text).toBe("Open mitigations in priority order.");
    expect(table?.rows).toHaveLength(prohibited.mitigations.length);
    table?.rows?.forEach((row, index) => {
      const mitigation = prohibited.mitigations[index];
      expect(mitigation).toBeTruthy();
      const action = mitigation!.action.trim();
      const practice = /[.!?]$/.test(action) ? action : `${action}.`;
      expect(row.cells[0]?.text).toBe(String(index + 1));
      expect(row.anchor).toBe(`mit_${index + 1}`);
      expect(row.cells[2]?.text).toBe(practice);
      expect(row.cells[3]?.text).toContain(mitigation!.sources[0]);
    });
    expect(
      report.blocks.filter((block) => block.type === "sign").map((block) => block.signId),
    ).toEqual(["lead"]);
    expect(report.checks.some((check) => check.id === "section9")).toBe(false);
    expect(
      report.blocks.some((block) =>
        (block.fields ?? []).some((field) => field.name.startsWith("ack_")),
      ),
    ).toBe(false);
  });
});
