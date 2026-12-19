import type { CampusData, CampusMeta, GeoLineFeature, GeoPolygonFeature, Place } from '@/types'
import { campusData, campusMeta } from '@/data/campus'

/** The full map model: base GeoJSON + crowdsourced places. */
export interface CampusModel extends CampusData {
  meta: CampusMeta
}

export function buildCampusModel(userPlaces: Place[]): CampusModel {
  return {
    meta: campusMeta,
    buildings: campusData.buildings,
    areas: campusData.areas,
    walkways: campusData.walkways,
    places: [...campusData.places, ...userPlaces],
  }
}

export function buildingName(model: CampusModel, id: string | undefined): string | null {
  if (!id) return null
  const b = model.buildings.find((b: GeoPolygonFeature) => b.properties.id === id)
  return (b?.properties as { name?: string }).name ?? null
}

export function wayById(model: CampusModel, id: string): GeoLineFeature | undefined {
  return model.walkways.find((w: GeoLineFeature) => w.properties.id === id)
}
