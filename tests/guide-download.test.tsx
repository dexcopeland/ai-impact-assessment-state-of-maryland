/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { AssessmentApp } from "../src/ui/AssessmentApp";
import { downloadGuidePdf } from "../src/ui/guide-download";

vi.mock("../src/ui/guide-download", () => ({
  downloadGuidePdf: vi.fn(async () => "Guide downloaded as a PDF."),
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "#/";
  vi.mocked(downloadGuidePdf).mockClear();
});

afterEach(() => {
  cleanup();
  window.location.hash = "#/";
});

describe("Download guide (PDF)", () => {
  it("downloads the guide from the landing page and the guide page and says so", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    const landing = screen.getByRole("button", { name: "Download guide (PDF)" });
    expect(landing).toHaveAccessibleDescription("");
    await user.click(landing);
    expect(downloadGuidePdf).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Guide downloaded as a PDF.")).toBeInTheDocument();
    expect(landing).toHaveAccessibleDescription("Guide downloaded as a PDF.");

    await user.click(screen.getByRole("button", { name: "Read the guide" }));
    await user.click(screen.getByRole("button", { name: "Download guide (PDF)" }));
    expect(downloadGuidePdf).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("Guide downloaded as a PDF.")).toBeInTheDocument();
  });
});
