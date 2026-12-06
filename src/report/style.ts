/**
 * Shared layout tokens for the on-screen draft, the Word file, and the PDF.
 * The Word file asks for Arial by name. The PDF embeds Liberation Sans, which is
 * metric-compatible with Arial and licensed under the SIL Open Font License.
 * Characters Liberation Sans lacks are drawn from DejaVu Sans when it has them.
 * warningEdge, warningFill, dangerEdge and dangerFill are fills only. Text on them stays body ink.
 */
export const REPORT_AGENCY = "Maryland Department of Information Technology";

export const REPORT_STYLE = {
  font: "Arial",
  pdfFamily: "LiberationSans",
  fallbackFamily: "DejaVuSans",
  navy: "162E51", // primary-darker: title, table header fill, labels
  primary: "005EA2", // headings, rules, links
  body: "1B1B1B", // ink
  muted: "565C65", // subtitle, header, footer
  shade: "F4F4F4", // sign-box background, banded rows
  tint: "EFF6FB", // primary-lightest, info alert fill
  hairline: "A9AEB1",
  rule: "005EA2",
  warningEdge: "E5A000",
  warningFill: "FAF3D1",
  dangerEdge: "B50909", // error-dark, red-flag edge
  dangerFill: "F4E3DB", // error-lighter, red-flag fill
  titlePt: 20,
  headingPt: 13,
  subheadPt: 11,
  bodyPt: 11,
  notePt: 10,
  footerPt: 9,
  marginPt: 72,
} as const;

/** Half-points for Word. `docx` sizes are half-points, so 11pt body text is 22. */
export const REPORT_HALF = {
  title: REPORT_STYLE.titlePt * 2,
  heading: REPORT_STYLE.headingPt * 2,
  subhead: REPORT_STYLE.subheadPt * 2,
  body: REPORT_STYLE.bodyPt * 2,
  note: REPORT_STYLE.notePt * 2,
  footer: REPORT_STYLE.footerPt * 2,
} as const;

/** Letter page content width, in points, inside the shared 1 inch margins. */
export const CONTENT_WIDTH_PT = 612 - REPORT_STYLE.marginPt * 2;

/** Pixel size of src/fonts/doit-header.jpg. */
export const LETTERHEAD_PX = { width: 975, height: 229 } as const;

/** Word picture size in pixels at 96dpi, matching the PDF letterhead width. */
export function letterheadPixels(contentWidthPt = CONTENT_WIDTH_PT): {
  width: number;
  height: number;
} {
  const heightPt = contentWidthPt * (LETTERHEAD_PX.height / LETTERHEAD_PX.width);
  return {
    width: Math.round((contentWidthPt * 96) / 72),
    height: Math.round((heightPt * 96) / 72),
  };
}
