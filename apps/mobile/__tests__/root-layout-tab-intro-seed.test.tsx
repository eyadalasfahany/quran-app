// The upgrade seed for tab intros runs at module scope in app/_layout.tsx (ADR 0119 §5), so a cold start from a deep
// link mounts the tabs with the seen key already written. The test loads the layout the way app start does.
// Each isolated module load gets its own in-memory MMKV (jest.setup), so the storage is read from the same load.

const ALL_TABS = ["home", "mushaf", "my-quran", "listen", "menu"];

type Storage = typeof import("@/core/storage/mmkv").storage;

/** Loads the root layout in a fresh module registry, after the storage the test prepares, and returns the seen key. */
function startAppWith(prepare: (storage: Storage) => void) {
  let seen: string | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh module load, so the layout's module scope runs
    const { storage } = require("@/core/storage/mmkv") as typeof import("@/core/storage/mmkv");
    prepare(storage);
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- see above
    require("../app/_layout");
    seen = storage.getString("onboarding.tabIntrosSeen");
  });
  return seen;
}

describe("root layout: tab intro upgrade seed", () => {
  it("seeds all five intros as seen for an upgrader whose app starts on a deep link", () => {
    const seen = startAppWith((storage) => {
      storage.set("onboarding.completed", true);
    });

    expect(JSON.parse(seen ?? "null")).toEqual(ALL_TABS);
  });

  it("leaves a fresh install mid-onboarding unseen, even with a reciter picked", () => {
    const seen = startAppWith((storage) => {
      storage.set("audio.reciterId", "FIXTURE reciter 1");
    });

    expect(seen).toBeUndefined();
  });
});
