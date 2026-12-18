import type { CampusData, GeoLineFeature, LatLng, Place, Route, RouteStep } from '@/types'
import { distanceM, pointToSegmentM } from '@/lib/geo'

/**
 * Hand-written A* over the campus walkway graph. No dependencies.
 *
 * The graph is built once from walkway LineStrings. Nodes are shared endpoints
 * (matched within a snap tolerance); edges are consecutive point pairs. First and
 * last miles connect the origin/destination to the nearest point ON the graph.
 */

const WALK_MPS = 1.35

interface GraphNode {
  id: number
  pos: LatLng
  edges: { to: number; distanceM: number; via: string; penaltyM: number }[]
}

interface SnapResult {
  nodeId: number
  approach: LatLng
}

const deg2rad = Math.PI / 180
const deg2rad = Math.PI / 180
function keyOf(p: LatLng, precision = 7): string {
  return `${p.lat.toFixed(precision)},${p.lng.toFixed(precision)}`
}

export class WalkRouter {
  private nodes: GraphNode[] = []
  private keyToNode = new Map<string, number>()

  constructor(data: CampusData) {
    for (const way of data.walkways) this.addWay(way)
  }

  private addWay(way: GeoLineFeature): void {
    const coords = way.geometry.coordinates
    const props = way.properties
    const penalty = (props.stairs ? 60 : 0) + (props.covered ? -3 : 0) // meters-equivalent preference
    let prevId: number | null = null
    for (const [lng, lat] of coords) {
      const key = keyOf({ lat, lng })
      let id = this.keyToNode.get(key)
      if (id === undefined) {
        id = this.nodes.length
        this.nodes.push({ id, pos: { lat, lng }, edges: [] })
        this.keyToNode.set(key, id)
      }
      if (prevId !== null && prevId !== id) {
        const a = this.nodes[prevId!]!
        const b = this.nodes[id]!
        const d = distanceM(a.pos, b.pos)
        if (d > 0.01) {
          a.edges.push({ to: id, distanceM: d, via: props.id, penaltyM: penalty })
          b.edges.push({ to: prevId!, distanceM: d, via: props.id, penaltyM: penalty })
        }
      }
      prevId = id
    }
  }

  private snap(p: LatLng): SnapResult | null {
    let best: { nodeId: number; approach: LatLng; distanceM: number } | null = null
    // walk edges, not nodes, so we can route from mid-segment positions
    for (const node of this.nodes) {
      for (const edge of node.edges) {
        if (edge.to < node.id) continue // each segment twice otherwise
        const other = this.nodes[edge.to]!
        const { distanceM, closest } = pointToSegmentM(p, node.pos, other.pos)
        if (!best || distanceM < best.distanceM) {
          best = { nodeId: node.id, approach: closest, distanceM }
        }
      }
    }
    // also consider pure nodes (dead ends have edges, so covered above)
    if (!best || best.distanceM > 500) return null
    // Insert the approach point as a virtual split: we route to the closest node
    // and account for the leftover distance via the returned approach point.
    return { nodeId: best.nodeId, approach: best.approach }
  }

  /**
   * Route from origin to destination place. `origin` may be a device position or
   * another place; both are snapped to the nearest walkway point.
   */
  route(origin: LatLng, destination: Place): Route | null {
    const start = this.snap(origin)
    const goal = this.snap(destination.position)
    if (!start || !goal) return null

    const path = this.astar(start.nodeId, goal.nodeId)
    if (!path) return null

    const waypoints: LatLng[] = [start.approach, ...path.map((id) => this.nodes[id]!.pos), goal.approach]
    // collapse consecutive duplicates from snapping
    const clean: LatLng[] = []
    for (const wp of waypoints) {
      const last = clean[clean.length - 1]
      if (!last || distanceM(last, wp) > 0.5) clean.push(wp)
    }
    if (clean.length < 2) return null

    const steps: RouteStep[] = []
    let total = 0
    for (let i = 1; i < clean.length; i++) {
      const from = clean[i - 1]!
      const to = clean[i]!
      const d = distanceM(from, to)
      total += d
      steps.push({ from, to, via: '', distanceM: d })
    }
    // attribute via ids by re-walking graph edges approximately: match step to a
    // way id when its endpoints both lie on that way (cheap label lookup)
    this.labelSteps(clean, steps)

    return {
      steps,
      distanceM: total,
      durationS: total / WALK_MPS,
      waypoints: clean,
      destination,
    }
  }

