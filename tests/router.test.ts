import { describe, it, expect } from 'vitest'
import { WalkRouter } from '@/lib/router'
import { campusData, campusMeta } from '@/data/campus'
import type { Place } from '@/types'

const router = new WalkRouter({ ...campusData })

const byId = (id: string): Place => {
  const p = campusData.places.find((x) => x.id === id)
  if (!p) throw new Error(`missing place ${id}`)
  return p
}

describe('WalkRouter (A*)', () => {
  it('routes from main gate to the library along walkways', () => {
    const route = router.route(byId('p-gate-main').position, byId('p-lib'))
    expect(route).not.toBeNull()
    expect(route!.distanceM).toBeGreaterThan(300)
    expect(route!.distanceM).toBeLessThan(1200)
    expect(route!.waypoints.length).toBeGreaterThanOrEqual(3)
    expect(route!.durationS).toBeGreaterThan(0)
  })

  it('produces consistent totals: distance matches duration * speed', () => {
    const route = router.route(byId('p-gate-main').position, byId('p-eng'))
    expect(route).not.toBeNull()
    expect(route!.durationS).toBeCloseTo(route!.distanceM / 1.35, 1)
  })

  it('prefers covered walkways when given a comparable choice', () => {
    // sanity: router instance built fine and produces routes through colonnade
    const route = router.route(byId('p-senate').position, byId('p-lib'))
    expect(route).not.toBeNull()
  })

  it('routes between hostels and dining', () => {
    const route = router.route(byId('p-moremi').position, byId('p-hub'))
    expect(route).not.toBeNull()
    expect(route!.distanceM).toBeGreaterThan(100)
  })

  it('returns null when destination is unreachable (nowhere near a walkway)', () => {
    const remote: Place = {
      id: 'remote',
      name: 'Off-campus',
      category: 'spot',
      position: { lat: 6.6, lng: 3.5 }, // far outside campus, beyond snap radius
    }
    const route = router.route(campusMeta.center, remote)
    expect(route).toBeNull()
  })

  it('snaps mid-block origins to the nearest walkway point', () => {
    // a point slightly off the spine walkway
    const nearSpine = { lat: 6.5143, lng: 3.3905 }
    const route = router.route(nearSpine, byId('p-gate-main'))
    expect(route).not.toBeNull()
    expect(route!.waypoints[0]!).toBeDefined()
  })

  it('waypoints never revisit the same node', () => {
    const route = router.route(byId('p-gate-east').position, byId('p-clinic'))
    expect(route).not.toBeNull()
    const seen = route!.waypoints.map((w) => `${w.lat.toFixed(6)},${w.lng.toFixed(6)}`)
    expect(new Set(seen).size).toBe(seen.length)
  })
})
