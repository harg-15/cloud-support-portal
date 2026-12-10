import { useCallback } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import type { SvgIconComponent } from '@mui/icons-material'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import PendingOutlinedIcon from '@mui/icons-material/PendingOutlined'
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import { getDashboardSummary, listTickets } from '../api/tickets.ts'
import PageHeader from '../components/PageHeader.tsx'
import StatusChip from '../components/StatusChip.tsx'
import useCountUp from '../hooks/useCountUp.ts'
import useRequest, { AUTO_REFRESH_MS } from '../hooks/useRequest.ts'
import { fonts } from '../theme.ts'
import type { DashboardSummary, TicketListItem, TicketStatus } from '../types.ts'
import { formatDateTime } from '../utils/format.ts'
import { STATUSES, toneSx } from '../utils/labels.ts'

interface Card {
  key: keyof DashboardSummary
  label: string
  status: TicketStatus | null
  icon: SvgIconComponent
}

const CARDS: Card[] = [
  { key: 'total', label: 'Total', status: null, icon: ConfirmationNumberOutlinedIcon },
  { key: 'open', label: 'Open', status: 'OPEN', icon: RadioButtonUncheckedIcon },
  { key: 'inProgress', label: 'In Progress', status: 'IN_PROGRESS', icon: PendingOutlinedIcon },
  { key: 'resolved', label: 'Resolved', status: 'RESOLVED', icon: TaskAltIcon },
  { key: 'closed', label: 'Closed', status: 'CLOSED', icon: LockOutlinedIcon },
]

const STATUS_CARDS = CARDS.filter((card): card is Card & { status: TicketStatus } => card.status !== null)

const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.55); }
  70% { box-shadow: 0 0 0 7px rgba(34, 197, 94, 0); }
  100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
