import SwiftUI

enum WatchWidgetHelpers {
  static func formatPercent(_ percent: Int, locale: String) -> String {
    let formatter = NumberFormatter()
    formatter.locale = WatchNumerals.locale(for: locale)
    formatter.numberStyle = .percent
    formatter.maximumFractionDigits = 0
    return formatter.string(from: NSNumber(value: Double(percent) / 100)) ?? "\(percent)%"
  }

  /// The name for the prayer's own instant `at` (ms): Dhuhr on a Friday is «الجمعة».
  static func prayerName(key: String, at: Double, labels: TaybahSnapshot.Labels) -> String {
    // The day in the prayer's own place, as `weekdayAtNoon` in prayer-name.ts: near midday on this device's clock the
    // device's day is right; otherwise the place is a far city, and the UTC day is its day.
    let date = Date(timeIntervalSince1970: at / 1000)
    var calendar = Calendar.current
    if abs(calendar.component(.hour, from: date) - 12) > 3 {
      calendar.timeZone = TimeZone(secondsFromGMT: 0) ?? calendar.timeZone
    }
    // Weekday 6 is Friday (Sunday is 1).
    let isFriday = calendar.component(.weekday, from: date) == 6
    switch key {
    case "fajr": return labels.prayerFajr
    case "dhuhr": return isFriday ? labels.prayerJumuah ?? labels.prayerDhuhr : labels.prayerDhuhr
    case "asr": return labels.prayerAsr
    case "maghrib": return labels.prayerMaghrib
    case "isha": return labels.prayerIsha
    default: return key
    }
  }

  enum PrayerState {
    case noLocation
    case stale
    case next(key: String, at: Double)
  }

  static func prayerState(prayer: TaybahSnapshot.Prayer, nowMs: Double) -> PrayerState {
    if prayer.entries.isEmpty { return .noLocation }
    guard let next = prayer.entries.first(where: { $0.at > nowMs }) else { return .stale }
    return .next(key: next.key, at: next.at)
  }
}

extension Font {
  static func watchAmiriBold(_ size: CGFloat) -> Font {
    .custom("Amiri-Bold", size: size)
  }
}

struct WatchProgressRing: View {
  let percent: Double
  let size: CGFloat
  let stroke: CGFloat
  let track: Color
  let fill: Color
  let label: String

  var body: some View {
    ZStack {
      Circle().stroke(track, lineWidth: stroke)
      Circle()
        .trim(from: 0, to: CGFloat(min(1, max(0, percent))))
        .stroke(fill, style: StrokeStyle(lineWidth: stroke, lineCap: .round))
        .rotationEffect(.degrees(-90))
      Text(label)
        .font(.system(size: 10, weight: .bold))
    }
    .frame(width: size, height: size)
  }
}
