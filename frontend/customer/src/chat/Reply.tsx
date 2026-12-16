import { Fragment } from 'react'
import Box from '@mui/material/Box'
import { inline, toBlocks } from './markdown.tsx'

export default function Reply({ text }: { text: string }) {
  return (
    <Box sx={{ '& > :first-of-type': { mt: 0 }, '& > :last-child': { mb: 0 }, overflowWrap: 'anywhere' }}>
      {toBlocks(text).map((block, index) => {
        if (block.kind === 'p') {
          return (
            <Box component="p" key={index} sx={{ my: 1 }}>
              {block.lines.map((line, i) => (
                <Fragment key={i}>
                  {i > 0 && <br />}
                  {inline(line)}
                </Fragment>
              ))}
            </Box>
          )
        }
        return (
          <Box
            component={block.kind}
            key={index}
            start={block.kind === 'ol' && block.start !== 1 ? block.start : undefined}
            sx={{ my: 1, pl: 2.75, '& li': { pl: 0.5, mb: 0.5 }, '& li::marker': { fontWeight: 600 } }}
          >
            {block.items.map((item, i) => <li key={i}>{inline(item)}</li>)}
          </Box>
        )
      })}
    </Box>
  )
}
