/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import indexJson from "../examples/index.json";
import { activeSections, sectionHeading } from "../src/content/form";
import { evaluate } from "../src/engine/evaluate";
import { GUIDE } from "../src/guide/guide";
import { type AnswerFile } from "../src/content/types";
import { AssessmentApp } from "../src/ui/AssessmentApp";
import { sectionStepLabel } from "../src/ui/form-model";
import { HashRoute } from "../src/ui/route";
import { normalizeFile } from "../src/ui/storage";

// jsdom has no ResizeObserver; the sticky-header effect needs the constructor to exist.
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

/** The same eager JSON modules the app itself uses to load example drafts. */
const exampleModules = import.meta.glob("../examples/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

interface LoadedExample {
  entry: { id: string; file: string };
  draft: AnswerFile;
  rawContent: unknown;
  mitigations: number;
}

/** Pick the first example that leaves mitigations open, so the report has acks to edit. */
function pickExampleWithAcks(): LoadedExample {
  for (const entry of exampleIndex.groups.flatMap((group) => group.examples)) {
    const key = Object.keys(exampleModules).find((item) => item.endsWith(`/${entry.file}`));
    if (!key) throw new Error(`Missing example file ${entry.file}.`);
    const rawContent = structuredClone(exampleModules[key]);
    const draft = normalizeFile(rawContent);
    const { mitigations } = evaluate(draft);
    if (mitigations.length > 0) {
      return { entry, draft, rawContent, mitigations: mitigations.length };
    }
  }
  throw new Error("No example carries unclosed mitigations.");
}

function storedDraft(): Record<string, unknown> {
  const raw = localStorage.getItem("md-aia-draft-v1");
  if (!raw) throw new Error("The browser copy is missing.");
  return JSON.parse(raw) as Record<string, unknown>;
}

const NAME_LABEL = "Name of the AI system (required)";
const GUIDE_TITLE = "How to Use This Tool";

function buttonName(label: string): RegExp {
  return new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
}

function systemIndex(loaded: LoadedExample): number {
  const index = sectionNames(loaded).findIndex((name) => name.includes("The AI system"));
  if (index < 0) throw new Error("The AI system section is missing.");
  return index;
}

/** The per-section headings, in the order the app shows them for this draft. */
function sectionNames(loaded: LoadedExample): string[] {
  return activeSections(loaded.draft.answers).map((section, index) =>
    sectionHeading(index, section.title),
  );
}

/** Step forward to a section. The first click on a blank section warns and stays; the second completes the advance. */
async function advanceTo(
  user: ReturnType<typeof userEvent.setup>,
  loaded: LoadedExample,
  target: number,
) {
  const names = sectionNames(loaded);
  for (let clicks = 0; clicks < names.length * 3; clicks++) {
    const headingName = screen.getByRole("heading", { level: 2 }).textContent ?? "";
    if (headingName === names[target]) return;
    if (!names.includes(headingName)) break;
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
  }
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(names[target]);
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "#/";
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = "#/";
});

async function openStart(user: ReturnType<typeof userEvent.setup>) {
  const launch = screen.queryByRole("button", { name: "Start an assessment" });
  if (launch) await user.click(launch);
  await screen.findByRole("heading", { level: 2, name: "Start an assessment" });
}

async function uploadExample(user: ReturnType<typeof userEvent.setup>, loaded: LoadedExample) {
  await openStart(user);
  await user.upload(
    screen.getByLabelText("Answers JSON file"),
    new File([JSON.stringify(loaded.rawContent)], loaded.entry.file, { type: "application/json" }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { level: 2, name: "Section 1: High-risk intake" }),
    ).toBeInTheDocument(),
  );
}

