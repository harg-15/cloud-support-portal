import { Fragment, type ReactNode } from 'react'

// The assistant's replies are plain text with a little Markdown: paragraphs, numbered and bulleted
// lists, and **bold**. They're turned into React elements here, never into HTML, so nothing the
// model writes can run as code or load anything.

export type Block = { kind: 'p'; lines: string[] } | { kind: 'ol' | 'ul'; items: string[]; start: number }

const NUMBERED = /^\s*(\d{1,2})[.)]\s+(.*)$/
const BULLET = /^\s*[-*•]\s+(.*)$/

export function toBlocks(text: string): Block[] {
  const blocks: Block[] = []
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const last = blocks.at(-1)
    const numbered = line.match(NUMBERED)
    const bullet = line.match(BULLET)
    if (numbered) {
      if (last?.kind === 'ol') last.items.push(numbered[2])
      else blocks.push({ kind: 'ol', items: [numbered[2]], start: Number(numbered[1]) })
    } else if (bullet) {
      if (last?.kind === 'ul') last.items.push(bullet[1])
      else blocks.push({ kind: 'ul', items: [bullet[1]], start: 1 })
    } else if (line.trim() === '') {
      if (last?.kind === 'p' && last.lines.length > 0) blocks.push({ kind: 'p', lines: [] })
    } else if (last?.kind === 'p') {
      last.lines.push(line.trim())
    } else {
      blocks.push({ kind: 'p', lines: [line.trim()] })
    }
  }
  return blocks.filter((block) => block.kind !== 'p' || block.lines.length > 0)
}

export function inline(text: string): ReactNode[] {
  // **bold** only; a lone ** while a reply is still streaming in stays as typed
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <Fragment key={index}>{part}</Fragment>,
  )
}
