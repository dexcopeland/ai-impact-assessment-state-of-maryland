import {
  AlignmentType,
  Bookmark,
  BorderStyle,
  CheckBox,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  InternalHyperlink,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TabStopType,
  TextRun,
  UnderlineType,
  WidthType,
  type FileChild,
} from "docx";
import { formatIsoDate } from "../engine/dates";
import {
  contentsEntries,
  metaPair,
  type Block,
  type ReportView,
  type SignField,
} from "../engine/report";
import { loadReportAsset } from "../report/assets";
import { letterheadPixels, REPORT_AGENCY, REPORT_HALF, REPORT_STYLE } from "../report/style";
import { applyContentControls } from "./content-controls";

const NAVY = REPORT_STYLE.navy;
const BODY = REPORT_STYLE.body;
const MUTED = REPORT_STYLE.muted;
const FONT = REPORT_STYLE.font;
const BODY_HALF = REPORT_HALF.body;
const CONTENT_DXA = 9360;

function run(
  text: string,
  options: { size: number; bold?: boolean; color?: string; font?: string },
): TextRun {
  return new TextRun({
    text,
    font: options.font ?? FONT,
    size: options.size,
    bold: options.bold,
    color: options.color ?? BODY,
  });
}

function childrenOf(
  block: Block,
  options: { size: number; bold?: boolean; color?: string },
): (TextRun | Bookmark)[] {
  const text = run(block.text, options);
  if (!block.anchor) return [text];
  return [new Bookmark({ id: block.anchor, children: [text] })];
}

const openBorder = { style: BorderStyle.NIL, size: 0, color: "FFFFFF" };
const openBorders = { top: openBorder, bottom: openBorder, left: openBorder, right: openBorder };
const lineBorder = { style: BorderStyle.SINGLE, size: 6, color: NAVY };
const hairline = { style: BorderStyle.SINGLE, size: 4, color: REPORT_STYLE.hairline };
const hairlineBorders = { top: hairline, bottom: hairline, left: hairline, right: hairline };
const signBorder = { style: BorderStyle.SINGLE, size: 8, color: REPORT_STYLE.hairline };
const signBorders = { top: signBorder, bottom: signBorder, left: signBorder, right: signBorder };

function markerValue(field: SignField): string {
  const raw = field.value ?? "";
  if (field.kind === "date") return formatIsoDate(raw);
  return raw;
}

function fieldMarker(field: SignField): TextRun {
  return run(
    `{{cc|${field.name}|${field.lines}|${field.label}|${encodeURIComponent(markerValue(field))}}}`,
    { size: BODY_HALF },
  );
}

