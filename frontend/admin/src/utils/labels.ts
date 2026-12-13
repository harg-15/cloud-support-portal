import type { Theme } from '@mui/material/styles'
import type { SystemStyleObject } from '@mui/system'
import type { CommentType, ComplaintType, Priority, Role, TicketStatus } from '../types.ts'

interface ToneColours {
  text: string
  dot: string
  background: string
  border: string
}

export interface Tone {
  light: ToneColours
  dark: ToneColours
}

// One tone per value, shared by chips, stat cards, the status chart and the timeline.
// Every text colour passes 4.5:1 on its background in both modes.
const TONES = {
  blue: {
    light: { text: '#1d4ed8', dot: '#3b82f6', background: '#eff6ff', border: '#bfdbfe' },
    dark: { text: '#93c5fd', dot: '#60a5fa', background: 'rgba(59, 130, 246, 0.16)', border: 'rgba(147, 197, 253, 0.32)' },
  },
  amber: {
    light: { text: '#92400e', dot: '#f59e0b', background: '#fffbeb', border: '#fcd34d' },
    dark: { text: '#fcd34d', dot: '#fbbf24', background: 'rgba(245, 158, 11, 0.14)', border: 'rgba(252, 211, 77, 0.3)' },
  },
  green: {
    light: { text: '#166534', dot: '#22c55e', background: '#f0fdf4', border: '#bbf7d0' },
    dark: { text: '#86efac', dot: '#4ade80', background: 'rgba(34, 197, 94, 0.14)', border: 'rgba(134, 239, 172, 0.3)' },
  },
  grey: {
    light: { text: '#4b5563', dot: '#9ca3af', background: '#f3f4f6', border: '#d1d5db' },
    dark: { text: '#d1d5db', dot: '#9ca3af', background: 'rgba(156, 163, 175, 0.14)', border: 'rgba(209, 213, 219, 0.28)' },
  },
  red: {
    light: { text: '#b91c1c', dot: '#ef4444', background: '#fef2f2', border: '#fca5a5' },
    dark: { text: '#fca5a5', dot: '#f87171', background: 'rgba(239, 68, 68, 0.14)', border: 'rgba(252, 165, 165, 0.3)' },
  },
  purple: {
    light: { text: '#491e72', dot: '#7c4dae', background: '#f4eefa', border: '#d8c6ec' },
    dark: { text: '#dcc6f5', dot: '#b48ae6', background: 'rgba(180, 138, 230, 0.16)', border: 'rgba(220, 198, 245, 0.3)' },
  },
} satisfies Record<string, Tone>

export const STATUSES: Record<TicketStatus, { label: string; tone: Tone }> = {
  OPEN: { label: 'Open', tone: TONES.blue },
  IN_PROGRESS: { label: 'In Progress', tone: TONES.amber },
  RESOLVED: { label: 'Resolved', tone: TONES.green },
  CLOSED: { label: 'Closed', tone: TONES.grey },
}

export const PRIORITIES: Record<Priority, { label: string; tone: Tone }> = {
  LOW: { label: 'Low', tone: TONES.grey },
  MEDIUM: { label: 'Medium', tone: TONES.amber },
  HIGH: { label: 'High', tone: TONES.red },
}

export const TOTAL_TONE = TONES.purple

export const COMPLAINT_TYPES: Record<ComplaintType, string> = {
  COMPLAINT: 'Complaint',
  PURCHASE_ORDER: 'Purchase Order',
  REQUIREMENT: 'Requirement',
}

export function statusLabel(status: string): string {
  return STATUSES[status as TicketStatus]?.label ?? status
}

export const COMMENT_TYPES: Record<CommentType, { label: string; tone: Tone }> = {
  INTERNAL_NOTE: { label: 'Internal note', tone: TONES.amber },
  CUSTOMER_REPLY: { label: 'Reply to customer', tone: TONES.blue },
}

export const ROLES: Record<Role, { label: string; description: string; tone: Tone }> = {
  ADMIN: { label: 'Admin', description: 'Works on tickets and manages the team.', tone: TONES.purple },
  AGENT: { label: 'Agent', description: 'Works on tickets.', tone: TONES.grey },
}
// A team member who's been switched off
export const INACTIVE_TONE = TONES.red

type ToneKey = keyof ToneColours

/** Maps CSS properties to tone colours, with the dark-mode values applied under the dark scheme */
export type SxItem = SystemStyleObject<Theme> | ((theme: Theme) => SystemStyleObject<Theme>)

export function toneSx(tone: Tone, map: Partial<Record<string, ToneKey>>): SxItem[] {
  const pick = (colours: ToneColours) =>
    Object.fromEntries(Object.entries(map).map(([property, key]) => [property, colours[key as ToneKey]]))
  return [pick(tone.light), (theme: Theme) => theme.applyStyles('dark', pick(tone.dark)) as SystemStyleObject<Theme>]
}
