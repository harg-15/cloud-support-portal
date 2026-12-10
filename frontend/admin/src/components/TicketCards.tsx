import { Link as RouterLink } from 'react-router-dom'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import MenuItem from '@mui/material/MenuItem'
import Skeleton from '@mui/material/Skeleton'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AttachFileIcon from '@mui/icons-material/AttachFile'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import type { TicketListItem } from '../types.ts'
import { formatDateTime } from '../utils/format.ts'
import PriorityChip from './PriorityChip.tsx'
import StatusChip from './StatusChip.tsx'

const SORTS = [
  { value: 'createdAt,desc', label: 'Newest first' },
  { value: 'createdAt,asc', label: 'Oldest first' },
  { value: 'ticketNo,desc', label: 'Ticket ID, high to low' },
  { value: 'customerName,asc', label: 'Customer, A to Z' },
  { value: 'subject,asc', label: 'Subject, A to Z' },
]

interface Props {
  tickets?: TicketListItem[]
  loading: boolean
  page: number
  totalPages: number
  sort: string
  filtered: boolean
  onPage: (page: number) => void
  onSort: (sort: string) => void
  onClear: () => void
}

/** The ticket list on phones, where a table would need sideways scrolling */
export default function TicketCards({ tickets, loading, page, totalPages, sort, filtered, onPage, onSort, onClear }: Props) {
  const sortOptions = SORTS.some((option) => option.value === sort)
    ? SORTS
    : [...SORTS, { value: sort, label: 'Custom order' }]

  return (
    <Box>
      <Box sx={{ px: 2, pt: 2 }}>
        <TextField
          select
          size="small"
          label="Sort by"
          value={sort}
          onChange={(event) => onSort(event.target.value)}
        >
          {sortOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      {loading && !tickets ? (
        <Box aria-busy="true" aria-label="Loading tickets" sx={{ p: 2, display: 'grid', gap: 1.5 }}>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} variant="rounded" height={124} />
          ))}
        </Box>
      ) : tickets?.length ? (
        <Box
          component="ul"
          aria-label="Support requests"
          aria-busy={loading || undefined}
          sx={{ listStyle: 'none', m: 0, p: 2, display: 'grid', gap: 1.5 }}
        >
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <ButtonBase
                component={RouterLink}
                to={`/tickets/${ticket.id}`}
                state={{ fromList: true }}
                sx={{
                  width: '100%',
                  display: 'block',
                  textAlign: 'left',
                  p: 2,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2.5,
                  bgcolor: 'background.paper',
                  '&:active': { bgcolor: 'action.hover' },
                  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'primary.main', fontVariantNumeric: 'tabular-nums' }}>
                    {ticket.ticketNo}
                  </Typography>
                  <StatusChip status={ticket.status} />
                </Box>
                <Typography sx={{ mt: 0.75, fontWeight: 600, lineHeight: 1.4 }}>{ticket.subject}</Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {ticket.customerName}
                </Typography>
                <Box sx={{ mt: 1.25, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                  <PriorityChip priority={ticket.priority} />
                  {ticket.attachmentCount > 0 && (
                    <Box
                      component="span"
                      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: 'text.secondary', fontSize: '0.8125rem' }}
                    >
                      <AttachFileIcon sx={{ fontSize: 15, transform: 'rotate(45deg)' }} aria-hidden />
                      {ticket.attachmentCount} {ticket.attachmentCount === 1 ? 'file' : 'files'}
                    </Box>
                  )}
                  <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto', fontSize: '0.8125rem' }}>
                    {formatDateTime(ticket.createdAt)}
                  </Typography>
                </Box>
              </ButtonBase>
            </li>
          ))}
        </Box>
      ) : (
        <Box sx={{ px: 3, py: 6, textAlign: 'center' }}>
          <Typography sx={{ fontWeight: 600 }}>
            {filtered ? 'No tickets match your filters' : 'No support requests yet'}
          </Typography>
          {filtered && (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Try a different search, or clear the filters to see every ticket.
              </Typography>
              <Button onClick={onClear} sx={{ mt: 1.5 }}>
                Clear filters
              </Button>
            </>
          )}
        </Box>
      )}

      {totalPages > 1 && (
        <Box
          component="nav"
          aria-label="Pages"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            px: 2,
            py: 1.5,
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          <Button startIcon={<ChevronLeftIcon />} disabled={page === 0} onClick={() => onPage(page - 1)}>
            Previous
          </Button>
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            Page {page + 1} of {totalPages}
          </Typography>
          <Button endIcon={<ChevronRightIcon />} disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)}>
            Next
          </Button>
        </Box>
      )}
    </Box>
  )
}
