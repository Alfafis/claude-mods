// Mascots for the Raster: the crab frame from dance.ts packed as half blocks, two pixels per
// terminal cell, the upper one as the foreground of "▀" and the lower one as its background.

import { frame, poseAt, shrink } from './dance'
import type { Grid } from './dance'

export type Mood = 'run' | 'done' | 'failed' | 'killed'

// The part of the 30 x 28 grid that is drawn: the crab, its props and room for the dance.
const X0 = -2
const Y0 = 0
const W = 36
const H = 30
// how many grid pixels one pixel of the picture covers
const K = 2.5

export const COLUMNS = Math.floor(W / K)
export const ROWS = Math.floor(H / K / 2)

const DEFAULT = 0x01000000

const COSTUMES = ['doll', 'haiku', 'sonnet', 'careful', 'other']

function hashed(type: string): string {
  let h = 0
  for (const c of type) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COSTUMES[h % COSTUMES.length] as string
}

// Which outfit an agent type wears. The types the engine ships are fixed; anything else takes one
// from its name, so a custom agent keeps its look.
export function costumeFor(type: string): string {
  const t = type.toLowerCase()
  if (/explore|investigat|search/.test(t)) return 'explore'
  if (/opus/.test(t)) return 'fable'
  if (/plan|architect/.test(t)) return 'heavy'
  if (/build|implement|routine/.test(t)) return 'medium'
  if (/review|audit|critic/.test(t)) return 'light'
  if (/general/.test(t)) return 'other'
  return hashed(t)
}

const mix = (c: number, to: number, by: number) => {
  const ch = (shift: number) => Math.round(((c >> shift) & 0xff) * (1 - by) + ((to >> shift) & 0xff) * by)
  return (ch(16) << 16) | (ch(8) << 8) | ch(0)
}

function tint(c: number, mood: Mood): number {
  if (mood === 'failed') return mix(c, 0xe5484d, 0.55)
  if (mood === 'killed') {
    const g = Math.round((((c >> 16) & 0xff) * 0.3 + ((c >> 8) & 0xff) * 0.59 + (c & 0xff) * 0.11) * 0.55)
    return (g << 16) | (g << 8) | g
  }
  return c
}

export type Sprite = { columns: number; rows: number; cells: string }

export function pack(grid: Grid): Sprite {
  const rows = Math.floor(grid.h / 2)
  // little-endian whatever the host is: that is the Raster's contract
  const bytes = new Uint8Array(grid.w * rows * 3 * 4)
  const view = new DataView(bytes.buffer)
  let at = 0
  for (let r = 0; r < rows; r++) {
    for (let x = 0; x < grid.w; x++) {
      const top = grid.px[r * 2 * grid.w + x]
      const bottom = grid.px[(r * 2 + 1) * grid.w + x]
      const [code, fg, bg] =
        top === undefined && bottom === undefined
          ? [0x20, DEFAULT, DEFAULT]
          : top === undefined
            ? [0x2584, bottom!, DEFAULT]
            : bottom === undefined
              ? [0x2580, top, DEFAULT]
              : [0x2580, top, bottom]
      for (const word of [code!, fg!, bg!]) {
        view.setUint32(at, word, true)
        at += 4
      }
    }
  }
  return { columns: grid.w, rows, cells: (bytes as unknown as { toBase64(): string }).toBase64() }
}

// One frame of an agent's crab. While it runs the crab dances its outfit's routine, `ms` into it;
// once over it stands still, tinted by how it ended.
function gridOf(type: string, mood: Mood, ms: number, k = K): Grid {
  const costume = costumeFor(type)
  const pose = mood === 'run' ? poseAt(costume, ms) : {}
  const grid = shrink(frame(costume, pose, X0, Y0, W, H), W, H, k)
  if (mood !== 'run') grid.px = grid.px.map(c => (c === undefined ? undefined : tint(c, mood)))
  return grid
}

export function sprite(type: string, mood: Mood, ms: number): Sprite {
  return pack(gridOf(type, mood, ms))
}

// The small crab of the band: the same frame at twice the shrink, seven cells by three rows.
const K_MINI = 5
export const MINI_COLUMNS = Math.floor(W / K_MINI)
export const MINI_ROWS = Math.floor(H / K_MINI / 2)

export function miniSprite(type: string, mood: Mood, ms: number): Sprite {
  return pack(gridOf(type, mood, ms, K_MINI))
}

// Pixels per grid pixel in the vector form: the surfaces that draw Svg have no cell to size it by.
export const SVG_SCALE = 3

export const SVG_WIDTH = Math.floor(W / K) * SVG_SCALE
export const SVG_HEIGHT = Math.floor(H / K) * SVG_SCALE
export const MINI_SVG_WIDTH = Math.floor(W / K_MINI) * SVG_SCALE
export const MINI_SVG_HEIGHT = Math.floor(H / K_MINI) * SVG_SCALE

// The same frame as an SVG document, one rect per horizontal run of one colour.
export function svgSprite(type: string, mood: Mood, ms: number, k = K): string {
  const grid = gridOf(type, mood, ms, k)
  const rects: string[] = []
  for (let y = 0; y < grid.h; y++) {
    let x = 0
    while (x < grid.w) {
      const c = grid.px[y * grid.w + x]
      if (c === undefined) {
        x++
        continue
      }
      let end = x + 1
      while (end < grid.w && grid.px[y * grid.w + end] === c) end++
      const hex = (c & 0xffffff).toString(16).padStart(6, '0')
      rects.push(`<rect x="${x * SVG_SCALE}" y="${y * SVG_SCALE}" width="${(end - x) * SVG_SCALE}" height="${SVG_SCALE}" fill="#${hex}"/>`)
      x = end
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${grid.w * SVG_SCALE}" height="${grid.h * SVG_SCALE}" viewBox="0 0 ${grid.w * SVG_SCALE} ${grid.h * SVG_SCALE}" shape-rendering="crispEdges">${rects.join('')}</svg>`
}