function acknowledgmentTable(block: Block): Table {
  const fields = block.fields ?? [];
  const yes = fields.find((field) => field.kind === "choice" && field.label === "Yes");
  const no = fields.find((field) => field.kind === "choice" && field.label === "No");
  const date = fields.find((field) => field.kind === "date");
  const choiceCell = (field: SignField | undefined, width: number) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: openBorders,
      margins: { top: 20, bottom: 20, left: 40, right: 40 },
      children: [
        new Paragraph({
          spacing: { before: 20, after: 20 },
          children: field
            ? [
                run(`${field.label} `, { size: BODY_HALF }),
                new CheckBox({
                  alias: `${field.label} ${field.group ?? field.name}`,
                  checked: Boolean(field.selected),
                }),
              ]
            : [run(" ", { size: BODY_HALF })],
        }),
      ],
    });
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [5460, 1100, 1000, 1800],
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 5460, type: WidthType.DXA },
            borders: openBorders,
            margins: { top: 20, bottom: 20, left: 0, right: 60 },
            children: [
              new Paragraph({
                spacing: { before: 20, after: 20 },
                children: [run(block.text, { size: BODY_HALF })],
              }),
            ],
          }),
          choiceCell(yes, 1100),
          choiceCell(no, 1000),
          new TableCell({
            width: { size: 1800, type: WidthType.DXA },
            borders: { ...openBorders, bottom: lineBorder },
            margins: { top: 20, bottom: 20, left: 60, right: 0 },
            children: [
              new Paragraph({
                spacing: { before: 20, after: 20 },
                children: date
                  ? [run("Date ", { size: BODY_HALF, bold: true, color: NAVY }), fieldMarker(date)]
                  : [run(" ", { size: BODY_HALF })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function commentTable(field: SignField): Table {
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [9360],
    rows: [
      new TableRow({
        cantSplit: !(field.value ?? "").trim(),
        children: [
          new TableCell({
            width: { size: 9360, type: WidthType.DXA },
            borders: signBorders,
            shading: { type: ShadingType.CLEAR, fill: REPORT_STYLE.shade },
            margins: { top: 40, bottom: 40, left: 80, right: 80 },
            children: [
              new Paragraph({
                spacing: { after: 20 },
                children: [run(field.label, { size: BODY_HALF, bold: true, color: NAVY })],
              }),
              new Paragraph({ spacing: { before: 0, after: 0 }, children: [fieldMarker(field)] }),
            ],
          }),
        ],
      }),
    ],
  });
}

function leadLabel(field: SignField): string {
  return field.label.startsWith("Title") ? "Title" : field.label;
}

function leadLineCell(field: SignField, width: number): TableCell {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: signBorders,
    shading: { type: ShadingType.CLEAR, fill: REPORT_STYLE.shade },
    margins: { top: 30, bottom: 30, left: 60, right: 60 },
    children: [
      new Paragraph({
        spacing: { before: 20, after: 20 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: NAVY, space: 1 } },
        children: [
          run(`${leadLabel(field)} `, { size: BODY_HALF, bold: true, color: NAVY }),
          fieldMarker(field),
        ],
      }),
    ],
  });
}

function leadTable(fields: SignField[]): Table {
  const lineFields = fields.filter((field) => field.kind === "text" || field.kind === "date");
  const signature = fields.find((field) => field.kind === "signature");
  const columns = lineFields.length > 3 ? 2 : Math.max(lineFields.length, 1);
  const total = 9360;
  const colWidth = Math.floor(total / columns);
  const widths = Array.from({ length: columns }, (_, index) =>
    index === columns - 1 ? total - colWidth * (columns - 1) : colWidth,
  );
  const rows: TableRow[] = [];
  for (let index = 0; index < lineFields.length; index += columns) {
    const slice = lineFields.slice(index, index + columns);
    rows.push(
      new TableRow({
        cantSplit: true,
        children: slice.map((field, cellIndex) =>
          leadLineCell(field, widths[cellIndex] ?? colWidth),
        ),
      }),
    );
  }
  rows.push(
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          columnSpan: columns,
          width: { size: total, type: WidthType.DXA },
          borders: signBorders,
          shading: { type: ShadingType.CLEAR, fill: REPORT_STYLE.shade },
          margins: { top: 30, bottom: 40, left: 60, right: 60 },
          children: [
            new Paragraph({
              spacing: { after: 20 },
              children: [
                run(signature?.label ?? "Signature", { size: BODY_HALF, bold: true, color: NAVY }),
              ],
            }),
            new Paragraph({
              children: signature ? [fieldMarker(signature)] : [run(" ", { size: BODY_HALF })],
            }),
          ],
        }),
      ],
    }),
  );
  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: widths,
    rows,
  });
}

function signTable(block: Block): FileChild[] {
  const fields = block.fields ?? [];
  if (fields.some((field) => field.kind === "choice")) {
    const comment = fields.find((field) => field.boxed);
    return [acknowledgmentTable(block), ...(comment ? [commentTable(comment)] : [])];
  }
  return [
    new Paragraph({
      spacing: { before: 120, after: 40 },
      keepNext: true,
      children: [run(block.text, { size: BODY_HALF, bold: true, color: NAVY })],
    }),
    leadTable(fields),
  ];
}

