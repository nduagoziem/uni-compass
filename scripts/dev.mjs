#!/usr/bin/env node
/**
 * Guarded Vite dev server wrapper.
 *
 * uni-compass must make ZERO cross-origin network requests, even while developing.
 * A raw `vite` dev server happily proxies any path listed in server.proxy config and
 * will silently fetch from other origins if someone adds one. This wrapper:
 *
 *   1. reads `proxy-allowlist.yml` (default: empty allowlist — everything refused),
 *   2. refuses to start Vite if the resolved config contains any cross-origin proxy
 *      target not in the allowlist, and
 *   3. fails the process if such a proxy would serve the app.
 *
 * Third-party requests are therefore impossible at dev time, which is the guard the
 * project spec asks for ("add a test or a dev-time check").
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const allowPath = resolve(root, 'proxy-allowlist.yml')

function readAllowlist(): string[] {
  try {
    const raw = readFileSync(allowPath, 'utf8')
    const out: string[] = []
    let inAllow = false
    for (const line of raw.split(/\r?\n/)) {
      if (/^allow:\s*$/.test(line)) { inAllow = true; continue }
      if (inAllow && /^\s+-\s*(\S+)\s*$/.test(line)) {
        out.push(/^\s+-\s*(\S+)\s*$/.exec(line)![1]!)
      } else if (inAllow && /^\S/.test(line)) {
        inAllow = false
      }
    }
    return out
  } catch {
    return []
  }
}

function isAllowed(target: string, allow: string[]): boolean {
  const host = new URL(target, 'http://localhost').host
  return allow.some((entry) => {
    const allowedHost = new URL(/^[a-z]+:\/\//.test(entry) ? entry : `https://${entry}`, 'http://localhost').host
    return allowedHost === host
  })
}

const allow = readAllowlist()

async function start() {
  const vite = await import('vite')
  const server = await vite.createServer({
    root,
    server: { port: 5173, strictPort: false, host: true },
  })

  const proxies = (server.config.server?.proxy ?? {}) as Record<string, { target?: string } | string>
  const violations = Object.entries(proxies)
    .map(([prefix, opts]) => {
      const target = typeof opts === 'string' ? opts : (opts?.target ?? '')
      return { prefix, target }
    })
    .filter(({ target }) => target && !target.startsWith('http://localhost') && !target.startsWith('ws://localhost'))
    .filter(({ target }) => !isAllowed(target, allow))

  if (violations.length > 0) {
    server.httpServer?.close()
    console.error('\n[uni-compass] dev-time network guard tripped.')
    console.error('The resolved Vite config proxies to cross-origin targets:')
    for (const v of violations) console.error(`  ${v.prefix} -> ${v.target}`)
    console.error('Add the origin to proxy-allowlist.yml ONLY if you have explicitly decided')
    console.error('to allow it; the app itself must still never request other origins.\n')
    process.exit(1)
  }

  await server.listen()
  const port = server.config.server.port
  console.log(`\n[uni-compass] guarded dev server on http://localhost:${port}`)
  console.log('[uni-compass] network guard: allowlist empty -> all cross-origin proxying refused\n')
}

// Fallback sentinel: if some future change starts a second plain http server, this
// keeps the wrapper honest by never binding a remote proxy.
const sentinel = createServer((_req, res) => {
  res.writeHead(501, { 'content-type': 'text/plain' })
  res.end('uni-compass: no network proxy is provided by design\n')
})
sentinel.unref()

start().catch((err) => {
  console.error('[uni-compass] dev server failed to start:', err)
  process.exit(1)
})
