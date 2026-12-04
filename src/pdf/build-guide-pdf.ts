import { reportDateFromSaved } from "../engine/dates";
import { GUIDE, type Guide } from "../guide/guide";
import { GUIDE_IMAGES } from "../guide/images";
import type { Run } from "../guide/markdown";
import { loadAssetBytes } from "../report/assets";
import { CONTENT_WIDTH_PT, REPORT_STYLE } from "../report/style";
import { HashRoute } from "../ui/route";
import {
  bulletItem,
  bytesToBase64,
  contentsNode,
  ensureFonts,
  outlinedHeading,
  pageDefinition,
  paint,
  pdfColumnWidths,
  renderPdf,
  tableBodyCell,
  tableHeaderCell,
  tableNode,
  type LoadedFaces,
  type PdfContent,
} from "./build-pdf";

export const GUIDE_PDF_NAME = "Maryland-AIA-How-to-Use-This-Tool.pdf";

const GUIDE_FRAME_NAME = "Maryland Algorithmic Impact Assessment";
const TITLE_ID = "guide-title";

function runsContent(runs: Run[], faces: LoadedFaces, missing: Set<string>): PdfContent[] {
  return runs.flatMap((run) => {
    const painted = paint(run.text, faces, missing);
    const pieces = typeof painted === "string" ? [{ text: painted }] : painted;
    const anchor = run.href ? HashRoute.anchorId(run.href) : null;
    const style: PdfContent = {
      ...(run.strong ? { bold: true } : {}),
      ...(run.code ? { background: `#${REPORT_STYLE.shade}` } : {}),
      ...(run.href
        ? {
            color: `#${REPORT_STYLE.rule}`,
            decoration: "underline",
            ...(anchor ? { linkToDestination: anchor } : { link: run.href }),
          }
        : {}),
    };
    return pieces.map((piece) => ({ ...piece, ...style }));
  });
}

async function imageData(guide: Guide): Promise<Map<string, string>> {
  const sources = [
    ...new Set(guide.nodes.flatMap((node) => (node.kind === "image" ? [node.src] : []))),
  ];
  const loaded = await Promise.all(
    sources
      .filter((src) => GUIDE_IMAGES[src])
      .map(async (src) => {
        const bytes = await loadAssetBytes(GUIDE_IMAGES[src]);
        return [src, `data:image/png;base64,${bytesToBase64(bytes)}`] as const;
      }),
  );
  return new Map(loaded);
}

function guideBody(
  guide: Guide,
  imageKeys: Map<string, string>,
  faces: LoadedFaces,
  missing: Set<string>,
): PdfContent[] {
  const content: PdfContent[] = [
    ...outlinedHeading("h1", guide.title, TITLE_ID, undefined, true, faces, missing),
  ];
  let sectionId: string | undefined;
  for (const node of guide.nodes) {
    switch (node.kind) {
      case "heading": {
        const level = node.level === 3 ? "h3" : "h2";
        const parent = level === "h2" ? TITLE_ID : (sectionId ?? TITLE_ID);
        content.push(...outlinedHeading(level, node.text, node.id, parent, true, faces, missing));
        if (level === "h2") sectionId = node.id;
        break;
      }
      case "contents":
        content.push(contentsNode(guide.contentsTitle));
        break;
      case "paragraph":
        content.push({ text: runsContent(node.runs, faces, missing), margin: [0, 0, 0, 6] });
        break;
      case "list": {
        const items = node.items.map((item) => ({ text: runsContent(item, faces, missing) }));
        if (node.ordered) content.push({ ol: items, margin: [0, 2, 0, 6] });
        else content.push({ stack: items.map((item) => bulletItem([item])), margin: [0, 0, 0, 6] });
        break;
      }
      case "table":
        content.push(
          tableNode(
            pdfColumnWidths(node.header.map((cell) => cell.map((run) => run.text).join(""))),
            node.header.map((cell) => tableHeaderCell(runsContent(cell, faces, missing))),
            node.rows.map((row, rowIndex) =>
              row.map((cell, cellIndex) =>
                tableBodyCell(
                  runsContent(cell, faces, missing),
                  cellIndex === 0,
                  rowIndex % 2 === 1,
                ),
              ),
            ),
          ),
        );
        break;
      case "image": {
        const key = imageKeys.get(node.src);
        if (!key) break;
        content.push({
          unbreakable: true,
          stack: [
            { image: key, fit: [CONTENT_WIDTH_PT, 300], alignment: "center" },
            {
              text: paint(node.alt, faces, missing),
              fontSize: REPORT_STYLE.notePt,
              color: `#${REPORT_STYLE.muted}`,
              margin: [0, 4, 0, 0],
            },
          ],
          margin: [0, 4, 0, 10],
        });
        break;
      }
      case "rule":
        content.push({
          canvas: [
            {
              type: "line",
              x1: 0,
              y1: 0,
              x2: CONTENT_WIDTH_PT,
              y2: 0,
              lineWidth: 0.5,
              lineColor: `#${REPORT_STYLE.hairline}`,
            },
          ],
          margin: [0, 8, 0, 8],
        });
        break;
      default: {
        const unexpected: never = node;
        return unexpected;
      }
    }
  }
  return content;
}

export interface GuidePdf {
  bytes: Uint8Array;
  /** Characters neither report font can draw. */
  missing: string[];
}

/** The user guide as a PDF, in the same letterhead, type, and frame as the report package. */
export async function guideToPdfBytes(
  guide: Guide = GUIDE,
  date: string = reportDateFromSaved(undefined).label,
): Promise<GuidePdf> {
  const faces = await ensureFonts();
  const missing = new Set<string>();
  const data = await imageData(guide);
  const images: Record<string, string> = {};
  const imageKeys = new Map<string, string>();
  [...data].forEach(([src, url], index) => {
    const key = `guideImage${index + 1}`;
    images[key] = url;
    imageKeys.set(src, key);
  });
  const definition = pageDefinition(
    { systemName: GUIDE_FRAME_NAME, documentTitle: guide.title, reportDate: date },
    guideBody(guide, imageKeys, faces, missing),
    faces,
    missing,
    images,
  );
  return { bytes: await renderPdf(definition), missing: [...missing] };
}
