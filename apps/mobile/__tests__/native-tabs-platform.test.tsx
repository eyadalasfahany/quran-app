import { renderRouter, screen } from "expo-router/testing-library";
import type { ComponentProps } from "react";
import { Dimensions, I18nManager, Platform, StyleSheet } from "react-native";

import { i18n } from "@/core/i18n";
import { storage, storageKeys } from "@/core/storage/mmkv";
import { themes } from "@/core/theme";

// Every prop NativeTabs receives, one entry per render. The iOS tab bar must stay exactly this (ADR 0033).
const mockNativeTabsProps: Record<string, unknown>[] = [];

// The native tab host is replaced by a View that records its props; its triggers render nothing.
jest.mock("expo-router/native-tabs", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const NativeTabs = ({ children, ...props }: { children?: unknown }) => {
    mockNativeTabsProps.push(props);
    return createElement(View, { testID: "native-tabs" }, children as never);
  };
  function Trigger() {
    return null;
  }
  function TriggerLabel() {
    return null;
  }
  function TriggerIcon() {
    return null;
  }
  return { NativeTabs: Object.assign(NativeTabs, { Trigger: Object.assign(Trigger, { Label: TriggerLabel, Icon: TriggerIcon }) }) };
});

// Home's Duas block reads the user database through useMyDuas, which is not open under Jest; the Duas home block is hidden.
jest.mock("@/features/duas/data/hooks", () => ({
  ...jest.requireActual("@/features/duas/data/hooks"),
  useDuasAvailable: () => false,
  useMyDuas: () => [],
}));

// The user database is not open under Jest; Home's recent listens are empty.
jest.mock("@/features/audio/data/downloads", () => ({
  ...jest.requireActual("@/features/audio/data/downloads"),
  useDoneCountsByReciter: () => ({}),
  useVerifyNeededCounts: () => ({}),
}));

jest.mock("@/features/audio/data/recent-listens-hooks", () => ({
  useRecentListens: () => ({ data: [] }),
}));

// The user database is not open under Jest; the My Quran tab reads empty saved-item lists.
jest.mock("@/features/library/data/hooks", () => ({
  ...jest.requireActual("@/features/library/data/hooks"),
  useBookmarks: () => ({ data: [] }),
  useAllHighlights: () => ({ data: [] }),
  useAllNotes: () => ({ data: [] }),
}));

// The user database is not open under Jest; Home's khatma card reads no active plan or marker.
jest.mock("@/features/khatma/data/hooks", () => ({
  useActivePlans: () => ({ data: [] }),
  useActivePlanLogs: () => ({ data: [] }),
  usePlanLogs: () => ({ data: [] }),
  useKhatmaMarkerVerseId: () => null,
}));

// The Azkar cards read the content database, which is not open under Jest; the menu tab mounts here.
jest.mock("@/features/azkar/data", () => ({
  ...jest.requireActual("@/features/azkar/data"),
  useAzkarAvailable: () => false,
  useContinueAzkar: () => null,
  useRecentAzkarItems: () => [],
  useSessionCategoryProgress: () => [],
}));

jest.mock("@/core/sync/useStaleContent", () => ({
  useStaleContent: jest.fn(() => false),
}));

jest.mock("expo-symbols", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    SymbolView: ({ name }: { name: { ios: string; android: string } }) =>
      createElement(View, { name, testID: "sidebar-symbol" } as ComponentProps<typeof View>),
  };
});

function setWidth(width: number): void {
  Dimensions.set({
    screen: { fontScale: 1, height: 800, scale: 1, width },
    window: { fontScale: 1, height: 800, scale: 1, width },
  });
}

function setPlatform(os: Platform["OS"]): void {
  Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
}

// Each test renders the whole app (renderRouter("./app")); the first render pays the cold start under Jest, which takes more than 5 s when the suites run in parallel.
jest.setTimeout(15_000);

