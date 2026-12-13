import type { ApiProblem } from '../types.ts'

const FALLBACK_DETAIL: Record<number, string> = {
  400: 'The request could not be processed. Please check your details and try again.',
  502: 'The server is not responding right now. Please try again in a minute.',
  429: 'Too many attempts in a short time. Please wait a few minutes and try again.',
  500: 'Something went wrong on our side. Please try again in a few minutes.',
}

interface ProblemBody {
  title?: string
  detail?: string
  errors?: Record<string, string>
}

export function parseApiError(error: unknown): ApiProblem {
  const response = (error as { response?: { status: number; data?: unknown } } | null)?.response

  if (!response) {
    return {
      status: 0,
      title: 'Network error',
      detail: 'Cannot reach the server. Check your connection and try again.',
      fieldErrors: {},
    }
  }

  const { status } = response
  // Proxy error pages (a 502 from nginx, say) are HTML, not problem details
  const body: ProblemBody = response.data && typeof response.data === 'object' ? response.data : {}
  const fieldErrors = body.errors && typeof body.errors === 'object' ? body.errors : {}

  return {
    status,
    title: body.title || 'Request failed',
    detail: body.detail || FALLBACK_DETAIL[status] || FALLBACK_DETAIL[status >= 500 ? 500 : 400],
    fieldErrors,
  }
}
