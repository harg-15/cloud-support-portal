// Only follow in-app paths; "//host" and "/\host" would leave the site
export function safeRedirect(from: unknown): string {
  return typeof from === 'string' && /^\/(?![/\\])/.test(from) ? from : '/dashboard'
}
