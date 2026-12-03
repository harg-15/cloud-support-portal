const FALLBACK_DETAIL = {
  400: 'The request could not be processed. Please check your details and try again.',
  502: 'The server is not responding right now. Please try again in a minute.',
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
  // Proxy error pages (a 502 from nginx, say) are HTML, not problem details
  const body = response.data && typeof response.data === 'object' ? response.data : {}
  const fieldErrors = body.errors && typeof body.errors === 'object' ? body.errors : {}

  return {
    status,
    title: body.title || 'Request failed',
    detail: body.detail || FALLBACK_DETAIL[status] || FALLBACK_DETAIL[status >= 500 ? 500 : 400],
    fieldErrors,
  }
}
