import { useCallback } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'
import { alpha } from '@mui/material/styles'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import PendingOutlinedIcon from '@mui/icons-material/PendingOutlined'
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import { getDashboardSummary, listTickets } from '../api/tickets.js'
import PageHeader from '../components/PageHeader.jsx'
import StatusChip from '../components/StatusChip.jsx'
import useRequest from '../hooks/useRequest.js'
import { formatDateTime } from '../utils/format.js'
import { STATUSES } from '../utils/labels.js'

const CARDS = [
  { key: 'total', label: 'Total', status: null, icon: ConfirmationNumberOutlinedIcon },
  { key: 'open', label: 'Open', status: 'OPEN', icon: RadioButtonUncheckedIcon },
  { key: 'inProgress', label: 'In Progress', status: 'IN_PROGRESS', icon: PendingOutlinedIcon },
  { key: 'resolved', label: 'Resolved', status: 'RESOLVED', icon: TaskAltIcon },
  { key: 'closed', label: 'Closed', status: 'CLOSED', icon: LockOutlinedIcon },
]

function toneFor(theme, status) {
  const color = status ? STATUSES[status].color : 'primary'
  if (color === 'default') return { main: theme.palette.grey[600], soft: theme.palette.grey[200] }
  return { main: theme.palette[color].main, soft: alpha(theme.palette[color].main, 0.12) }
}

function StatCard({ card, value, total, loading }) {
  const Icon = card.icon
  const share = card.status && total ? Math.round((value / total) * 100) : null

  return (
    <ButtonBase
      component={RouterLink}
      to={card.status ? `/tickets?status=${card.status}` : '/tickets'}
      aria-label={`${card.label}: ${loading ? 'loading' : value} tickets`}
      sx={(theme) => ({
        display: 'block',
        textAlign: 'left',
        p: 2.5,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        transition: 'border-color 120ms, box-shadow 120ms',
        '&:hover, &.Mui-focusVisible': {
          borderColor: toneFor(theme, card.status).main,
          boxShadow: `0 1px 3px ${alpha(theme.palette.common.black, 0.08)}`,
        },
      })}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
          {card.label}
        </Typography>
        <Box
          sx={(theme) => ({
            width: 32,
            height: 32,
            borderRadius: 1,
            display: 'grid',
            placeItems: 'center',
            bgcolor: toneFor(theme, card.status).soft,
            color: toneFor(theme, card.status).main,
          })}
        >
          <Icon sx={{ fontSize: 18 }} />
        </Box>
      </Box>
      <Typography
        component="p"
        sx={{ fontSize: '1.875rem', fontWeight: 600, mt: 1, fontVariantNumeric: 'tabular-nums' }}
      >
        {loading ? <Skeleton width={56} /> : value}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ minHeight: 20 }}>
        {loading ? <Skeleton width={90} /> : share !== null ? `${share}% of all tickets` : 'All support requests'}
      </Typography>
    </ButtonBase>
  )
}

function RecentTickets({ tickets, loading }) {
  return (
    <Paper variant="outlined">
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2.5,
          py: 1.75,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="h2">Recent tickets</Typography>
        <Button component={RouterLink} to="/tickets" size="small" endIcon={<ChevronRightIcon />}>
          View all
        </Button>
      </Box>

      {loading && !tickets ? (
        <Box sx={{ px: 2.5, py: 1 }}>
          {Array.from({ length: 5 }, (_, i) => (
            <Box key={i} sx={{ py: 1.25 }}>
              <Skeleton width="45%" />
              <Skeleton width="30%" height={18} />
            </Box>
          ))}
        </Box>
      ) : tickets?.length ? (
        <List disablePadding>
          {tickets.map((ticket) => (
            <ListItemButton
              key={ticket.id}
              component={RouterLink}
              to={`/tickets/${ticket.id}`}
              divider
              sx={{
                px: 2.5,
                py: 1.5,
                gap: 2,
                display: 'flex',
                flexWrap: { xs: 'wrap', sm: 'nowrap' },
                '&:last-of-type': { borderBottom: 0 },
              }}
            >
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontWeight: 500 }} noWrap>
                  {ticket.subject}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  <Box component="span" sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}>
                    {ticket.ticketNo}
                  </Box>
                  {' · '}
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
                <Box sx={{ width: 96, textAlign: 'right' }}>
                  <StatusChip status={ticket.status} />
                </Box>
              </Box>
            </ListItemButton>
          ))}
        </List>
      ) : (
        <Typography color="text.secondary" sx={{ px: 2.5, py: 4, textAlign: 'center' }}>
          No tickets yet.
        </Typography>
      )}
    </Paper>
  )
}

export default function DashboardPage() {
  const summary = useRequest(getDashboardSummary)
  const loadRecent = useCallback(() => listTickets({ size: 5, sort: 'createdAt,desc' }), [])
  const recent = useRequest(loadRecent)

  const error = summary.error ?? recent.error

  function retry() {
    if (summary.error) summary.retry()
    if (recent.error) recent.retry()
  }

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Where things stand across all support requests." />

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

      <RecentTickets tickets={recent.data?.content} loading={recent.loading} />
    </>
  )
}
