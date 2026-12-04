import type { LiveMitigation } from "./model";
import { MITIGATION_BY_ID, MITIGATIONS } from "../content/rules";
import type { Timing } from "../content/types";

/**
 * Answer row used only for the worst open status of a mitigation.
 * Resolved items satisfy this. Met and In place rank after the open statuses.
 */
export interface MitigationStatusSource {
  mitigation: string | null;
  status: string;
}

const TIMING_RANK: Record<Timing, number> = {
  "Before use": 0,
  "Before purchase": 1,
  "Before deployment": 2,
  Ongoing: 3,
};

/**
 * Priority order for `result.mitigations`. The same order is the Priority column.
 * There is no stored priority field.
 *
 * Keys, first difference wins:
 * 1. capBand ascending (0 is prohibited, 9 is ongoing). Band 1 is unused.
 * 2. Covers a high-risk G* gate before one that does not.
 * 3. Required before recommended (`rpOnly` false before true). Inside one band,
 *    once gate coverage ties, required always beats recommended. Status and
 *    timing cannot flip that.
 * 4. Worst answer status: Gap and Not yet, then Partial and Partly in place.
 * 5. Timing rank.
 * 6. Index in `MITIGATIONS`, so equal rows stay in catalog order.
 */
export class MitigationPriority {
  static sort<T extends LiveMitigation>(
    list: readonly T[],
    items: readonly MitigationStatusSource[],
  ): T[] {
    const worst = new Map<string, number>();
    for (const mitigation of list) {
      worst.set(mitigation.id, MitigationPriority.worst(mitigation.id, items));
    }
    return [...list].sort((a, b) => MitigationPriority.compare(a, b, worst));
  }

  static compare(a: LiveMitigation, b: LiveMitigation, worst: ReadonlyMap<string, number>): number {
    const band = MitigationPriority.band(a.id) - MitigationPriority.band(b.id);
    if (band !== 0) return band;
    const gate =
      Number(MitigationPriority.coversGate(b)) - Number(MitigationPriority.coversGate(a));
    if (gate !== 0) return gate;
    if (a.rpOnly !== b.rpOnly) return a.rpOnly ? 1 : -1;
    const status = (worst.get(a.id) ?? 2) - (worst.get(b.id) ?? 2);
    if (status !== 0) return status;
    const timing = TIMING_RANK[a.timing] - TIMING_RANK[b.timing];
    if (timing !== 0) return timing;
    return MitigationPriority.catalogIndex(a.id) - MitigationPriority.catalogIndex(b.id);
  }

  /** Gap and Not yet are 0. Partial and Partly in place are 1. Anything else is 2. */
  static statusRank(status: string): number {
    if (status === "Gap" || status === "Not yet") return 0;
    if (status === "Partial" || status === "Partly in place") return 1;
    return 2;
  }

  private static band(id: string): number {
    return MITIGATION_BY_ID[id]?.capBand ?? 2;
  }

  private static coversGate(mitigation: LiveMitigation): boolean {
    return mitigation.covers.some((id) => /^G\d+$/.test(id));
  }

  private static worst(id: string, items: readonly MitigationStatusSource[]): number {
    let rank = 2;
    for (const item of items) {
      if (item.mitigation !== id) continue;
      rank = Math.min(rank, MitigationPriority.statusRank(item.status));
    }
    return rank;
  }

  private static catalogIndex(id: string): number {
    const index = MITIGATIONS.findIndex((item) => item.id === id);
    return index < 0 ? MITIGATIONS.length : index;
  }
}
