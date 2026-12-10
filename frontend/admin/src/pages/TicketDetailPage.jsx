import { useCallback, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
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
import { getTicket } from '../api/tickets.js'
import AttachmentGallery from '../components/AttachmentGallery.jsx'
import DeleteTicketDialog from '../components/DeleteTicketDialog.jsx'
import DetailList from '../components/DetailList.jsx'
import EditTicketDialog from '../components/EditTicketDialog.jsx'
import PriorityChip from '../components/PriorityChip.jsx'
import SectionCard from '../components/SectionCard.jsx'
import StatusChanger from '../components/StatusChanger.jsx'
import StatusChip from '../components/StatusChip.jsx'
import TicketComments from '../components/TicketComments.jsx'
import useRequest from '../hooks/useRequest.js'
import { formatDateTime } from '../utils/format.js'
import { COMPLAINT_TYPES, statusLabel } from '../utils/labels.js'

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

function BackButton() {
  const navigate = useNavigate()
  const location = useLocation()
  // Coming from the list, going back restores its filters, page and scroll position
  const goBack = () => (location.state?.fromList ? navigate(-1) : navigate('/tickets'))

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
      <Skeleton width={260} height={40} />
      <Skeleton width={340} sx={{ mb: 3 }} />
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { md: 'minmax(0, 1fr) 340px' } }}>
        <Skeleton variant="rounded" height={320} />
        <Skeleton variant="rounded" height={320} />
      </Box>
    </Box>
  )
}

export default function TicketDetailPage() {
  const { id } = useParams()
  const load = useCallback(() => getTicket(id), [id])
  const { data, error, retry, setData } = useRequest(load)
  const [toast, setToast] = useState(null)
  const [dialog, setDialog] = useState(null) // 'edit' | 'delete' | null
  const navigate = useNavigate()

  const ticket = data && String(data.id) === id ? data : null

  const handleChanged = useCallback(
    (updated) => {
      setData(updated)
      setToast({ severity: 'success', message: `Status changed to ${statusLabel(updated.status)}.` })
    },
    [setData],
  )

  const handleError = useCallback(
    (problem) => {
      setToast({ severity: 'error', message: problem.detail })
      // Someone else may have changed the ticket; show its current state
      if (problem.status === 409) retry()
    },
    [retry],
  )

  const handleSaved = useCallback(
    (updated) => {
      setData(updated)
      setDialog(null)
      setToast({ severity: 'success', message: 'Ticket updated.' })
    },
    [setData],
  )

  const handleCommentAdded = useCallback((message) => setToast({ severity: 'success', message }), [])

  const handleDeleted = useCallback(() => {
    navigate('/tickets', { state: { notice: `Ticket ${data?.ticketNo ?? ''} deleted.` } })
  }, [navigate, data])

  if (error?.status === 404) {
    return (
      <>
        <BackButton />
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center' }}>
          <Typography variant="h1" sx={{ fontSize: '1.375rem' }}>
            Ticket not found
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            It may have been deleted, or the link is wrong.
          </Typography>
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

      <Box component="header" sx={{ mb: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          <Typography variant="h1" sx={{ fontFamily: MONO, fontSize: { xs: '1.3rem', sm: '1.5rem' } }}>
            {ticket.ticketNo}
          </Typography>
          <StatusChip status={ticket.status} size="medium" />
          <PriorityChip priority={ticket.priority} size="medium" suffix=" priority" />
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
          <Tooltip title={closed ? "A closed ticket can't be edited" : ''}>
            {/* span: a disabled button can't show a tooltip by itself */}
            <span>
              <Button
                variant="outlined"
                size="small"
                startIcon={<EditOutlinedIcon />}
                disabled={closed}
                onClick={() => setDialog('edit')}
              >
                Edit
              </Button>
            </span>
          </Tooltip>
          <Button
            variant="outlined"
            size="small"
            color="error"
            startIcon={<DeleteOutlinedIcon />}
            onClick={() => setDialog('delete')}
          >
            Delete
          </Button>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          Created {formatDateTime(ticket.createdAt)}
          <Box component="span" sx={{ mx: 1 }} aria-hidden>
            ·
          </Box>
          Updated {formatDateTime(ticket.updatedAt)}
        </Typography>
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
                ['Subject', <strong key="subject">{ticket.subject}</strong>],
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
                    <Box key="cc" component="span" sx={{ color: 'text.disabled' }}>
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
                ['Username', <Box key="user" component="span" sx={{ fontFamily: MONO }}>{ticket.cloudUsername}</Box>],
                ['Server', <Box key="server" component="span" sx={{ fontFamily: MONO }}>{ticket.serverNameOrIp}</Box>],
              ]}
            />
          </SectionCard>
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
