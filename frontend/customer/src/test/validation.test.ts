import { describe, expect, it } from 'vitest'
import {
  checkNewFiles,
  MAX_TOTAL_BYTES,
  validateCcAddress,
  validateField,
  validateForm,
} from '../utils/validation.ts'
import type { FieldName, RequestForm } from '../types.ts'

const MB = 1024 * 1024

function file(name: string, type: string, size: number) {
  return { name, type, size }
}

const validTicket: RequestForm = {
  customerName: 'Rahul Sharma',
  email: 'rahul@customer.com',
  ccEmails: [],
  priority: 'HIGH',
  complaintType: 'COMPLAINT',
  contactNo: '+91 9876543210',
  organizationName: 'Acme Infra',
  cloudUsername: 'acme-prod',
  serverNameOrIp: '192.168.4.10',
  subject: 'Server is slow',
  message: 'CPU stays at 100% since this morning.',
}

describe('validateForm', () => {
  it('accepts a complete ticket', () => {
    expect(validateForm(validTicket)).toEqual({})
  })

  it('flags every required field on an empty form', () => {
    const errors = validateForm({ ccEmails: [] })
    expect(Object.keys(errors).sort()).toEqual(
      [
        'customerName',
        'email',
        'priority',
        'complaintType',
        'contactNo',
        'organizationName',
        'cloudUsername',
        'serverNameOrIp',
        'subject',
        'message',
      ].sort(),
    )
  })
})

describe('validateField', () => {
  it.each<[FieldName, string, string]>([
    ['customerName', 'Al', ''],
    ['customerName', 'A', 'Name must be at least 2 characters'],
    ['customerName', '   ', 'Name is required'],
    ['customerName', 'x'.repeat(101), 'Name must be 100 characters or fewer'],
    ['email', 'priya@example.in', ''],
    ['email', 'priya@example', 'Enter a valid email address, like name@company.com'],
    ['email', 'priya example.in', 'Enter a valid email address, like name@company.com'],
    ['email', `${'a'.repeat(250)}@x.com`, 'Email must be 255 characters or fewer'],
    ['contactNo', '+91 9876543210', ''],
    ['contactNo', '9876543210', ''],
    ['contactNo', '98765', 'Use 10–20 characters: digits, spaces and an optional +'],
    ['contactNo', '98765-43210', 'Use 10–20 characters: digits, spaces and an optional +'],
    ['contactNo', '1'.repeat(21), 'Use 10–20 characters: digits, spaces and an optional +'],
    ['priority', 'MEDIUM', ''],
    ['priority', 'URGENT', 'Select a priority'],
    ['complaintType', 'PURCHASE_ORDER', ''],
    ['complaintType', '', 'Select a request type'],
    ['organizationName', 'x'.repeat(150), ''],
    ['organizationName', 'x'.repeat(151), 'Organization must be 150 characters or fewer'],
    ['cloudUsername', 'x'.repeat(101), 'Cloud username must be 100 characters or fewer'],
    ['serverNameOrIp', 'srv-cx-01', ''],
    ['serverNameOrIp', '', 'Server name or IP address is required'],
    ['subject', 'x'.repeat(201), 'Subject must be 200 characters or fewer'],
    ['message', 'x'.repeat(5000), ''],
    ['message', 'x'.repeat(5001), 'Message must be 5000 characters or fewer'],
  ])('%s = %j', (name, value, expected) => {
    expect(validateField(name, value)).toBe(expected)
  })
})

describe('CC addresses', () => {
  it('accepts up to five valid addresses', () => {
    const list = ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com']
    expect(validateField('ccEmails', list)).toBe('')
    expect(validateField('ccEmails', [])).toBe('')
  })

  it('rejects more than five addresses', () => {
    const list = ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com', 'f@x.com']
    expect(validateField('ccEmails', list)).toBe('You can add up to 5 CC addresses')
  })

  it('rejects a list longer than 500 characters', () => {
    const long = (prefix: string) => `${prefix}${'x'.repeat(120)}@example.com`
    const list = ['a', 'b', 'c', 'd'].map(long)
    expect(validateField('ccEmails', list)).toBe(
      'CC addresses must be 500 characters or fewer in total',
    )
  })

  it('checks a single address before it is added', () => {
    expect(validateCcAddress('ops@acme.in', [])).toBe('')
    expect(validateCcAddress('not-an-email', [])).toBe('not-an-email is not a valid email address')
    expect(validateCcAddress('OPS@acme.in', ['ops@acme.in'])).toBe('OPS@acme.in is already added')
    expect(
      validateCcAddress('f@x.com', ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com']),
    ).toBe('You can add up to 5 CC addresses')
  })
})

describe('checkNewFiles', () => {
  it('accepts PNG and JPG images within the limits', () => {
    const incoming = [file('a.png', 'image/png', MB), file('b.jpg', 'image/jpeg', 2 * MB)]
    expect(checkNewFiles([], incoming)).toEqual({ accepted: incoming, errors: [] })
  })

  it('rejects other file types', () => {
    const result = checkNewFiles([], [file('notes.txt', 'text/plain', 100)])
    expect(result.accepted).toEqual([])
    expect(result.errors).toEqual(['notes.txt is not a PNG or JPG image.'])
  })

  it('stops at five files', () => {
    const current = Array.from({ length: 4 }, (_, i) => file(`${i}.png`, 'image/png', 100))
    const result = checkNewFiles(current, [
      file('five.png', 'image/png', 100),
      file('six.png', 'image/png', 100),
    ])
    expect(result.accepted.map((f) => f.name)).toEqual(['five.png'])
    expect(result.errors).toEqual(['You can attach up to 5 images.'])
  })

  it('keeps the total under 10 MB', () => {
    const current = [file('big.png', 'image/png', 8 * MB)]
    const result = checkNewFiles(current, [
      file('too-big.jpg', 'image/jpeg', 3 * MB),
      file('small.png', 'image/png', MB),
    ])
    expect(result.accepted.map((f) => f.name)).toEqual(['small.png'])
    expect(result.errors).toEqual(['too-big.jpg would take the attachments over the 10 MB limit.'])
  })

  it('rejects a single image over the limit', () => {
    const result = checkNewFiles([], [file('huge.png', 'image/png', MAX_TOTAL_BYTES + 1)])
    expect(result.accepted).toEqual([])
  })
})
