// The band above the prompt: only what is running, one line each, a few lines at most.

import type { Card } from '../types'
import { layout } from './tree'
import type { Row } from './tree'

// Running agents in the pane's order (a parent keeps its children under it), cut to `max` rows.
// `more` is how many running agents did not fit. A finished card never shows: the band is for
// what works now, and goes away when nothing does.
export function bandRows(all: Record<string, Card>, group: boolean, max: number): { rows: Row[]; more: number } {
  const live = layout(all, group).running.filter(r => r.card.status === 'running')
  const cap = Math.max(1, max)
  return { rows: live.slice(0, cap), more: Math.max(0, live.length - cap) }
}
