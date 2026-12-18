/** Shared domain types for uni-compass. */

export interface LatLng {
  lat: number
  lng: number
}

export type PlaceCategory =
  | 'faculty'
  | 'lecture-hall'
  | 'laboratory'
  | 'library'
  | 'hostel'
  | 'dining'
  | 'clinic'
  | 'sports'
  | 'admin'
  | 'worship'
  | 'atm'
  | 'shop'
  | 'transport'
  | 'toilet'
  | 'water'
  | 'gate'
  | 'spot'

export const PLACE_CATEGORIES: readonly PlaceCategory[] = [
  'faculty', 'lecture-hall', 'laboratory', 'library', 'hostel', 'dining',
  'clinic', 'sports', 'admin', 'worship', 'atm', 'shop', 'transport',
  'toilet', 'water', 'gate', 'spot',
] as const

export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  'faculty': 'Faculty',
  'lecture-hall': 'Lecture hall',
  'laboratory': 'Laboratory',
  'library': 'Library',
  'hostel': 'Hostel',
  'dining': 'Dining',
  'clinic': 'Clinic',
  'sports': 'Sports',
  'admin': 'Administration',
  'worship': 'Worship',
  'atm': 'ATM',
  'shop': 'Shop',
  'transport': 'Transport',
  'toilet': 'Restroom',
  'water': 'Water point',
  'gate': 'Gate',
  'spot': 'Student spot',
}

/**
 * A crowdsourced, named location. The base map data (footprints, walkways) comes
 * from Geofabrik extracts; places are what students contribute.
 */
export interface Place {
  id: string
  name: string
  category: PlaceCategory
  /** Short free-text description, e.g. "24/7 reading room, 2nd floor". */
  note?: string
  /** Aliases students actually use, e.g. "New Serif", "Block C". */
  aliases?: string[]
  position: LatLng
  /** Building footprint id this place sits in, if indoors. */
  buildingId?: string
  /** Floor label for indoor places, e.g. "Floor 2". */
  floor?: string
  /** Contributed by (display name only, no accounts). */
  by?: string
  updatedAt?: number
}

export interface BuildingProperties {
  id: string
  name?: string
  shortName?: string
  /** Level in meters; 0 means flat outline (e.g. canopy). */
  levels?: number
  category?: PlaceCategory
}

export interface WalkwayProperties {
  id: string
  /** Covered walkway — drawn differently, slightly preferred by the router. */
  covered?: boolean
  /** Stairs present on this segment — penalized for routing. */
  stairs?: boolean
}

export interface AreaProperties {
  id: string
  name?: string
  kind?: 'green' | 'water' | 'pitch' | 'parking' | 'plaza'
}

/** GeoJSON types (subset used by the app). */
export type GeoPosition = [number, number] // [lng, lat]

export interface GeoPointFeature {
  type: 'Feature'
  geometry: { type: 'Point'; coordinates: GeoPosition }
  properties: Record<string, unknown>
}

export interface GeoPolygonFeature {
  type: 'Feature'
  geometry: {
    type: 'Polygon'
    coordinates: GeoPosition[][]
  }
  properties: BuildingProperties | AreaProperties
}

export interface GeoLineFeature {
  type: 'Feature'
  geometry: {
    type: 'LineString'
    coordinates: GeoPosition[]
  }
  properties: WalkwayProperties
}

export interface CampusData {
  buildings: GeoPolygonFeature[]
  areas: GeoPolygonFeature[]
  walkways: GeoLineFeature[]
  places: Place[]
}

export interface CampusMeta {
  name: string
  center: LatLng
  /** Default zoom for first paint. */
  zoom: number
  /** Bounding box [south, west, north, east] used to clamp panning. */
  bounds: [number, number, number, number]
}

/** Result of a search query. */
export interface SearchHit {
  place: Place
  score: number
  /** Which field matched, for UI hints. */
  matched: 'name' | 'alias' | 'category' | 'note'
}

export interface RouteStep {
  from: LatLng
  to: LatLng
  /** Walkway segment ids traversed (empty for first/last connector steps). */
  via: string
  distanceM: number
}

export interface Route {
  steps: RouteStep[]
  distanceM: number
  /** Rough walking time at 1.35 m/s. */
  durationS: number
  waypoints: LatLng[]
  destination: Place | null
}
