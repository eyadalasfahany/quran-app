import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { Dimensions, I18nManager, Platform } from "react-native";

import { i18n } from "@/core/i18n";
import { storage, storageKeys } from "@/core/storage/mmkv";
import { useFiqhStatusStore } from "@/features/fiqh/status/store";

// The fiqh circle beside the floating bar or below the rail (ADR 0107): it must open the fiqh tab, and the Listen tab
// leaves the bottom bar while the circle shows (developer, 6 Dec 2026: older iOS, Android and iPad).

jest.mock("expo-router/native-tabs", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const NativeTabs = ({ children }: { children?: unknown }) => createElement(View, { testID: "native-tabs" }, children as never);
  const none = () => null;
  return { NativeTabs: Object.assign(NativeTabs, { Trigger: Object.assign(none, { Label: none, Icon: none }) }) };
});

jest.mock("@/features/fiqh/status/use-fiqh-status-refresh", () => ({ useFiqhStatusRefresh: () => undefined }));

jest.mock("@/features/fiqh/screens/FiqhAskScreen", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { FiqhAskScreen: (): ReactNode => <Text>fiqh-screen-stub</Text> };
});

jest.mock("@/features/duas/data/hooks", () => ({
  ...jest.requireActual("@/features/duas/data/hooks"),
  useDuasAvailable: () => false,
  useMyDuas: () => [],
}));
jest.mock("@/features/audio/data/downloads", () => ({
  ...jest.requireActual("@/features/audio/data/downloads"),
  useDoneCountsByReciter: () => ({}),
  useVerifyNeededCounts: () => ({}),
}));
jest.mock("@/features/audio/data/recent-listens-hooks", () => ({ useRecentListens: () => ({ data: [] }) }));
jest.mock("@/features/library/data/hooks", () => ({
  ...jest.requireActual("@/features/library/data/hooks"),
  useBookmarks: () => ({ data: [] }),
  useAllHighlights: () => ({ data: [] }),
  useAllNotes: () => ({ data: [] }),
}));
jest.mock("@/features/khatma/data/hooks", () => ({
  useActivePlan: () => ({ data: [] }),
  usePlanLogs: () => ({ data: [] }),
  useKhatmaMarkerVerseId: () => null,
}));
jest.mock("@/features/azkar/data", () => ({
  ...jest.requireActual("@/features/azkar/data"),
  useAzkarAvailable: () => false,
  useContinueAzkar: () => null,
  useRecentAzkarItems: () => [],
  useSessionCategoryProgress: () => [],
}));
jest.mock("@/core/sync/useStaleContent", () => ({ useStaleContent: jest.fn(() => false) }));

jest.setTimeout(120_000);
// One case per file: rendering the whole app twice in one file hangs under Jest, so each window gets its own file.

function setPlatform(os: Platform["OS"], version: string | number): void {
  Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
  Object.defineProperty(Platform, "Version", { configurable: true, get: () => version });
}

async function renderMain(width: number, height: number) {
  Dimensions.set({
    screen: { fontScale: 1, height, scale: 1, width },
    window: { fontScale: 1, height, scale: 1, width },
  });
  await renderRouter("./app");
  await screen.findByTestId("main-shell");
}

describe("the fiqh circle on the floating bar and the rail (ADR 0107)", () => {
  beforeEach(async () => {
    storage.set(storageKeys.locale, "en");
    storage.set(storageKeys.onboardingCompleted, true);
    I18nManager.isRTL = false;
    await i18n.changeLanguage("en");
    useFiqhStatusStore.setState({ enabled: true });
  });

  it("on an iPad in portrait on iOS 26.1 (medium window) the circle shows and opens the fiqh tab", async () => {
    setPlatform("ios", "26.1");
    await renderMain(820, 1180);

    expect(screen.queryByTestId("native-tabs")).toBeNull();
    expect(screen.getByTestId("floating-tab-bar")).toBeOnTheScreen();
    // The bottom bar drops Listen while the circle shows, as the native iOS 26.1+ bar does.
    expect(screen.queryByTestId("listen")).toBeNull();

    fireEvent.press(screen.getByTestId("fiqh-tab"));

    expect(await screen.findByText("fiqh-screen-stub")).toBeOnTheScreen();
  });
});
