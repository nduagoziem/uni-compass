import L from 'leaflet'
import type { GeoPolygonFeature, GeoLineFeature, AreaProperties, BuildingProperties } from '@/types'

/**
 * Monochrome 3D campus renderer on a Leaflet canvas overlay.
 *
 * Draws, back to front:
 *   1. ground areas (green / pitch / water / plaza) as flat washes,
 *   2. walkways as instrument lines,
 *   3. buildings as extruded prisms: projected footprint + side walls toward a
 *      virtual light direction, with a hard specular top face — Richard Mille's
 *      skeletonized case work, in black & white only.
 *
 * Everything is painted per-frame from local GeoJSON. No tiles, ever.
 */

export interface MapTheme {
  bg: string
  land: string
  building: string
  buildingTop: string
  buildingSide: string
  path: string
  outline: string
  highlight: string
  route: string
  text: string
  hairline: string
}

export interface RenderOptions {
  /** Exaggeration factor for building height in pixels at current zoom. */
  heightScale: number
  /** Light azimuth degrees (0 = north): direction side-walls face "away". */
  lightAzimuth: number
  theme: MapTheme
  /** Buildings whose id matches get a highlight ring. */
  highlightIds: Set<string>
  /** Multiplied fade for the whole layer (0..1) used during theme crossfade. */
  opacity?: number
}

export class Canvas3DLayer extends L.Layer {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private buildings: GeoPolygonFeature[] = []
  private areas: GeoPolygonFeature[] = []
  private walkways: GeoLineFeature[] = []
  private opts: RenderOptions
  private routePoints: [number, number][] | null = null
  private markerPoints: { latlng: L.LatLngExpression; label: string }[] = []
  private frame = 0
  private attached = false

  constructor(opts: RenderOptions) {
    super()
    this.opts = opts
    this.canvas = L.DomUtil.create('canvas', 'uc-canvas-3d') as HTMLCanvasElement
    const ctx = this.canvas.getContext('2d')
    if (!ctx) throw new Error('2D canvas unavailable')
    this.ctx = ctx
  }

  setData(data: {
    buildings: GeoPolygonFeature[]
    areas: GeoPolygonFeature[]
    walkways: GeoLineFeature[]
  }): void {
    this.buildings = data.buildings
    this.areas = data.areas
    this.walkways = data.walkways
    this.resetSort()
    this.requestRedraw()
  }

  setOptions(opts: Partial<RenderOptions>): void {
    this.opts = { ...this.opts, ...opts }
    this.requestRedraw()
  }

  setRoute(points: [number, number][] | null): void {
    this.routePoints = points
    this.requestRedraw()
  }

  setMarkers(markers: { latlng: L.LatLngExpression; label: string }[]): void {
    this.markerPoints = markers
    this.requestRedraw()
  }

