/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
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

  it("treats only non-route # fragments as in-page anchors", () => {
    expect(HashRoute.anchorId("#main")).toBe("main");
    expect(HashRoute.anchorId("#sec_1")).toBe("sec_1");
    expect(HashRoute.anchorId("#mit%201")).toBe("mit 1");
    expect(HashRoute.anchorId("#")).toBeNull();
    expect(HashRoute.anchorId("#/")).toBeNull();
    expect(HashRoute.anchorId("#/start")).toBeNull();
    expect(HashRoute.anchorId("#%E0%A4%A")).toBeNull();
    expect(HashRoute.anchorId("")).toBeNull();
    expect(HashRoute.anchorId("https://example.com")).toBeNull();
    expect(HashRoute.anchorId("mailto:team@example.com")).toBeNull();
    expect(HashRoute.anchorId("?query")).toBeNull();
  });
});

describe("HashRoute.followInPageAnchor", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  function clickLink(href: string): MouseEvent {
    const link = document.createElement("a");
    link.setAttribute("href", href);
    link.textContent = href;
    document.body.append(link);
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    link.addEventListener("click", (e) => HashRoute.followInPageAnchor(e));
    link.dispatchEvent(event);
    return event;
  }

  it("does not hijack URL, mailto, or query links that share a tail with an element id", () => {
    const hrefs = ["https://example.com", "mailto:team@example.com", "?query"];
    for (const href of hrefs) {
      const decoy = document.createElement("div");
      decoy.id = href.slice(1);
      document.body.append(decoy);
      const event = clickLink(href);
      expect(event.defaultPrevented).toBe(false);
      expect(decoy.hasAttribute("tabindex")).toBe(false);
      expect(document.activeElement).not.toBe(decoy);
    }
  });

  it("focuses the target of a # fragment link without changing the route hash", () => {
    window.location.hash = "#/start";
    const target = document.createElement("section");
    target.id = "sec_1";
    document.body.append(target);
    const event = clickLink("#sec_1");
    expect(event.defaultPrevented).toBe(true);
    expect(target.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement).toBe(target);
    expect(window.location.hash).toBe("#/start");
  });
});
