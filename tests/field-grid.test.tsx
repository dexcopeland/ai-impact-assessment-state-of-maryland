/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { activeSections } from "../src/content/form";
import { FORM_VERSION, RULES_VERSION, SCHEMA_VERSION, type AnswerFile } from "../src/content/types";
import { RecheckAcknowledgement } from "../src/engine/recheck";
import { FormScreen } from "../src/ui/screens";
import { FieldGrid } from "../src/ui/shell";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

function draft(answers: AnswerFile["answers"]): AnswerFile {
  return {
    schema_version: SCHEMA_VERSION,
    form_version: FORM_VERSION,
    rules_version: RULES_VERSION,
    answers,
  };
}

function show(answers: AnswerFile["answers"], sectionId: string) {
  const file = draft(answers);
  const sectionIndex = activeSections(answers).findIndex((section) => section.id === sectionId);
  render(
    <TooltipProvider>
      <FormScreen
        file={file}
        sectionIndex={sectionIndex}
        formError=""
        saveNote=""
        onAnswer={() => undefined}
        onBack={() => undefined}
        onNext={() => undefined}
      />
    </TooltipProvider>,
  );
}

afterEach(() => {
  cleanup();
});

describe("two-column field grid", () => {
  it("pairs fields and reserves a helper slot in every column", () => {
    expect(FieldGrid.pairs(["a", "b", "c"])).toEqual([["a", "b"], ["c"]]);
    show({ q5_builder: "vendor_product" }, "system");

    const vendor = screen.getByRole("textbox", { name: "Vendor" });
    const product = screen.getByRole("textbox", { name: "Product" });
    const version = screen.getByRole("textbox", { name: "Version" });
    const changes = screen.getByRole("textbox", { name: "What the agency built or changed" });

    expect(vendor).toHaveAttribute("aria-describedby", "q5_vendor-help");
    expect(product).not.toHaveAttribute("aria-describedby");
    expect(version).not.toHaveAttribute("aria-describedby");
    expect(changes).toHaveAttribute("aria-describedby", "q5_changes-help");
    expect(document.getElementById("q5_vendor-help")).toHaveTextContent(
      "Copied into the inventory record.",
    );

    const vendorGrid = vendor.closest("[data-field-grid]");
    const changesGrid = changes.closest("[data-field-grid]");
    expect(vendorGrid).toBeTruthy();
    expect(vendorGrid).not.toBe(changesGrid);
    expect(vendorGrid).toHaveClass("md:grid-rows-[auto_auto_auto]");
    expect(product.closest("[data-field-grid]")).toBe(vendorGrid);
    expect(version.closest("[data-field-grid]")).toBe(changesGrid);

    for (const grid of [vendorGrid, changesGrid]) {
      const slots = grid?.querySelectorAll("[data-field-slot='help']") ?? [];
      expect(slots).toHaveLength(2);
      expect(slots[0]).toHaveClass("md:col-start-1", "md:row-start-2");
      expect(slots[1]).toHaveClass("md:col-start-2", "md:row-start-2");
    }
    expect(vendor.closest("div")).toHaveClass("md:row-start-3");
    expect(product.closest("div")).toHaveClass("md:row-start-3");
  });
});

describe("re-check acknowledgement checkbox", () => {
  it("asks for one required acknowledgement and does not offer the old scale", () => {
    show({}, "risks");
    const box = screen.getByRole("checkbox", {
      name: RecheckAcknowledgement.wording,
    });
    expect(box).not.toBeChecked();
    expect(screen.getByText("Re-check triggers (required)")).toBeVisible();
    expect(screen.getByText("Recommended practice (RP8).")).toBeVisible();
    expect(document.body.textContent).not.toMatch(
      /Nothing triggers a re-check|yearly reassessment only|All four changes trigger/,
    );
  });
});
