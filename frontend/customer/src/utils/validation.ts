import type { ComplaintType, FieldErrors, FieldName, Option, Priority, RequestForm } from '../types.ts'

export const MAX_FILES = 5
export const MAX_TOTAL_BYTES = 10 * 1024 * 1024
export const ALLOWED_FILE_TYPES = ['image/png', 'image/jpeg']

export const MAX_CC = 5
export const MAX_CC_LENGTH = 500
export const MESSAGE_MAX = 5000

// Same pattern the backend uses for CC addresses
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[+0-9 ]{10,20}$/

export const PRIORITIES: Option<Priority>[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
]

export const COMPLAINT_TYPES: Option<ComplaintType>[] = [
  { value: 'COMPLAINT', label: 'Complaint' },
  { value: 'PURCHASE_ORDER', label: 'Purchase Order' },
  { value: 'REQUIREMENT', label: 'Requirement' },
]

type Rule = (value: unknown) => string

export function isValidEmail(value: unknown): boolean {
  return EMAIL_PATTERN.test(String(value).trim())
}

function requiredText(label: string, max: number, min = 0): Rule {
  return (value) => {
    const text = String(value ?? '').trim()
    if (!text) return `${label} is required`
    if (text.length < min) return `${label} must be at least ${min} characters`
    if (text.length > max) return `${label} must be ${max} characters or fewer`
    return ''
  }
}

function oneOf(options: Option<string>[], message: string): Rule {
  return (value) => (options.some((o) => o.value === value) ? '' : message)
}

const rules: Partial<Record<FieldName, Rule>> = {
  customerName: requiredText('Name', 100, 2),
  email(value) {
    const text = String(value ?? '').trim()
    if (!text) return 'Email is required'
    if (text.length > 255) return 'Email must be 255 characters or fewer'
    if (!isValidEmail(text)) return 'Enter a valid email address, like name@company.com'
    return ''
  },
  ccEmails(value) {
    const list = Array.isArray(value) ? (value as string[]) : []
    if (list.length > MAX_CC) return `You can add up to ${MAX_CC} CC addresses`
    const invalid = list.find((address) => !isValidEmail(address))
    if (invalid) return `${invalid} is not a valid email address`
    if (list.join(',').length > MAX_CC_LENGTH) {
      return `CC addresses must be ${MAX_CC_LENGTH} characters or fewer in total`
    }
    return ''
  },
  contactNo(value) {
    const text = String(value ?? '').trim()
    if (!text) return 'Contact number is required'
    if (!PHONE_PATTERN.test(text)) {
      return 'Use 10–20 characters: digits, spaces and an optional +'
    }
    return ''
  },
  priority: oneOf(PRIORITIES, 'Select a priority'),
  complaintType: oneOf(COMPLAINT_TYPES, 'Select a request type'),
  organizationName: requiredText('Organization', 150),
  cloudUsername: requiredText('Cloud username', 100),
  serverNameOrIp: requiredText('Server name or IP address', 100),
  subject: requiredText('Subject', 200),
  message: requiredText('Message', MESSAGE_MAX),
}

export function validateField(name: FieldName, value: unknown): string {
  const rule = rules[name]
  return rule ? rule(value) : ''
}

export function validateForm(values: Partial<RequestForm>): FieldErrors {
  const errors: FieldErrors = {}
  for (const name of Object.keys(rules) as FieldName[]) {
    const message = validateField(name, values[name])
    if (message) errors[name] = message
  }
  return errors
}

export function validateCcAddress(address: string, current: string[]): string {
  const text = address.trim()
  if (!isValidEmail(text)) return `${text} is not a valid email address`
  if (current.some((existing) => existing.toLowerCase() === text.toLowerCase())) {
    return `${text} is already added`
  }
  if (current.length >= MAX_CC) return `You can add up to ${MAX_CC} CC addresses`
  if ([...current, text].join(',').length > MAX_CC_LENGTH) {
    return `CC addresses must be ${MAX_CC_LENGTH} characters or fewer in total`
  }
  return ''
}

type FileLike = Pick<File, 'name' | 'type' | 'size'>

export function checkNewFiles<T extends FileLike>(current: FileLike[], incoming: T[]) {
  const accepted: T[] = []
  const errors: string[] = []
  let count = current.length
  let total = current.reduce((sum, file) => sum + file.size, 0)

  for (const file of incoming) {
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      errors.push(`${file.name} is not a PNG or JPG image.`)
    } else if (count >= MAX_FILES) {
      errors.push(`You can attach up to ${MAX_FILES} images.`)
      break
    } else if (total + file.size > MAX_TOTAL_BYTES) {
      errors.push(`${file.name} would take the attachments over the 10 MB limit.`)
    } else {
      accepted.push(file)
      count += 1
      total += file.size
    }
  }

  return { accepted, errors }
}
