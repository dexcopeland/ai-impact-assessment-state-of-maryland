/**
 * Shared layout tokens for the Word file and the PDF.
 * TEST PATCH: Maryland docs style (Arial + MDWDS colors, per maryland-docs-design skill).
 * The Word file asks for Arial by name. The PDF embeds Liberation Sans, which is
 * metric-compatible with Arial and licensed under the SIL Open Font License.
 * Characters Liberation Sans lacks are drawn from DejaVu Sans when it has them.
 */
export const REPORT_STYLE = {
  font: "Arial",
  pdfFamily: "LiberationSans",
  fallbackFamily: "DejaVuSans",
  navy: "162E51", // primary-darker: title, table header fill, labels
  primary: "005EA2", // headings, rules, links
  body: "1B1B1B", // ink
  muted: "565C65", // subtitle, header, footer
  shade: "F4F4F4", // alert / sign-box background
  tint: "EFF6FB", // primary-lightest
  hairline: "A9AEB1",
  rule: "005EA2",
  titlePt: 20,
  headingPt: 13,
  subheadPt: 11,
  bodyPt: 11,
  notePt: 10,
  footerPt: 9,
  marginPt: 72,
} as const;

/** TEST ONLY: switch on the DoIT logo header and DoIT footer text from the memo template. */
export const REPORT_OPTIONS = { doitIdentity: false };
