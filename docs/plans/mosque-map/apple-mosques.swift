// Count the mosques Apple Maps returns around a point, with MapKit's own on-device search.
// Run on a Mac:  swift apple-mosques.swift            (Rehab by default)
//          or:   swift apple-mosques.swift 30.0585 31.4920
// No key or location permission is needed: the search is given a region, not the device's position.
import Foundation
import MapKit
import CoreLocation

let args = CommandLine.arguments
let lat = args.count > 2 ? Double(args[1])! : 30.0585
let lon = args.count > 2 ? Double(args[2])! : 31.4920
let centre = CLLocation(latitude: lat, longitude: lon)
let region = MKCoordinateRegion(center: centre.coordinate, latitudinalMeters: 6000, longitudinalMeters: 6000)

var found: [String: (name: String, metres: Int, category: String)] = [:]

func search(_ query: String) async {
    let request = MKLocalSearch.Request()
    request.naturalLanguageQuery = query
    request.region = region
    request.resultTypes = .pointOfInterest
    do {
        let response = try await MKLocalSearch(request: request).start()
        for item in response.mapItems {
            guard let loc = item.placemark.location else { continue }
            let metres = Int(loc.distance(from: centre))
            guard metres <= 3000 else { continue }
            let name = item.name ?? "-"
            let key = "\(name)|\(Int(loc.coordinate.latitude * 10000))|\(Int(loc.coordinate.longitude * 10000))"
            found[key] = (name, metres, item.pointOfInterestCategory?.rawValue ?? "-")
        }
        print("query \"\(query)\": \(response.mapItems.count) results")
    } catch {
        print("query \"\(query)\" failed: \(error.localizedDescription)")
    }
}

// The search returns at most about 25 items per query, so several wordings are merged.
for query in ["mosque", "masjid", "مسجد", "جامع"] {
    await search(query)
}

let rows = found.values.sorted { $0.metres < $1.metres }
print("\n\(rows.count) distinct places within 3 km; \(rows.filter { $0.metres <= 1500 }.count) within 1.5 km\n")
for row in rows {
    print(String(format: "%5d m  ", row.metres) + row.name + "  [" + row.category + "]")
}