function inventoryTable(block: Block): Table {
  const widths = [2800, 6560];
  const headerCell = (label: string, width: number) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: hairlineBorders,
      shading: { type: ShadingType.CLEAR, fill: NAVY },
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [
        new Paragraph({ children: [run(label, { size: BODY_HALF, bold: true, color: "FFFFFF" })] }),
      ],
    });
  const bodyCell = (label: string, width: number, bold: boolean, banded: boolean) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: hairlineBorders,
      shading: banded ? { type: ShadingType.CLEAR, fill: REPORT_STYLE.shade } : undefined,
      margins: { top: 40, bottom: 40, left: 80, right: 80 },
      children: [
        new Paragraph({
          children: [run(label || " ", { size: BODY_HALF, bold, color: bold ? NAVY : BODY })],
        }),
      ],
    });
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [headerCell("Field", widths[0]), headerCell("Value", widths[1])],
      }),
      ...(block.rows ?? []).map(
        (row, index) =>
          new TableRow({
            cantSplit: true,
            children: [
              bodyCell(row.field, widths[0], true, index % 2 === 1),
              bodyCell(row.value, widths[1], false, index % 2 === 1),
            ],
          }),
      ),
    ],
  });
}

function alertColors(variant: Block["variant"]): { edge: string; fill: string; bold: boolean } {
  switch (variant) {
    case "warning":
      return { edge: REPORT_STYLE.warningEdge, fill: REPORT_STYLE.warningFill, bold: false };
    case "info":
    case undefined:
      return { edge: REPORT_STYLE.primary, fill: REPORT_STYLE.tint, bold: true };
    default: {
      const unexpected: never = variant;
      return unexpected;
    }
  }
}

function alertTable(block: Block): Table {
  const colors = alertColors(block.variant);
  const edge = 80;
  const textWidth = CONTENT_DXA - edge;
  return new Table({
    width: { size: CONTENT_DXA, type: WidthType.DXA },
    columnWidths: [edge, textWidth],
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: edge, type: WidthType.DXA },
            borders: openBorders,
            shading: { type: ShadingType.CLEAR, fill: colors.edge },
            children: [new Paragraph({ children: [run(" ", { size: BODY_HALF })] })],
          }),
          new TableCell({
            width: { size: textWidth, type: WidthType.DXA },
            borders: openBorders,
            shading: { type: ShadingType.CLEAR, fill: colors.fill },
            margins: { top: 80, bottom: 80, left: 140, right: 140 },
            children: [
              new Paragraph({
                children: [run(block.text, { size: BODY_HALF, bold: colors.bold, color: BODY })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function metaTable(rows: Block[]): Table {
  const labelWidth = 1800;
  const valueWidth = CONTENT_DXA - labelWidth;
  return new Table({
    width: { size: CONTENT_DXA, type: WidthType.DXA },
    columnWidths: [labelWidth, valueWidth],
    rows: rows.map((item, index) => {
      const pair = metaPair(item);
      const last = index === rows.length - 1;
      const bottom = last
        ? { style: BorderStyle.SINGLE, size: 12, color: REPORT_STYLE.primary }
        : openBorder;
      const borders = { top: openBorder, left: openBorder, right: openBorder, bottom };
      return new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: labelWidth, type: WidthType.DXA },
            borders,
            margins: { top: 40, bottom: last ? 80 : 20, left: 0, right: 120 },
            children: [
              new Paragraph({
                children: [run(pair.label, { size: BODY_HALF, bold: true, color: NAVY })],
              }),
            ],
          }),
          new TableCell({
            width: { size: valueWidth, type: WidthType.DXA },
            borders,
            margins: { top: 40, bottom: last ? 80 : 20, left: 0, right: 0 },
            children: [new Paragraph({ children: [run(pair.value, { size: BODY_HALF })] })],
          }),
        ],
      });
    }),
  });
}

function contentsParagraphs(blocks: Block[]): FileChild[] {
  const title = blocks.find((item) => item.type === "toc")?.text ?? "Contents";
  const entries = contentsEntries(blocks);
  return [
    new Paragraph({
      spacing: { before: 200, after: 80 },
      children: [
        run(title, { size: REPORT_HALF.heading, bold: true, color: REPORT_STYLE.primary }),
      ],
    }),
    ...entries.map(
      (entry) =>
        new Paragraph({
          spacing: { before: 40, after: 20 },
          indent: entry.type === "h3" ? { left: 360 } : undefined,
          children: [
            new InternalHyperlink({
              anchor: entry.anchor ?? "",
              children: [
                new TextRun({
                  text: entry.text,
                  font: FONT,
                  size: BODY_HALF,
                  style: "Hyperlink",
                  color: REPORT_STYLE.primary,
                  underline: { type: UnderlineType.SINGLE, color: REPORT_STYLE.primary },
                }),
              ],
            }),
          ],
        }),
    ),
  ];
}

