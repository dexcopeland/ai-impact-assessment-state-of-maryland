import { afterEach, describe, expect, it } from "vitest";
import { SCHEMA_VERSION } from "../src/content/types";
import { certCreditSnapshot } from "../src/engine/credits";
import { autosave, autoload, clearAutosave, emptyFile, normalizeFile } from "../src/ui/storage";

/** The tests run in node, where there is no real localStorage. */
type FakeStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function fakeStorage(
  options: {
    stored?: string | null;
    failGet?: boolean;
    failSet?: boolean;
    failRemove?: boolean;
  } = {},
): { store: FakeStorage; writes: string[] } {
  const { stored = null, failGet = false, failSet = false, failRemove = false } = options;
  const writes: string[] = [];
  const store: FakeStorage = {
    getItem() {
      if (failGet) throw new Error("storage access denied");
      return stored;
    },
    setItem(_key: string, value: string) {
      if (failSet) throw new Error("storage quota reached");
      writes.push(value);
    },
    removeItem() {
      if (failRemove) throw new Error("storage access denied");
    },
  };
  return { store, writes };
}

const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

afterEach(() => {
  if (original) Object.defineProperty(globalThis, "localStorage", original);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

function install(store: FakeStorage): void {
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: store });
}

describe("draft storage", () => {
  it("autosave writes exactly the draft it is given", () => {
    const { store, writes } = fakeStorage();
    install(store);
    const file = emptyFile();
    file.answers.q4_name = "Department of Example";

    expect(autosave(file)).toBe(true);
    expect(JSON.parse(writes[0]!)).toEqual(file);
  });

  it("autosave reports, and survives, a browser that will not keep drafts", () => {
    const { store } = fakeStorage({ failSet: true });
    install(store);

    expect(() => autosave(emptyFile())).not.toThrow();
    expect(autosave(emptyFile())).toBe(false);
  });

  it("autoload answers a denied read with no file, and throws nothing", () => {
    const { store } = fakeStorage({ failGet: true });
    install(store);

    expect(autoload()).toBe(null);
  });

  it("autoload reads a kept draft back into a normalized file", () => {
    const file = emptyFile();
    file.answers.q4_name = "Department of Example";
    const { store } = fakeStorage({ stored: JSON.stringify(file) });
    install(store);

    const loaded = autoload();
    expect(loaded).not.toBe(null);
    expect(loaded?.schema_version).toBe(SCHEMA_VERSION);
    expect(loaded?.answers.q4_name).toBe("Department of Example");
  });

  it("clearAutosave survives a denied remove", () => {
    const { store } = fakeStorage({ failRemove: true });
    install(store);

    expect(() => clearAutosave()).not.toThrow();
  });

  it("drops radio and check values that are not in the catalog", () => {
    const loaded = normalizeFile({
      schema_version: SCHEMA_VERSION,
      answers: {
        q13_level: "not-a-level",
        q12_outside: "n/a",
        q10_role: "info_only",
        q8_areas: ["none", "bogus"],
        q25_confirm: ["confirm"],
      },
    });
    expect(loaded.answers.q13_level).toBeUndefined();
    expect(loaded.answers.q12_outside).toBeUndefined();
    expect(loaded.answers.q10_role).toBe("info_only");
    expect(loaded.answers.q8_areas).toEqual(["none"]);
    expect(loaded.answers.q25_confirm).toEqual(["confirm"]);
  });

  it("drops a saved re-check radio answer and keeps a real acknowledgement", () => {
    for (const legacy of ["none", "yearly_only", "some", "all_four", "unknown"]) {
      const loaded = normalizeFile({
        schema_version: SCHEMA_VERSION,
        answers: { st24a: legacy },
      });
      expect(loaded.answers.st24a, legacy).toBeUndefined();
    }
    const kept = normalizeFile({
      schema_version: SCHEMA_VERSION,
      answers: { st24a: ["ack", "all_four"] },
    });
    expect(kept.answers.st24a).toEqual(["ack"]);
    const asText = normalizeFile({
      schema_version: SCHEMA_VERSION,
      answers: { st24a: "ack" },
    });
    expect(asText.answers.st24a).toEqual(["ack"]);
  });

  it("clears a saved yes, no, or unknown certificate scope before credit", () => {
    for (const legacy of ["yes", "no", "unknown", " Yes "]) {
      const loaded = normalizeFile({
        schema_version: SCHEMA_VERSION,
        cert_credits: { active: true, certs: ["soc2"], attested: true, scope_statement: legacy },
        answers: {
          q5_builder: "vendor_product",
          q16_assurances: ["soc2"],
          q16_cert_scope: legacy,
          q16_cert_attest: ["attest"],
        },
      });
      expect(loaded.answers.q16_cert_scope, legacy).toBeUndefined();
      expect(loaded, legacy).not.toHaveProperty("cert_credits");
      expect(certCreditSnapshot(loaded.answers).active, legacy).toBe(false);
    }
    const written = normalizeFile({
      schema_version: SCHEMA_VERSION,
      cert_credits: { active: false, certs: [], attested: false, scope_statement: "" },
      answers: {
        q5_builder: "vendor_product",
        q16_assurances: ["soc2"],
        q16_cert_scope: "CaseQueue is within the SOC 2 scope.",
        q16_cert_attest: ["attest"],
      },
    });
    expect(written.answers.q16_cert_scope).toContain("CaseQueue");
    expect(written).not.toHaveProperty("cert_credits");
    expect(certCreditSnapshot(written.answers).active).toBe(true);
  });
});
