import pdfMake from "pdfmake/build/pdfmake.js";
import pdfFonts from "pdfmake/build/vfs_fonts.js";
import { formatIsoDate } from "../engine/dates";
import {
  blockAnchors,
  metaPair,
  type Block,
  type ReportView,
  type SignField,
} from "../engine/report";
import { loadReportAsset } from "../report/assets";
import { CONTENT_WIDTH_PT, REPORT_AGENCY, REPORT_STYLE } from "../report/style";
import { addAcroFormFields, collectPdf } from "./form-fields";
import {
  familyCoverage,
  glyphWarnings,
  openFont,
  pdfText,
  type GlyphFont,
  type GlyphWarning,
} from "./glyphs";

export type PdfContent = Record<string, unknown>;

export interface LoadedFaces {
  primary: GlyphFont;
  fallback: GlyphFont;
}

let fontsReady: Promise<LoadedFaces> | null = null;
let logoDataUrl = "";

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

const FONT_FILES = [
  "LiberationSans-Regular.ttf",
  "LiberationSans-Bold.ttf",
  "DejaVuSans.ttf",
  "DejaVuSans-Bold.ttf",
  "doit-header.jpg",
] as const;

async function fontBytes(filename: Parameters<typeof loadReportAsset>[0]): Promise<Uint8Array> {
  return loadReportAsset(filename);
}

export function ensureFonts(): Promise<LoadedFaces> {
  fontsReady ??= (async () => {
    const loaded = await Promise.all(
      FONT_FILES.map(async (filename) => [filename, await fontBytes(filename)] as const),
    );
    const files = Object.fromEntries(
      loaded.map(([filename, bytes]) => [filename, bytesToBase64(bytes)]),
    );
    logoDataUrl = `data:image/jpeg;base64,${files["doit-header.jpg"]}`;
    pdfMake.addVirtualFileSystem({ ...pdfFonts, ...files });
    pdfMake.addFonts({
      [REPORT_STYLE.pdfFamily]: {
        normal: "LiberationSans-Regular.ttf",
        bold: "LiberationSans-Bold.ttf",
        italics: "LiberationSans-Regular.ttf",
        bolditalics: "LiberationSans-Bold.ttf",
      },
      [REPORT_STYLE.fallbackFamily]: {
        normal: "DejaVuSans.ttf",
        bold: "DejaVuSans-Bold.ttf",
        italics: "DejaVuSans.ttf",
        bolditalics: "DejaVuSans-Bold.ttf",
      },
    });
    const byName = Object.fromEntries(loaded);
    const face = (filename: string): GlyphFont => openFont(byName[filename]);
    return {
      primary: familyCoverage([
        face("LiberationSans-Regular.ttf"),
        face("LiberationSans-Bold.ttf"),
      ]),
      fallback: familyCoverage([face("DejaVuSans.ttf"), face("DejaVuSans-Bold.ttf")]),
    };
  })();
  return fontsReady;
}

export function paint(
  text: string,
  faces: LoadedFaces,
  missing: Set<string>,
): string | { text: string; font: string }[] {
  return pdfText(
    text,
    faces.primary,
    faces.fallback,
    REPORT_STYLE.pdfFamily,
    REPORT_STYLE.fallbackFamily,
    missing,
  );
}

function withId(node: PdfContent, anchor: string | undefined): PdfContent {
  if (!anchor) return node;
  return { ...node, id: anchor };
}

function linked(
  text: string,
  link: string | undefined,
  faces: LoadedFaces,
  missing: Set<string>,
): PdfContent {
  const painted = paint(text, faces, missing);
  const style = {
    color: `#${REPORT_STYLE.rule}`,
    decoration: "underline",
    linkToDestination: link,
  };
  if (typeof painted === "string") return { text: painted, ...style };
  return { text: painted.map((run) => ({ ...run, ...style })) };
}

