import { useCallback, useState } from 'react'
import { Link as RouterLink, useLocation, useNavigate, useParams } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Snackbar from '@mui/material/Snackbar'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { getTicket } from '../api/tickets.ts'
import AttachmentGallery from '../components/AttachmentGallery.tsx'
import DeleteTicketDialog from '../components/DeleteTicketDialog.tsx'
import DetailList from '../components/DetailList.tsx'
import EditTicketDialog from '../components/EditTicketDialog.tsx'
import PriorityChip from '../components/PriorityChip.tsx'
import SectionCard from '../components/SectionCard.tsx'
import StatusChanger from '../components/StatusChanger.tsx'
import StatusChip from '../components/StatusChip.tsx'
import TicketComments from '../components/TicketComments.tsx'
import TicketHistory from '../components/TicketHistory.tsx'
import useRequest from '../hooks/useRequest.ts'
import { formatDateTime } from '../utils/format.ts'
import { COMPLAINT_TYPES, statusLabel } from '../utils/labels.ts'
import { fonts } from '../theme.ts'
import type { ApiProblem, Ticket } from '../types.ts'


function BackButton() {
  const navigate = useNavigate()
  const location = useLocation()
  // Coming from the list, going back restores its filters, page and scroll position
  const goBack = () => ((location.state as { fromList?: boolean } | null)?.fromList ? navigate(-1) : navigate('/tickets'))

  return (
    <Button
      startIcon={<ArrowBackIcon />}
      onClick={goBack}
      size="small"
      sx={{ ml: -1, mb: 1.5, color: 'text.secondary' }}
    >
      Support Requests
    </Button>
  )
}

function LoadingState() {
  return (
    <Box aria-busy="true" aria-label="Loading ticket">
      <Skeleton width={260} height={44} />
      <Skeleton width={420} height={28} />
      <Skeleton width={340} sx={{ mb: 3 }} />
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { md: 'minmax(0, 1fr) 340px' } }}>
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: 3 }} />
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: 3 }} />
      </Box>
    </Box>
  )
}

