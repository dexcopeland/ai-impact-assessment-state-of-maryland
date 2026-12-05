import source from "../../docs/user-guide.md?raw";
import { HashRoute } from "../ui/route";
import { GUIDE_IMAGES } from "./images";
import { parseMarkdown, type MdNode, type Run } from "./markdown";

const REPO_URL = "https://github.com/dexcopeland/ai-impact-assessment-state-of-maryland";

export const TOOL_URL = "https://dexcopeland.github.io/ai-impact-assessment-state-of-maryland/";

export type GuideNode = MdNode | { kind: "contents" };

export interface GuideHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

/**
 * docs/user-guide.md, ready for the guide page and the guide PDF. Both read this one
 * object, so they show the same words in the same order.
 */
export interface Guide {
  title: string;
  contentsTitle: string;
  /** Everything after the title. `contents` marks where the table of contents goes. */
  nodes: GuideNode[];
  /** Headings the table of contents links to, in order. */
  headings: GuideHeading[];
  issues: string[];
}

/** Heading ids get a prefix so they cannot collide with the app's own ids. */
function guideId(slug: string): string {
  return `guide-${slug}`;
}

/** A repository-relative link, such as ../CONTRIBUTING.md, opened on GitHub. */
function repoUrl(href: string): string {
  const resolved = new URL(href, "https://repo.invalid/docs/");
  return `${REPO_URL}/blob/main${resolved.pathname}${resolved.hash}`;
}

function isExternal(href: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(href);
}

export function buildGuide(markdown: string): Guide {
  const parsed = parseMarkdown(markdown);
  const issues = [...parsed.issues];
  const [first, ...rest] = parsed.nodes;
  let title = "How to Use This Tool";
  let body: MdNode[] = parsed.nodes;
  if (first?.kind === "heading" && first.level === 1) {
    title = first.text;
    body = rest;
  } else {
    issues.push("The guide does not start with a level 1 heading.");
  }

  let contentsTitle = "Contents";
  let listed: string[] = [];
  const nodes: GuideNode[] = [];
  for (let index = 0; index < body.length; index += 1) {
    const node = body[index];
    if (node.kind === "heading" && node.level === 2 && node.text === "Contents") {
      contentsTitle = node.text;
      index += 1;
      while (index < body.length) {
        const next = body[index];
        if (next.kind === "heading" && next.level <= 2) break;
        if (next.kind === "list") {
          listed = next.items.flatMap((item) =>
            item.flatMap((run) => (run.href ? [run.href] : [])),
          );
        }
        index += 1;
      }
      index -= 1;
      nodes.push({ kind: "contents" });
      continue;
    }
    nodes.push(node.kind === "heading" ? { ...node, id: guideId(node.id) } : node);
  }
  if (!nodes.some((node) => node.kind === "contents")) {
    issues.push("The guide has no Contents section.");
  }

  const headings: GuideHeading[] = nodes.flatMap((node) =>
    node.kind === "heading" && node.level > 1
      ? [{ id: node.id, text: node.text, level: node.level as 2 | 3 }]
      : [],
  );
  const ids = new Set(headings.map((heading) => heading.id));
  const sections = headings.filter((heading) => heading.level === 2).map((heading) => heading.id);
  const listedIds = listed.map((href) => guideId(HashRoute.anchorId(href) ?? href));
  if (listedIds.join("\n") !== sections.join("\n")) {
    issues.push(
      `The Contents list does not match the level 2 headings: ${listedIds.join(", ")} vs ${sections.join(", ")}.`,
    );
  }

  const link = (run: Run): Run => {
    if (!run.href) return run;
    const anchor = HashRoute.anchorId(run.href);
    if (anchor !== null) {
      const id = guideId(anchor);
      if (!ids.has(id)) issues.push(`Link to a missing heading: ${run.href}`);
      return { ...run, href: `#${id}` };
    }
    if (isExternal(run.href)) return run;
    return { ...run, href: repoUrl(run.href) };
  };
  const linked = nodes.map((node): GuideNode => {
    if (node.kind === "paragraph") return { ...node, runs: node.runs.map(link) };
    if (node.kind === "list") return { ...node, items: node.items.map((item) => item.map(link)) };
    if (node.kind === "table") {
      return {
        ...node,
        header: node.header.map((cell) => cell.map(link)),
        rows: node.rows.map((row) => row.map((cell) => cell.map(link))),
      };
    }
    if (node.kind === "image" && !GUIDE_IMAGES[node.src]) {
      issues.push(`Image not in GUIDE_IMAGES: ${node.src}`);
    }
    return node;
  });

  return { title, contentsTitle, nodes: linked, headings, issues };
}

export const GUIDE: Guide = buildGuide(source);

/** The nodes under a heading, up to the next heading of any level. */
export function guideSection(guide: Guide, headingText: string): GuideNode[] {
  const at = guide.nodes.findIndex((node) => node.kind === "heading" && node.text === headingText);
  if (at < 0) throw new Error(`The user guide has no "${headingText}" heading.`);
  const nodes: GuideNode[] = [];
  for (const node of guide.nodes.slice(at + 1)) {
    if (node.kind === "heading") break;
    nodes.push(node);
  }
  return nodes;
}
