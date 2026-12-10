import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import type { CommentType, TicketStatus } from '../types.ts'
import { createSeedData, type MockData, type MockTicket } from './mock-data.ts'
import { drawScreenshot } from './mock-images.ts'

// In-memory stand-in for the admin API, plugged into Axios as an adapter so
// interceptors, auth headers and error handling run exactly as with the real
// backend. Data resets on page reload.

const DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 300
const SESSION_SECONDS = Number(import.meta.env.VITE_MOCK_SESSION_SECONDS) || 3600

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH']
const SORTABLE = ['createdAt', 'updatedAt', 'ticketNo', 'customerName', 'email', 'subject']

const TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ['IN_PROGRESS', 'CLOSED'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: [],
}

/** A request body: whatever JSON the client sent */
type Body = Record<string, unknown>

let db: MockData | null = null

function data() {
  db ??= createSeedData()
  return db
}

export function resetMockData() {
  db = null
}

class Problem {
  status: number
  title: string
  detail: string
  errors?: Record<string, string>

  constructor(status: number, title: string, detail: string) {
    this.status = status
    this.title = title
    this.detail = detail
  }
}

// A handler returns this when the real API answers 201 Created
class Created {
  body: unknown

  constructor(body: unknown) {
    this.body = body
  }
}

const notFound = (detail: string) => new Problem(404, 'Not Found', detail)
const badRequest = (detail: string) => new Problem(400, 'Bad Request', detail)

function toListItem(ticket: MockTicket) {
  return {
    id: ticket.id,
    ticketNo: ticket.ticketNo,
    customerName: ticket.customerName,
    email: ticket.email,
    subject: ticket.subject,
    priority: ticket.priority,
    complaintType: ticket.complaintType,
    status: ticket.status,
    attachmentCount: ticket.attachments.length,
    createdAt: ticket.createdAt,
  }
}

function toDetail(ticket: MockTicket) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const attachments = ticket.attachments.map(({ image, ...attachment }) => attachment)
  return { ...ticket, attachments, allowedNextStatuses: TRANSITIONS[ticket.status] }
}

function findTicket(id: string) {
  const ticket = data().tickets.find((t) => String(t.id) === id)
  if (!ticket) throw notFound(`Ticket ${id} was not found.`)
  return ticket
}

function readToken(config: InternalAxiosRequestConfig) {
  const value = config.headers?.get?.('Authorization') ?? config.headers?.Authorization
  const match = /^Bearer mock\.(\d+)$/.exec(String(value ?? ''))
  return match ? Number(match[1]) : null
}

function login(body: Body) {
  const { admin } = data()
  if (String(body.email ?? '').trim().toLowerCase() !== admin.email || body?.password !== admin.password) {
    throw new Problem(401, 'Unauthorized', 'Invalid email or password')
  }
  const expiresAt = Date.now() + SESSION_SECONDS * 1000
  return {
    accessToken: `mock.${expiresAt}`,
    tokenType: 'Bearer',
    expiresIn: SESSION_SECONDS,
    admin: { id: admin.id, name: admin.name, email: admin.email },
  }
}

function summary() {
  const { tickets } = data()
  const count = (status: TicketStatus) => tickets.filter((t) => t.status === status).length
  return {
    total: tickets.length,
    open: count('OPEN'),
    inProgress: count('IN_PROGRESS'),
    resolved: count('RESOLVED'),
    closed: count('CLOSED'),
  }
}

function integer(value: unknown, fallback: number, name: string) {
  if (value === undefined || value === null || value === '') return fallback
  const number = Number(value)
  if (!Number.isInteger(number) || number < 0) throw badRequest(`'${name}' must be a whole number.`)
  return number
}