function paragraphFrom(block: Block, anchors: Set<string>, blocks: Block[]): FileChild[] {
  if (block.type === "break") return [new Paragraph({ children: [new PageBreak()] })];
  if (block.type === "table") return [inventoryTable(block)];
  if (block.type === "h1") {
    return [
      new Paragraph({
        heading: HeadingLevel.TITLE,
        border: {
          bottom: { color: REPORT_STYLE.primary, space: 1, style: BorderStyle.SINGLE, size: 12 },
        },
        spacing: { after: 200 },
        children: childrenOf(block, { size: REPORT_STYLE.titlePt * 2, bold: true, color: NAVY }),
      }),
    ];
  }
  if (block.type === "h2") {
    return [
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 280, after: 120 },
        children: childrenOf(block, {
          size: REPORT_STYLE.headingPt * 2,
          bold: true,
          color: REPORT_STYLE.primary,
        }),
      }),
    ];
  }
  if (block.type === "h3") {
    return [
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 80 },
        children: childrenOf(block, {
          size: Math.round(REPORT_STYLE.subheadPt * 2),
          bold: true,
          color: NAVY,
        }),
      }),
    ];
  }
  if (block.type === "label") {
    return [
      new Paragraph({
        spacing: { before: 160, after: 40 },
        keepNext: true,
        children: childrenOf(block, { size: BODY_HALF, bold: true, color: NAVY }),
      }),
    ];
  }
  if (block.type === "step") {
    const aside = (block.aside ?? "")
      .split("\n")
      .filter(Boolean)
      .map(
        (line) =>
          new Paragraph({
            indent: { left: 720 },
            spacing: { before: 0, after: 40 },
            children: [run(line, { size: BODY_HALF })],
          }),
      );
    return [
      new Paragraph({
        numbering: { reference: "follow-up-steps", level: 0 },
        spacing: { before: 40, after: aside.length > 0 ? 20 : 40 },
        children:
          block.link && anchors.has(block.link)
            ? [
                new InternalHyperlink({
                  anchor: block.link,
                  children: [
                    new TextRun({
                      text: block.text,
                      font: FONT,
                      size: BODY_HALF,
                      style: "Hyperlink",
                      color: REPORT_STYLE.rule,
                      underline: { type: UnderlineType.SINGLE, color: REPORT_STYLE.rule },
                    }),
                  ],
                }),
              ]
            : [run(block.text, { size: BODY_HALF })],
      }),
      ...aside,
    ];
  }
  if (block.type === "sign") return signTable(block);
  if (block.type === "bullet") {
    return [
      new Paragraph({
        numbering: { reference: "answer-relied-on", level: 0 },
        spacing: { before: 40, after: 20 },
        children: [run(block.text, { size: BODY_HALF })],
      }),
    ];
  }
  if (block.type === "sub") {
    return [
      new Paragraph({
        spacing: { before: 0, after: 60 },
        indent: { left: 1080 },
        children: [run(block.text, { size: BODY_HALF })],
      }),
    ];
  }
  if (block.type === "alert") return [alertTable(block)];
  if (block.type === "meta") return [metaTable([block])];
  if (block.type === "toc") return contentsParagraphs(blocks);
  if (block.type === "note") {
    return [
      new Paragraph({
        spacing: { after: 80 },
        children: [run(block.text, { size: REPORT_HALF.note, color: MUTED })],
      }),
    ];
  }
  if (block.type === "qa") {
    const lines = block.text.split("\n");
    return lines.map(
      (line, index) =>
        new Paragraph({
          shading: { type: ShadingType.CLEAR, fill: REPORT_STYLE.shade },
          border:
            index === 0
              ? {
                  left: {
                    color: REPORT_STYLE.primary,
                    space: 8,
                    style: BorderStyle.SINGLE,
                    size: 16,
                  },
                }
              : undefined,
          spacing: { after: index === lines.length - 1 ? 160 : 40 },
          children: [run(line || " ", { size: BODY_HALF })],
        }),
    );
  }
  const aligned = block.text.startsWith("Aligned to:");
  const answerLead = block.text.startsWith("Answer relied on (");
  return [
    new Paragraph({
      spacing: { before: aligned ? 240 : 0, after: answerLead ? 80 : 120 },
      children: [run(block.text, { size: BODY_HALF })],
    }),
  ];
}

