// jsdom has no ResizeObserver; the sticky-header effect needs the constructor to exist.
if (typeof window !== "undefined" && !globalThis.ResizeObserver) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}