function list(params: Record<string, string | number | undefined> = {}) {
  const page = integer(params.page, 0, 'page')
  const size = Math.min(Math.max(integer(params.size, 20, 'size'), 1), 100)
  const search = String(params.search ?? '').trim().toLowerCase()
  const status = params.status as TicketStatus | undefined
  const priority = params.priority as string | undefined

  if (status && !STATUSES.includes(status)) {
    throw badRequest(`Invalid value for 'status'. Allowed values: ${STATUSES.join(', ')}`)
  }
  if (priority && !PRIORITIES.includes(priority)) {
    throw badRequest(`Invalid value for 'priority'. Allowed values: ${PRIORITIES.join(', ')}`)
  }

  const [field, direction = 'asc'] = String(params.sort ?? 'createdAt,desc').split(',')
  if (!SORTABLE.includes(field) || !['asc', 'desc'].includes(direction.toLowerCase())) {
    throw badRequest(`Cannot sort by '${params.sort}'.`)
  }

  const matches = data().tickets.filter(
    (t) =>
      (!status || t.status === status) &&
      (!priority || t.priority === priority) &&
      (!search ||
        t.ticketNo.toLowerCase().includes(search) ||
        t.customerName.toLowerCase().includes(search) ||
        t.email.toLowerCase().includes(search)),
  )

  const sign = direction.toLowerCase() === 'desc' ? -1 : 1
  const key = field as keyof MockTicket
  matches.sort((a, b) => sign * String(a[key]).localeCompare(String(b[key])) || b.id - a.id)

  return {
    content: matches.slice(page * size, (page + 1) * size).map(toListItem),
    page: {
      size,
      number: page,
      totalElements: matches.length,
      totalPages: Math.ceil(matches.length / size),
    },
  }
}

function changeStatus(id: string, body: Body) {
  const ticket = findTicket(id)
  const next = body?.status as TicketStatus
  if (!STATUSES.includes(next)) {
    throw badRequest(`Invalid value for 'status'. Allowed values: ${STATUSES.join(', ')}`)
  }
  if (!TRANSITIONS[ticket.status].includes(next)) {
    throw new Problem(409, 'Conflict', `Cannot change status from ${ticket.status} to ${next}.`)
  }
  ticket.status = next
  ticket.updatedAt = new Date().toISOString()
  return toDetail(ticket)
}

const EDITABLE = ['priority', 'complaintType', 'subject', 'contactNo', 'serverNameOrIp'] as const

// Same rules as the backend's PUT /admin/tickets/{id}: only the editable fields change
function updateTicket(id: string, body: Body = {}) {
  const ticket = findTicket(id)
  if (ticket.status === 'CLOSED') {
    throw new Problem(409, 'Ticket is closed', `Ticket ${ticket.ticketNo} is closed and can't be edited`)
  }
  const errors: Record<string, string> = {}
  for (const field of EDITABLE) {
    if (!String(body[field] ?? '').trim()) errors[field] = 'must not be blank'
  }
  if (!errors.contactNo && !/^[+0-9 ]{10,20}$/.test(String(body.contactNo))) {
    errors.contactNo = 'must be 10-20 characters: digits, spaces or +'
  }
  if (Object.keys(errors).length) {
    const problem = badRequest('One or more fields are invalid.')
    problem.errors = errors
    throw problem
  }
  Object.assign(ticket, Object.fromEntries(EDITABLE.map((field) => [field, String(body[field]).trim()])))
  ticket.updatedAt = new Date().toISOString()
  return toDetail(ticket)
}

function deleteTicket(id: string) {
  const ticket = findTicket(id)
  data().tickets = data().tickets.filter((t) => t !== ticket)
  return null
}

const COMMENT_TYPES: CommentType[] = ['INTERNAL_NOTE', 'CUSTOMER_REPLY']
const COMMENT_MAX = 5000

