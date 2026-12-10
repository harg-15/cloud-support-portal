import axios, { type AxiosError } from 'axios'
import type { TicketComment, TicketListItem } from '../types.ts'
import { beforeEach, describe, expect, it } from 'vitest'
import mockAdapter, { resetMockData } from '../api/mock.ts'

const api = axios.create({ baseURL: '/api', adapter: mockAdapter })

async function signIn() {
  const { data } = await api.post('/auth/login', {
    email: 'admin@compwebsol.in',
    password: 'admin123',
  })
  api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`
  return data
}

function statusOf(promise: Promise<unknown>) {
  return promise.then(
    () => 200,
    (error: AxiosError) => error.response?.status,
  )
}

describe('mock admin API', () => {
  beforeEach(async () => {
    resetMockData()
    delete api.defaults.headers.common.Authorization
    await signIn()
  })

  it('logs in with the demo account only', async () => {
    const session = await signIn()
    expect(session).toMatchObject({ tokenType: 'Bearer', expiresIn: 3600 })
    expect(session.admin.email).toBe('admin@compwebsol.in')

    const error = await api
      .post('/auth/login', { email: 'admin@compwebsol.in', password: 'wrong' })
      .catch((e) => e)
    expect(error.response.status).toBe(401)
    expect(error.response.data.detail).toBe('Invalid email or password')
  })

  it('rejects admin calls without a valid token', async () => {
    delete api.defaults.headers.common.Authorization
    expect(await statusOf(api.get('/admin/dashboard/summary'))).toBe(401)

    api.defaults.headers.common.Authorization = `Bearer mock.${Date.now() - 1000}`
    expect(await statusOf(api.get('/admin/tickets'))).toBe(401)
  })

  it('summarises tickets by status', async () => {
    const { data } = await api.get('/admin/dashboard/summary')
    expect(data.total).toBe(60)
    expect(data.open + data.inProgress + data.resolved + data.closed).toBe(60)
  })

  it('filters by status', async () => {
    const { data } = await api.get('/admin/tickets', { params: { status: 'RESOLVED', size: 100 } })
    expect(data.content.length).toBeGreaterThan(0)
    expect(data.content.every((t: TicketListItem) => t.status === 'RESOLVED')).toBe(true)

    const summary = (await api.get('/admin/dashboard/summary')).data
    expect(data.page.totalElements).toBe(summary.resolved)
  })

  it('searches ticket number, name and email', async () => {
    const first = (await api.get('/admin/tickets', { params: { size: 1 } })).data.content[0]

    const byNumber = (await api.get('/admin/tickets', { params: { search: first.ticketNo } })).data
    expect(byNumber.content.map((t: TicketListItem) => t.id)).toEqual([first.id])

    const surname = first.customerName.split(' ')[1].toUpperCase()
    const byName = (await api.get('/admin/tickets', { params: { search: surname, size: 100 } })).data
    expect(byName.content.every((t: TicketListItem) => `${t.customerName} ${t.email}`.toUpperCase().includes(surname))).toBe(true)

    const none = (await api.get('/admin/tickets', { params: { search: 'nobody-here' } })).data
    expect(none).toMatchObject({ content: [], page: { totalElements: 0, totalPages: 0 } })
  })

  it('pages and sorts, newest first by default', async () => {
    const { data } = await api.get('/admin/tickets', { params: { page: 1, size: 20 } })
    expect(data.page).toEqual({ size: 20, number: 1, totalElements: 60, totalPages: 3 })
    expect(data.content).toHaveLength(20)
    const dates = data.content.map((t: TicketListItem) => t.createdAt)
    expect([...dates].sort().reverse()).toEqual(dates)

    const byName = (await api.get('/admin/tickets', { params: { sort: 'customerName,asc', size: 100 } })).data
    const names = byName.content.map((t: TicketListItem) => t.customerName)
    expect([...names].sort((a, b) => a.localeCompare(b))).toEqual(names)

    expect(await statusOf(api.get('/admin/tickets', { params: { sort: 'password,asc' } }))).toBe(400)
  })

  it('applies allowed status transitions', async () => {
    const open = (await api.get('/admin/tickets', { params: { status: 'OPEN', size: 1 } })).data.content[0]

    const { data } = await api.patch(`/admin/tickets/${open.id}/status`, { status: 'IN_PROGRESS' })
    expect(data.status).toBe('IN_PROGRESS')
    expect(data.allowedNextStatuses).toEqual(['RESOLVED'])
  })

  it('returns 409 for a transition that is not allowed', async () => {
    const open = (await api.get('/admin/tickets', { params: { status: 'OPEN', size: 1 } })).data.content[0]

    const error = await api
      .patch(`/admin/tickets/${open.id}/status`, { status: 'RESOLVED' })
      .catch((e) => e)
    expect(error.response.status).toBe(409)
    expect(error.response.data).toMatchObject({
      title: 'Conflict',
      detail: 'Cannot change status from OPEN to RESOLVED.',
    })

    const after = (await api.get(`/admin/tickets/${open.id}`)).data
    expect(after.status).toBe('OPEN')
  })

  it('adds notes and replies with the same rules as the backend', async () => {
    const { data: page } = await api.get('/admin/tickets', { params: { status: 'OPEN', size: 1 } })
    const id = page.content[0].id
    const url = `/admin/tickets/${id}/comments`

    const { status, data: note } = await api.post(url, {
      type: 'INTERNAL_NOTE',
      body: '  Waiting for logs.  ',
      authorName: 'Someone Else',
    })
    expect(status).toBe(201)
    expect(note).toMatchObject({ type: 'INTERNAL_NOTE', body: 'Waiting for logs.', authorName: 'Support Admin' })
    await api.post(url, { type: 'CUSTOMER_REPLY', body: 'We are on it.' })

    const { data: comments } = await api.get(url)
    expect(comments.map((c: TicketComment) => c.type)).toEqual(['INTERNAL_NOTE', 'CUSTOMER_REPLY'])

    const blank = await api.post(url, { type: 'INTERNAL_NOTE', body: '   ' }).catch((e) => e)
    expect(blank.response.status).toBe(400)
    expect(blank.response.data.errors.body).toBe('must not be blank')
    expect(await statusOf(api.post(url, { type: 'INTERNAL_NOTE', body: 'x'.repeat(5001) }))).toBe(400)
    expect(await statusOf(api.post('/admin/tickets/9999/comments', { type: 'INTERNAL_NOTE', body: 'hi' }))).toBe(404)
    expect(await statusOf(api.get('/admin/tickets/9999/comments'))).toBe(404)
  })

  it('returns 409 when adding to a closed ticket', async () => {
    const { data: page } = await api.get('/admin/tickets', { params: { status: 'CLOSED', size: 1 } })
    const id = page.content[0].id

    const error = await api
      .post(`/admin/tickets/${id}/comments`, { type: 'CUSTOMER_REPLY', body: 'too late' })
      .catch((e) => e)
    expect(error.response.status).toBe(409)
    expect(error.response.data.title).toBe('Ticket is closed')
    expect((await api.get(`/admin/tickets/${id}/comments`)).status).toBe(200)
  })

  it('returns 404 for an unknown ticket', async () => {
    expect(await statusOf(api.get('/admin/tickets/9999'))).toBe(404)
  })

  it('serves attachments as PNG images of the advertised size', async () => {
    const tickets = (await api.get('/admin/tickets', { params: { size: 100 } })).data.content
    const withFiles = tickets.find((t: TicketListItem) => t.attachmentCount > 0)
    const detail = (await api.get(`/admin/tickets/${withFiles.id}`)).data
    const [file] = detail.attachments

    const { data: blob } = await api.get(
      `/admin/tickets/${withFiles.id}/attachments/${file.id}`,
      { responseType: 'blob' },
    )
    expect(blob.type).toBe('image/png')
    expect(blob.size).toBe(file.sizeBytes)
    const signature = new Uint8Array(await blob.arrayBuffer()).slice(0, 4)
    expect([...signature]).toEqual([0x89, 0x50, 0x4e, 0x47])
  })
})
