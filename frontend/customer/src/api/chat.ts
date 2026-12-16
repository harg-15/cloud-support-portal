import type { ComplaintType, Priority } from '../types.ts'

export type ChatRole = 'USER' | 'ASSISTANT'

export interface ChatTurn {
  role: ChatRole
  text: string
}

export type ChatAction =
  | { type: 'status_check' }
  | { type: 'request_draft'; subject: string; description: string; complaintType: ComplaintType; priority: Priority }

export interface ChatHandlers {
  /** What the server hid before the message reached the AI, e.g. "email,secret" */
  onNotice?: (hidden: string[]) => void
  onText: (piece: string) => void
  onAction: (action: ChatAction) => void
}

/** A problem the customer should see; `retry` says whether sending again may help. */
export class ChatError extends Error {
  readonly retry: boolean

  constructor(message: string, retry: boolean) {
    super(message)
    this.retry = retry
  }
}

const UNAVAILABLE = "The assistant can't answer right now. You can still send a support request with the form."

export async function getChatEnabled(): Promise<boolean> {
  try {
    const response = await fetch('/api/chat', { headers: { Accept: 'application/json' } })
    if (!response.ok) return false
    const body = (await response.json()) as { enabled?: boolean }
    return body.enabled === true
  } catch {
    return false
  }
}

/**
 * Sends the conversation and reads the reply as it streams in (server-sent events over a POST,
 * which EventSource can't do). Resolves when the reply is complete; throws a ChatError otherwise.
 */
export async function sendChat(messages: ChatTurn[], handlers: ChatHandlers, signal?: AbortSignal): Promise<void> {
  let response: Response
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ messages }),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ChatError("We couldn't reach the server. Check your connection and try again.", true)
  }

  if (!response.ok || !response.body) {
    let detail = ''
    try {
      detail = ((await response.json()) as { detail?: string }).detail ?? ''
    } catch {
      // not JSON: a proxy error page
    }
    const retry = response.status === 429 || response.status >= 500
    throw new ChatError(detail || UNAVAILABLE, retry)
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let finished = false
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value.replace(/\r\n/g, '\n')
    let end: number
    while ((end = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, end)
      buffer = buffer.slice(end + 2)
      finished = handle(parseEvent(block), handlers) || finished
    }
  }
  if (!finished) throw new ChatError(UNAVAILABLE, true)
}

export interface ServerEvent {
  name: string
  data: unknown
}

export function parseEvent(block: string): ServerEvent | null {
  let name = 'message'
  const data: string[] = []
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) name = line.slice(6).trim()
    else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
  }
  if (data.length === 0) return null
  try {
    return { name, data: JSON.parse(data.join('\n')) }
  } catch {
    return null
  }
}

// True once the reply is complete
function handle(event: ServerEvent | null, handlers: ChatHandlers): boolean {
  if (!event) return false
  const data = event.data as Record<string, unknown>
  switch (event.name) {
    case 'notice':
      handlers.onNotice?.(String(data.hidden ?? '').split(',').filter(Boolean))
      return false
    case 'text':
      if (typeof data.text === 'string') handlers.onText(data.text)
      return false
    case 'action':
      if (data.type === 'status_check' || data.type === 'request_draft') handlers.onAction(data as unknown as ChatAction)
      return false
    case 'error':
      throw new ChatError(typeof data.message === 'string' ? data.message : UNAVAILABLE, true)
    case 'done':
      return true
    default:
      return false
  }
}