  private labelSteps(points: LatLng[], steps: RouteStep[]): void {
    for (let i = 1; i < points.length - 1; i++) {
      const node = this.keyToNode.get(keyOf(points[i]!))
      if (node === undefined) continue
      const n = this.nodes[node]!
      if (n.edges.length === 0) continue
      // choose the edge whose direction best matches the step leaving this point
      const step = steps[i - 1]
      if (!step) continue
      let bestVia = ''
      let bestDot = -Infinity
      for (const edge of n.edges) {
        const other = this.nodes[edge.to]!
        const ax = other.pos.lng - n.pos.lng
        const ay = other.pos.lat - n.pos.lat
        const bx = step.to.lng - step.from.lng
        const by = step.to.lat - step.from.lat
        const dot = ax * bx + ay * by
        if (dot > bestDot) {
          bestDot = dot
          bestVia = edge.via
        }
      }
      step.via = bestVia
    }
  }

  /** Classic A* with haversine heuristic, binary heap open set. */
  private astar(startId: number, goalId: number): number[] | null {
    const n = this.nodes.length
    const gScore = new Float64Array(n).fill(Infinity)
    const fScore = new Float64Array(n).fill(Infinity)
    const cameFrom = new Int32Array(n).fill(-1)
    const closed = new Uint8Array(n)

    const h = (id: number): number => distanceM(this.nodes[id]!.pos, this.nodes[goalId]!.pos)
    gScore[startId] = 0
    fScore[startId] = h(startId)

    // binary min-heap of [f, id]
    const heap: number[] = [] // ids
    const fOf = new Float64Array(n) // mirror of fScore for heap ordering
    fOf[startId] = fScore[startId]!
    heap.push(startId)

    function less(a: number, b: number): boolean {
      return fOf[a]! < fOf[b]!
    }
    function swap(i: number, j: number): void {
      const t = heap[i]!
      heap[i] = heap[j]!
      heap[j] = t
    }
    function push(id: number): void {
      heap.push(id)
      let i = heap.length - 1
      while (i > 0) {
        const parent = (i - 1) >> 1
        if (less(heap[i]!, heap[parent]!)) {
          swap(i, parent)
          i = parent
        } else break
      }
    }
    function pop(): number | undefined {
      if (heap.length === 0) return undefined
      const top = heap[0]!
      const last = heap.pop()!
      if (heap.length > 0) {
        heap[0] = last
        let i = 0
        for (;;) {
          const l = 2 * i + 1
          const r = 2 * i + 2
          let m = i
          if (l < heap.length && less(heap[l]!, heap[m]!)) m = l
          if (r < heap.length && less(heap[r]!, heap[m]!)) m = r
          if (m === i) break
          swap(i, m)
          i = m
        }
      }
      return top
    }

    while (heap.length > 0) {
      const current = pop()!
      if (current === goalId) {
        const path: number[] = [current]
        let c = current
        while (cameFrom[c] !== -1) {
          c = cameFrom[c]!
          path.push(c)
        }
        return path.reverse()
      }
      if (closed[current]) continue
      closed[current] = 1

      for (const edge of this.nodes[current]!.edges) {
        if (closed[edge.to]) continue
        const tentative = gScore[current]! + edge.distanceM + edge.penaltyM
        if (tentative < gScore[edge.to]!) {
          gScore[edge.to] = tentative
          fOf[edge.to] = tentative + h(edge.to)
          cameFrom[edge.to] = current
          push(edge.to)
        }
      }
    }
    return null
  }
}

export { WALK_MPS, deg2rad }
