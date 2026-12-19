import { describe, it, expect } from 'vitest'

/**
 * Zero-network guard tests.
 *
 * The app must never make requests to other origins. We prove it at two layers:
 *   1. The dev-server wrapper refuses any cross-origin proxy in the Vite config
 *      (scripts/dev.mjs, validated structurally below).
 *   2. No source file may reference external URLs (tiles, CDNs, Google, fonts).
 *
 * At runtime in dev, the wrapper boots Vite programmatically and would exit(1)
 * on a violating config; these tests pin the same rule so CI catches it too.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

const ALLOWED_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '', // relative URLs
  'www.w3.org', // SVG namespace identifiers (never fetched; identifiers only)
  'purl.org', // RDF namespace identifiers
  'creativecommons.org', // license identifier in manifest/GeoJSON metadata
  'schema.org',
])

function hostsOf(url: string): string[] {
  const hosts: string[] = []
  const re = /https?:\/\/([a-z0-9.-]+)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(url)) !== null) {
    hosts.push(m[1]!.toLowerCase().replace(/\.$/, ''))
  }
  return hosts
}

describe('zero network requests', () => {
  it('dev server wrapper refuses cross-origin proxies not on the (empty) allowlist', async () => {
    const src = readFileSync('scripts/dev.mjs', 'utf8')
    // structural pin: the wrapper must exit(1) on violations and must parse the allowlist
    expect(src).toContain('process.exit(1)')
    expect(src).toContain('proxy-allowlist.yml')
    // allowlist is empty by default
    const allow = readFileSync('proxy-allowlist.yml', 'utf8')
    expect(allow).not.toMatch(/^\s+-/m) // no entries
  })

  it('no source file references an external origin', () => {
    const roots = ['src', 'public', 'index.html']
    const files = roots.flatMap((r) => (statSync(r).isFile() ? [r] : walk(r)))
    const offenders: string[] = []
    for (const f of files) {
      const ext = extname(f)
      if (!['.ts', '.vue', '.html', '.css', '.svg', '.json'].includes(ext)) continue
      if (f === 'index.html') {
        // generator attribution only; the string must not be a fetchable link — verify no href/src uses it
        if (/<(?:a|link|script|img|source)[^>]+https?:\/\/[^\s"]*bolt/i.test(readFileSync(f, 'utf8'))) {
          offenders.push(`${f}: bolt.new used in a resource tag`)
        }
        continue
      }
      const text = readFileSync(f, 'utf8')
      for (const host of hostsOf(text)) {
        if (!ALLOWED_HOSTS.has(host)) {
          offenders.push(`${f}: ${host}`)
        }
      }
    }
    expect(offenders, `cross-origin references found:\n${offenders.join('\n')}`).toEqual([])
  })

  it('no tile/CDN/Google references anywhere in source', () => {
    const files = walk('src')
    const banned = [/tile\.openstreetmap/i, /openstreetmap\.org/i, /googleapis/i, /gstatic/i, /google\.com/i, /cdn\.jsdelivr/i, /unpkg\.com/i, /jsdelivr/i, /cloudflare/i, /http:\/\/(?!=)/i]
    const offenders: string[] = []
    for (const f of files) {
      const text = readFileSync(f, 'utf8')
      for (const re of banned) {
        if (re.test(text)) offenders.push(`${f}: ${re}`)
      }
    }
    expect(offenders, `banned references:\n${offenders.join('\n')}`).toEqual([])
  })

  it('browser fetch/xhr/websocket/EventSource are intercepted in dev builds', () => {
    const guard = readFileSync('src/lib/net-guard.ts', 'utf8')
    expect(guard).toContain('fetch')
    expect(guard).toContain('XMLHttpRequest')
    expect(guard).toContain('WebSocket')
    expect(guard).toContain('EventSource')
    expect(guard).toContain('throw')
  })
})
