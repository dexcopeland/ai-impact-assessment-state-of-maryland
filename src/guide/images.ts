/**
 * Screenshots the user guide shows, keyed by the path the Markdown uses.
 * Each URL is a static `new URL(...)` so the browser build emits the file.
 */
export const GUIDE_IMAGES: Readonly<Record<string, URL>> = {
  "images/start-assessment.png": new URL("../../docs/images/start-assessment.png", import.meta.url),
  "images/section-and-rail.png": new URL("../../docs/images/section-and-rail.png", import.meta.url),
  "images/draft-report.png": new URL("../../docs/images/draft-report.png", import.meta.url),
  "images/summary.png": new URL("../../docs/images/summary.png", import.meta.url),
  "images/inventory.png": new URL("../../docs/images/inventory.png", import.meta.url),
};
