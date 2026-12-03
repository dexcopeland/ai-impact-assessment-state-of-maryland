import rawCatalog from "./md-airf-catalog.json";

/**
 * Pinned MD-AIRF catalog. Draft 0.3.1, commit ef41f53bf877cd9835522c9e2385d68a558cd2b1.
 * Vendored from https://github.com/dexcopeland/MD-AIRF — not fetched at runtime.
 * `released` stays null until the catalog approver signs a release.
 */

interface AirfMapping {
  framework: string;
  ref: string;
  relationship: string;
  verified: boolean;
}

interface AirfControl {
  id: string;
  title: string;
  statement: string;
  status: string;
  profiles: string[];
  mappings: AirfMapping[];
}

interface AirfFile {
  catalog: {
    name: string;
    short_name: string;
    version: string;
    status: string;
    released: string | null;
  };
  controls: AirfControl[];
}

const FRAMEWORK_LABEL: Record<string, string> = {
  "CSA-AICM-1.1.1": "CSA AICM 1.1.1",
  "NIST-AI-RMF-1.0": "NIST AI RMF 1.0",
  "NIST-AI-600-1": "NIST AI 600-1",
  "OWASP-LLM-2026": "OWASP Top 10 for LLM Applications 2026",
  "OWASP-ASI-2026": "OWASP Top 10 for Agentic Applications 2026",
  "CSA-MAESTRO": "CSA MAESTRO",
  "NIST-CSF-2.0": "NIST CSF 2.0",
  "MCP-SPEC-2026-07-28": "MCP specification (2026-07-28)",
  "MD-SFP": "SF&P",
  "MD-RAI-POLICY": "Responsible AI Policy",
  "MD-RAI-GUIDANCE": "Responsible AI Policy Implementation Guidance",
  "MD-MCP-CARD-V2": "MCP Guidance Card v2.0",
  "MD-MCP-CARD-V3-DRAFT": "MCP Guidance Card v3.0 draft",
  "MD-DCP": "Data Classification Policy",
  "MD-POL-205-01": "MD-POL-205-01",
  "MD-POL-203-01": "MD-POL-203-01",
  "NIST-SSDF-1.1": "NIST SP 800-218 SSDF 1.1",
  "MD-POL-209-01": "MD-POL-209-01",
  "MD-STD-308-IR-01": "MD-STD-308-IR-01",
  "MD-IR-REQS-2023": "2023 Cybersecurity Incident Reporting Requirements",
};

export class MdAirfCatalog {
  static readonly COMMIT = "ef41f53bf877cd9835522c9e2385d68a558cd2b1";
  static readonly SOURCE = "https://github.com/dexcopeland/MD-AIRF";

  private static readonly file = rawCatalog as AirfFile;
  private static byId: Map<string, AirfControl> | null = null;

  private static index(): Map<string, AirfControl> {
    if (!this.byId) this.byId = new Map(this.file.controls.map((control) => [control.id, control]));
    return this.byId;
  }

  static version(): string {
    return this.file.catalog.version;
  }

  static catalogStatus(): string {
    return this.file.catalog.status;
  }

  static released(): string | null {
    return this.file.catalog.released;
  }

  static draft(): boolean {
    return this.released() === null;
  }

  static pinLine(): string {
    const release = this.draft() ? "not released" : `released ${this.released()}`;
    return `Controls in this report are cited from MD-AIRF draft ${this.version()} (commit ${this.COMMIT}, ${release}). This catalog is a draft and is not adopted State of Maryland policy.`;
  }

  static practiceHeading(): string {
    return `Recommended practice checks (MD-AIRF draft ${this.version()})`;
  }

  static control(id: string): AirfControl | undefined {
    return this.index().get(id);
  }

  static verifiedMappings(id: string): AirfMapping[] {
    return (this.control(id)?.mappings ?? []).filter((mapping) => mapping.verified);
  }

  static onAiaProfile(id: string): boolean {
    return this.control(id)?.profiles.includes("aia") ?? false;
  }

  static statements(ids: readonly string[]): string {
    return ids.map((id) => this.control(id)?.statement ?? "").join(" ");
  }

  static label(id: string): string {
    const control = this.control(id);
    return control ? `${control.id} ${control.title}` : id;
  }

  /** Control IDs plus the verified framework mappings MD-AIRF records for them. */
  static alignment(ids: readonly string[]): string {
    return ids
      .map((id) => {
        const control = this.control(id);
        if (!control) return id;
        const maps = this.verifiedMappings(id).map((mapping) => {
          const framework = FRAMEWORK_LABEL[mapping.framework] ?? mapping.framework;
          return `${framework} ${mapping.ref} (${mapping.relationship})`;
        });
        const mapped = maps.length ? maps.join("; ") : "none";
        return `${control.id} ${control.title}. Verified mappings: ${mapped}.`;
      })
      .join(" ");
  }
}