describe("AssessmentApp", () => {
  it("opens on the landing page and moves focus when Start opens the start screen", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    expect(document.activeElement?.id).not.toBe("section-heading");
    expect(
      screen.getByRole("heading", { level: 2, name: "Maryland Algorithmic Impact Assessment" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/already classified as high-risk/)).toBeInTheDocument();
    expect(
      screen.getByText("The page writes the draft with fixed rules. Nothing is sent to a server."),
    ).toBeInTheDocument();
    expect(screen.getByText(/agency draft, not an approval/)).toBeInTheDocument();
    expect(screen.getByRole("list")).toHaveTextContent("ServiceNow request number (RITM)");
    expect(screen.getByRole("link", { name: "Guide" })).toHaveAttribute("href", "#/guide");

    await user.click(screen.getByRole("button", { name: "Start an assessment" }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Start an assessment" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start a new assessment" })).toBeInTheDocument();
    expect(screen.getByLabelText("Answers JSON file")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Sections" })).toHaveAttribute("tabindex", "0");
    expect(document.activeElement?.id).toBe("section-heading");
  });

  it("opens the guide and returns with the browser back button", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    expect(screen.getByRole("button", { name: "Download guide (PDF)" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Read the guide" }));
    expect(window.location.hash).toBe("#/guide");
    expect(screen.getByRole("heading", { level: 2, name: GUIDE_TITLE })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download guide (PDF)" })).toBeInTheDocument();
    expect(document.activeElement?.id).toBe("section-heading");

    window.history.back();
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Maryland Algorithmic Impact Assessment",
      }),
    ).toBeInTheDocument();
  });

  it("renders the whole user guide with a contents list of in-page links", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    await user.click(screen.getByRole("link", { name: "Guide" }));
    const contents = screen.getByRole("navigation", { name: "Contents" });
    const links = within(contents).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(
      GUIDE.headings.map((heading) => heading.text),
    );
    for (const [index, heading] of GUIDE.headings.entries()) {
      expect(HashRoute.anchorId(links[index].getAttribute("href") ?? "")).toBe(heading.id);
      const target = document.getElementById(heading.id);
      expect(target?.tagName).toBe(heading.level === 2 ? "H3" : "H4");
      expect(target).toHaveTextContent(heading.text);
    }
    const levels = [...document.querySelectorAll("#guide :is(h1, h2, h3, h4, h5, h6)")].map(
      (node) => Number(node.tagName.slice(1)),
    );
    expect(levels[0]).toBe(2);
    for (let index = 1; index < levels.length; index += 1) {
      expect(levels[index] - levels[index - 1]).toBeLessThanOrEqual(1);
    }
    expect(screen.getByRole("table")).toHaveTextContent("Ready with conditions");
    expect(screen.getAllByRole("img").length).toBeGreaterThan(0);
    for (const external of screen.getAllByRole("link", { name: /CONTRIBUTING\.md/ })) {
      expect(external).toHaveAttribute(
        "href",
        expect.stringMatching(/^https:\/\/github\.com\/.+\/blob\/main\/CONTRIBUTING\.md$/),
      );
      expect(external).toHaveAttribute("target", "_blank");
      expect(external).toHaveAccessibleName(/^CONTRIBUTING\.md ?\(opens in a new tab\)$/);
    }
  });

  it("moves focus to a guide section from the contents and keeps the guide route", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    await user.click(screen.getByRole("button", { name: "Read the guide" }));
    const contents = screen.getByRole("navigation", { name: "Contents" });

    await user.click(within(contents).getByRole("link", { name: "Prohibited uses" }));
    const prohibited = screen.getByRole("heading", { level: 3, name: "Prohibited uses" });
    expect(window.location.hash).toBe("#/guide");
    expect(prohibited).toHaveAttribute("tabindex", "-1");
    expect(prohibited).toHaveFocus();

    await user.click(within(contents).getByRole("link", { name: "When to reassess" }));
    expect(screen.getByRole("heading", { level: 4, name: "When to reassess" })).toHaveFocus();
    expect(window.location.hash).toBe("#/guide");

    await user.click(screen.getByRole("link", { name: "below" }));
    expect(prohibited).toHaveFocus();
    expect(window.location.hash).toBe("#/guide");

    within(contents).getByRole("link", { name: "Vendor certifications" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("heading", { level: 3, name: "Vendor certifications" })).toHaveFocus();
    expect(window.location.hash).toBe("#/guide");
    expect(screen.getByRole("heading", { level: 2, name: GUIDE_TITLE })).toBeInTheDocument();
  });

  it("keeps the in-progress section when Guide is opened and the back button returns", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);
    await openStart(user);
    await user.click(screen.getByRole("button", { name: "Start a new assessment" }));
    const ritm = screen.getByLabelText("ServiceNow request number (RITM) (required)");
    await user.type(ritm, "RITM0012345");
    await user.click(screen.getByRole("link", { name: "Guide" }));
    expect(screen.getByRole("heading", { level: 2, name: GUIDE_TITLE })).toBeInTheDocument();
    expect(
      screen.queryByLabelText("ServiceNow request number (RITM) (required)"),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Home" }));
    expect(
      screen.getByRole("dialog", { name: "Save a draft before going home?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.getByRole("heading", { level: 2, name: GUIDE_TITLE })).toBeInTheDocument();

    window.history.back();
    expect(await screen.findByLabelText("ServiceNow request number (RITM) (required)")).toHaveValue(
      "RITM0012345",
    );
    expect(screen.getByRole("heading", { level: 2, name: /Section 1/ })).toBeInTheDocument();
  });

  it("keeps every keystroke in the browser as the answers change", async () => {
    const user = userEvent.setup();
    const loaded = pickExampleWithAcks();
    render(<AssessmentApp />);
    await uploadExample(user, loaded);
    await advanceTo(user, loaded, systemIndex(loaded));

    const name = screen.getByLabelText<HTMLInputElement>(NAME_LABEL);
    await user.type(name, "XZ");

    expect(JSON.parse(localStorage.getItem("md-aia-draft-v1")!).answers.q4_name).toBe(
      `${loaded.draft.answers["q4_name"]}XZ`,
    );
  });

  it("announces that the browser did not keep the draft and keeps the answers on screen", async () => {
    const denied: Pick<Storage, "getItem" | "setItem" | "removeItem"> = {
      getItem: () => null,
      setItem: () => {
        throw new Error("storage quota reached");
      },
      removeItem: () => undefined,
    };
    const native = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    if (native)
      Object.defineProperty(globalThis, "localStorage", { configurable: true, value: denied });
    try {
      const user = userEvent.setup();
      render(<AssessmentApp />);

      await openStart(user);
      await user.click(screen.getByRole("button", { name: "Start a new assessment" }));
      await user.type(
        screen.getByLabelText("ServiceNow request number (RITM) (required)"),
        "RITM0012345",
      );

      expect(screen.getAllByText(/This browser did not keep that draft/).length).toBeGreaterThan(0);
      expect(screen.getByLabelText("ServiceNow request number (RITM) (required)")).toHaveValue(
        "RITM0012345",
      );
    } finally {
      if (native) Object.defineProperty(globalThis, "localStorage", native);
    }
  });

  it("keeps the skip link, a focusable main, and heading-named question cards in the tree", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);

    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(skip).toHaveAttribute("href", "#main");
    expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");

    await openStart(user);
    await user.click(screen.getByRole("button", { name: "Start a new assessment" }));
    await user.click(screen.getByRole("link", { name: "Skip to content" }));
    expect(window.location.hash).toBe("#/start");
    expect(screen.getByRole("main")).toHaveFocus();
    expect(screen.getByRole("heading", { level: 2, name: /Section 1/ })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Guide" }));
    expect(screen.getByRole("heading", { level: 2, name: GUIDE_TITLE })).toBeInTheDocument();
    window.history.back();
    expect(await screen.findByRole("heading", { level: 2, name: /Section 1/ })).toBeInTheDocument();
    const cardHeadings = screen.getAllByRole("heading", { level: 3, name: /Question \d+/ });
    expect(cardHeadings.map((heading) => heading.textContent)).toEqual([
      "Question 1",
      "Question 2",
      "Question 3",
      "Question 4",
    ]);
  });

  it("warns once with Still blank, then continues to the next section on the second Continue", async () => {
    const user = userEvent.setup();
    render(<AssessmentApp />);

    await openStart(user);
    await user.click(screen.getByRole("button", { name: "Start a new assessment" }));
    expect(screen.getByRole("heading", { level: 2, name: /Section 1/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(screen.getByText("Still blank")).toBeInTheDocument();
    expect(screen.getByText(/A blank answer counts as a gap/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /Section 1/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(screen.getByRole("heading", { level: 2, name: /Section 2/ })).toBeInTheDocument();
    expect(screen.queryByText("Still blank")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
  });

  it("offers the browser copy again after leaving, and restoring keeps the typed answers", async () => {
    const user = userEvent.setup();
    const loaded = pickExampleWithAcks();
    render(<AssessmentApp />);
    await uploadExample(user, loaded);
    await advanceTo(user, loaded, systemIndex(loaded));
    await user.type(screen.getByLabelText(NAME_LABEL), "XZ");
    await user.click(screen.getByRole("button", { name: "Home" }));
    expect(
      screen.getByRole("dialog", { name: "Save a draft before going home?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Leave without saving" }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Maryland Algorithmic Impact Assessment" }),
    ).toBeInTheDocument();
    await openStart(user);
    expect(screen.getByRole("button", { name: "Continue saved draft" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue saved draft" }));
    await advanceTo(user, loaded, systemIndex(loaded));
    expect(String((storedDraft().answers as Record<string, unknown>).q4_name).endsWith("XZ")).toBe(
      true,
    );
    expect(screen.getByLabelText<HTMLInputElement>(NAME_LABEL).value.endsWith("XZ")).toBe(true);
  });

  it("opens the draft report from a finished example and keeps the sign-off edits in the saved file", async () => {
    const user = userEvent.setup();
    const loaded = pickExampleWithAcks();
    render(<AssessmentApp />);
    await uploadExample(user, loaded);

    const sections = activeSections(loaded.draft.answers);
    const lastIndex = sections.length - 1;
    const stepLabel = sectionStepLabel(lastIndex, sections[lastIndex]!.title);
    await user.click(screen.getByRole("button", { name: buttonName(stepLabel) }));
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: sectionHeading(lastIndex, sections[lastIndex]!.title),
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Review and create draft" }));

    expect(screen.getByRole("heading", { name: "Draft report" })).toBeInTheDocument();
    const contents = screen.getByRole("link", { name: "The AI system" });
    expect(contents).toHaveAttribute("href", "#sec_1");
    await user.click(contents);
    expect(window.location.hash).toBe("#/start");
    const section = document.getElementById("sec_1");
    expect(section).toHaveAttribute("tabindex", "-1");
    expect(section).toHaveFocus();
    const row = document.querySelector("tr[id]");
    expect(row).toBeInstanceOf(HTMLTableRowElement);
    const rowLink = document.createElement("a");
    rowLink.setAttribute("href", `#${row!.id}`);
    rowLink.textContent = "Open the mitigation row";
    document.body.append(rowLink);
    await user.click(rowLink);
    expect(window.location.hash).toBe("#/start");
    expect(row).toHaveAttribute("tabindex", "-1");
    expect(row).toHaveFocus();
    rowLink.remove();
    await user.click(screen.getByRole("link", { name: "Guide" }));
    expect(screen.getByRole("heading", { level: 2, name: GUIDE_TITLE })).toBeInTheDocument();
    window.history.back();
    expect(await screen.findByRole("heading", { name: "Draft report" })).toBeInTheDocument();
    expect(document.getElementById("sec_1")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Yes" })).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Priority" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Recommended Practice" })).toBeInTheDocument();

    const signer = screen.getByLabelText("Name");
    await user.clear(signer);
    await user.type(signer, "Robin Wheeler");

    const stored = storedDraft() as unknown as {
      signoff?: { lead_name?: string; mitigations: { id: string; choice: string }[] };
    };
    expect(stored.signoff?.lead_name).toBe("Robin Wheeler");
    expect(stored.signoff?.mitigations ?? []).toEqual([]);
  });
});
