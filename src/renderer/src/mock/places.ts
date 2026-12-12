/** MOCK ONLY: a small offline place list (the real app searches the GeoNames-derived database in main). */
import type { NearestPlace, Place } from '@shared/types'

type Row = [string, string, string, number, number, number, string]

const ROWS: Row[] = [
  ['New Delhi', 'IN', 'Delhi', 28.6139, 77.209, 216, 'Asia/Kolkata'],
  ['Mumbai', 'IN', 'Maharashtra', 19.0728, 72.8826, 14, 'Asia/Kolkata'],
  ['Chennai', 'IN', 'Tamil Nadu', 13.0827, 80.2707, 6, 'Asia/Kolkata'],
  ['Kolkata', 'IN', 'West Bengal', 22.5626, 88.363, 9, 'Asia/Kolkata'],
  ['Bengaluru', 'IN', 'Karnataka', 12.9716, 77.5946, 920, 'Asia/Kolkata'],
  ['Hyderabad', 'IN', 'Telangana', 17.385, 78.4867, 505, 'Asia/Kolkata'],
  ['Varanasi', 'IN', 'Uttar Pradesh', 25.3176, 82.9739, 80, 'Asia/Kolkata'],
  ['Ujjain', 'IN', 'Madhya Pradesh', 23.1793, 75.7849, 494, 'Asia/Kolkata'],
  ['Pune', 'IN', 'Maharashtra', 18.5204, 73.8567, 560, 'Asia/Kolkata'],
  ['Ahmedabad', 'IN', 'Gujarat', 23.0225, 72.5714, 53, 'Asia/Kolkata'],
  ['Jaipur', 'IN', 'Rajasthan', 26.9124, 75.7873, 431, 'Asia/Kolkata'],
  ['Thiruvananthapuram', 'IN', 'Kerala', 8.5241, 76.9366, 10, 'Asia/Kolkata'],
  ['Kathmandu', 'NP', 'Bagmati', 27.7172, 85.324, 1400, 'Asia/Kathmandu'],
  ['Colombo', 'LK', 'Western', 6.9271, 79.8612, 5, 'Asia/Colombo'],
  ['Dhaka', 'BD', 'Dhaka', 23.8103, 90.4125, 4, 'Asia/Dhaka'],
  ['Karachi', 'PK', 'Sindh', 24.8607, 67.0011, 8, 'Asia/Karachi'],
  ['Singapore', 'SG', '', 1.3521, 103.8198, 15, 'Asia/Singapore'],
  ['London', 'GB', 'England', 51.5074, -0.1278, 11, 'Europe/London'],
  ['Paris', 'FR', 'Île-de-France', 48.8566, 2.3522, 35, 'Europe/Paris'],
  ['Berlin', 'DE', 'Berlin', 52.52, 13.405, 34, 'Europe/Berlin'],
  ['Zürich', 'CH', 'Zurich', 47.3769, 8.5417, 408, 'Europe/Zurich'],
  ['New York', 'US', 'New York', 40.7128, -74.006, 10, 'America/New_York'],
  ['Chicago', 'US', 'Illinois', 41.8781, -87.6298, 181, 'America/Chicago'],
  ['Los Angeles', 'US', 'California', 34.0522, -118.2437, 71, 'America/Los_Angeles'],
  ['San Francisco', 'US', 'California', 37.7749, -122.4194, 16, 'America/Los_Angeles'],
  ['Santa Clara', 'US', 'California', 37.3541, -121.9552, 22, 'America/Los_Angeles'],
  ['Toronto', 'CA', 'Ontario', 43.6532, -79.3832, 76, 'America/Toronto'],
  ['São Paulo', 'BR', 'São Paulo', -23.5505, -46.6333, 760, 'America/Sao_Paulo'],
  ['Sydney', 'AU', 'New South Wales', -33.8688, 151.2093, 58, 'Australia/Sydney'],
  ['Tokyo', 'JP', 'Tokyo', 35.6762, 139.6503, 40, 'Asia/Tokyo'],
  ['Dubai', 'AE', 'Dubai', 25.2048, 55.2708, 5, 'Asia/Dubai'],
  ['Nairobi', 'KE', 'Nairobi', -1.2921, 36.8219, 1795, 'Africa/Nairobi'],
  ['Johannesburg', 'ZA', 'Gauteng', -26.2041, 28.0473, 1753, 'Africa/Johannesburg'],
  ['Tromsø', 'NO', 'Troms', 69.6492, 18.9553, 10, 'Europe/Oslo'],
  ['Reykjavík', 'IS', '', 64.1466, -21.9426, 30, 'Atlantic/Reykjavik'],
]

export const MOCK_PLACES: readonly Place[] = ROWS.map(([name, countryCode, admin1, lat, lon, elevation, tz], i) => ({
  name,
  countryCode,
  admin1,
  lat,
  lon,
  elevation,
  tz,
  geonameId: 9_000_000 + i,
}))

function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function searchMockPlaces(query: string, limit: number): Place[] {
  const q = fold(query.trim())
  if (!q) return []
  const starts = MOCK_PLACES.filter((p) => fold(p.name).startsWith(q))
  const contains = MOCK_PLACES.filter((p) => !fold(p.name).startsWith(q) && fold(`${p.name} ${p.admin1 ?? ''} ${p.countryCode ?? ''}`).includes(q))
  return [...starts, ...contains].slice(0, Math.max(1, Math.min(100, limit)))
}

/**
 * The `k` mock places nearest to a point (the `nearestPlaces` contract: great-circle distance by the haversine formula
 * on the mean Earth radius, 6371.0088 km), nearest first.
 */
export function nearestMockPlaces(lat: number, lon: number, k: number): NearestPlace[] {
  const R = 6371.0088
  const rad = Math.PI / 180
  const dist = (p: Place): number => {
    const dLat = (p.lat - lat) * rad
    const dLon = (p.lon - lon) * rad
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat * rad) * Math.cos(p.lat * rad) * Math.sin(dLon / 2) ** 2
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)))
  }
  return MOCK_PLACES.map((p) => ({ place: p, distanceKm: dist(p), tz: p.tz }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, Math.max(1, Math.min(20, Math.floor(k))))
}