describe("main tabs by platform (ADR 0033)", () => {
  const originalOs = Platform.OS;

  // The root waits for fonts and the content database before it draws, so a render is only ready once the shell is.
  async function renderMain(width: number, height = 800) {
    if (height === 800) {
      setWidth(width);
    } else {
      Dimensions.set({
        screen: { fontScale: 1, height, scale: 1, width },
        window: { fontScale: 1, height, scale: 1, width },
      });
    }
    await renderRouter("./app");
    await screen.findByTestId("main-shell");
  }

  beforeEach(async () => {
    mockNativeTabsProps.length = 0;
    storage.set(storageKeys.locale, "en");
    // Onboarding is complete for these tests; without it the root index redirects to the language step.
    storage.set(storageKeys.onboardingCompleted, true);
    I18nManager.isRTL = false;
    await i18n.changeLanguage("en");
  });

  afterEach(() => {
    setPlatform(originalOs);
  });

  describe("on iOS", () => {
    // The native bar draws the fiqh circle from iOS 26.1 (ADR 0107); before that the floating bar does (ADR 0116).
    beforeEach(() => {
      setPlatform("ios");
      Object.defineProperty(Platform, "Version", { configurable: true, get: () => "26.4" });
    });

    it("renders NativeTabs and no floating bar", async () => {
      await renderMain(390);

      expect(screen.getByTestId("native-tabs")).toBeOnTheScreen();
      expect(screen.queryByTestId("floating-tab-bar")).toBeNull();
    });

    it("passes NativeTabs exactly the iOS tab bar props, with no Android-only props", async () => {
      await renderMain(390);

      const { colors, text } = themes.light;
      expect(mockNativeTabsProps.at(-1)).toEqual({
        backgroundColor: colors.glassFallback,
        disableTransparentOnScrollEdge: true,
        hidden: false,
        iconColor: { default: colors.inkMuted, selected: colors.brand },
        labelStyle: {
          default: { color: colors.inkMuted, fontFamily: text.label.fontFamily, fontSize: text.label.fontSize },
          selected: { color: colors.brand, fontFamily: text.headline.fontFamily, fontSize: text.label.fontSize },
        },
        shadowColor: colors.line,
        tintColor: colors.brand,
        unstable_nativeProps: { direction: "ltr" },
      });
    });

    it.each<[string, number, number]>([
      ["a 1024 by 768 window", 1024, 768],
      ["a 1280 by 800 window", 1280, 800],
      ["an iPad in portrait, 1024 by 1366", 1024, 1366],
    ])("draws the vertical rail, not the native tabs, on %s (ADR 0051, amended 2 Nov 2026)", async (_name, width, height) => {
      await renderMain(width, height);

      expect(screen.getByTestId("floating-tab-bar")).toBeOnTheScreen();
      expect(StyleSheet.flatten(screen.getByTestId("floating-tab-bar").props.style)).toMatchObject({
        flexDirection: "column",
        width: 76,
      });
      expect(screen.queryByTestId("native-tabs")).toBeNull();
      expect(mockNativeTabsProps).toHaveLength(0);
    });

    it("renders the vertical rail, not the native tabs, in a short landscape window (ADR 0036)", async () => {
      await renderMain(844, 390);

      expect(screen.getByTestId("floating-tab-bar")).toBeOnTheScreen();
      expect(screen.queryByTestId("native-tabs")).toBeNull();
      expect(mockNativeTabsProps).toHaveLength(0);
    });

    it("keeps the native tabs in a tall window, as before", async () => {
      await renderMain(390, 844);

      expect(screen.getByTestId("native-tabs")).toBeOnTheScreen();
      expect(screen.queryByTestId("floating-tab-bar")).toBeNull();
    });
  });

  describe("on Android", () => {
    beforeEach(() => {
      setPlatform("android");
    });

    it("renders the floating bar and never NativeTabs", async () => {
      await renderMain(390);

      expect(screen.getByTestId("floating-tab-bar")).toBeOnTheScreen();
      expect(screen.queryByTestId("native-tabs")).toBeNull();
      expect(mockNativeTabsProps).toHaveLength(0);
    });

    it("renders the same vertical rail in a short landscape window (ADR 0036)", async () => {
      await renderMain(844, 390);

      expect(screen.getByTestId("floating-tab-bar")).toBeOnTheScreen();
      expect(screen.queryByTestId("native-tabs")).toBeNull();
    });

    it.each<[string, number, number]>([
      ["a 1024 by 768 window", 1024, 768],
      ["a 1280 by 800 window", 1280, 800],
      ["an Android tablet in landscape, 2560 by 1600", 2560, 1600],
    ])("draws the vertical rail, not the floating bar row, on %s (ADR 0051, amended 2 Nov 2026)", async (_name, width, height) => {
      await renderMain(width, height);

      expect(StyleSheet.flatten(screen.getByTestId("floating-tab-bar").props.style)).toMatchObject({
        flexDirection: "column",
        width: 76,
      });
      expect(screen.queryByTestId("native-tabs")).toBeNull();
    });

    it("keeps the floating bar row on a phone in portrait, 390 by 844 (ADR 0033, ADR 0051 as amended)", async () => {
      await renderMain(390, 844);

      expect(StyleSheet.flatten(screen.getByTestId("floating-tab-bar").props.style)).toMatchObject({
        flexDirection: "row",
        height: 64,
      });
    });
  });
});
