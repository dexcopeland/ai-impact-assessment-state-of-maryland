/**
 * Report fonts and the DoIT letterhead.
 * Each URL is a static `new URL(...)` so the browser build emits the file.
 * Node tests read the file URL from disk. The fs import stays dynamic so the
 * browser bundle does not pull in node:fs. That is a platform split, not a cycle.
 */

const REPORT_ASSETS = {
  "LiberationSans-Regular.ttf": new URL("../fonts/LiberationSans-Regular.ttf", import.meta.url),
  "LiberationSans-Bold.ttf": new URL("../fonts/LiberationSans-Bold.ttf", import.meta.url),
  "LiberationSans-Italic.ttf": new URL("../fonts/LiberationSans-Italic.ttf", import.meta.url),
  "LiberationSans-BoldItalic.ttf": new URL(
    "../fonts/LiberationSans-BoldItalic.ttf",
    import.meta.url,
  ),
  "DejaVuSans.ttf": new URL("../fonts/DejaVuSans.ttf", import.meta.url),
  "DejaVuSans-Bold.ttf": new URL("../fonts/DejaVuSans-Bold.ttf", import.meta.url),
  "doit-header.jpg": new URL("../fonts/doit-header.jpg", import.meta.url),
} as const;

export type ReportAssetName = keyof typeof REPORT_ASSETS;

export async function loadReportAsset(filename: ReportAssetName): Promise<Uint8Array> {
  const url = REPORT_ASSETS[filename];
  if (url.protocol === "file:") {
    const { readFile } = await import("node:fs/promises");
    return new Uint8Array(await readFile(url));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${filename}`);
  return new Uint8Array(await response.arrayBuffer());
}
