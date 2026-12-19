import { defineStore } from 'pinia'
import type { LatLng } from '@/types'
import { bearingDeg } from '@/lib/geo'

/**
 * Walking compass: device heading + optional live geolocation.
 * On iOS, `deviceorientation` needs a user gesture + permission request;
 * `requestPermission` is called from the compass button tap.
 */

interface OrientationEventConstructorWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>
}

export const useCompassStore = defineStore('compass', {
  state: () => ({
    /** Device heading in degrees [0,360), 0 = north. Null until sensors run. */
    heading: null as number | null,
    /** True when orientation data is smoothed (low-pass) */
    smoothed: null as number | null,
    position: null as LatLng | null,
    accuracyM: null as number | null,
    tracking: false,
    denied: false,
    unsupported: false,
  }),
  actions: {
    /** Call from a user gesture. Returns false if permission denied / unsupported. */
    async start(): Promise<boolean> {
      const cls = (window as unknown as { DeviceOrientationEvent?: OrientationEventConstructorWithPermission })
        .DeviceOrientationEvent
      if (!cls) {
        this.unsupported = true
        // orientation unsupported; still allow GPS position tracking
      } else if (typeof cls.requestPermission === 'function') {
        try {
          const res = await cls.requestPermission()
          if (res !== 'granted') this.denied = true
        } catch {
          this.denied = true
        }
      }
      this.attach()
      await this.watchPosition()
      return !this.denied
    },
    stop(): void {
      this.tracking = false
      if (this._onOrientation) {
        window.removeEventListener('deviceorientationabsolute', this._onOrientation as EventListener)
        window.removeEventListener('deviceorientation', this._onOrientation as EventListener)
        this._onOrientation = null
      }
      if (this._watchId !== null) {
        navigator.geolocation.clearWatch(this._watchId)
        this._watchId = null
      }
    },
    _onOrientation: null as ((e: DeviceOrientationEvent) => void) | null,
    _watchId: null as number | null,
    attach(): void {
      this.tracking = true
      const handler = (e: DeviceOrientationEvent): void => {
        const withWebkit = e as DeviceOrientationEvent & { webkitCompassHeading?: number }
        let heading: number | null = null
        if (typeof withWebkit.webkitCompassHeading === 'number') {
          heading = withWebkit.webkitCompassHeading
        } else if (e.alpha !== null) {
          heading = (360 - e.alpha) % 360
        }
        if (heading !== null) {
          this.heading = heading
          // low-pass smoothing to kill sensor jitter
          const prev = this.smoothed ?? heading
          let delta = heading - prev
          if (delta > 180) delta -= 360
          if (delta < -180) delta += 360
          this.smoothed = (prev + delta * 0.25 + 360) % 360
        }
      }
      this._onOrientation = handler
      window.addEventListener('deviceorientationabsolute', handler as EventListener, true)
      window.addEventListener('deviceorientation', handler as EventListener, true)
    },
    watchPosition(): Promise<void> {
      return new Promise((resolve) => {
        if (!('geolocation' in navigator)) {
          this.unsupported = true
          resolve()
          return
        }
        this._watchId = navigator.geolocation.watchPosition(
          (pos) => {
            this.position = { lat: pos.coords.latitude, lng: pos.coords.longitude }
            this.accuracyM = pos.coords.accuracy
          },
          () => {
            // permission denied or unavailable; app stays fully usable
            this.position = null
            resolve()
          },
          { enableHighAccuracy: true, maximumAge: 4000, timeout: 10000 },
        )
        resolve()
      })
    },
    /** Bearing from current position to a target (null if no position). */
    bearingTo(target: LatLng): number | null {
      if (!this.position) return null
      return bearingDeg(this.position, target)
    },
  },
})