export default function TicketDetailPage() {
  const { id = '' } = useParams()
  const load = useCallback(() => getTicket(id), [id])
  const { data, error, retry, setData } = useRequest(load)
  const [toast, setToast] = useState<{ severity: 'success' | 'error'; message: string } | null>(null)
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const navigate = useNavigate()

  const ticket = data && String(data.id) === id ? data : null

  const handleChanged = useCallback(
    (updated: Ticket) => {
      setData(updated)
      setToast({ severity: 'success', message: `Status changed to ${statusLabel(updated.status)}.` })
    },
    [setData],
  )

  const handleError = useCallback(
    (problem: ApiProblem) => {
      setToast({ severity: 'error', message: problem.detail })
      // Someone else may have changed the ticket; show its current state
      if (problem.status === 409) retry()
    },
    [retry],
  )

  const handleSaved = useCallback(
    (updated: Ticket) => {
      setData(updated)
      setDialog(null)
      setToast({ severity: 'success', message: 'Ticket updated.' })
    },
    [setData],
  )

  // Bumped after a note or reply, which don't change the ticket itself, so the history reloads
  const [comments, setComments] = useState(0)
  const handleCommentAdded = useCallback((message: string) => {
    setComments((n) => n + 1)
    setToast({ severity: 'success', message })
  }, [])

  const handleDeleted = useCallback(() => {
    navigate('/tickets', { state: { notice: `Ticket ${data?.ticketNo ?? ''} deleted.` } })
  }, [navigate, data])

  if (error?.status === 404) {
    return (
      <>
        <BackButton />
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 6 }, textAlign: 'center', borderRadius: 3 }}>
          <Typography variant="h1">Ticket not found</Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            It may have been deleted, or the link is wrong.
          </Typography>
          <Button component={RouterLink} to="/tickets" variant="contained" sx={{ mt: 3 }}>
            Go to support requests
          </Button>
        </Paper>
      </>
    )
  }

  if (error && !ticket) {
    return (
      <>
        <BackButton />
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={retry}>
              Retry
            </Button>
          }
        >
          Couldn't load this ticket. {error.detail}
        </Alert>
      </>
    )
  }

  if (!ticket) {
    return (
      <>
        <BackButton />
        <LoadingState />
      </>
    )
  }

  const closed = ticket.status === 'CLOSED'
  const ccList = ticket.ccEmails ? ticket.ccEmails.split(',').map((cc) => cc.trim()) : []

  return (
    <>
      <BackButton />

      <Box
        component="header"
        sx={{
          mb: { xs: 3, md: 4 },
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box sx={{ minWidth: 0, flex: '1 1 420px' }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            <Typography
              variant="h1"
              sx={{ fontFamily: fonts.display, fontVariantNumeric: 'tabular-nums', fontSize: { xs: '1.5rem', sm: '1.75rem' } }}
            >
              {ticket.ticketNo}
            </Typography>
            <StatusChip status={ticket.status} size="medium" />
            <PriorityChip priority={ticket.priority} size="medium" suffix=" priority" />
          </Box>
          <Typography sx={{ mt: 1, fontSize: '1.125rem', fontWeight: 500, overflowWrap: 'anywhere' }}>
            {ticket.subject}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            {ticket.customerName}, {ticket.organizationName}. Created {formatDateTime(ticket.createdAt)}, updated{' '}
            {formatDateTime(ticket.updatedAt)}.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>
          <Tooltip title={closed ? "A closed ticket can't be edited" : ''}>
            {/* span: a disabled button can't show a tooltip by itself */}
            <span>
              <Button variant="outlined" startIcon={<EditOutlinedIcon />} disabled={closed} onClick={() => setDialog('edit')}>
                Edit
              </Button>
            </span>
          </Tooltip>
          <Button variant="outlined" color="error" startIcon={<DeleteOutlinedIcon />} onClick={() => setDialog('delete')}>
            Delete
          </Button>
        </Box>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          alignItems: 'start',
          // On phones the status control comes first, it's what admins act on
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 340px' },
          gridTemplateRows: { md: 'auto 1fr' },
          gridTemplateAreas: { xs: '"status" "main" "side"', md: '"main status" "main side"' },
        }}
      >
        <Box sx={{ gridArea: 'main', display: 'grid', gap: 3, minWidth: 0 }}>
          <SectionCard title="Request">
            <DetailList
              items={[
                ['Type', COMPLAINT_TYPES[ticket.complaintType] ?? ticket.complaintType],
              ]}
            />
            <Typography
              component="div"
              sx={{
                mt: 2.5,
                pt: 2.5,
                borderTop: 1,
                borderColor: 'divider',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                lineHeight: 1.65,
                maxWidth: '75ch',
              }}
            >
              {ticket.message}
            </Typography>
          </SectionCard>

          <SectionCard title={`Attachments (${ticket.attachments.length})`}>
            <AttachmentGallery key={ticket.id} ticketId={ticket.id} attachments={ticket.attachments} />
          </SectionCard>

          <TicketComments key={ticket.id} ticket={ticket} onAdded={handleCommentAdded} onError={handleError} />
        </Box>

        <SectionCard title="Status" sx={{ gridArea: 'status' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Current
            </Typography>
            <StatusChip status={ticket.status} />
          </Box>
          <StatusChanger
            key={ticket.status}
            ticket={ticket}
            onChanged={handleChanged}
            onError={handleError}
          />
        </SectionCard>

        <Box sx={{ gridArea: 'side', display: 'grid', gap: 3, minWidth: 0 }}>
          <SectionCard title="Customer">
            <DetailList
              items={[
                ['Name', ticket.customerName],
                [
                  'Email',
                  <Link key="email" href={`mailto:${ticket.email}`}>
                    {ticket.email}
                  </Link>,
                ],
                [
                  'CC',
                  ccList.length ? (
                    <Box key="cc" component="span" sx={{ display: 'grid' }}>
                      {ccList.map((cc) => (
                        <span key={cc}>{cc}</span>
                      ))}
                    </Box>
                  ) : (
                    <Box key="cc" component="span" sx={{ color: 'text.secondary' }}>
                      None
                    </Box>
                  ),
                ],
                [
                  'Contact',
                  <Link key="tel" href={`tel:${ticket.contactNo.replace(/\s+/g, '')}`}>
                    {ticket.contactNo}
                  </Link>,
                ],
                ['Organization', ticket.organizationName],
              ]}
            />
          </SectionCard>

          <SectionCard title="Cloud account">
            <DetailList
              items={[
                ['Username', ticket.cloudUsername],
                ['Server', ticket.serverNameOrIp],
              ]}
            />
          </SectionCard>

          <TicketHistory ticketId={ticket.id} version={`${ticket.updatedAt}:${comments}`} />
        </Box>
      </Box>

      {dialog === 'edit' && (
        <EditTicketDialog ticket={ticket} open onClose={() => setDialog(null)} onSaved={handleSaved} />
      )}
      <DeleteTicketDialog
        ticket={ticket}
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        onDeleted={handleDeleted}
        onError={handleError}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={toast?.severity === 'error' ? 8000 : 4000}
        onClose={(_event, reason) => reason !== 'clickaway' && setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {toast ? (
          <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)} sx={{ width: '100%' }}>
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </>
  )
}
