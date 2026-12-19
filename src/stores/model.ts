import type { Place, CampusData, GeoLineFeature, GeoPolygonFeature } from '@/types'
import { campusData, campusMeta } from '@/data/campus'

/** Full map model: base GeoJSON + crowdsourced places. */
export interface CampusModel extends CampusData {
  meta: CampusMeta
}

export function buildCampusModel(userPlaces: Place[]): CampusModel {
  const places = [...campusData.places, ...userPlaces]
  return {
    meta: campusMeta,
    buildings: campusData.buildings,
    areas: campusData.areas,
    walkways: campusData.walkways,
    places,
  }
}

export function buildingName(model: CampusModel, id: string | undefined): string | null {
  if (!id) return null
  return model.buildings.find((b: GeoPolygonFeature) => b.properties.id === id)?.properties.name ?? null
}

export function wayById(model: CampusModel, id: string): GeoLineFeature | undefined {
  return model.walkways.find((w: GeoLineFeature) => w.properties.id === id)
}