`

function LiveIndicator() {
  return (
    <Box
      component="span"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, color: 'text.secondary', fontSize: '0.875rem' }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          bgcolor: '#22c55e',
          animation: `${pulse} 2s ease-out infinite`,
        }}
      />
      Updates every {AUTO_REFRESH_MS / 1000} seconds
    </Box>
  )
}

function StatCard({ card, value, total, loading }: { card: Card; value: number; total: number; loading: boolean }) {
  const Icon = card.icon
  const share = card.status && total ? Math.round((value / total) * 100) : null
  const isTotal = card.status === null
  const tone = card.status ? STATUSES[card.status].tone : null
  const shown = useCountUp(value)

  return (
    <ButtonBase
      component={RouterLink}
      to={card.status ? `/tickets?status=${card.status}` : '/tickets'}
      sx={{
        display: 'block',
        textAlign: 'left',
        p: 2.5,
        borderRadius: 3,
        border: 1,
        transition: 'border-color 150ms ease-out, transform 150ms ease-out',
        '&:hover': { transform: 'translateY(-1px)' },
        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
        ...(isTotal
          ? { bgcolor: '#491e72', color: 'band.text', borderColor: 'transparent' }
          : { bgcolor: 'background.paper', borderColor: 'divider', '&:hover': { borderColor: 'text.secondary', transform: 'translateY(-1px)' } }),
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, color: isTotal ? 'band.muted' : 'text.secondary' }}>
          {card.label}
        </Typography>
        <Box
          sx={[
            { width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center' },
            ...(tone ? toneSx(tone, { bgcolor: 'background', color: 'text' }) : [{ bgcolor: 'rgba(255, 255, 255, 0.14)' }]),
          ]}
        >
          <Icon sx={{ fontSize: 18 }} aria-hidden />
        </Box>
      </Box>
      <Typography
        component="p"
        sx={{ fontFamily: fonts.display, fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.15, mt: 1.5, fontVariantNumeric: 'tabular-nums' }}
      >
        {loading ? <Skeleton width={56} sx={isTotal ? { bgcolor: 'rgba(255, 255, 255, 0.16)' } : undefined} /> : shown}
      </Typography>
      <Typography
        variant="body2"
        component="p"
        sx={{ mt: 0.25, minHeight: 21, color: isTotal ? 'band.muted' : 'text.secondary' }}
      >
        {loading ? ' ' : share !== null ? `${share}% of all tickets` : 'All support requests'}
      </Typography>
    </ButtonBase>
  )
}

function StatusBreakdown({ summary }: { summary?: DashboardSummary }) {
  const total = summary?.total ?? 0
  const parts = STATUS_CARDS.map((card) => ({ ...card, value: summary?.[card.key] ?? 0 }))

  return (
    <Paper variant="outlined" component="section" aria-labelledby="breakdown-title" sx={{ borderRadius: 3, p: 2.5 }}>
      <Typography variant="h2" id="breakdown-title">
        Status breakdown
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
        Share of all {summary ? total : ''} tickets by status
      </Typography>

      {/* The bar repeats the legend below it, so screen readers get the legend only */}
      <Box
        aria-hidden
        sx={{ mt: 2.5, height: 14, borderRadius: 999, overflow: 'hidden', display: 'flex', gap: '2px', bgcolor: 'divider' }}
      >
        {summary &&
          total > 0 &&
          parts
            .filter((part) => part.value > 0)
            .map((part) => (
              <Box
                key={part.key}
                data-testid={`bar-${part.key}`}
                sx={[
                  { width: `${(part.value / total) * 100}%`, transition: 'width 300ms ease-out' },
                  ...toneSx(STATUSES[part.status].tone, { bgcolor: 'dot' }),
                ]}
              />
            ))}
      </Box>

      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, mt: 2.5, display: 'grid', gap: 1.25 }}>
        {parts.map((part) => (
          <Box component="li" key={part.key} sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              aria-hidden
              sx={[{ width: 10, height: 10, borderRadius: '3px', flexShrink: 0 }, ...toneSx(STATUSES[part.status].tone, { bgcolor: 'dot' })]}
            />
            <Typography variant="body2" sx={{ flex: 1 }}>
              {part.label}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
              {summary ? part.value : '–'}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ width: 44, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
            >
              {summary && total ? `${Math.round((part.value / total) * 100)}%` : ''}
            </Typography>
          </Box>
        ))}
      </Box>
    </Paper>
  )
}

function RecentTickets({ tickets, loading }: { tickets?: TicketListItem[]; loading: boolean }) {
  return (
    <Paper variant="outlined" component="section" aria-labelledby="recent-title" sx={{ borderRadius: 3, overflow: 'hidden' }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2.5,
          minHeight: 60,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="h2" id="recent-title">
          Recent tickets
        </Typography>
        <Button component={RouterLink} to="/tickets" size="small" endIcon={<ChevronRightIcon />}>
          View all
        </Button>
      </Box>

      {loading && !tickets ? (
        <Box aria-busy="true" aria-label="Loading recent tickets">
          {Array.from({ length: 5 }, (_, i) => (
            <Box key={i} sx={{ px: 2.5, py: 1.5, height: 72, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
              <Skeleton width="45%" />
              <Skeleton width="30%" />
            </Box>
          ))}
        </Box>
      ) : tickets?.length ? (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {tickets.map((ticket) => (
            <Box component="li" key={ticket.id} sx={{ '& + &': { borderTop: 1, borderColor: 'divider' } }}>
              <ButtonBase
                component={RouterLink}
                to={`/tickets/${ticket.id}`}
                sx={{
                  width: '100%',
                  px: 2.5,
                  py: 1.5,
                  minHeight: 72,
                  gap: 2,
                  display: 'flex',
                  flexWrap: { xs: 'wrap', sm: 'nowrap' },
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  transition: 'background-color 150ms ease-out',
                  '&:hover': { bgcolor: 'action.hover' },
                  '&.Mui-focusVisible': { bgcolor: 'action.focus' },
                }}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography sx={{ fontWeight: 600 }} noWrap>
                    {ticket.subject}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    <Box component="span" sx={{ fontWeight: 600, color: 'primary.main', fontVariantNumeric: 'tabular-nums' }}>
                      {ticket.ticketNo}
                    </Box>
                    <Box component="span" sx={{ mx: 1 }} aria-hidden>
                      /
                    </Box>
                    {ticket.customerName}
                  </Typography>
                </Box>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    flexShrink: 0,
                    justifyContent: { xs: 'space-between', sm: 'flex-end' },
                    width: { xs: '100%', sm: 'auto' },
                  }}
                >
                  <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                    {formatDateTime(ticket.createdAt)}
                  </Typography>
                  <Box sx={{ minWidth: 104, display: 'flex', justifyContent: 'flex-end' }}>
                    <StatusChip status={ticket.status} />
                  </Box>
                </Box>
              </ButtonBase>
            </Box>
          ))}
        </Box>
      ) : (
        <Box sx={{ px: 2.5, py: 6, textAlign: 'center' }}>
          <Typography sx={{ fontWeight: 600 }}>No tickets yet</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            New requests from the customer portal show up here within seconds.
          </Typography>
        </Box>
      )}
    </Paper>
  )
}

export default function DashboardPage() {
  const summary = useRequest(getDashboardSummary, { refreshEvery: AUTO_REFRESH_MS })
  const loadRecent = useCallback(() => listTickets({ size: 5, sort: 'createdAt,desc' }), [])
  const recent = useRequest(loadRecent, { refreshEvery: AUTO_REFRESH_MS })

  const error = summary.error ?? recent.error

  function retry() {
    if (summary.error) summary.retry()
    if (recent.error) recent.retry()
  }

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Where things stand across all support requests." actions={<LiveIndicator />} />

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" onClick={retry}>
              Retry
            </Button>
          }
        >
          Couldn't load the dashboard. {error.detail}
        </Alert>
      )}

      <Box
        component="section"
        aria-label="Ticket counts"
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(3, minmax(0, 1fr))',
            lg: 'repeat(5, minmax(0, 1fr))',
          },
          gap: 2,
          mb: 3,
          '& > :first-of-type': { gridColumn: { xs: '1 / -1', sm: 'auto' } },
        }}
      >
        {CARDS.map((card) => (
          <StatCard
            key={card.key}
            card={card}
            value={summary.data?.[card.key] ?? 0}
            total={summary.data?.total ?? 0}
            loading={summary.loading && !summary.data}
          />
        ))}
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          alignItems: 'start',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 340px' },
        }}
      >
        <RecentTickets tickets={recent.data?.content} loading={recent.loading} />
        <StatusBreakdown summary={summary.data} />
      </Box>
    </>
  )
}
