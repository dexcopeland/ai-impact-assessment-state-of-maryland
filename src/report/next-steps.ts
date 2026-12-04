import { reportFileStem, type Block, type ReportDoc, type ReportView } from "../engine/report";
import { GUIDE, TOOL_URL, guideSection, type Guide, type GuideNode } from "../guide/guide";
import { runsText } from "../guide/markdown";
import { HashRoute } from "../ui/route";

export const NEXT_STEPS_TITLE = "What to Do Next";
/** Sorts ahead of the numbered documents, so it is the first file in the unzipped folder. */
export const NEXT_STEPS_SLUG = "0-What-to-Do-Next";

const AFTER_DOWNLOAD = "After you download";
const REASSESS = "When to reassess";
const WHAT_TO_DO = "What to do with it.";

function template(type: Block["type"], text: string, extra: Partial<Block> = {}): Block {
  return { type, text, source: "template", ...extra };
}

function firstSentence(text: string): string {
  return /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;
}

/** What a document is and what to do with it, in the guide's own words. */
function documentRow(guide: Guide, title: string): string[] {
  const paragraphs = guideSection(guide, title).flatMap((node) =>
    node.kind === "paragraph" ? [node.runs] : [],
  );
  const todo = paragraphs.find((runs) => runs[0]?.strong && runs[0].text === WHAT_TO_DO);
  const about = paragraphs.find((runs) => runs !== todo);
  if (!about || !todo) {
    throw new Error(`The user guide's "${title}" section needs a description and "${WHAT_TO_DO}"`);
  }
  return [title, firstSentence(runsText(about)), runsText(todo.slice(1)).trim()];
}

function sectionBlocks(nodes: GuideNode[]): Block[] {
  return nodes.flatMap((node): Block[] => {
    if (node.kind === "paragraph") return [template("p", runsText(node.runs))];
    if (node.kind === "list") {
      return node.items.map((item) => template(node.ordered ? "step" : "bullet", runsText(item)));
    }
    throw new Error(`The What to Do Next page cannot show a ${node.kind} from the user guide.`);
  });
}

/**
 * The short first page of the report package. Every sentence about the files, sending,
 * keeping, and reassessing comes from docs/user-guide.md.
 */
export function nextStepsView(
  doc: ReportDoc,
  fileNames: string[],
  guide: Guide = GUIDE,
): ReportView {
  const opening = doc.documents[0]?.blocks ?? [];
  const firstSection = opening.findIndex((item) => item.type === "h2");
  const banners = opening
    .slice(0, firstSection < 0 ? opening.length : firstSection)
    .filter((item) => item.type === "alert")
    .map((item) => ({ ...item }));
  const titles = doc.documents.map((part) => part.title);
  const stem = reportFileStem(doc.systemName);
  const byDocument = new Map<string, string[]>();
  for (const name of fileNames) {
    const short = name.startsWith(`${stem}-`) ? name.slice(stem.length + 1) : name;
    const base = short.replace(/\.[^.]+$/, "");
    byDocument.set(base, [...(byDocument.get(base) ?? []), short]);
  }
  const blocks: Block[] = [
    template("h1", `${NEXT_STEPS_TITLE}: ${doc.systemName}`, { anchor: "next_title" }),
    ...banners,
    template(
      "p",
      "This page comes from the user guide. It lists the files, what to do, and when to reassess.",
    ),
    template("h2", "Files in this zip", { anchor: "next_files" }),
    template("table", "", {
      columns: ["Document", "What it is", WHAT_TO_DO.replace(/\.$/, "")],
      rows: titles.map((title) => ({
        cells: documentRow(guide, title).map((text, index) =>
          index === 0 ? { text, scope: "row" as const } : { text },
        ),
      })),
    }),
    template("label", `File names. Each starts with ${stem}.`),
    ...[...byDocument.values()].map((files) => template("bullet", files.join(" and "))),
    template("h2", REASSESS, { anchor: "next_reassess" }),
    ...sectionBlocks(guideSection(guide, REASSESS)),
    template("h2", AFTER_DOWNLOAD, { anchor: "next_after" }),
    ...sectionBlocks(guideSection(guide, AFTER_DOWNLOAD)),
    template("note", `Full guide: ${TOOL_URL}${HashRoute.href("guide")}`),
  ];
  return {
    blocks,
    systemName: doc.systemName,
    documentTitle: NEXT_STEPS_TITLE,
    reportDate: doc.reportDate,
  };
}