  requestRedraw(): void {
    if (this.frame) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      this.redraw()
    })
  }

  onAdd(map: L.Map): void {
    this.attached = true
    const pane = map.getPane('overlayPane')!
    pane.appendChild(this.canvas)
    this._zoomAnimated = true
    L.DomUtil.addClass(this.canvas, 'leaflet-zoom-animated')
    map.on({
      'moveend': this.onMove,
      'zoomend': this.onMove,
      'resize': this.onMove,
      'viewreset': this.onMove,
      'zoomanim': this.onZoomAnim,
      'move': this.onMove,
      'zoom': this.onMove,
    }, this)
    this.onMove()
  }

  onRemove(map: L.Map): void {
    this.attached = false
    L.DomUtil.remove(this.canvas)
    map.off({
      'moveend': this.onMove,
      'zoomend': this.onMove,
      'resize': this.onMove,
      'viewreset': this.onMove,
      'zoomanim': this.onZoomAnim,
      'move': this.onMove,
      'zoom': this.onMove,
    }, this)
  }

  private onMove(): void {
    this.resizeCanvas()
    this.redraw()
  }

  private onZoomAnim(e: L.ZoomAnimEvent): void {
    // scale canvas during zoom animation like leaflet's canvas renderer
    const map = this._map
    if (!map) return
    const scale = map.getZoomScale(e.zoom, map.getZoom())
    const offset = map._latLngToNewLayerPoint(map.getBounds().getCenter(), e.zoom, e.center)
    L.DomUtil.setTransform(this.canvas, offset.subtract(map._getMapPanePos()), scale)
  }

  private resizeCanvas(): void {
    const map = this._map
    if (!map) return
    const size = map.getSize()
    const dpr = window.devicePixelRatio || 1
    L.DomUtil.setPosition(this.canvas, map.containerPointToLayerPoint([0, 0]))
    if (this.canvas.width !== size.x * dpr || this.canvas.height !== size.y * dpr) {
      this.canvas.width = size.x * dpr
      this.canvas.height = size.y * dpr
      this.canvas.style.width = `${size.x}px`
      this.canvas.style.height = `${size.y}px`
    }
  }

  // -- geometry caching -------------------------------------------------------
  private sortedBuildings: GeoPolygonFeature[] = []
  private resetSort(): void {
    this.sortedBuildings = [...this.buildings]
  }

  private redraw(): void {
    const map = this._map
    if (!map || !this.attached) return
    const ctx = this.ctx
    const dpr = window.devicePixelRatio || 1
    const w = this.canvas.width / dpr
    const h = this.canvas.height / dpr
    ctx.save()
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, w, h)

    const theme = this.opts.theme
    const size = map.getSize()

    // subtle ground vignette
    ctx.fillStyle = theme.bg
    ctx.fillRect(0, 0, w, h)

    this.drawAreas(ctx, map)
    this.drawWalkways(ctx, map)
    if (this.routePoints) this.drawRoute(ctx, map)
    this.drawBuildings(ctx, map, size)
    this.drawMarkers(ctx, map)

    ctx.restore()
  }

  private toScreen(map: L.Map, coords: [number, number]): { x: number; y: number } {
    const p = map.latLngToLayerPoint(L.latLng(coords[1], coords[0]))
    return { x: p.x, y: p.y }
  }

  private drawAreas(ctx: CanvasRenderingContext2D, map: L.Map): void {
    const theme = this.opts.theme
    for (const area of this.areas) {
      const kind = (area.properties as AreaProperties).kind
      ctx.beginPath()
      const ring = area.geometry.coordinates[0]!
      ring.forEach((c, i) => {
        const { x, y } = this.toScreen(map, c)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.closePath()
      if (kind === 'water') {
        ctx.fillStyle = theme.hairline
        ctx.globalAlpha = 0.35
        ctx.fill()
        ctx.globalAlpha = 1
      } else if (kind === 'green') {
        ctx.fillStyle = theme.land
        ctx.fill()
        ctx.strokeStyle = theme.hairline
        ctx.lineWidth = 1
        ctx.setLineDash([3, 5])
        ctx.stroke()
        ctx.setLineDash([])
      } else if (kind === 'pitch') {
        ctx.fillStyle = theme.land
        ctx.fill()
        ctx.strokeStyle = theme.hairline
        ctx.lineWidth = 1.5
        ctx.stroke()
      } else {
        ctx.strokeStyle = theme.hairline
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
  }

  private drawWalkways(ctx: CanvasRenderingContext2D, map: L.Map): void {
    const theme = this.opts.theme
    for (const way of this.walkways) {
      ctx.beginPath()
      way.geometry.coordinates.forEach((c, i) => {
        const { x, y } = this.toScreen(map, c)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.strokeStyle = theme.path
      ctx.globalAlpha = 0.8
      ctx.lineWidth = way.properties.covered ? 3 : 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (way.properties.covered) {
        ctx.setLineDash([1, 4])
      }
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.setLineDash([])
    }
  }

  private drawRoute(ctx: CanvasRenderingContext2D, map: L.Map): void {
    const theme = this.opts.theme
    if (!this.routePoints || this.routePoints.length < 2) return
    ctx.beginPath()
    this.routePoints.forEach((c, i) => {
      const { x, y } = this.toScreen(map, c)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.strokeStyle = theme.route
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.setLineDash([10, 8])
    ctx.stroke()
    ctx.setLineDash([])
  }

  private drawBuildings(ctx: CanvasRenderingContext2D, map: L.Map, size: L.Point): void {
    const theme = this.opts.theme
    const zoom = map.getZoom()

    // painter's algorithm: sort by screen y of footprint centroid (far first)
    const projected = this.sortedBuildings.map((b) => {
      const ring = b.geometry.coordinates[0]!
      const screens = ring.map((c) => this.toScreen(map, c))
      const cy = screens.reduce((s, p) => s + p.y, 0) / screens.length
      const cx = screens.reduce((s, p) => s + p.x, 0) / screens.length
      return { b, screens, cx, cy }
    })
    projected.sort((a, b) => a.cy - b.cy)

    // virtual sun: side walls are drawn toward the light azimuth
    const lightRad = (this.opts.lightAzimuth * Math.PI) / 180
    const lightDir = { x: Math.sin(lightRad), y: -Math.cos(lightRad) }

    for (const { b, screens, cx, cy } of projected) {
      // view cull
      if (cx < -200 || cy < -260 || cx > size.x + 200 || cy > size.y + 260) continue

      const props = b.properties as BuildingProperties
      const levels = props.levels ?? 1
      // height in px: roughly level*3m, converted via zoom (m/px ~ 156546/2^zoom*cos(lat))
      const mPerPx = 156543.03392 * Math.cos((map.getCenter().lat * Math.PI) / 180) / 2 ** zoom
      const heightPx = ((levels * 3.2) / mPerPx) * this.opts.heightScale
      const highlight = this.opts.highlightIds.has(props.id)

      // top face: the projected ring lifted by heightPx
      const topScreens = screens.map((p) => ({ x: p.x, y: p.y - heightPx }))

      // side walls: for each edge, draw a quad if it faces the light dir
      const ring = b.geometry.coordinates[0]!
      for (let i = 0; i < screens.length - 1; i++) {
        const a = screens[i]!
        const c = screens[i + 1]!
        const edgeMidX = (a.x + c.x) / 2 - cx
        const edgeMidY = (a.y + c.y) / 2 - cy
        const edgeLen = Math.hypot(c.x - a.x, c.y - a.y)
        if (edgeLen < 1) continue
        const nx = (c.y - a.y) / edgeLen
        const ny = -(c.x - a.x) / edgeLen
        // outward normal via cross with centroid direction
        const dot = nx * (edgeMidX) + ny * (edgeMidY)
        const sign = dot >= 0 ? 1 : -1
        const facing = (nx * sign) * lightDir.x + (ny * sign) * lightDir.y
        if (facing > -0.15) continue // walls toward camera-light only

        // shade by facing: 0..1
        const shade = Math.min(1, Math.max(0, -facing))
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(c.x, c.y)
        ctx.lineTo(c.x, c.y - heightPx)
        ctx.lineTo(a.x, a.y - heightPx)
        ctx.closePath()
        if (highlight) {
          ctx.fillStyle = theme.outline
        } else {
          // interpolate side color between buildingSide and building
          ctx.globalAlpha = 0.35 + 0.65 * shade
          ctx.fillStyle = theme.buildingSide
        }
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.strokeStyle = theme.outline
        ctx.lineWidth = highlight ? 2 : 1
        ctx.stroke()
      }

      // top face
      ctx.beginPath()
      topScreens.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      })
      ctx.closePath()
      ctx.fillStyle = highlight ? theme.outline : theme.buildingTop
      ctx.fill()
      ctx.strokeStyle = theme.outline
      ctx.lineWidth = highlight ? 2 : 1
      ctx.stroke()

      // label on top face for large-enough buildings
      if (highlight || (levels >= 2 && map.getZoom() >= 17)) {
        const label = (props as BuildingProperties).shortName ?? (props as BuildingProperties).name
        if (label) {
          ctx.font = '600 10px ui-monospace, monospace'
          ctx.fillStyle = highlight ? theme.bg : theme.text
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(label.toUpperCase(), cx, cy - heightPx)
        }
      }
    }
  }

  private drawMarkers(ctx: CanvasRenderingContext2D, map: L.Map): void {
    const theme = this.opts.theme
    for (const m of this.markerPoints) {
      const ll = L.latLng(m.latlng)
      const p = map.latLngToLayerPoint(ll)
      const r = 6
      // drop shadow to lift over the extrusions
      ctx.beginPath()
      ctx.arc(p.x, p.y + 1.5, r + 1, 0, Math.PI * 2)
      ctx.fillStyle = theme.bg
      ctx.globalAlpha = 0.5
      ctx.fill()
      ctx.globalAlpha = 1

      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      ctx.fillStyle = theme.highlight
      ctx.fill()
      ctx.strokeStyle = theme.outline
      ctx.lineWidth = 2
      ctx.stroke()

      // pin stem
      ctx.beginPath()
      ctx.moveTo(p.x, p.y + r)
      ctx.lineTo(p.x, p.y + r + 8)
      ctx.strokeStyle = theme.outline
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.font = '600 10px ui-monospace, monospace'
      ctx.fillStyle = theme.text
      ctx.textAlign = 'left'
      ctx.fillText(m.label.toUpperCase(), p.x + r + 6, p.y + 3)
    }
  }
}

// TypeScript module augmentation for private Leaflet internals used above.
declare module 'leaflet' {
  interface Map {
    _getMapPanePos(): L.Point
    _latLngToNewLayerPoint(latlng: L.LatLngExpression, zoom: number, center: L.LatLngExpression): L.Point
  }
  interface Layer {
    _zoomAnimated: boolean
  }
}
