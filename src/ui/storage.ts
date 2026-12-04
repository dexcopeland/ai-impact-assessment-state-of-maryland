import { SECTIONS, type Field } from "../content/form";
import { FORM_VERSION, RULES_VERSION, SCHEMA_VERSION, type AnswerFile } from "../content/types";
import type { Answers } from "../engine/answers";
import { many, text } from "../engine/answers";
import { dropLegacyScopeAnswer } from "../engine/credits";
import { RecheckAcknowledgement } from "../engine/recheck";
import { stampAssessment } from "../engine/draft-state";
import { normalizeSignoff } from "../engine/signoff";

const KEY = "md-aia-draft-v1";

export function emptyFile(): AnswerFile {
  return {
    schema_version: SCHEMA_VERSION,
    form_version: FORM_VERSION,
    rules_version: RULES_VERSION,
    saved_at: new Date().toISOString(),
    example: false,
    answers: {},
  };
}

/** Write this exact file to browser storage. Reports whether the browser kept it. */
export function autosave(file: AnswerFile): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(file));
    return true;
  } catch {
    return false;
  }
}

export function autoload(): AnswerFile | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    return normalizeFile(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function clearAutosave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage denied entirely (private browsing, quota). Nothing to clean.
  }
}

function optionIds(field: Field): Set<string> {
  return new Set((field.options ?? []).map((option) => option.id));
}

/** Drop radio and check values that are not in the form catalog. */
export function sanitizeCatalogAnswers(answers: Answers): Answers {
  const next: Answers = { ...answers };
  for (const section of SECTIONS) {
    for (const field of section.fields) {
      if (field.type !== "radio" && field.type !== "check") continue;
      const allowed = optionIds(field);
      if (allowed.size === 0) continue;
      if (field.type === "radio") {
        const value = text(next, field.id);
        if (next[field.id] !== undefined && !allowed.has(value)) delete next[field.id];
        continue;
      }
      if (next[field.id] === undefined) continue;
      next[field.id] = many(next, field.id).filter((id) => allowed.has(id));
    }
  }
  return next;
}

export function normalizeFile(value: unknown): AnswerFile {
  if (!value || typeof value !== "object") throw new Error("That file is not an answers file.");
  const record = value as Partial<AnswerFile>;
  const schema = String(record.schema_version ?? "");
  if (schema.split(".")[0] !== SCHEMA_VERSION.split(".")[0]) {
    throw new Error(
      `This file uses schema ${schema || "unknown"}. This app reads schema ${SCHEMA_VERSION}.`,
    );
  }
  const answers = sanitizeCatalogAnswers(
    record.answers && typeof record.answers === "object" ? { ...(record.answers as Answers) } : {},
  );
  RecheckAcknowledgement.migrate(answers);
  dropLegacyScopeAnswer(answers);
  const signoff = normalizeSignoff(record.signoff);
  return stampAssessment({
    schema_version: SCHEMA_VERSION,
    form_version: String(record.form_version ?? FORM_VERSION),
    rules_version: RULES_VERSION,
    saved_at: typeof record.saved_at === "string" ? record.saved_at : new Date().toISOString(),
    example: Boolean(record.example),
    example_label: typeof record.example_label === "string" ? record.example_label : undefined,
    answers,
    ...(signoff ? { signoff } : {}),
  });
}

export function downloadJson(file: AnswerFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const name = String(file.answers.q4_name ?? "assessment")
    .replace(/[^\w.-]+/g, "-")
    .slice(0, 60);
  link.href = url;
  link.download = `AIA-answers-${name || "draft"}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
