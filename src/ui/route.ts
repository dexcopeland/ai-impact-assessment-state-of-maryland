export type AppRoute = "landing" | "start" | "guide";

/**
 * Hash routes for GitHub Pages. The path stays put, so the back button still works.
 * `#/`, `#/start`, and `#/guide` are pages. A fragment such as `#main` or `#sec_1` is an
 * in-page anchor and is not a page.
 */
export class HashRoute {
  static parse(hash: string): AppRoute | null {
    const path = (hash.startsWith("#") ? hash.slice(1) : hash).replace(/\/+$/, "") || "/";
    if (path === "/") return "landing";
    if (path === "/start") return "start";
    if (path === "/guide") return "guide";
    if (path.startsWith("/")) return "landing";
    return null;
  }

  static href(route: AppRoute): string {
    if (route === "start") return "#/start";
    if (route === "guide") return "#/guide";
    return "#/";
  }

  static read(): AppRoute | null {
    return HashRoute.parse(window.location.hash);
  }

  static go(route: AppRoute): void {
    const next = HashRoute.href(route);
    if (window.location.hash === next) return;
    window.location.hash = next;
  }

  /** Give a blank address a hash without adding a history entry. */
  static install(): void {
    if (window.location.hash !== "" && window.location.hash !== "#") return;
    const next = `${window.location.pathname}${window.location.search}#/`;
    window.history.replaceState(window.history.state, "", next);
  }

  /**
   * The element id an in-page link points at. Only a `#` fragment that is not a page route
   * counts; URLs, `mailto:`, and `?query` links return null and navigate normally.
   */
  static anchorId(href: string): string | null {
    if (!href.startsWith("#") || HashRoute.parse(href) !== null) return null;
    try {
      return decodeURIComponent(href.slice(1)) || null;
    } catch {
      return null;
    }
  }

  /**
   * Move to an in-page target without replacing the page hash.
   * Otherwise Back and refresh lose `#/start` or `#/guide`.
   */
  static followInPageAnchor(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest("a");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    const id = HashRoute.anchorId(anchor.getAttribute("href") ?? "");
    if (!id) return;
    const node = document.getElementById(id);
    if (!(node instanceof HTMLElement)) return;
    event.preventDefault();
    if (!node.hasAttribute("tabindex")) node.tabIndex = -1;
    node.focus();
    if (typeof node.scrollIntoView === "function") node.scrollIntoView();
  }
}
