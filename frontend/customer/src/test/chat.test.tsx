import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseEvent, sendChat, ChatError } from '../api/chat.ts'
import ChatWidget from '../chat/ChatWidget.tsx'
import Reply from '../chat/Reply.tsx'
import { onDraft, sendDraftToForm } from '../chat/draft.ts'
import { toBlocks } from '../chat/markdown.tsx'

function streamOf(text: string) {
  return new Response(text, { headers: { 'Content-Type': 'text/event-stream' } })
}

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe('reply formatting', () => {
  it('turns numbered lines into a list and keeps paragraphs', () => {
    expect(toBlocks('Try this:\n1. Restart\n2. Sign in again\n\nDid it work?')).toEqual([
      { kind: 'p', lines: ['Try this:'] },
      { kind: 'ol', items: ['Restart', 'Sign in again'], start: 1 },
      { kind: 'p', lines: ['Did it work?'] },
    ])
  })

  it('never renders HTML from the model', () => {
    const { container } = render(<Reply text={'<img src=x onerror=alert(1)> **bold** <script>x</script>'} />)
    expect(container.querySelector('img, script')).toBeNull()
    expect(container.querySelector('strong')?.textContent).toBe('bold')
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>')
  })
})

describe('streaming', () => {
  it('reads events split across chunks', () => {
    expect(parseEvent('event:text\ndata: {"text":"Hi"}')).toEqual({ name: 'text', data: { text: 'Hi' } })
    expect(parseEvent('event:text\ndata: not json')).toBeNull()
  })

  it('delivers text, the action and finishes on done', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streamOf(
      'event:notice\ndata: {"hidden":"email"}\n\nevent:text\ndata: {"text":"Hel"}\n\nevent:text\ndata: {"text":"lo"}\n\n'
      + 'event:action\ndata: {"type":"status_check"}\n\nevent:done\ndata: {}\n\n',
    )))
    const pieces: string[] = []
    const onAction = vi.fn()
    const onNotice = vi.fn()
    await sendChat([{ role: 'USER', text: 'hi' }], { onText: (p) => pieces.push(p), onAction, onNotice })
    expect(pieces.join('')).toBe('Hello')
    expect(onAction).toHaveBeenCalledWith({ type: 'status_check' })
    expect(onNotice).toHaveBeenCalledWith(['email'])
  })

  it('turns an error event or a cut-off stream into a ChatError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streamOf('event:error\ndata: {"message":"Not now"}\n\n')))
    await expect(sendChat([{ role: 'USER', text: 'hi' }], { onText: vi.fn(), onAction: vi.fn() }))
      .rejects.toThrow(new ChatError('Not now', true))

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streamOf('event:text\ndata: {"text":"Hal"}\n\n')))
    await expect(sendChat([{ role: 'USER', text: 'hi' }], { onText: vi.fn(), onAction: vi.fn() }))
      .rejects.toBeInstanceOf(ChatError)
  })

  it('shows the server’s reason for a refused message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ detail: 'Please wait 5 minutes and try again.' }), { status: 429 },
    )))
    await expect(sendChat([{ role: 'USER', text: 'hi' }], { onText: vi.fn(), onAction: vi.fn() }))
      .rejects.toThrow('Please wait 5 minutes and try again.')
  })
})

describe('chat panel', () => {
  it('stays hidden when the assistant is off', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ enabled: false })))
    vi.stubGlobal('fetch', fetch)
    render(<ChatWidget />)
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Ask the AI assistant' })).toBeNull()
  })

  it('opens, sends a suggestion and shows the streamed reply', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ enabled: true })))
      .mockResolvedValueOnce(streamOf('event:text\ndata: {"text":"1. Check the cable"}\n\nevent:done\ndata: {}\n\n'))
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<ChatWidget />)

    await user.click(await screen.findByRole('button', { name: 'Ask the AI assistant' }))
    expect(screen.getByRole('dialog', { name: 'CompWeb Assistant' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Our website is down' }))

    expect(await screen.findByText('Check the cable')).toBeInTheDocument()
    const body = JSON.parse(fetch.mock.calls[1][1].body as string)
    expect(body.messages).toEqual([{ role: 'USER', text: 'Our website is down' }])

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ask the AI assistant' })).toHaveFocus())
  })
})

describe('handing a draft to the form', () => {
  it('passes the draft once and then forgets it', () => {
    const received = vi.fn()
    const stop = onDraft(received)
    sendDraftToForm({ subject: 'Printer', description: 'Not printing', complaintType: 'COMPLAINT', priority: 'LOW' })
    expect(received).toHaveBeenCalledWith(expect.objectContaining({ subject: 'Printer' }))
    expect(sessionStorage.getItem('compweb.chat.draft')).toBeNull()
    stop()
  })
})
