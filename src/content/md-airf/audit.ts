import { MdAirfCatalog } from "./catalog";
import { CRITERIA_META, MITIGATIONS, MITIGATION_BY_ID, RP_META } from "../rules";
import { STATEMENTS } from "../statements";

/** Statuses that close an item. Every other answer option must name a mitigation. */
const PASSING = new Set(["Met", "In place", "Not applicable"]);

/**
 * ISO/IEC and IEEE clause citations. Certificate names are not checked here;
 * this scan covers mitigations and the framework crosswalk only.
 */
const CLAUSE = /ISO\s*\/?\s*IEC|\bIEEE\b|\bISO\s*27090\b|\bISO\s*42001\b|\b27090\b|\bcl\.\s*\d/i;

export class MdAirfAudit {
  static clauseHits(text: string): string[] {
    return text.match(new RegExp(CLAUSE, "gi")) ?? [];
  }

  static problems(): string[] {
    const problems: string[] = [];
    if (MdAirfCatalog.version() !== "0.3.1")
      problems.push(`Catalog version is ${MdAirfCatalog.version()}, expected 0.3.1.`);
    if (!MdAirfCatalog.draft()) problems.push("Pinned catalog is marked released.");
    if (!MdAirfCatalog.catalogStatus().toLowerCase().includes("draft"))
      problems.push("Pinned catalog status does not say draft.");

    for (const statement of STATEMENTS) {
      for (const choice of statement.choices) {
        if (PASSING.has(choice.status)) continue;
        if (!choice.mitigation || !MITIGATION_BY_ID[choice.mitigation]) {
          problems.push(
            `${statement.id} option "${choice.value}" (${choice.status}) leads to no mitigation.`,
          );
        }
      }
    }

    for (const mitigation of MITIGATIONS) {
      if (mitigation.sources.length === 0)
        problems.push(`${mitigation.id} has no MD-AIRF control ID.`);
      for (const id of mitigation.sources) {
        const control = MdAirfCatalog.control(id);
        if (!control) {
          problems.push(`${mitigation.id} cites unknown control ${id}.`);
          continue;
        }
        if (!MdAirfCatalog.onAiaProfile(id))
          problems.push(`${mitigation.id} cites ${id}, which is not on the AIA profile.`);
        if (MdAirfCatalog.verifiedMappings(id).length === 0)
          problems.push(`${mitigation.id} cites ${id}, which has no verified mapping.`);
      }
      const blob = [
        mitigation.title,
        mitigation.action,
        mitigation.remaining,
        ...mitigation.sources,
      ].join("\n");
      const hits = MdAirfAudit.clauseHits(blob);
      if (hits.length)
        problems.push(`${mitigation.id} has an ISO/IEEE clause reference: ${hits.join(", ")}.`);
      for (const id of mitigation.sources) {
        const statement = MdAirfCatalog.control(id)?.statement;
        if (statement && !mitigation.action.includes(statement))
          problems.push(`${mitigation.id} action omits the statement for ${id}.`);
      }
    }

    for (const row of [...CRITERIA_META, ...RP_META]) {
      if (row.controls.length === 0) problems.push(`${row.id} has no MD-AIRF control ID.`);
      for (const id of row.controls) {
        if (!MdAirfCatalog.control(id)) problems.push(`${row.id} cites unknown control ${id}.`);
        else if (!MdAirfCatalog.onAiaProfile(id))
          problems.push(`${row.id} cites ${id}, which is not on the AIA profile.`);
      }
      const line = MdAirfCatalog.alignment(row.controls);
      const hits = MdAirfAudit.clauseHits(line);
      if (hits.length)
        problems.push(`${row.id} crosswalk has an ISO/IEEE clause reference: ${hits.join(", ")}.`);
    }
    return problems;
  }
}