function comments(id: string) {
  const ticket = findTicket(id)
  return data()
    .comments.filter((c) => c.ticketId === ticket.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    .map(({ ticketId, ...comment }) => comment)
}

// Same rules as the backend: the body is checked first (400), then the ticket (404),
// then its status (409). The author is whoever is logged in, never a field of the body.
function addComment(id: string, body: Body = {}) {
  const errors: Record<string, string> = {}
  if (!body.type) errors.type = 'must not be null'
  const text = String(body.body ?? '')
  if (!text.trim()) errors.body = 'must not be blank'
  else if (text.length > COMMENT_MAX) errors.body = `size must be between 0 and ${COMMENT_MAX}`
  if (Object.keys(errors).length) {
    const problem = badRequest('One or more fields are invalid.')
    problem.errors = errors
    throw problem
  }
  const type = body.type as CommentType
  if (!COMMENT_TYPES.includes(type)) {
    throw badRequest(`Invalid value for 'type'. Allowed values: ${COMMENT_TYPES.join(', ')}`)
  }

  const ticket = findTicket(id)
  if (ticket.status === 'CLOSED') {
    throw new Problem(409, 'Ticket is closed', `Ticket ${ticket.ticketNo} is closed; notes and replies can't be added`)
  }
  const store = data()
  const comment = {
    id: Math.max(0, ...store.comments.map((c) => c.id)) + 1,
    ticketId: ticket.id,
    type,
    body: text.trim(),
    authorName: store.admin.name,
    createdAt: new Date().toISOString(),
  }
  store.comments.push(comment)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { ticketId, ...response } = comment
  return new Created(response)
}

function attachment(ticketId: string, attachmentId: string) {
  const ticket = findTicket(ticketId)
  const file = ticket.attachments.find((a) => String(a.id) === attachmentId)
  if (!file) throw notFound(`Attachment ${attachmentId} was not found.`)
  const { width, height, accent, seed } = file.image
  return new Blob(drawScreenshot(width, height, accent, seed) as BlobPart[], { type: file.contentType })
}

function route(method: string, path: string, config: InternalAxiosRequestConfig, body: Body): unknown {
  if (method === 'post' && path === '/auth/login') return login(body)

  if (path.startsWith('/admin/')) {
    const expiresAt = readToken(config)
    if (!expiresAt || expiresAt < Date.now()) {
      throw new Problem(401, 'Unauthorized', 'Your session has expired. Please log in again.')
    }
  }

  let match: RegExpExecArray | null
  if (method === 'get' && path === '/admin/dashboard/summary') return summary()
  if (method === 'get' && path === '/admin/tickets') return list(config.params)
  if (method === 'get' && (match = /^\/admin\/tickets\/(\d+)$/.exec(path))) {
    return toDetail(findTicket(match[1]))
  }
  if (method === 'put' && (match = /^\/admin\/tickets\/(\d+)$/.exec(path))) {
    return updateTicket(match[1], body)
  }
  if (method === 'delete' && (match = /^\/admin\/tickets\/(\d+)$/.exec(path))) {
    return deleteTicket(match[1])
  }
  if (method === 'patch' && (match = /^\/admin\/tickets\/(\d+)\/status$/.exec(path))) {
    return changeStatus(match[1], body)
  }
  if (method === 'get' && (match = /^\/admin\/tickets\/(\d+)\/comments$/.exec(path))) {
    return comments(match[1])
  }
  if (method === 'post' && (match = /^\/admin\/tickets\/(\d+)\/comments$/.exec(path))) {
    return addComment(match[1], body)
  }
  if (method === 'get' && (match = /^\/admin\/tickets\/(\d+)\/attachments\/(\d+)$/.exec(path))) {
    return attachment(match[1], match[2])
  }
  throw notFound(`No mock handler for ${method.toUpperCase()} ${path}.`)
}

function parseBody(raw: unknown): Body {
  if (typeof raw !== 'string' || raw === '') return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export default async function mockAdapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  if (DELAY_MS) await new Promise((resolve) => setTimeout(resolve, DELAY_MS))

  const method = (config.method ?? 'get').toLowerCase()
  const path = (config.url ?? '').split('?')[0]
  const response = { config, request: {}, headers: {} }

  try {
    const result = route(method, path, config, parseBody(config.data))
    if (result === null) return { ...response, status: 204, statusText: 'No Content', data: '' }
    const created = result instanceof Created
    const body = created ? result.body : result
    const isBlob = body instanceof Blob
    return {
      ...response,
      status: created ? 201 : 200,
      statusText: created ? 'Created' : 'OK',
      headers: { 'content-type': isBlob ? body.type : 'application/json' },
      data: body,
    }
  } catch (error) {
    if (!(error instanceof Problem)) throw error
    const failed = {
      ...response,
      status: error.status,
      statusText: error.title,
      headers: { 'content-type': 'application/problem+json' },
      data: {
        type: 'about:blank',
        title: error.title,
        status: error.status,
        detail: error.detail,
        instance: `/api${path}`,
        ...(error.errors ? { errors: error.errors } : {}),
      },
    }
    throw new AxiosError(
      `Request failed with status code ${error.status}`,
      error.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      config,
      failed.request,
      failed,
    )
  }
}
