/**
 * Makes the real `clearImmediate` ignore anything that is not a Node immediate.
 *
 * React Native's `StatusBar` keeps the immediate of its last update. When a test made it under fake timers and the screen
 * unmounts after the real ones are back, Node's `clearImmediate` gets a fake one. Node does not check it: it lowers its
 * count of waiting immediates, then sleeps with real ones still queued, so every later `await act()` in the file hangs
 * until the test's time limit.
 */
export function installSafeClearImmediate(): void {
  const clear = globalThis.clearImmediate;
  const probe = globalThis.setImmediate(() => undefined);
  const NodeImmediate = probe.constructor;
  clear(probe);
  globalThis.clearImmediate = ((handle: unknown) => {
    if (handle instanceof NodeImmediate) {
      clear(handle as NodeJS.Immediate);
    }
  }) as typeof globalThis.clearImmediate;
}
