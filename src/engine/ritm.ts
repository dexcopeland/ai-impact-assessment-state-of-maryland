/**
 * ServiceNow request number for the high-risk classification.
 * The form stores the text the agency typed. It does not call ServiceNow.
 */
export class Ritm {
  /** RITM plus at least seven digits, the usual ServiceNow request shape. */
  static readonly PATTERN = /^RITM\d{7,}$/i;
  static readonly EXAMPLE = "RITM0012345";

  static valid(value: string): boolean {
    return Ritm.PATTERN.test(value.trim());
  }

  /** Empty when the value is blank or already a RITM number. */
  static problem(value: string): string {
    const trimmed = value.trim();
    if (!trimmed || Ritm.valid(trimmed)) return "";
    return `Use a ServiceNow request number, such as ${Ritm.EXAMPLE}.`;
  }

  /** What the report prints. A bad value is still printed, with a short note. */
  static display(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) return "";
    if (!Ritm.valid(trimmed)) return `${trimmed} (not a ServiceNow request number)`;
    return trimmed.toUpperCase();
  }

  /** Stable fictional number for an example id. Not a real request. */
  static example(seed: string): string {
    let hash = 0;
    for (const char of seed) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
    return `RITM${String(hash % 10_000_000).padStart(7, "0")}`;
  }
}
