import { describe, expect, it } from "vitest";
import { HashRoute } from "../src/ui/route";

describe("HashRoute", () => {
  it("reads the three pages and treats anything else as the landing page", () => {
    expect(HashRoute.parse("")).toBe("landing");
    expect(HashRoute.parse("#")).toBe("landing");
    expect(HashRoute.parse("#/")).toBe("landing");
    expect(HashRoute.parse("#/start")).toBe("start");
    expect(HashRoute.parse("#/start/")).toBe("start");
    expect(HashRoute.parse("#/guide")).toBe("guide");
    expect(HashRoute.parse("#/guide/")).toBe("guide");
    expect(HashRoute.parse("#/other")).toBe("landing");
  });

  it("builds a hash that GitHub Pages can host", () => {
    expect(HashRoute.href("landing")).toBe("#/");
    expect(HashRoute.href("start")).toBe("#/start");
    expect(HashRoute.href("guide")).toBe("#/guide");
  });
});
