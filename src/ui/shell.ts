import { FORM_VERSION, RULES_VERSION, SCHEMA_VERSION, type AnswerFile } from "../content/types";
import { stampAssessment } from "../engine/draft-state";

const COLUMN_TYPES = new Set(["short", "email", "date"]);

export function questionClusters<T extends { legacyQ: number }>(fields: T[]): T[][] {
  const clusters: T[][] = [];
  for (const field of fields) {
    const current = clusters[clusters.length - 1];
    if (current && current[0]?.legacyQ === field.legacyQ) current.push(field);
    else clusters.push([field]);
  }
  return clusters;
}

/**
 * Card numbers for the questions a person can see, starting at 1 and continuing
 * through later sections. `legacyQ` stays the stored question number.
 */
export function displayedQuestionNumbers<T extends { id: string; legacyQ: number }>(
  sections: { fields: T[] }[],
): Map<string, number> {
  const numbers = new Map<string, number>();
  let number = 0;
  for (const section of sections) {
    for (const cluster of questionClusters(section.fields)) {
      const id = cluster[0]?.id;
      if (!id) continue;
      number += 1;
      numbers.set(id, number);
    }
  }
  return numbers;
}

export function clusterUsesColumns(fields: { type: string }[]): boolean {
  return fields.length > 1 && fields.every((field) => COLUMN_TYPES.has(field.type));
}

/** Pairs short fields so each row shares label, helper, and input tracks. */
export class FieldGrid {
  static pairs<T>(fields: T[]): T[][] {
    const rows: T[][] = [];
    for (let index = 0; index < fields.length; index += 2)
      rows.push(fields.slice(index, index + 2));
    return rows;
  }

  static cell(column: number, row: number): string {
    const columnClass = column === 1 ? "md:col-start-1" : "md:col-start-2";
    const rowClass = row === 1 ? "md:row-start-1" : row === 2 ? "md:row-start-2" : "md:row-start-3";
    return `${columnClass} ${rowClass} md:min-w-0`;
  }
}

/** How far a restored draft can jump: through the first incomplete section, or the last section when every one is complete. */
export function initialMaxReached(missingCounts: number[]): number {
  if (missingCounts.length === 0) return 0;
  const firstGap = missingCounts.findIndex((count) => count > 0);
  if (firstGap === -1) return missingCounts.length - 1;
  return firstGap;
}

/** Remember a section the rail or Back control actually opened, so it stays available if its answers are cleared. */
export function reachedAfterOpen(maxReached: number, index: number): number {
  return Math.max(maxReached, index);
}

export function sectionCanOpen(
  index: number,
  state: { maxReached: number; complete: boolean; reportOpen: boolean; navigationEnabled: boolean },
): boolean {
  if (!state.navigationEnabled) return false;
  if (state.reportOpen || state.complete) return true;
  return index <= state.maxReached;
}

export function reportCanOpen(state: {
  navigationEnabled: boolean;
  reportUnlocked: boolean;
}): boolean {
  return state.navigationEnabled && state.reportUnlocked;
}

/** Stamp the draft as the current versions' record of this moment. */
export function stampDraft(file: AnswerFile, now = new Date().toISOString()): AnswerFile {
  return stampAssessment({
    ...file,
    saved_at: now,
    rules_version: RULES_VERSION,
    form_version: FORM_VERSION,
    schema_version: SCHEMA_VERSION,
  });
}

/** Snapshot the draft the moment the user leaves the current question or section. */
export function persistAdvance(
  file: AnswerFile,
  save: (file: AnswerFile) => boolean,
  now = new Date().toISOString(),
): { file: AnswerFile; persisted: boolean } {
  const next = stampDraft(file, now);
  const persisted = save(next);
  return { file: next, persisted };
}
