import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

class Contrast {
  static token(name: string): string {
    const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (!match?.[1]) throw new Error(`Missing --${name}`);
    return match[1].toLowerCase();
  }

  static ratio(foreground: string, background: string): number {
    const lighter = Math.max(this.luminance(foreground), this.luminance(background));
    const darker = Math.min(this.luminance(foreground), this.luminance(background));
    return (lighter + 0.05) / (darker + 0.05);
  }

  static paintedSources(): string {
    const files = [css];
    for (const dir of ["src/ui", "src/components"]) {
      this.walk(new URL(`../${dir}/`, import.meta.url).pathname, files);
    }
    return files.join("\n");
  }

  private static walk(dir: string, files: string[]): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) this.walk(path, files);
      else if (/\.(tsx|css)$/.test(entry.name)) files.push(readFileSync(path, "utf8"));
    }
  }

  private static luminance(hex: string): number {
    const channels = [1, 3, 5].map((start) => {
      const value = parseInt(hex.slice(start, start + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
  }
}

/** Pairs the screens actually paint. Text needs 4.5:1. UI boundaries and the focus ring need 3:1. */
const textPairs: Array<[string, string]> = [
  ["md-ink", "md-white"],
  ["md-ink", "md-page"],
  ["md-ink", "md-offwhite"],
  ["md-ink", "md-warning"],
  ["md-ink", "md-primary-lightest"],
  ["md-ink", "md-primary-lighter"],
  ["md-primary", "md-white"],
  ["md-primary", "md-page"],
  ["md-primary", "md-offwhite"],
  ["md-primary", "md-primary-lightest"],
  ["md-white", "md-primary"],
  ["md-white", "md-primary-dark"],
  ["md-white", "md-navy"],
  ["md-navy", "md-white"],
  ["md-navy", "md-primary-lighter"],
  ["md-navy", "md-primary-lightest"],
  ["md-navy", "md-offwhite"],
  ["md-muted", "md-white"],
  ["md-muted", "md-page"],
  ["md-muted", "md-offwhite"],
  ["md-muted", "md-warning"],
  ["md-muted", "md-primary-lightest"],
  ["md-error-dark", "md-white"],
  ["md-error-dark", "md-page"],
  ["md-ink", "md-error-lighter"],
  ["md-success-darker", "md-white"],
  ["md-success-darker", "md-page"],
  ["md-success-darker", "md-primary-lightest"],
];

const uiPairs: Array<[string, string]> = [
  ["md-base", "md-white"],
  ["md-gold-dark", "md-warning"],
  ["md-gold-dark", "md-white"],
  ["md-red", "md-warning"],
  ["md-red", "md-page"],
  ["md-error-dark", "md-error-lighter"],
  ["md-gold", "md-navy"],
  ["md-cyan", "md-navy"],
  ["md-primary", "md-primary-lighter"],
];

describe("MDWDS contrast", () => {
  it("keeps the official palette values", () => {
    expect(Contrast.token("md-primary")).toBe("#005ea2");
    expect(Contrast.token("md-red")).toBe("#e41d3d");
    expect(Contrast.token("md-navy")).toBe("#162e51");
    expect(Contrast.token("md-cyan")).toBe("#00bde3");
    expect(Contrast.token("md-gold")).toBe("#e5a000");
  });

  it("passes AA for the text pairs in use", () => {
    for (const [foreground, background] of textPairs) {
      const ratio = Contrast.ratio(Contrast.token(foreground), Contrast.token(background));
      expect(ratio, `${foreground} on ${background} is ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it("passes AA for the UI pairs in use", () => {
    for (const [foreground, background] of uiPairs) {
      const ratio = Contrast.ratio(Contrast.token(foreground), Contrast.token(background));
      expect(ratio, `${foreground} on ${background} is ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
        3,
      );
    }
  });

  it("does not paint gold, cyan, or red as text on a light surface", () => {
    expect(Contrast.ratio(Contrast.token("md-gold"), Contrast.token("md-white"))).toBeLessThan(3);
    expect(Contrast.ratio(Contrast.token("md-cyan"), Contrast.token("md-white"))).toBeLessThan(3);
    expect(Contrast.paintedSources()).not.toMatch(/text-accent-warm|text-accent-cool|text-md-red/);
  });

  it("respects prefers-reduced-motion", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it("does not draw an outline box on the page heading", () => {
    expect(css).toMatch(
      /#section-heading\[tabindex="-1"\]:is\(:focus, :focus-visible\) \{\s*outline: none !important;/,
    );
  });
});