const thinBox = {
  hLineColor: () => `#${REPORT_STYLE.muted}`,
  vLineColor: () => `#${REPORT_STYLE.muted}`,
  hLineWidth: () => 0.6,
  vLineWidth: () => 0.6,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

function marker(name: string, width: number): PdfContent {
  return {
    width,
    stack: [
      { text: " ", id: `fld_${name}`, fontSize: 11, margin: [1, 1, 0, 0] },
      {
        canvas: [
          {
            type: "line",
            x1: 0,
            y1: 0,
            x2: Math.max(12, width - 6),
            y2: 0,
            lineWidth: 0.6,
            lineColor: `#${REPORT_STYLE.navy}`,
          },
        ],
        relativePosition: { x: 1, y: -1 },
      },
    ],
  };
}

function shownValue(field: SignField): string {
  const raw = (field.value ?? "").trim();
  if (!raw) return "";
  return field.kind === "date" ? formatIsoDate(raw) : raw;
}

/** True when the PDF should keep a blank AcroForm widget. Filled text is drawn instead, so the box can grow. */
export function keepsWidget(field: SignField): boolean {
  if (field.kind === "signature") return true;
  return shownValue(field) === "";
}

function labeledValue(
  label: string,
  value: string,
  faces: LoadedFaces,
  missing: Set<string>,
): PdfContent {
  const painted = paint(value, faces, missing);
  const valueRun = typeof painted === "string" ? [{ text: painted }] : painted;
  return {
    text: [{ text: `${label}: `, bold: true }, ...valueRun],
    fontSize: 11,
    margin: [4, 4, 4, 1],
  };
}

function signatureBox(fields: SignField[], faces: LoadedFaces, missing: Set<string>): PdfContent {
  const lineFields = fields.filter((field) => field.kind === "text" || field.kind === "date");
  const signature = fields.find((field) => field.kind === "signature");
  const stack: PdfContent[] = [];
  for (const field of lineFields) {
    const label = field.kind === "text" && field.label.startsWith("Title") ? "Title" : field.label;
    const value = shownValue(field);
    if (value) stack.push(labeledValue(label, value, faces, missing));
    else {
      stack.push({
        columns: [
          { width: "auto", text: label, bold: true, fontSize: 11, margin: [4, 4, 3, 0] },
          marker(field.name, field.width ?? 140),
        ],
        columnGap: 2,
        margin: [0, 2, 0, 0],
      });
    }
  }
  if (signature) {
    stack.push({
      text: paint(signature.label, faces, missing),
      bold: true,
      fontSize: 11,
      color: `#${REPORT_STYLE.navy}`,
      margin: [4, 6, 4, 0],
    });
    stack.push({ text: " ", id: `fld_${signature.name}`, fontSize: 11, margin: [4, 0, 4, 20] });
  }
  return {
    table: {
      widths: ["*"],
      dontBreakRows: true,
      body: [[{ stack, fillColor: `#${REPORT_STYLE.shade}` }]],
    },
    layout: thinBox,
    margin: [0, 4, 0, 2],
  };
}

function signBox(block: Block, faces: LoadedFaces, missing: Set<string>): PdfContent[] {
  const fields = block.fields ?? [];
  if (fields.length === 0) return [];
  const filled = fields.some((field) => shownValue(field).length > 180);
  const box = signatureBox(fields, faces, missing);
  const part = filled ? box : { unbreakable: true, stack: [box] };
  return [{ ...part, margin: [0, 2, 0, 1] }];
}

export function pdfColumnWidths(columns: string[]): string[] {
  if (columns.length <= 1) return ["*"];
  if (columns.length === 2) return ["32%", "*"];
  if (columns[0] === "Priority") return ["13%", "29%", "36%", "*"];
  if (columns[0] === "Document") return ["21%", "29%", "*"];
  const share = `${Math.floor(100 / columns.length)}%`;
  return columns.map((_, index) => (index === columns.length - 1 ? "*" : share));
}

type PdfText = PdfContent["text"];

export function tableHeaderCell(text: PdfText): PdfContent {
  return {
    text,
    bold: true,
    color: "#FFFFFF",
    fillColor: `#${REPORT_STYLE.navy}`,
    margin: [4, 4, 4, 4],
  };
}

export function tableBodyCell(text: PdfText, rowHeader: boolean, odd: boolean): PdfContent {
  return {
    text,
    bold: rowHeader,
    color: rowHeader ? `#${REPORT_STYLE.navy}` : `#${REPORT_STYLE.body}`,
    fillColor: odd ? `#${REPORT_STYLE.shade}` : undefined,
    margin: [4, 4, 4, 4],
  };
}

export const TABLE_LAYOUT = {
  hLineColor: () => `#${REPORT_STYLE.hairline}`,
  vLineColor: () => `#${REPORT_STYLE.hairline}`,
  hLineWidth: () => 0.5,
  vLineWidth: () => 0.5,
};

export function tableNode(widths: string[], header: PdfContent[], rows: PdfContent[][]) {
  return {
    table: { headerRows: 1, widths, body: [header, ...rows] },
    layout: TABLE_LAYOUT,
    margin: [0, 0, 0, 8],
  };
}

function dataTable(block: Block, faces: LoadedFaces, missing: Set<string>): PdfContent {
  const columns = block.columns ?? [];
  const table = tableNode(
    pdfColumnWidths(columns),
    columns.map((label) => tableHeaderCell(paint(label, faces, missing))),
    (block.rows ?? []).map((row, index) =>
      row.cells.map((item, cellIndex) => {
        const cell = tableBodyCell(
          paint(item.text, faces, missing),
          item.scope === "row",
          index % 2 === 1,
        );
        return cellIndex === 0 ? withId(cell, row.anchor) : cell;
      }),
    ),
  );
  if (!block.text) return table;
  return {
    stack: [
      {
        text: paint(block.text, faces, missing),
        bold: true,
        color: `#${REPORT_STYLE.navy}`,
        margin: [0, 6, 0, 3],
      },
      table,
    ],
  };
}

function alertColors(variant: Block["variant"]): { edge: string; fill: string; bold: boolean } {
  switch (variant) {
    case "warning":
      return {
        edge: `#${REPORT_STYLE.warningEdge}`,
        fill: `#${REPORT_STYLE.warningFill}`,
        bold: false,
      };
    case "info":
    case undefined:
      return { edge: `#${REPORT_STYLE.primary}`, fill: `#${REPORT_STYLE.tint}`, bold: true };
    default: {
      const unexpected: never = variant;
      return unexpected;
    }
  }
}

/** Tinted background, 4 pt colored edge, ink text. The edge color is a fill, not text. */
function alertBox(block: Block, faces: LoadedFaces, missing: Set<string>): PdfContent {
  const colors = alertColors(block.variant);
  return {
    table: {
      widths: [4, "*"],
      body: [
        [
          { text: "", fillColor: colors.edge },
          {
            text: paint(block.text, faces, missing),
            bold: colors.bold,
            fontSize: REPORT_STYLE.bodyPt,
            color: `#${REPORT_STYLE.body}`,
            fillColor: colors.fill,
            margin: [8, 6, 8, 6],
          },
        ],
      ],
    },
    layout: "noBorders",
    margin: [0, 2, 0, 6],
  };
}

export function contentsNode(title: string): PdfContent {
  return {
    toc: {
      title: {
        text: title,
        fontSize: REPORT_STYLE.headingPt,
        bold: true,
        color: `#${REPORT_STYLE.primary}`,
        margin: [0, 8, 0, 4],
      },
      textStyle: {
        fontSize: REPORT_STYLE.bodyPt,
        color: `#${REPORT_STYLE.primary}`,
        decoration: "underline",
      },
      numberStyle: {
        fontSize: REPORT_STYLE.bodyPt,
        color: `#${REPORT_STYLE.muted}`,
      },
    },
    margin: [0, 2, 0, 8],
  };
}

export type HeadingLevel = "h1" | "h2" | "h3";

/** Title, section, and subsection headings, as every package PDF draws them. */
export function headingContent(
  level: HeadingLevel,
  text: string,
  anchor: string | undefined,
  faces: LoadedFaces,
  missing: Set<string>,
): PdfContent[] {
  if (level === "h1") {
    return [
      withId(
        {
          text: paint(text, faces, missing),
          fontSize: REPORT_STYLE.titlePt,
          bold: true,
          color: `#${REPORT_STYLE.navy}`,
          margin: [0, 0, 0, 4],
        },
        anchor,
      ),
      {
        canvas: [
          {
            type: "line",
            x1: 0,
            y1: 0,
            x2: CONTENT_WIDTH_PT,
            y2: 0,
            lineWidth: 2,
            lineColor: `#${REPORT_STYLE.primary}`,
          },
        ],
        margin: [0, 0, 0, 10],
      },
    ];
  }
  const section = level === "h2";
  return [
    withId(
      {
        text: paint(text, faces, missing),
        fontSize: section ? REPORT_STYLE.headingPt : REPORT_STYLE.subheadPt,
        bold: true,
        color: `#${section ? REPORT_STYLE.primary : REPORT_STYLE.navy}`,
        margin: section ? [0, 14, 0, 6] : [0, 10, 0, 4],
      },
      anchor,
    ),
  ];
}

/** A heading with its bookmark, and its contents entry when the document has one. */
export function outlinedHeading(
  level: HeadingLevel,
  text: string,
  anchor: string | undefined,
  parentId: string | undefined,
  inContents: boolean,
  faces: LoadedFaces,
  missing: Set<string>,
): PdfContent[] {
  const [first, ...rest] = headingContent(level, text, anchor, faces, missing);
  const listed = inContents && level !== "h1";
  return [
    {
      ...first,
      ...(listed
        ? { tocItem: true, tocMargin: level === "h3" ? [14, 1, 0, 1] : [0, 3, 0, 1] }
        : {}),
      ...(level === "h1" ? {} : { headlineLevel: 1 }),
      outline: true,
      outlineText: text,
      ...(parentId ? { outlineParentId: parentId } : {}),
    },
    ...rest,
  ];
}

function blockContent(
  block: Block,
  faces: LoadedFaces,
  missing: Set<string>,
): PdfContent | PdfContent[] {
  if (block.type === "break") return { text: "", pageBreak: "before" };
  if (block.type === "table") return dataTable(block, faces, missing);
  if (block.type === "h1" || block.type === "h2" || block.type === "h3") {
    return headingContent(block.type, block.text, block.anchor, faces, missing);
  }
  if (block.type === "label") {
    return withId(
      {
        text: paint(block.text, faces, missing),
        fontSize: REPORT_STYLE.bodyPt,
        bold: true,
        color: `#${REPORT_STYLE.navy}`,
        margin: [0, 8, 0, 2],
      },
      block.anchor,
    );
  }
  if (block.type === "sign") return signBox(block, faces, missing);
  if (block.type === "alert") return alertBox(block, faces, missing);
  if (block.type === "toc") return contentsNode(block.text);
  if (block.type === "note") {
    return {
      text: paint(block.text, faces, missing),
      fontSize: REPORT_STYLE.notePt,
      color: `#${REPORT_STYLE.muted}`,
      margin: [0, 0, 0, 4],
    };
  }
  if (block.type === "qa") {
    return {
      table: {
        widths: [3, "*"],
        body: [
          [
            { text: "", fillColor: `#${REPORT_STYLE.primary}` },
            {
              text: paint(block.text, faces, missing),
              fillColor: `#${REPORT_STYLE.shade}`,
              margin: [6, 4, 6, 4],
            },
          ],
        ],
      },
      layout: "noBorders",
      margin: [0, 2, 0, 8],
    };
  }
  const aligned = block.text.startsWith("Aligned to:");
  const answerLead = block.text.startsWith("Answer relied on (");
  return {
    text: paint(block.text, faces, missing),
    fontSize: REPORT_STYLE.bodyPt,
    margin: aligned ? [0, 12, 0, 6] : answerLead ? [0, 2, 0, 4] : [0, 0, 0, 6],
  };
}

function blocksToPdf(blocks: Block[], faces: LoadedFaces, missing: Set<string>): PdfContent[] {
  const anchors = new Set(blocks.flatMap((block) => blockAnchors(block)));
  const hasToc = blocks.some((block) => block.type === "toc");
  const content: PdfContent[] = [];
  let titleId: string | undefined;
  let sectionId: string | undefined;
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block.type === "step") {
      const items: PdfContent[] = [];
      while (blocks[index]?.type === "step") {
        const step = blocks[index];
        const line =
          step.link && anchors.has(step.link)
            ? linked(step.text, step.link, faces, missing)
            : { text: paint(step.text, faces, missing) };
        const aside = (step.aside ?? "")
          .split("\n")
          .filter(Boolean)
          .map((item) => ({ text: paint(item, faces, missing), margin: [0, 1, 0, 0] }));
        items.push(aside.length > 0 ? { stack: [line, ...aside] } : line);
        index += 1;
      }
      index -= 1;
      content.push({ ol: items, margin: [0, 2, 0, 6] });
      continue;
    }
    if (block.type === "meta") {
      const rows: PdfContent[][] = [];
      while (blocks[index]?.type === "meta") {
        const pair = metaPair(blocks[index]);
        rows.push([
          { text: pair.label, bold: true, color: `#${REPORT_STYLE.navy}`, margin: [0, 2, 8, 2] },
          { text: paint(pair.value, faces, missing), margin: [0, 2, 0, 2] },
        ]);
        index += 1;
      }
      index -= 1;
      content.push({
        table: { widths: [88, "*"], body: rows },
        layout: {
          hLineWidth: (i: number, node: { table: { body: unknown[] } }) =>
            i === node.table.body.length ? 1 : 0,
          vLineWidth: () => 0,
          hLineColor: () => `#${REPORT_STYLE.primary}`,
          paddingLeft: () => 0,
          paddingBottom: (i: number, node: { table: { body: unknown[] } }) =>
            i === node.table.body.length - 1 ? 6 : 0,
        },
        margin: [0, 2, 0, 6],
      });
      continue;
    }
    if (block.type === "h1" || block.type === "h2" || block.type === "h3") {
      const parent =
        block.type === "h1" ? undefined : block.type === "h2" ? titleId : (sectionId ?? titleId);
      content.push(
        ...outlinedHeading(block.type, block.text, block.anchor, parent, hasToc, faces, missing),
      );
      if (block.type === "h1") titleId = block.anchor;
      if (block.type === "h2") sectionId = block.anchor;
      continue;
    }
    if (block.type !== "bullet") {
      const piece = blockContent(block, faces, missing);
      if (Array.isArray(piece)) content.push(...piece);
      else content.push(piece);
      continue;
    }
    const stack: PdfContent[] = [{ text: paint(block.text, faces, missing) }];
    while (blocks[index + 1]?.type === "sub") {
      index += 1;
      stack.push({ text: paint(blocks[index].text, faces, missing), margin: [14, 1, 0, 0] });
    }
    content.push(bulletItem(stack));
  }
  return content;
}

