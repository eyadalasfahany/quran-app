import SwiftUI
import WidgetKit

// MARK: - Next prayer

struct NextPrayerWidgetView: View {
  let entry: PrayerTimelineEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var colorScheme

  var body: some View {
    let palette = WidgetHelpers.widgetPalette(colorMode: entry.snapshot?.colorMode, environment: colorScheme)
    Group {
      if let snapshot = entry.snapshot {
        content(snapshot: snapshot, palette: palette)
          .snapshotLocale(snapshot.locale)
      } else {
        placeholder(palette: palette)
      }
    }
    .widgetURL(WidgetDeepLink.url(path: "/salah", hostBundleId: WidgetHelpers.hostBundleId()))
    .widgetCardBackground(palette)
  }

  @ViewBuilder
  private func content(snapshot: TaybahSnapshot, palette: TaybahPalette) -> some View {
    let nowMs = entry.date.timeIntervalSince1970 * 1000
    let state = WidgetHelpers.prayerState(prayer: snapshot.prayer, nowMs: nowMs)
    switch family {
    case .systemMedium:
      medium(snapshot: snapshot, palette: palette, state: state, nowMs: nowMs)
    default:
      small(snapshot: snapshot, palette: palette, state: state, nowMs: nowMs)
    }
  }

  private func small(snapshot: TaybahSnapshot, palette: TaybahPalette, state: WidgetHelpers.PrayerState, nowMs: Double) -> some View {
    Group {
      switch state {
      case .noLocation:
        VStack(alignment: .leading, spacing: 2) {
          Text(snapshot.labels.nextPrayer)
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(palette.onBrandSurfaceMuted)
          Text(snapshot.labels.noLocation)
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(palette.onBrandSurface)
            .padding(.top, 6)
          Spacer(minLength: 0)
          HStack(spacing: 4) {
            Text(snapshot.labels.openApp)
              .font(.system(size: 13, weight: .semibold))
              .foregroundStyle(palette.onBrandSurface)
            Image(systemName: "chevron.forward")
              .font(.system(size: 12, weight: .semibold))
              .foregroundStyle(palette.onBrandSurface)
              .flipsForRightToLeftLayoutDirection(true)
          }
        }
      case .stale:
        VStack(alignment: .leading, spacing: 2) {
          Text(snapshot.labels.nextPrayer)
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(palette.onBrandSurfaceMuted)
          Text(snapshot.labels.stale)
            .font(.system(size: 15, weight: .medium))
            .foregroundStyle(palette.onBrandSurfaceMuted)
          Spacer(minLength: 0)
        }
      case .next(let key, let at):
        smallNext(snapshot: snapshot, palette: palette, key: key, at: at)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .padding(WidgetHelpers.cardPadding)
    // The sky covers the whole widget, edge to edge, so it sits outside the card padding.
    .background {
      if case .next = state {
        skyBackground(snapshot: snapshot, palette: palette)
      }
    }
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }

  /// Day or night sky with the mosque art at its bottom end (frame: WidgetsV2, small next prayer).
  private func skyBackground(snapshot: TaybahSnapshot, palette: TaybahPalette) -> some View {
    ZStack(alignment: .bottomTrailing) {
      Rectangle()
        .fill(WidgetHelpers.skyGradient(palette, night: WidgetHelpers.isNight(prayer: snapshot.prayer, now: entry.date)))
      Image("mosque")
        .resizable()
        .scaledToFit()
        .frame(width: 110)
        .opacity(0.55)
        .padding(.bottom, 28)
    }
  }

  private func smallNext(snapshot: TaybahSnapshot, palette: TaybahPalette, key: String, at: Double) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(snapshot.labels.nextPrayer)
        .font(.system(size: 11, weight: .medium))
        .foregroundStyle(palette.heroAccent)
        .lineLimit(1)
      // 30 pt, not Amiri's 1.76 em box at 34: the stack has to leave room for the foot.
      Text(WidgetHelpers.prayerName(key: key, at: at, labels: snapshot.labels))
        .font(.amiriBold(30))
        .foregroundStyle(palette.heroInk)
        .minimumScaleFactor(0.8)
        .lineLimit(1)
      Text(Date(timeIntervalSince1970: at / 1000), style: .time)
        .font(.system(size: 12))
        .foregroundStyle(palette.heroInk.opacity(0.7))
        .lineLimit(1)
      Spacer(minLength: 6)
      heroFoot(snapshot: snapshot, palette: palette, at: at)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }

  /// Glass foot with the time left (frame: WidgetsV2, small next prayer).
  private func heroFoot(snapshot: TaybahSnapshot, palette: TaybahPalette, at: Double) -> some View {
    HStack(spacing: 6) {
      if let remaining = snapshot.labels.remaining {
        Text(remaining)
          .font(.system(size: 11))
          .foregroundStyle(palette.heroInk.opacity(0.7))
          .lineLimit(1)
          .fixedSize()
      }
      Spacer(minLength: 0)
      Text(Date(timeIntervalSince1970: at / 1000), style: .timer)
        .font(.system(size: 15, weight: .bold))
        .foregroundStyle(palette.heroAccent)
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .widgetAccentable()
    }
    .padding(.horizontal, 10)
    .padding(.vertical, 6)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color.white.opacity(0.12)))
    .overlay {
      RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color.white.opacity(0.3), lineWidth: 1)
    }
  }

  private func medium(snapshot: TaybahSnapshot, palette: TaybahPalette, state: WidgetHelpers.PrayerState, nowMs: Double) -> some View {
    Group {
      switch state {
      case .noLocation, .stale:
        let message = state == .noLocation ? snapshot.labels.noLocation : snapshot.labels.stale
        VStack(alignment: .leading, spacing: 8) {
          Text(snapshot.labels.nextPrayer)
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(palette.onBrandSurfaceMuted)
          Text(message)
            .font(.system(size: 15, weight: .medium))
            .foregroundStyle(palette.onBrandSurface)
        }
      case .next(let key, let at):
        VStack(alignment: .leading, spacing: 0) {
          HStack(alignment: .top, spacing: 8) {
            VStack(alignment: .leading, spacing: 0) {
              let placeSuffix = snapshot.prayer.place.map { " · \($0)" } ?? ""
              Text("\(snapshot.labels.nextPrayer)\(placeSuffix)")
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(palette.heroAccent)
                .lineLimit(1)
              Text(WidgetHelpers.prayerName(key: key, at: at, labels: snapshot.labels))
                .font(.amiriBold(26))
                .foregroundStyle(palette.heroInk)
                .minimumScaleFactor(0.8)
                .lineLimit(1)
              Text(Date(timeIntervalSince1970: at / 1000), style: .time)
                .font(.system(size: 12))
                .foregroundStyle(palette.heroInk.opacity(0.7))
                .lineLimit(1)
            }
            Spacer(minLength: 0)
            VStack(alignment: .trailing, spacing: 2) {
              if let remaining = snapshot.labels.remaining {
                Text(remaining)
                  .font(.system(size: 11))
                  .foregroundStyle(palette.heroInk.opacity(0.7))
                  .lineLimit(1)
              }
              Text(Date(timeIntervalSince1970: at / 1000), style: .timer)
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(palette.heroAccent)
                .monospacedDigit()
                .lineLimit(1)
                .multilineTextAlignment(.trailing)
                .frame(width: 110, alignment: .trailing)
                .widgetAccentable()
            }
          }
          Spacer(minLength: 6)
          prayerTiles(snapshot: snapshot, palette: palette, nextKey: key, nextAt: at)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .padding(WidgetHelpers.cardPadding)
    .background {
      if case .next = state {
        skyBackground(snapshot: snapshot, palette: palette)
      }
    }
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }

  /// Five chips in Fajr…Isha order (frame: WidgetsV2, medium next prayer): done, next (gold ring), later.
  private func prayerTiles(snapshot: TaybahSnapshot, palette: TaybahPalette, nextKey: String, nextAt: Double) -> some View {
    let entries = WidgetHelpers.todaysPrayerEntries(snapshot.prayer.entries, now: entry.date)
    let nowMs = entry.date.timeIntervalSince1970 * 1000
    return HStack(spacing: 6) {
      ForEach(entries, id: \.key) { item in
        let isNext = item.key == nextKey && item.at == nextAt
        let isDone = item.at < nowMs
        VStack(spacing: 4) {
          Text(WidgetHelpers.prayerName(key: item.key, at: item.at, labels: snapshot.labels))
            .font(.system(size: 11, weight: isNext ? .bold : .medium))
            .foregroundStyle(palette.heroInk.opacity(isNext || isDone ? 1 : 0.7))
            .lineLimit(1)
            .minimumScaleFactor(0.8)
          Text(Date(timeIntervalSince1970: item.at / 1000), style: .time)
            .font(.system(size: 11))
            .foregroundStyle(palette.heroInk.opacity(isNext || isDone ? 1 : 0.7))
            .lineLimit(1)
            .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 6)
        .padding(.horizontal, 2)
        .background(isNext ? palette.heroAccent.opacity(0.3) : Color.white.opacity(isDone ? 0.14 : 0.07))
        .overlay {
          RoundedRectangle(cornerRadius: 12, style: .continuous)
            .stroke(isNext ? palette.heroAccent : Color.clear, lineWidth: 1.5)
        }
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
      }
    }
  }

  private func placeholder(palette: TaybahPalette) -> some View {
    Text("…")
      .foregroundStyle(palette.onBrandSurfaceMuted)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .padding(WidgetHelpers.cardPadding)
  }
}

// MARK: - Progress

struct ProgressWidgetView: View {
  let entry: PrayerTimelineEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var colorScheme

  var body: some View {
    let palette = WidgetHelpers.widgetPalette(colorMode: entry.snapshot?.colorMode, environment: colorScheme)
    Group {
      if let snapshot = entry.snapshot {
        content(snapshot: snapshot, palette: palette)
          .snapshotLocale(snapshot.locale)
      } else {
        Text("…").foregroundStyle(palette.onBrandSurfaceMuted)
      }
    }
    .widgetURL(WidgetDeepLink.url(path: "/daily-goals", hostBundleId: WidgetHelpers.hostBundleId()))
    .widgetCardBackground(palette, raised: family == .systemMedium)
  }

  @ViewBuilder
  private func content(snapshot: TaybahSnapshot, palette: TaybahPalette) -> some View {
    let rows = snapshot.progress.rows
    let empty = rows.isEmpty
    switch family {
    case .systemLarge:
      large(snapshot: snapshot, palette: palette, rows: rows, empty: empty)
    case .systemMedium:
      medium(snapshot: snapshot, palette: palette, rows: rows, empty: empty)
    default:
      small(snapshot: snapshot, palette: palette, rows: rows, empty: empty)
    }
  }

  private func ring(
    snapshot: TaybahSnapshot,
    palette: TaybahPalette,
    size: CGFloat,
    stroke: CGFloat,
    fontSize: CGFloat,
    percent: Int
  ) -> some View {
    ProgressRingView(
      percent: Double(percent) / 100,
      size: size,
      stroke: stroke,
      track: palette.onBrandSurface.opacity(0.2),
      fill: palette.gold,
      center: {
        Text(WidgetHelpers.formatPercent(percent, locale: snapshot.locale))
          .font(.system(size: fontSize, weight: .bold))
          .foregroundStyle(palette.onBrandSurface)
          .minimumScaleFactor(0.7)
      }
    )
  }

  private func small(snapshot: TaybahSnapshot, palette: TaybahPalette, rows: [TaybahSnapshot.ProgressRow], empty: Bool) -> some View {
    VStack(spacing: 8) {
      if empty {
        Text(snapshot.labels.progressTitle)
          .font(.system(size: 12, weight: .medium))
          .foregroundStyle(palette.onBrandSurfaceMuted)
          .frame(maxWidth: .infinity, alignment: .leading)
        Spacer(minLength: 0)
        ProgressRingView(
          percent: 0,
          size: 64,
          stroke: 7,
          track: palette.onBrandSurface.opacity(0.2),
          fill: palette.gold,
          center: {
            Image(systemName: "plus")
              .font(.system(size: 22, weight: .medium))
              .foregroundStyle(palette.onBrandSurface)
          }
        )
        Spacer(minLength: 0)
        Text(snapshot.labels.progressEmpty)
          .font(.system(size: 13, weight: .semibold))
          .foregroundStyle(palette.onBrandSurface)
          .multilineTextAlignment(.center)
      } else {
        ring(snapshot: snapshot, palette: palette, size: 92, stroke: 9, fontSize: 22, percent: snapshot.progress.percent)
        Spacer(minLength: 0)
        let summary = WidgetHelpers.progressGoalsSummary(rows: rows, locale: snapshot.locale, ofLabel: snapshot.labels.of)
        Text("\(snapshot.labels.progressTitle) · \(summary)")
          .font(.system(size: 13, weight: .semibold))
          .foregroundStyle(palette.onBrandSurface)
          .multilineTextAlignment(.center)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .padding(WidgetHelpers.cardPadding)
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }

  private func medium(snapshot: TaybahSnapshot, palette: TaybahPalette, rows: [TaybahSnapshot.ProgressRow], empty: Bool) -> some View {
    // Frame layout (WidgetProgressMedium): ring beside the title and the goal rows. The old summary band repeated the
    // title (and the empty text) and pushed the card past 170 pt, so it was clipped.
    // Plain card (frame: WidgetsV2, medium progress): 96 pt ring, Amiri title, up to three rows.
    let percent = empty ? 0 : snapshot.progress.percent
    return HStack(spacing: 16) {
      ProgressRingView(
        percent: Double(percent) / 100,
        size: 96,
        stroke: 9,
        track: palette.tileGold,
        fill: palette.brand,
        center: {
          Text(WidgetHelpers.formatPercent(percent, locale: snapshot.locale))
            .font(.system(size: 20, weight: .bold))
            .foregroundStyle(palette.ink)
            .minimumScaleFactor(0.7)
        }
      )
      VStack(alignment: .leading, spacing: 6) {
        Text(snapshot.labels.progressTitle)
          .font(.amiriBold(18))
          .foregroundStyle(palette.ink)
          .lineLimit(1)
        if empty {
          Text(snapshot.labels.progressEmpty)
            .font(.system(size: 13))
            .foregroundStyle(palette.inkMuted)
            .lineLimit(2)
        } else {
          ForEach(rows.prefix(3), id: \.key) { row in
            plainProgressRow(row: row, palette: palette)
          }
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .padding(WidgetHelpers.cardPadding)
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }

  private func large(snapshot: TaybahSnapshot, palette: TaybahPalette, rows: [TaybahSnapshot.ProgressRow], empty: Bool) -> some View {
    VStack(alignment: .leading, spacing: 14) {
      HStack(spacing: 16) {
        ring(snapshot: snapshot, palette: palette, size: 108, stroke: 10, fontSize: 26, percent: empty ? 0 : snapshot.progress.percent)
        VStack(alignment: .leading, spacing: 4) {
          Text(snapshot.labels.progressTitle)
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(palette.onBrandSurfaceMuted)
          if !empty {
            Text(WidgetHelpers.progressGoalsSummary(rows: rows, locale: snapshot.locale, ofLabel: snapshot.labels.of))
              .font(.amiriBold(26))
              .foregroundStyle(palette.onBrandSurface)
              .minimumScaleFactor(0.8)
              .lineLimit(2)
          } else {
            Text(snapshot.labels.progressEmpty)
              .font(.system(size: 15, weight: .medium))
              .foregroundStyle(palette.onBrandSurfaceMuted)
          }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
      if !empty {
        Divider().overlay(palette.onBrandSurface.opacity(0.2))
        VStack(spacing: 2) {
          ForEach(rows, id: \.key) { row in
            progressRow(row: row, palette: palette, fontSize: 15)
          }
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .padding(16)
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }

  /// A goal row on a plain card: 16 pt check, filled brand when done.
  private func plainProgressRow(row: TaybahSnapshot.ProgressRow, palette: TaybahPalette) -> some View {
    HStack(spacing: 8) {
      ZStack {
        Circle()
          .fill(row.done ? palette.brand : Color.clear)
          .overlay {
            if !row.done {
              Circle().strokeBorder(palette.tileGoldInk, lineWidth: 1.5)
            }
          }
        if row.done {
          Image(systemName: "checkmark")
            .font(.system(size: 8, weight: .bold))
            .foregroundStyle(palette.surfaceRaised)
        }
      }
      .frame(width: 16, height: 16)
      Text(row.label)
        .font(.system(size: 13, weight: .medium))
        .foregroundStyle(palette.ink)
        .lineLimit(1)
      Spacer(minLength: 4)
      Text(row.value)
        .font(.system(size: 12))
        .foregroundStyle(palette.inkMuted)
        .lineLimit(1)
    }
  }

  private func progressRow(row: TaybahSnapshot.ProgressRow, palette: TaybahPalette, fontSize: CGFloat) -> some View {
    HStack(spacing: 8) {
      GoalCheckmark(done: row.done, palette: palette)
      Text(row.label)
        .font(.system(size: fontSize, weight: .medium))
        .foregroundStyle(palette.onBrandSurface)
        .lineLimit(1)
      Spacer(minLength: 4)
      Text(row.value)
        .font(.system(size: fontSize, weight: .medium))
        .foregroundStyle(palette.onBrandSurfaceMuted)
        .lineLimit(1)
    }
    .frame(minHeight: fontSize + 8)
  }
}

// MARK: - Continue reading

struct ContinueReadingWidgetView: View {
  let entry: PrayerTimelineEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var colorScheme

  var body: some View {
    let palette = WidgetHelpers.widgetPalette(colorMode: entry.snapshot?.colorMode, environment: colorScheme)
    Group {
      if let snapshot = entry.snapshot {
        content(snapshot: snapshot, palette: palette)
          .snapshotLocale(snapshot.locale)
      } else {
        Text("…").foregroundStyle(palette.onBrandSurface)
      }
    }
    .widgetGoldCardBackground(palette)
  }

  @ViewBuilder
  private func content(snapshot: TaybahSnapshot, palette: TaybahPalette) -> some View {
    if let reading = snapshot.reading {
      let place = "\(snapshot.labels.ayahLabel) \(WidgetHelpers.formatNumber(reading.ayah, locale: snapshot.locale)) · \(snapshot.labels.pageLabel) \(WidgetHelpers.formatNumber(reading.page, locale: snapshot.locale))"
      let deepLink = WidgetDeepLink.url(path: "/read/\(reading.verseKey)", hostBundleId: WidgetHelpers.hostBundleId())
      Group {
        if family == .systemMedium {
          medium(snapshot: snapshot, palette: palette, reading: reading, place: place)
        } else {
          small(snapshot: snapshot, palette: palette, reading: reading, place: place)
        }
      }
      .widgetURL(deepLink)
    } else {
      VStack(alignment: .leading, spacing: 6) {
        Text(snapshot.labels.continueReading)
          .font(.system(size: 12, weight: .medium))
          .foregroundStyle(palette.onBrandSurfaceMuted)
        Text(snapshot.labels.openApp)
          .font(.system(size: 14))
          .foregroundStyle(palette.onBrandSurface)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .padding(WidgetHelpers.cardPadding)
      .widgetURL(WidgetDeepLink.url(path: "/read/1:1", hostBundleId: WidgetHelpers.hostBundleId()))
    }
  }

  private func small(snapshot: TaybahSnapshot, palette: TaybahPalette, reading: TaybahSnapshot.Reading, place: String) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(snapshot.labels.continueReading)
        .font(.system(size: 12, weight: .medium))
        .foregroundStyle(palette.onBrandSurfaceMuted)
      Text(reading.surah)
        .font(.amiriBold(28))
        .foregroundStyle(palette.onBrandSurface)
        .lineLimit(1)
        .minimumScaleFactor(0.75)
      Text(place)
        .font(.system(size: 13))
        .foregroundStyle(palette.onBrandSurfaceMuted)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
      Spacer(minLength: 0)
      wirdBar(snapshot: snapshot, palette: palette)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .padding(WidgetHelpers.cardPadding)
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }

  /// Gold card (frame: WidgetsV2, medium continue reading): eyebrow, surah, place, the day's wird bar and a tilted page.
  private func medium(snapshot: TaybahSnapshot, palette: TaybahPalette, reading: TaybahSnapshot.Reading, place: String) -> some View {
    HStack(spacing: 14) {
      VStack(alignment: .leading, spacing: 3) {
        Text(snapshot.labels.continueReading)
          .font(.system(size: 12, weight: .medium))
          .foregroundStyle(palette.gold)
        Text(reading.surah)
          .font(.amiriBold(26))
          .foregroundStyle(palette.ink)
          .lineLimit(1)
          .minimumScaleFactor(0.7)
        Text(place)
          .font(.system(size: 12))
          .foregroundStyle(palette.inkMuted)
          .lineLimit(1)
          .minimumScaleFactor(0.8)
        Spacer(minLength: 0)
        if let wird = snapshot.wird {
          Text("\(snapshot.labels.wirdTitle) \(WidgetHelpers.formatNumber(wird.done, locale: snapshot.locale)) \(snapshot.labels.of) \(WidgetHelpers.formatNumber(wird.target, locale: snapshot.locale))")
            .font(.system(size: 11))
            .foregroundStyle(palette.inkMuted)
            .lineLimit(1)
          wirdBarGold(wird: wird, palette: palette)
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)

      ZStack {
        RoundedRectangle(cornerRadius: 8, style: .continuous)
          .fill(palette.tileGold)
          .rotationEffect(.degrees(6))
        RoundedRectangle(cornerRadius: 8, style: .continuous)
          .fill(LinearGradient(colors: [palette.surfaceRaised, palette.tileGold], startPoint: .top, endPoint: .bottom))
          .shadow(color: palette.tileGoldInk.opacity(0.22), radius: 6, y: 3)
          .rotationEffect(.degrees(-3))
      }
      .frame(width: 84, height: 112)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .padding(WidgetHelpers.cardPadding)
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }

  private func wirdBarGold(wird: TaybahSnapshot.Wird, palette: TaybahPalette) -> some View {
    let fraction = wird.target > 0 ? min(1, Double(wird.done) / Double(wird.target)) : 0
    return GeometryReader { geo in
      ZStack(alignment: .leading) {
        Capsule().fill(palette.tileGold)
        Capsule()
          .fill(LinearGradient(colors: [palette.goldBright, palette.gold], startPoint: .leading, endPoint: .trailing))
          .frame(width: geo.size.width * fraction)
      }
    }
    .frame(height: 6)
  }

  @ViewBuilder
  private func wirdBar(snapshot: TaybahSnapshot, palette: TaybahPalette) -> some View {
    let fraction: Double = {
      guard let wird = snapshot.wird, wird.target > 0 else { return 0.07 }
      return min(1, Double(wird.done) / Double(wird.target))
    }()
    GeometryReader { geo in
      ZStack(alignment: .leading) {
        Capsule().fill(palette.onBrandSurface.opacity(0.2))
        Capsule().fill(palette.goldOnBrandSurface).frame(width: max(4, geo.size.width * fraction))
      }
    }
    .frame(height: 4)
  }

}

// MARK: - Misbaha

struct MisbahaWidgetView: View {
  let entry: PrayerTimelineEntry
  @Environment(\.colorScheme) private var colorScheme

  var body: some View {
    let palette = WidgetHelpers.widgetPalette(colorMode: entry.snapshot?.colorMode, environment: colorScheme)
    Group {
      if let snapshot = entry.snapshot {
        content(snapshot: snapshot, palette: palette)
          .snapshotLocale(snapshot.locale)
      } else {
        Text("…").foregroundStyle(palette.onBrandSurfaceMuted)
      }
    }
    .widgetURL(WidgetDeepLink.url(path: "/sibha", hostBundleId: WidgetHelpers.hostBundleId()))
    .widgetGoldCardBackground(palette)
  }

  private func content(snapshot: TaybahSnapshot, palette: TaybahPalette) -> some View {
    let target = snapshot.misbaha.target
    let hasTarget = target != nil && (target ?? 0) > 0
    let targetText = hasTarget
      ? "\(snapshot.labels.of) \(WidgetHelpers.formatNumber(target ?? 0, locale: snapshot.locale))"
      : snapshot.labels.misbahaNoTarget
    let percent = WidgetHelpers.misbahaRingPercent(count: snapshot.misbaha.count, target: target)

    // Frame layout (WidgetsV2, small misbaha): header, the 104 pt ring with the count and target inside, and the 40 pt
    // brand «+» over the bottom end corner. Each piece appears once.
    let fill = WidgetHelpers.isDark(colorMode: snapshot.colorMode, environment: colorScheme) ? palette.goldBright : palette.gold
    return ZStack(alignment: .bottomTrailing) {
      VStack(alignment: .leading, spacing: 0) {
        Text(snapshot.labels.misbaha)
          .font(.system(size: 12, weight: .medium))
          .foregroundStyle(palette.inkMuted)
          .lineLimit(1)
        ProgressRingView(
          percent: percent,
          size: 104,
          stroke: 8,
          track: palette.tileGold,
          fill: fill,
          center: {
            VStack(spacing: 0) {
              Text(WidgetHelpers.formatNumber(snapshot.misbaha.count, locale: snapshot.locale))
                .font(.amiriBold(28))
                .foregroundStyle(palette.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
              Text(targetText)
                .font(.system(size: 11))
                .foregroundStyle(palette.inkMuted)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            }
            .padding(.horizontal, 10)
          }
        )
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .padding(WidgetHelpers.cardPadding)

      if #available(iOS 17.0, *) {
        Button(intent: MisbahaIncrementIntent()) {
          Image(systemName: "plus")
            .font(.system(size: 20, weight: .semibold))
            .foregroundStyle(palette.surfaceRaised)
            .frame(width: 40, height: 40)
            .background(palette.brand)
            .clipShape(Circle())
        }
        .buttonStyle(.plain)
        .padding(10)
      }
    }
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }
}

// MARK: - Azkar

struct AzkarWidgetView: View {
  let entry: PrayerTimelineEntry
  @Environment(\.colorScheme) private var colorScheme

  var body: some View {
    let palette = WidgetHelpers.widgetPalette(colorMode: entry.snapshot?.colorMode, environment: colorScheme)
    Group {
      if let snapshot = entry.snapshot {
        content(snapshot: snapshot, palette: palette)
          .snapshotLocale(snapshot.locale)
      } else {
        Text("…").foregroundStyle(palette.onBrandSurfaceMuted)
      }
    }
    .widgetURL(WidgetDeepLink.url(path: "/azkar", hostBundleId: WidgetHelpers.hostBundleId()))
    .widgetCardBackground(palette, raised: true)
  }

  @ViewBuilder
  private func content(snapshot: TaybahSnapshot, palette: TaybahPalette) -> some View {
    if snapshot.azkar == nil {
      VStack(alignment: .leading, spacing: 6) {
        Text(snapshot.labels.azkarTitle)
          .font(.system(size: 12, weight: .medium))
          .foregroundStyle(palette.onBrandSurfaceMuted)
        Text(snapshot.labels.azkarEmpty)
          .font(.system(size: 14))
          .foregroundStyle(palette.onBrandSurface)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .padding(WidgetHelpers.cardPadding)
    } else {
      // Plain card (frame: WidgetsV2, medium azkar): title, then three scene tiles, each with its name.
      let sessions = snapshot.azkar?.sessions ?? []
      VStack(alignment: .leading, spacing: 8) {
        Text(snapshot.labels.azkarTitle)
          .font(.amiriBold(17))
          .foregroundStyle(palette.ink)
          .padding(.horizontal, 4)
        HStack(spacing: 8) {
          ForEach(Array(sessions.prefix(3).enumerated()), id: \.offset) { _, session in
            azkarSessionTile(session: session, snapshot: snapshot)
          }
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .padding(12)
      .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }
  }

  /// Scene art by the session's category id: morning (light gold), evening (night), anything else after prayer (green).
  private func azkarSessionTile(session: TaybahSnapshot.AzkarSession, snapshot: TaybahSnapshot) -> some View {
    let isLight = session.id == "morning"
    let scene = isLight ? "scene-morning" : (session.id == "evening" ? "scene-evening" : "scene-after")
    // A percent chip only where the snapshot has progress for the session.
    let percentText: String? = session.total > 0 && session.done > 0
      ? WidgetHelpers.formatPercent(session.done * 100 / session.total, locale: snapshot.locale)
      : nil
    return ZStack(alignment: .bottomLeading) {
      Image(scene)
        .resizable()
        .scaledToFill()
      Text(session.title)
        .font(.amiriBold(15))
        .foregroundStyle(isLight ? TaybahTokens.Light.ink : TaybahTokens.Light.surfaceRaised)
        .lineLimit(2)
        .minimumScaleFactor(0.7)
        .padding(8)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    .overlay(alignment: .topLeading) {
      if let percentText {
        Text(percentText)
          .font(.system(size: 10, weight: .semibold))
          .foregroundStyle(TaybahTokens.Light.brand)
          .padding(.horizontal, 6)
          .padding(.vertical, 2)
          .background(Capsule().fill(Color.white.opacity(0.6)))
          .padding(8)
      }
    }
  }
}

// MARK: - Lock screen

struct LockScreenInlineView: View {
  let entry: PrayerTimelineEntry

  var body: some View {
    if let snapshot = entry.snapshot, case .next(let key, let at) = WidgetHelpers.prayerState(
      prayer: snapshot.prayer,
      nowMs: entry.date.timeIntervalSince1970 * 1000
    ) {
      Text("\(WidgetHelpers.prayerName(key: key, at: at, labels: snapshot.labels)) \(Date(timeIntervalSince1970: at / 1000), style: .time)")
        .snapshotLocale(snapshot.locale)
        .widgetAccentable()
    } else {
      Text("…")
    }
  }
}

struct LockScreenRectangularView: View {
  let entry: PrayerTimelineEntry

  var body: some View {
    if let snapshot = entry.snapshot, case .next(let key, let at) = WidgetHelpers.prayerState(
      prayer: snapshot.prayer,
      nowMs: entry.date.timeIntervalSince1970 * 1000
    ) {
      VStack(alignment: .leading, spacing: 2) {
        Text(snapshot.labels.nextPrayer)
          .font(.system(size: 11))
          .foregroundStyle(.secondary)
        HStack(spacing: 4) {
          Text(WidgetHelpers.prayerName(key: key, at: at, labels: snapshot.labels))
          Text("·")
          Text(Date(timeIntervalSince1970: at / 1000), style: .time)
        }
        .font(.system(size: 15, weight: .bold))
        Text(Date(timeIntervalSince1970: at / 1000), style: .timer)
          .font(.system(size: 15, weight: .semibold))
          .monospacedDigit()
          .widgetAccentable()
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .snapshotLocale(snapshot.locale)
    } else if let snapshot = entry.snapshot {
      Text(snapshot.labels.noLocation)
        .snapshotLocale(snapshot.locale)
    } else {
      Text("…")
    }
  }
}

struct LockScreenProgressCircularView: View {
  let entry: PrayerTimelineEntry

  var body: some View {
    if let snapshot = entry.snapshot {
      ProgressRingView(
        percent: Double(snapshot.progress.percent) / 100,
        size: 60,
        stroke: 6,
        track: Color.primary.opacity(0.22),
        fill: Color.primary,
        center: {
          Text(WidgetHelpers.formatPercent(snapshot.progress.percent, locale: snapshot.locale))
            .font(.system(size: 15, weight: .bold))
        }
      )
      .snapshotLocale(snapshot.locale)
      .widgetAccentable()
    } else {
      Text("…")
    }
  }
}

struct LockScreenPrayerCircularView: View {
  let entry: PrayerTimelineEntry

  var body: some View {
    if let snapshot = entry.snapshot, case .next(let key, let at) = WidgetHelpers.prayerState(
      prayer: snapshot.prayer,
      nowMs: entry.date.timeIntervalSince1970 * 1000
    ) {
      VStack(spacing: 0) {
        Text(WidgetHelpers.prayerName(key: key, at: at, labels: snapshot.labels))
          .font(.amiriBold(20))
          .lineLimit(1)
          .minimumScaleFactor(0.7)
        Text(Date(timeIntervalSince1970: at / 1000), style: .time)
          .font(.system(size: 12, weight: .semibold))
      }
      .snapshotLocale(snapshot.locale)
      .widgetAccentable()
    } else {
      Text("…")
    }
  }
}
