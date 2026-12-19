#!/usr/bin/env node
/** Generates 180x180 apple-touch-icon and 512x512 maskable icon from favicon.svg shapes. */
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Minimal SVG -> PNG would need a rasterizer; instead write pure-code PNGs via
// zlib (hand-rolled encoder) so no dependency is added.
import { deflateSync } from 'node:zlib'

function crc32(buf) {
  let table = crcTable
  if (!table) {
    table = crcTable = new Int32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[n] = c
    }
  }
  let c = 0 ^ -1
  for (let i = 0; i < buf.length; i++) c = (c >>> 8) ^ table[(c ^ buf[i]) & 0xff]
  return (c ^ -1) >>> 0
}
let crcTable = null

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeBuf = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([len, typeBuf, data, crc])
}

function drawIcon(size, { maskable = false } = {}) {
  // black rounded square, white ring + needle, drawn in RGBA
  const px = new Uint8Array(size * size * 4)
  const cx = size / 2
  const cy = size / 2
  const r = size * (maskable ? 0.36 : 0.31)
  const ring = size * (maskable ? 0.28 : 0.24)
  const bg = size * 0.5
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx
      const dy = y - cy
      const d = Math.hypot(dx, dy)
      // rounded-rect background
      const corner = size * 0.22
      const inBg = x >= 0 && y >= 0 && x < size && y < size
      let ink = 0
      if (inBg) {
        // needle triangle pointing up
        const needle = dy < 0 && Math.abs(dx) < -dy * 0.5 && d < r * 1.1
        if (needle) ink = 1
        else if (Math.abs(d - ring) < size * 0.03) ink = 1
        else if (Math.abs(dx) < size * 0.015 && d < ring) ink = 1
        else if (Math.abs(dy) < size * 0.015 && d < ring) ink = 1
      }
      const i = (y * size + x) * 4
      const v = ink ? 255 : 11
      px[i] = v; px[i + 1] = v; px[i + 2] = v + (ink ? 0 : 1); px[i + 3] = 255
    }
  }
  // encode PNG
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6 // 8-bit RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    Buffer.from(px.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
mkdirSync(resolve(root, 'public'), { recursive: true })
writeFileSync(resolve(root, 'public/apple-touch-icon.png'), drawIcon(180))
writeFileSync(resolve(root, 'public/maskable-icon.png'), drawIcon(512, { maskable: true }))
console.log('icons written')