export function bulletItem(stack: PdfContent[]): PdfContent {
  return {
    columns: [
      { width: 12, text: "•", font: REPORT_STYLE.pdfFamily, fontSize: REPORT_STYLE.bodyPt },
      { width: "*", stack },
    ],
    columnGap: 4,
    margin: [2, 3, 0, 2],
  };
}

/** The running header and footer fields every package PDF prints. */
export type PageFrame = Pick<ReportView, "systemName" | "documentTitle" | "reportDate">;

/** Letter page, letterhead, running header, and footer around a document body. */
export function pageDefinition(
  doc: PageFrame,
  body: PdfContent[],
  faces: LoadedFaces,
  missing: Set<string>,
  images: Record<string, string> = {},
): Record<string, unknown> {
  return {
    pageSize: "LETTER",
    pageMargins: [
      REPORT_STYLE.marginPt,
      REPORT_STYLE.marginPt + 16,
      REPORT_STYLE.marginPt,
      REPORT_STYLE.marginPt + 8,
    ],
    defaultStyle: {
      font: REPORT_STYLE.pdfFamily,
      fontSize: REPORT_STYLE.bodyPt,
      color: `#${REPORT_STYLE.body}`,
      lineHeight: 1.25,
    },
    header: (currentPage: number) =>
      currentPage === 1
        ? { text: "" }
        : {
            stack: [
              {
                text: paint(`${doc.systemName} · ${doc.documentTitle}`, faces, missing),
                fontSize: REPORT_STYLE.footerPt,
                color: `#${REPORT_STYLE.muted}`,
              },
              {
                canvas: [
                  {
                    type: "line",
                    x1: 0,
                    y1: 3,
                    x2: CONTENT_WIDTH_PT,
                    y2: 3,
                    lineWidth: 0.75,
                    lineColor: `#${REPORT_STYLE.primary}`,
                  },
                ],
              },
            ],
            margin: [REPORT_STYLE.marginPt, 28, REPORT_STYLE.marginPt, 0],
          },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          width: "*",
          text: paint(`${REPORT_AGENCY}    ${doc.reportDate}`, faces, missing),
          alignment: "left",
        },
        {
          width: "auto",
          text: paint(`Page ${currentPage} of ${pageCount}`, faces, missing),
        },
      ],
      columnGap: 12,
      fontSize: REPORT_STYLE.footerPt,
      color: `#${REPORT_STYLE.muted}`,
      margin: [REPORT_STYLE.marginPt, 8, REPORT_STYLE.marginPt, 0],
    }),
    // A section heading never ends a page on its own. The running header and footer are
    // laid out on every page too, so body nodes carry a level to tell them apart.
    pageBreakBefore: (
      node: { headlineLevel?: number },
      nodes: { getFollowingNodesOnPage: () => { headlineLevel?: number }[] },
    ) =>
      node.headlineLevel === 1 &&
      !nodes.getFollowingNodesOnPage().some((next) => next.headlineLevel !== undefined),
    images: { ...images, doitHeader: logoDataUrl },
    content: [
      { image: "doitHeader", width: CONTENT_WIDTH_PT, margin: [0, -16, 0, 10] },
      ...body,
    ].map((node) => ({ headlineLevel: 2, ...node })),
  };
}

export function reportDefinition(
  doc: ReportView,
  faces: LoadedFaces,
  missing: Set<string>,
): Record<string, unknown> {
  return pageDefinition(doc, blocksToPdf(doc.blocks, faces, missing), faces, missing);
}

/** Lay out a definition and return the file bytes, with blank sign-off widgets added. */
export async function renderPdf(
  definition: Record<string, unknown>,
  fields: SignField[] = [],
): Promise<Uint8Array> {
  const pdf = pdfMake.createPdf(definition, { bufferPages: true });
  const kit = (await pdf.getStream()) as Parameters<typeof addAcroFormFields>[0];
  addAcroFormFields(kit, fields);
  return collectPdf(kit);
}

export interface PdfResult {
  bytes: Uint8Array;
  warnings: GlyphWarning[];
}

export async function reportToPdfBytes(doc: ReportView): Promise<PdfResult> {
  const faces = await ensureFonts();
  const missing = new Set<string>();
  const fields = doc.blocks.flatMap((block) => block.fields ?? []).filter(keepsWidget);
  const bytes = await renderPdf(reportDefinition(doc, faces, missing), fields);
  return { bytes, warnings: glyphWarnings(doc.blocks, [...missing]) };
}
