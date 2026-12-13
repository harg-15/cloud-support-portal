import { useCallback, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'
import { getHistory } from '../api/tickets.ts'
import useRequest from '../hooks/useRequest.ts'
import { formatDateTime } from '../utils/format.ts'
import { describe } from '../utils/history.ts'
import SectionCard from './SectionCard.tsx'

// Long histories show the latest few; the rest is one click away
const SHOWN = 6

interface Props {
  ticketId: number
  /** Changes whenever the ticket does, so the history reloads */
  version: string
}

export default function TicketHistory({ ticketId, version }: Props) {
  // version is only here to reload after a change
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => getHistory(ticketId), [ticketId, version])
  const { data, error, retry } = useRequest(load)
  const [showAll, setShowAll] = useState(false)

  // Newest first: what changed last is what people look for
  const events = data ? [...data].reverse() : []
  const shown = showAll ? events : events.slice(0, SHOWN)

  return (
    <SectionCard title="History">
      {error && !data && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={retry}>
              Retry
            </Button>
          }
        >
          Couldn't load the history. {error.detail}
        </Alert>
      )}
      {!data && !error && (
        <Box sx={{ display: 'grid', gap: 1.5 }} aria-label="Loading history">
          <Skeleton variant="text" />
          <Skeleton variant="text" />
        </Box>
      )}
      {data && (
        <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.75 }}>
          {shown.map((event) => (
            <Box component="li" key={event.id} sx={{ display: 'grid', gridTemplateColumns: '8px minmax(0, 1fr)', columnGap: 1.25 }}>
              <Box aria-hidden sx={{ width: 8, height: 8, mt: '7px', borderRadius: '50%', bgcolor: event.actorName ? 'primary.main' : 'text.disabled' }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  <Box component="span" sx={{ fontWeight: 600 }}>
                    {event.actorName ?? 'Customer'}
                  </Box>{' '}
                  {describe(event)}
                </Typography>
                <Typography variant="body2" color="text.secondary" component="time" dateTime={event.createdAt} sx={{ fontSize: '0.8125rem' }}>
                  {formatDateTime(event.createdAt)}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>
      )}
      {data && events.length > SHOWN && (
        <Button size="small" onClick={() => setShowAll((all) => !all)} sx={{ mt: 1.5, ml: -1 }}>
          {showAll ? 'Show fewer' : `Show all ${events.length}`}
        </Button>
      )}
    </SectionCard>
  )
}
