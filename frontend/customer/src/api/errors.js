const FALLBACK_DETAIL = {
  400: 'The request could not be processed. Please check your details and try again.',
  413: 'The attachments are too large. The combined limit is 10 MB.',
  500: 'Something went wrong on our side. Please try again in a few minutes.',
}

export function parseApiError(error) {
  const response = error?.response

  if (!response) {
    return {
      status: 0,
      title: 'Network error',
      detail: 'Cannot reach the server. Check your connection and try again.',
      fieldErrors: {},
    }
  }

  const { status } = response
  // Nginx answers 413 with an HTML page, so the body isn't always problem details
  const body = response.data && typeof response.data === 'object' ? response.data : {}
  const fieldErrors = body.errors && typeof body.errors === 'object' ? body.errors : {}

  return {
    status,
    title: body.title || 'Request failed',
    detail: body.detail || FALLBACK_DETAIL[status] || FALLBACK_DETAIL[status >= 500 ? 500 : 400],
    fieldErrors,
  }
}