function pageHeader(doc: ReportView): Header {
  return new Header({
    children: [
      new Paragraph({
        border: {
          bottom: { color: REPORT_STYLE.primary, space: 1, style: BorderStyle.SINGLE, size: 8 },
        },
        spacing: { after: 60 },
        children: [
          run(`${doc.systemName} · ${doc.documentTitle}`, {
            size: REPORT_HALF.footer,
            color: MUTED,
          }),
        ],
      }),
    ],
  });
}

function pageFooter(doc: ReportView): Footer {
  return new Footer({
    children: [
      new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_DXA }],
        children: [
          run(`${REPORT_AGENCY}    ${doc.reportDate}`, { size: REPORT_HALF.footer, color: MUTED }),
          new TextRun({ text: "\t", font: FONT, size: REPORT_HALF.footer, color: MUTED }),
          run("Page ", { size: REPORT_HALF.footer, color: MUTED }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font: FONT,
            size: REPORT_HALF.footer,
            color: MUTED,
          }),
          run(" of ", { size: REPORT_HALF.footer, color: MUTED }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            font: FONT,
            size: REPORT_HALF.footer,
            color: MUTED,
          }),
        ],
      }),
    ],
  });
}

function letterheadParagraph(bytes: Uint8Array): Paragraph {
  const picture = letterheadPixels();
  return new Paragraph({
    spacing: { after: 160 },
    children: [
      new ImageRun({
        type: "jpg",
        data: bytes,
        transformation: { width: picture.width, height: picture.height },
        altText: {
          title: REPORT_AGENCY,
          description: "Maryland Department of Information Technology letterhead",
          name: "DoIT letterhead",
        },
      }),
    ],
  });
}

export async function reportToDocxBlob(doc: ReportView): Promise<Blob> {
  const anchors = new Set(doc.blocks.flatMap((item) => (item.anchor ? [item.anchor] : [])));
  const logo = await loadReportAsset("doit-header.jpg");
  const children: FileChild[] = [letterheadParagraph(logo)];
  for (let index = 0; index < doc.blocks.length; index += 1) {
    const block = doc.blocks[index];
    if (block.type === "meta") {
      const rows: Block[] = [];
      while (doc.blocks[index]?.type === "meta") {
        rows.push(doc.blocks[index]);
        index += 1;
      }
      index -= 1;
      children.push(metaTable(rows));
      continue;
    }
    children.push(...paragraphFrom(block, anchors, doc.blocks));
  }
  const header = pageHeader(doc);
  const footer = pageFooter(doc);
  const document = new Document({
    numbering: {
      config: [
        {
          reference: "follow-up-steps",
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: "%1.",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: { indent: { left: 720, hanging: 360 } },
                run: { font: FONT, size: BODY_HALF },
              },
            },
          ],
        },
        {
          reference: "answer-relied-on",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 720, hanging: 360 },
                },
                run: {
                  font: FONT,
                  size: BODY_HALF,
                },
              },
            },
          ],
        },
      ],
    },
    styles: {
      default: {
        document: {
          run: { font: FONT, size: BODY_HALF, color: BODY },
        },
      },
      characterStyles: [
        {
          id: "Hyperlink",
          name: "Hyperlink",
          basedOn: "DefaultParagraphFont",
          run: {
            color: REPORT_STYLE.rule,
            underline: { type: UnderlineType.SINGLE, color: REPORT_STYLE.rule },
          },
        },
      ],
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 720, footer: 720 },
          },
        },
        headers: {
          first: new Header({ children: [new Paragraph({ children: [] })] }),
          default: header,
        },
        footers: { first: footer, default: pageFooter(doc) },
        children,
      },
    ],
  });
  const raw = await Packer.toBlob(document);
  const next = applyContentControls(new Uint8Array(await raw.arrayBuffer()));
  const copy = new Uint8Array(next.byteLength);
  copy.set(next);
  return new Blob([copy], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
