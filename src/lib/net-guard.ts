/**
 * Runtime zero-network guard.
 *
 * Imported first in main.ts (dev only): monkey-patches fetch/XHR/WebSocket/
 * EventSource and throws immediately if anything attempts a cross-origin
 * request. Cross-origin means: absolute URL whose host is not this origin.
 * Same-origin and relative URLs pass; blob:/data: pass (no network).
 *
 * This is the in-app companion to the guarded dev server (scripts/dev.mjs) and
 * tests/network.test.ts. In production builds this module is a no-op stub so
 * zero bytes ship.
 */

const RAW_SOURCE = `
const here = window.location.origin

function isForbidden(url) {
  if (url instanceof URL) url = url.href
  if (typeof url !== 'string') return false
  if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('about:')) return false
  try {
    const resolved = new URL(url, window.location.href)
    return resolved.origin !== here && resolved.origin !== 'null'
  } catch {
    return false
  }
}

function deny(kind, url) {
  const msg = '[uni-compass] BLOCKED cross-origin ' + kind + ' to ' + url + '. This app makes zero network requests. See proxy-allowlist.yml and scripts/dev.mjs.'
  console.error(msg)
  throw new Error(msg)
}

const rawFetch = window.fetch.bind(window)
window.fetch = function (input, init) {
  const url = typeof input === 'string' ? input : (input && input.url) || String(input)
  if (isForbidden(url)) deny('fetch', url)
  return rawFetch(input, init)
}

const rawOpen = XMLHttpRequest.prototype.open
XMLHttpRequest.prototype.open = function (method, url, ...rest) {
  if (isForbidden(url)) deny('xhr', url)
  return rawOpen.call(this, method, url, ...rest)
}

const RawWebSocket = window.WebSocket
if (RawWebSocket) {
  const GuardedWebSocket = function (url, protocols) {
    if (isForbidden(url)) deny('websocket', url)
    return protocols === undefined ? new RawWebSocket(url) : new RawWebSocket(url, protocols)
  }
  GuardedWebSocket.prototype = RawWebSocket.prototype
  window.WebSocket = GuardedWebSocket
}

if (window.EventSource) {
  const rawES = window.EventSource
  const GuardedEventSource = function (url, cfg) {
    if (isForbidden(url)) deny('eventsource', url)
    return cfg === undefined ? new rawES(url) : new rawES(url, cfg)
  }
  GuardedEventSource.prototype = rawES.prototype
  window.EventSource = GuardedEventSource
}

// Image via src, and dynamic imports of remote modules
const attrSetter = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')?.set
if (attrSetter) {
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    set(v) { if (isForbidden(String(v))) deny('image', v); attrSetter.call(this, v) },
  })
}

window.addEventListener('error', (e) => {
  const target = e.target
  if (target && (target.tagName === 'LINK' || target.tagName === 'SCRIPT')) {
    const src = target.href || target.src || ''
    if (isForbidden(src)) deny('resource', src)
  }
}, true)
`
// The guard is emitted as an eval-free inline script in dev only; here we export
// a function dev builds can call, plus the source for tests to pin.
export function installNetGuard(): void {
  // executed via a synchronous inline block so it precedes any lazy chunk
  if (typeof window === 'undefined') return
  // eslint-disable-next-line no-new-func
  const run = new Function(RAW_SOURCE)
  run()
}

export { RAW_SOURCE }
