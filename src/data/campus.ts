import type {
  CampusData,
  CampusMeta,
  GeoLineFeature,
  GeoPolygonFeature,
  LatLng,
  Place,
  PlaceCategory,
  WalkwayProperties,
} from '@/types'

/**
 * Sample campus: "University of Meridian".
 * Replace this module with your own Geofabrik extract converted to the same shape.
 * All coordinates are [lng, lat] per GeoJSON; places use { lat, lng }.
 */

const J = {
  gateMain: [3.39, 6.5128] as [number, number],
  j1: [3.39, 6.5138] as [number, number],
  j2: [3.39, 6.5148] as [number, number],
  j3: [3.39, 6.5155] as [number, number],
  j4: [3.39, 6.517] as [number, number],
  lib: [3.39, 6.5178] as [number, number],
  sci: [3.3875, 6.5174] as [number, number],
  eng: [3.3925, 6.5174] as [number, number],
  west: [3.387, 6.5155] as [number, number],
  gateEast: [3.3935, 6.516] as [number, number],
  e1: [3.393, 6.5155] as [number, number],
  e2: [3.393, 6.514] as [number, number],
  e3: [3.3928, 6.5132] as [number, number],
  chapel: [3.3885, 6.5131] as [number, number],
  clinic: [3.3872, 6.5137] as [number, number],
  mosque: [3.3915, 6.5132] as [number, number],
}

function rect(id: string, w: number, s: number, e: number, n: number, props: Record<string, unknown>): GeoPolygonFeature {
  return {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]],
    },
    properties: { id, ...props },
  }
}

function way(id: string, points: [number, number][], props: Omit<WalkwayProperties, 'id'> = {}): GeoLineFeature {
  return {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: points },
    properties: { id, ...props },
  }
}

interface PlaceSeed {
  id: string
  name: string
  category: PlaceCategory
  lat: number
  lng: number
  note?: string
  aliases?: string[]
  buildingId?: string
  floor?: string
}

