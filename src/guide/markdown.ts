/**
 * The small Markdown subset docs/user-guide.md uses: headings, paragraphs, flat lists,
 * pipe tables, whole-line images, rules, and bold, code, and link runs. Anything else is
 * kept as plain text and listed in `issues`, so a test can catch it before it ships.
 */

export interface Run {
  text: string;
  strong?: boolean;
  code?: boolean;
  href?: string;
}

export type MdNode =
  | { kind: "heading"; level: 1 | 2 | 3; text: string; id: string }
  | { kind: "paragraph"; runs: Run[] }
  | { kind: "list"; ordered: boolean; items: Run[][] }
  | { kind: "table"; header: Run[][]; rows: Run[][][] }
  | { kind: "image"; alt: string; src: string }
  | { kind: "rule" };

export interface ParsedMarkdown {
  nodes: MdNode[];
  issues: string[];
}

/** GitHub's heading slug, so links written for the GitHub view also work here. */
export function headingSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function parseInline(source: string, issues: string[]): Run[] {
  const runs: Run[] = [];
  const plain = (text: string) => {
    if (!text) return;
    if (/[*`]|\]\(/.test(text)) issues.push(`Unsupported inline Markdown: ${text.trim()}`);
    runs.push({ text });
  };
  let last = 0;
  for (const match of source.matchAll(INLINE)) {
    plain(source.slice(last, match.index));
    const [, strong, code, label, href] = match;
    if (strong !== undefined) runs.push({ text: strong, strong: true });
    else if (code !== undefined) runs.push({ text: code, code: true });
    else {
      const codeLabel = /^`([^`]+)`$/.exec(label);
      runs.push(codeLabel ? { text: codeLabel[1], code: true, href } : { text: label, href });
    }
    last = match.index + match[0].length;
  }
  plain(source.slice(last));
  return runs;
}

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function parseMarkdown(source: string): ParsedMarkdown {
  const issues: string[] = [];
  const nodes: MdNode[] = [];
  const used = new Map<string, number>();
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let index = 0;

  const uniqueId = (text: string): string => {
    const slug = headingSlug(text);
    const seen = used.get(slug) ?? 0;
    used.set(slug, seen + 1);
    return seen === 0 ? slug : `${slug}-${seen}`;
  };

  while (index < lines.length) {
    const line = lines[index];
    if (line.trim() === "") {
      index += 1;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (heading) {
      const depth = heading[1].length;
      if (depth > 3) issues.push(`Heading deeper than level 3: ${line}`);
      const text = heading[2];
      if (/[*`[\]]/.test(text)) issues.push(`Markup in a heading: ${text}`);
      nodes.push({
        kind: "heading",
        level: Math.min(depth, 3) as 1 | 2 | 3,
        text,
        id: uniqueId(text),
      });
      index += 1;
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      nodes.push({ kind: "rule" });
      index += 1;
      continue;
    }
    const image = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(line.trim());
    if (image) {
      nodes.push({ kind: "image", alt: image[1], src: image[2] });
      index += 1;
      continue;
    }
    const listMarker = /^(-|\d+\.)\s+/;
    if (listMarker.test(line)) {
      const ordered = /^\d+\./.test(line);
      const items: Run[][] = [];
      while (index < lines.length && listMarker.test(lines[index])) {
        if (/^\d+\./.test(lines[index]) !== ordered) break;
        items.push(parseInline(lines[index].replace(listMarker, ""), issues));
        index += 1;
        if (index < lines.length && /^\s+\S/.test(lines[index])) {
          issues.push(`Nested or wrapped list item: ${lines[index].trim()}`);
        }
      }
      nodes.push({ kind: "list", ordered, items });
      continue;
    }
    if (line.trim().startsWith("|")) {
      const block: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith("|")) {
        block.push(lines[index]);
        index += 1;
      }
      const [head, divider, ...body] = block;
      if (!divider || !/^\|?\s*:?-{3,}/.test(divider.trim())) {
        issues.push(`Table without a header divider: ${head}`);
      }
      const header = tableCells(head).map((cell) => parseInline(cell, issues));
      const rows = body.map((row) => {
        const cells = tableCells(row);
        if (cells.length !== header.length)
          issues.push(`Table row has the wrong cell count: ${row}`);
        return cells.map((cell) => parseInline(cell, issues));
      });
      nodes.push({ kind: "table", header, rows });
      continue;
    }
    const paragraph: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() !== "" &&
      !/^(#{1,6}\s|\||-\s|\d+\.\s|!\[)/.test(lines[index]) &&
      !/^(-{3,}|\*{3,})$/.test(lines[index].trim())
    ) {
      if (/^\s*>/.test(lines[index])) issues.push(`Unsupported block quote: ${lines[index]}`);
      paragraph.push(lines[index].trim());
      index += 1;
    }
    if (paragraph.length === 0) {
      issues.push(`Unsupported line: ${line}`);
      index += 1;
      continue;
    }
    nodes.push({ kind: "paragraph", runs: parseInline(paragraph.join(" "), issues) });
  }
  return { nodes, issues };
}

export function runsText(runs: Run[]): string {
  return runs.map((run) => run.text).join("");
}
