import { useCallback, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Skeleton from '@mui/material/Skeleton'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import ReplyOutlinedIcon from '@mui/icons-material/ReplyOutlined'
import SendOutlinedIcon from '@mui/icons-material/SendOutlined'
import { parseApiError } from '../api/errors.js'
import { addComment, listComments } from '../api/tickets.js'
import useRequest from '../hooks/useRequest.js'
import { formatDateTime } from '../utils/format.js'
import { COMMENT_TYPES } from '../utils/labels.js'
import SectionCard from './SectionCard.jsx'
import SendReplyDialog from './SendReplyDialog.jsx'

const MAX_LENGTH = 5000
const ICONS = { INTERNAL_NOTE: LockOutlinedIcon, CUSTOMER_REPLY: ReplyOutlinedIcon }

function Comment({ comment }) {
  const { label, tone } = COMMENT_TYPES[comment.type]
  const Icon = ICONS[comment.type]
  const note = comment.type === 'INTERNAL_NOTE'

  return (
    <Box
      component="li"
      aria-label={`${label} by ${comment.authorName}`}
      sx={{
        listStyle: 'none',
        borderLeft: 3,
        borderColor: tone.dot,
        // Notes get a tinted background, so they never pass for something the customer saw
        bgcolor: note ? tone.background : 'transparent',
        borderRadius: '0 4px 4px 0',
        py: 1.25,
        pl: 2,
        pr: 1.5,
      }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.25 }}>
        <Box
          component="span"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: tone.text, fontSize: '0.8125rem', fontWeight: 600 }}
        >
          <Icon sx={{ fontSize: 16 }} aria-hidden />
          {label}
        </Box>
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          {comment.authorName}
        </Typography>
        <Typography variant="body2" color="text.secondary" component="time" dateTime={comment.createdAt}>
          {formatDateTime(comment.createdAt)}
        </Typography>
      </Box>
      <Typography sx={{ mt: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.6 }}>
        {comment.body}
      </Typography>
    </Box>
  )
}

function Timeline({ comments, loading, error, onRetry }) {
  if (error && !comments) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        }
      >
        Couldn't load notes and replies. {error.detail}
      </Alert>
    )
  }
  if (loading && !comments) {
    return (
      <Box aria-busy="true" aria-label="Loading notes and replies">
        <Skeleton width="40%" />
        <Skeleton width="85%" />
      </Box>
    )
  }
  if (!comments.length) {
    return (
      <Typography variant="body2" color="text.secondary">
        No notes or replies yet.
      </Typography>
    )
  }
  return (
    <Box component="ol" aria-label="Notes and replies" sx={{ m: 0, p: 0, display: 'grid', gap: 1.5 }}>
      {comments.map((comment) => (
        <Comment key={comment.id} comment={comment} />
      ))}
    </Box>
  )
}

export default function TicketComments({ ticket, onAdded, onError }) {
  const load = useCallback(() => listComments(ticket.id), [ticket.id])
  const { data: comments, loading, error, retry, setData } = useRequest(load)
  const [draft, setDraft] = useState('')
  const [fieldError, setFieldError] = useState(null)
  const [sending, setSending] = useState(null) // the type being sent
  const [confirming, setConfirming] = useState(false)

  const closed = ticket.status === 'CLOSED'
  const canSend = Boolean(draft.trim()) && !sending

  async function send(type) {
    setSending(type)
    setFieldError(null)
    try {
      const comment = await addComment(ticket.id, { type, body: draft })
      setData([...(comments ?? []), comment])
      setDraft('')
      onAdded(type === 'CUSTOMER_REPLY' ? `Reply sent to ${ticket.email}.` : 'Internal note added.')
    } catch (err) {
      const problem = parseApiError(err)
      if (problem.fieldErrors.body) setFieldError(problem.fieldErrors.body)
      else onError(problem)
    } finally {
      setSending(null)
      setConfirming(false)
    }
  }

  const nearLimit = draft.length > MAX_LENGTH - 500

  return (
    <SectionCard title="Notes & replies">
      <Timeline comments={comments} loading={loading} error={error} onRetry={retry} />

      <Box sx={{ mt: 2.5, pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
        {closed ? (
          <Typography variant="body2" color="text.secondary">
            This ticket is closed, so no more notes or replies can be added.
          </Typography>
        ) : (
          <>
            <TextField
              label="Note or reply"
              placeholder="Write an internal note for the team, or a reply to the customer"
              multiline
              minRows={3}
              maxRows={14}
              fullWidth
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
                if (fieldError) setFieldError(null)
              }}
              disabled={Boolean(sending)}
              error={Boolean(fieldError)}
              helperText={fieldError ?? (nearLimit ? `${draft.length} / ${MAX_LENGTH} characters` : ' ')}
              slotProps={{ htmlInput: { maxLength: MAX_LENGTH } }}
            />
            <Box
              sx={{
                mt: 1,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ maxWidth: '46ch' }}>
                Internal notes are only seen by the support team. Replies are emailed to the customer.
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                <Button
                  variant="outlined"
                  startIcon={
                    sending === 'INTERNAL_NOTE' ? <CircularProgress size={16} color="inherit" /> : <LockOutlinedIcon />
                  }
                  disabled={!canSend}
                  onClick={() => send('INTERNAL_NOTE')}
                >
                  Add internal note
                </Button>
                <Button
                  variant="contained"
                  startIcon={<SendOutlinedIcon />}
                  disabled={!canSend}
                  onClick={() => setConfirming(true)}
                >
                  Send reply to customer
                </Button>
              </Box>
            </Box>
          </>
        )}
      </Box>

      <SendReplyDialog
        ticket={ticket}
        body={draft}
        open={confirming}
        sending={sending === 'CUSTOMER_REPLY'}
        onCancel={() => setConfirming(false)}
        onConfirm={() => send('CUSTOMER_REPLY')}
      />
    </SectionCard>
  )
}
