import type { Priority, TicketQuery, TicketStatus } from '../types.ts'
import { PRIORITIES, STATUSES } from './labels.ts'

export const PAGE_SIZES = [10, 20, 50, 100]
export const SORTABLE_FIELDS = ['ticketNo', 'customerName', 'email', 'subject', 'createdAt']

const DEFAULTS: TicketQuery = { page: 0, size: 20, search: '', status: '', priority: '', sort: 'createdAt,desc' }

/**
 * List state as it appears in the URL. Pages are 1-based there (?page=2) and
 * 0-based for the API. Unknown or invalid values fall back to the defaults.
 */
export function readTicketQuery(params: URLSearchParams): TicketQuery {
  const page = Number.parseInt(params.get('page') ?? '', 10)
  const size = Number(params.get('size'))
  const status = params.get('status') ?? ''
  const priority = params.get('priority') ?? ''
  const [field, direction] = (params.get('sort') ?? '').split(',')

  return {
    page: page > 0 ? page - 1 : DEFAULTS.page,
    size: PAGE_SIZES.includes(size) ? size : DEFAULTS.size,
    search: (params.get('search') ?? '').trim(),
    status: status in STATUSES ? (status as TicketStatus) : '',
    priority: priority in PRIORITIES ? (priority as Priority) : '',
    sort:
      SORTABLE_FIELDS.includes(field) && ['asc', 'desc'].includes(direction)
        ? `${field},${direction}`
        : DEFAULTS.sort,
  }
}

export function writeTicketQuery(query: Partial<TicketQuery>): string {
  const params = new URLSearchParams()
  for (const key of ['search', 'status', 'priority', 'sort', 'size'] as const) {
    const value = query[key]
    if (value !== undefined && value !== DEFAULTS[key]) params.set(key, String(value))
  }
  if (query.page && query.page > 0) params.set('page', String(query.page + 1))
  // Keep "sort=createdAt,desc" readable instead of "createdAt%2Cdesc"
  return params.toString().replace(/%2C/gi, ',')
}
