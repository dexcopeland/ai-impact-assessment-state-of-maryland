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
}
