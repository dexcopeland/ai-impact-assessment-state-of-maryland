/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import type { Result } from "axe-core";
import indexJson from "../examples/index.json";
import { AssessmentApp } from "../src/ui/AssessmentApp";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

const exampleIndex = indexJson as {
  groups: { examples: { id: string; file: string }[] }[];
};

const exampleModules = import.meta.glob("../examples/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

class AxeCheck {
  static async serious(): Promise<Result[]> {
    const results = await axe.run(document, { resultTypes: ["violations"] });
    return results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
  }

  static summary(violations: Result[]): string {
    return violations
      .map((violation) => {
        const nodes = violation.nodes
          .slice(0, 3)
          .map((node) => node.target.join(" "))
          .join("; ");
        return `${violation.impact} ${violation.id}: ${violation.help} [${nodes}]`;
      })
      .join("\n");
  }
}

function loadedExample(): { file: string; raw: unknown } {
  const entry = exampleIndex.groups.flatMap((group) => group.examples)[0];
  if (!entry) throw new Error("No example to audit.");
  const key = Object.keys(exampleModules).find((item) => item.endsWith(`/${entry.file}`));
  if (!key) throw new Error(`Missing example file ${entry.file}.`);
  return { file: entry.file, raw: structuredClone(exampleModules[key]) };
}

async function uploadExample(user: ReturnType<typeof userEvent.setup>) {
  await openStart(user);
  const loaded = loadedExample();
  await user.upload(
    screen.getByLabelText("Answers JSON file"),
    new File([JSON.stringify(loaded.raw)], loaded.file, { type: "application/json" }),
  );
  await screen.findByRole("heading", { level: 2, name: /Section 1/ });
}

async function advanceUntil(
  user: ReturnType<typeof userEvent.setup>,
  ready: () => boolean,
): Promise<void> {
  for (let step = 0; step < 24 && !ready(); step += 1) {
    const review = screen.queryByRole("button", { name: "Review and create draft" });
    const next = review ?? screen.getByRole("button", { name: "Save and continue" });
    await user.click(next);
  }
  expect(ready()).toBe(true);
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "#/";
  document.documentElement.lang = "en";
  // index.html sets the title. jsdom does not load that file, so the test
  // sets the same title and the document-title rule still runs.
  document.title = "Maryland Algorithmic Impact Assessment";
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = "#/";
});

async function openStart(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Start an assessment" }));
  await screen.findByRole("heading", { level: 2, name: "Start an assessment" });
}

describe("axe", () => {
  it("has no serious or critical violations on the landing page", async () => {
    render(<AssessmentApp />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Maryland Algorithmic Impact Assessment" }),
    ).toBeVisible();
    const violations = await AxeCheck.serious();
    expect(violations, AxeCheck.summary(violations)).toEqual([]);
  });

  it("has no serious or critical violations on the start screen", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    await openStart(user);
    const violations = await AxeCheck.serious();
    expect(violations, AxeCheck.summary(violations)).toEqual([]);
  });

  it("has no serious or critical violations on the guide", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    await user.click(screen.getByRole("button", { name: "Read the guide" }));
    expect(screen.getByRole("heading", { level: 2, name: "How to Use This Tool" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Contents" })).toBeVisible();
    const violations = await AxeCheck.serious();
    expect(violations, AxeCheck.summary(violations)).toEqual([]);
  });

  it("has no serious or critical violations on a mid-form section", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    await uploadExample(user);
    await advanceUntil(user, () =>
      /Section 5:/.test(screen.getByRole("heading", { level: 2 }).textContent ?? ""),
    );
    const violations = await AxeCheck.serious();
    expect(violations, AxeCheck.summary(violations)).toEqual([]);
  }, 30000);

  it("has no serious or critical violations on the report", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    await uploadExample(user);
    await advanceUntil(user, () =>
      Boolean(screen.queryByRole("heading", { level: 2, name: "Draft report" })),
    );
    const violations = await AxeCheck.serious();
    expect(violations, AxeCheck.summary(violations)).toEqual([]);
  }, 30000);
});
