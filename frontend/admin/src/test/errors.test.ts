import { describe, expect, it } from 'vitest'
import { parseApiError } from '../api/errors.ts'

describe('parseApiError', () => {
  it('reads problem details', () => {
    const error = {
      response: {
        status: 400,
        data: {
          title: 'Validation failed',
          detail: 'One or more fields are invalid.',
          errors: { email: 'must be a well-formed email address' },
        },
      },
    }
    expect(parseApiError(error)).toEqual({
      status: 400,
      title: 'Validation failed',
      detail: 'One or more fields are invalid.',
      fieldErrors: { email: 'must be a well-formed email address' },
    })
  })

  it('treats a missing response as a network error', () => {
    expect(parseApiError(new Error('Network Error'))).toMatchObject({
      status: 0,
      title: 'Network error',
    })
  })

  it('falls back to a readable message when the body is not JSON', () => {
    const error = { response: { status: 502, data: '<html>502 Bad Gateway</html>' } }
    expect(parseApiError(error)).toMatchObject({
      status: 502,
      detail: 'The server is not responding right now. Please try again in a minute.',
      fieldErrors: {},
    })
  })

  it('explains a rate limit even when a proxy sends no details', () => {
    expect(parseApiError({ response: { status: 429, data: '' } })).toMatchObject({
      status: 429,
      detail: 'Too many attempts in a short time. Please wait a few minutes and try again.',
    })
  })
})