const placeSeeds: PlaceSeed[] = [
  { id: 'p-gate-main', name: 'Main Gate', category: 'gate', lat: 6.5128, lng: 3.39, aliases: ['front gate'], note: 'Open 5:00–23:00. ID checks at night.' },
  { id: 'p-gate-east', name: 'East Gate', category: 'gate', lat: 6.516, lng: 3.3935, aliases: ['back gate'], note: 'Busiest exit to the shuttle park.' },
  { id: 'p-senate', name: 'Senate Building', category: 'admin', buildingId: 'b-senate', lat: 6.515, lng: 3.38725, aliases: ['admin block'], note: 'Student affairs is on floor 2.' },
  { id: 'p-sci', name: 'Faculty of Science', category: 'faculty', buildingId: 'b-science', lat: 6.5168, lng: 3.3872, aliases: ['science complex', 'FSS'], note: 'Departments: Maths, Physics, Chemistry, Biology.' },
  { id: 'p-sci-maths', name: 'Department of Mathematics', category: 'faculty', buildingId: 'b-science', floor: 'Floor 1', lat: 6.5169, lng: 3.3876, aliases: ['maths dept'] },
  { id: 'p-sci-lab', name: 'Chemistry Lab Block', category: 'laboratory', buildingId: 'b-science', floor: 'Ground', lat: 6.5179, lng: 3.3878, aliases: ['chem lab'] },
  { id: 'p-eng', name: 'Faculty of Engineering', category: 'faculty', buildingId: 'b-engineering', lat: 6.5168, lng: 3.3928, aliases: ['engineering complex'], note: 'Workshops behind the main block.' },
  { id: 'p-eng-workshop', name: 'Mechanical Workshops', category: 'laboratory', buildingId: 'b-engineering', floor: 'Ground', lat: 6.5179, lng: 3.3932 },
  { id: 'p-lib', name: 'Meridian Library', category: 'library', buildingId: 'b-library', lat: 6.5172, lng: 3.39, aliases: ['the lib', 'main library'], note: '24/7 reading room on floor 1 during exams.' },
  { id: 'p-lib-24', name: 'Library Reading Room', category: 'library', buildingId: 'b-library', floor: 'Floor 1', lat: 6.5183, lng: 3.3895 },
  { id: 'p-tlt', name: 'Twin Lecture Theatres', category: 'lecture-hall', buildingId: 'b-tlt', lat: 6.5142, lng: 3.39, aliases: ['TLT', 'theatres'], note: 'LT1 and LT2 — most 100-level lectures hold here.' },
  { id: 'p-lt1', name: 'Lecture Theatre 1', category: 'lecture-hall', buildingId: 'b-tlt', aliases: ['LT1'], lat: 6.5143, lng: 3.3896 },
  { id: 'p-lt2', name: 'Lecture Theatre 2', category: 'lecture-hall', buildingId: 'b-tlt', aliases: ['LT2'], lat: 6.5143, lng: 3.3904 },
  { id: 'p-hub', name: 'The Hub', category: 'dining', buildingId: 'b-hub', lat: 6.5152, lng: 3.3908, aliases: ['student centre', 'student center'], note: 'Food court, study tables, student union office.' },
  { id: 'p-hub-jollof', name: 'Mama T’s Kitchen', category: 'dining', buildingId: 'b-hub', aliases: ['mama t'], lat: 6.5153, lng: 3.3912, note: 'Best jollof on campus, queues by 1pm.' },
  { id: 'p-cafeteria', name: 'North Cafeteria', category: 'dining', buildingId: 'b-cafeteria', lat: 6.5154, lng: 3.3895, aliases: ['small cafè'] },
  { id: 'p-atm', name: 'Hub ATM Point', category: 'atm', lat: 6.5157, lng: 3.3914, note: 'Two machines, often out of cash on Mondays.' },
  { id: 'p-clinic', name: 'University Health Centre', category: 'clinic', buildingId: 'b-clinic', lat: 6.5137, lng: 3.3867, aliases: ['sick bay', 'clinic'], note: '24-hour emergencies at the side entrance.' },
  { id: 'p-moremi', name: 'Moremi Hall', category: 'hostel', buildingId: 'b-moremi', lat: 6.5134, lng: 3.3929, aliases: ['moremi'], note: 'Female hostel. Porters’ lodge at the gate.' },
  { id: 'p-moremi-cr', name: 'Moremi Common Room', category: 'spot', buildingId: 'b-moremi', floor: 'Floor 1', lat: 6.5143, lng: 3.3932 },
  { id: 'p-akintola', name: 'Akintola Hall', category: 'hostel', buildingId: 'b-akintola', lat: 6.5127, lng: 3.3929, aliases: ['akintola', 'ak's'], note: 'Male hostel.' },
  { id: 'p-chapel', name: 'Campus Chapel', category: 'worship', buildingId: 'b-chapel', lat: 6.5131, lng: 3.3885, aliases: ['chapel'] },
  { id: 'p-mosque', name: 'Central Mosque', category: 'worship', buildingId: 'b-mosque', lat: 6.5132, lng: 3.3915, aliases: ['muslim prayer ground'] },
  { id: 'p-shuttle', name: 'Shuttle Park', category: 'transport', buildingId: 'b-shuttle', lat: 6.516, lng: 3.3932, aliases: ['motor park', 'bus stop'], note: 'Shared taxis to town from gate 2.' },
  { id: 'p-pitch', name: 'Sports Field', category: 'sports', lat: 6.5148, lng: 3.3875, aliases: ['football field'], note: 'Jogging track around the edge is open till 9pm.' },
  { id: 'p-water-quad', name: 'Quad Water Point', category: 'water', lat: 6.5165, lng: 3.3905 },
  { id: 'p-water-moremi', name: 'Moremi Water Point', category: 'water', lat: 6.5138, lng: 3.3926 },
  { id: 'p-toilet-hub', name: 'Hub Restrooms', category: 'toilet', buildingId: 'b-hub', floor: 'Ground', lat: 6.5156, lng: 3.3904 },
  { id: 'p-spot-quad', name: 'The Quad Bench', category: 'spot', lat: 6.5162, lng: 3.3895, aliases: ['bench', 'lover’s bench'], note: 'Shaded, best sunset spot facing the library.' },
]

export const places: Place[] = placeSeeds.map((s) => ({
  id: s.id,
  name: s.name,
  category: s.category,
  note: s.note,
  aliases: s.aliases,
  buildingId: s.buildingId,
  floor: s.floor,
  position: { lat: s.lat, lng: s.lng },
  by: 'campus base data',
}))

export const buildings: GeoPolygonFeature[] = [
  rect('b-senate', 3.3865, 6.515, 3.388, 6.5162, { name: 'Senate Building', shortName: 'SEN', levels: 5, category: 'admin' }),
  rect('b-science', 3.3862, 6.5168, 3.3882, 6.518, { name: 'Faculty of Science', shortName: 'SCI', levels: 4, category: 'faculty' }),
  rect('b-engineering', 3.392, 6.5168, 3.394, 6.518, { name: 'Faculty of Engineering', shortName: 'ENG', levels: 4, category: 'faculty' }),
  rect('b-library', 3.389, 6.5172, 3.391, 6.5184, { name: 'Meridian Library', shortName: 'LIB', levels: 3, category: 'library' }),
  rect('b-tlt', 3.3893, 6.5142, 3.3908, 6.5148, { name: 'Twin Lecture Theatres', shortName: 'TLT', levels: 2, category: 'lecture-hall' }),
  rect('b-hub', 3.39, 6.5152, 3.3916, 6.5158, { name: 'The Hub', shortName: 'HUB', levels: 2, category: 'dining' }),
  rect('b-cafeteria', 3.389, 6.5152, 3.39, 6.5156, { name: 'North Cafeteria', shortName: 'CAF', levels: 1, category: 'dining' }),
  rect('b-clinic', 3.3862, 6.5134, 3.3872, 6.514, { name: 'Health Centre', shortName: 'MED', levels: 1, category: 'clinic' }),
  rect('b-moremi', 3.3922, 6.5134, 3.3936, 6.5144, { name: 'Moremi Hall', shortName: 'MOR', levels: 4, category: 'hostel' }),
  rect('b-akintola', 3.3922, 6.5126, 3.3936, 6.5134, { name: 'Akintola Hall', shortName: 'AKI', levels: 4, category: 'hostel' }),
  rect('b-chapel', 3.388, 6.5128, 3.389, 6.5134, { name: 'Campus Chapel', shortName: 'CHP', levels: 1, category: 'worship' }),
  rect('b-mosque', 3.391, 6.5128, 3.392, 6.5134, { name: 'Central Mosque', shortName: 'MSQ', levels: 1, category: 'worship' }),
  rect('b-shuttle', 3.3928, 6.5156, 3.3938, 6.5165, { name: 'Shuttle Park', shortName: 'TRN', levels: 1, category: 'transport' }),
]

export const areas: GeoPolygonFeature[] = [
  rect('a-quad', 3.3885, 6.5158, 3.3915, 6.517, { name: 'The Quad', kind: 'green' }),
  rect('a-pitch', 3.3866, 6.5144, 3.3884, 6.5152, { name: 'Sports Field', kind: 'pitch' }),
  rect('a-parking', 3.3928, 6.515, 3.3938, 6.5154, { name: 'East Parking', kind: 'parking' }),
]

export const walkways: GeoLineFeature[] = [
  way('w-spine-s', [J.gateMain, J.j1, J.j2, J.j3, J.j4]),
  way('w-lib', [J.j4, J.lib]),
  way('w-sci', [J.j4, [3.3885, 6.5172], J.sci]),
  way('w-eng', [J.j4, [3.3915, 6.5172], J.eng]),
  way('w-ew', [J.west, J.j3, J.e1, J.gateEast], { covered: false }),
  way('w-hostels', [J.e1, [3.393, 6.5145], J.e2, [3.3928, 6.5136], J.e3]),
  way('w-chapel', [J.j1, [3.3885, 6.5136], J.chapel]),
  way('w-clinic', [J.j1, [3.388, 6.5137], J.clinic]),
  way('w-mosque', [J.j1, [3.391, 6.5136], J.mosque]),
  way('w-colonnade', [[3.3882, 6.5152], [3.389, 6.5154], J.j3], { covered: true }),
  way('w-hublink', [J.j3, [3.3908, 6.5155]]),
  way('w-caflink', [J.j2, [3.3895, 6.5152]]),
]

export const campusMeta: CampusMeta = {
  name: 'University of Meridian',
  center: { lat: 6.516, lng: 3.39 },
  zoom: 17,
  bounds: [6.5122, 3.3855, 6.519, 3.3945],
}

export const campusData: CampusData = { buildings, areas, walkways, places }

export function campusBoundsAsLatLng(): { southWest: LatLng; northEast: LatLng } {
  const [s, w, n, e] = campusMeta.bounds
  return { southWest: { lat: s, lng: w }, northEast: { lat: n, lng: e } }
}
