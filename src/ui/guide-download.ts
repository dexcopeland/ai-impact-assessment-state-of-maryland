import { downloadBlob } from "./download";

export const GUIDE_DOWNLOADED = "Guide downloaded as a PDF.";
export const GUIDE_FAILED = "The guide PDF could not be built in this browser.";

export async function downloadGuidePdf(): Promise<string> {
  try {
    // Loaded on demand so the PDF library stays out of the first paint.
    const { GUIDE_PDF_NAME, guideToPdfBytes } = await import("../pdf/build-guide-pdf");
    const { bytes } = await guideToPdfBytes();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    downloadBlob(new Blob([copy], { type: "application/pdf" }), GUIDE_PDF_NAME);
    return GUIDE_DOWNLOADED;
  } catch {
    return GUIDE_FAILED;
  }
}
