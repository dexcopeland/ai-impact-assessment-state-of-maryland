import { describe, expect, it } from "vitest";
import { HashRoute } from "../src/ui/route";

describe("HashRoute", () => {
  it("reads the three pages and leaves in-page anchors alone", () => {
    expect(HashRoute.parse("")).toBe("landing");
    expect(HashRoute.parse("#")).toBe("landing");
    expect(HashRoute.parse("#/")).toBe("landing");
    expect(HashRoute.parse("#/start")).toBe("start");
    expect(HashRoute.parse("#/start/")).toBe("start");
    expect(HashRoute.parse("#/guide")).toBe("guide");
    expect(HashRoute.parse("#/guide/")).toBe("guide");
    expect(HashRoute.parse("#/other")).toBe("landing");
    expect(HashRoute.parse("#main")).toBeNull();
    expect(HashRoute.parse("#sec_1")).toBeNull();
    expect(HashRoute.parse("#mit_1")).toBeNull();
  });

  it("builds a hash that GitHub Pages can host", () => {
    expect(HashRoute.href("landing")).toBe("#/");
    expect(HashRoute.href("start")).toBe("#/start");
    expect(HashRoute.href("guide")).toBe("#/guide");
  });
});
