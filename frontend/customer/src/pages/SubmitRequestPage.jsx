import { useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { parseApiError } from '../api/errors.js'
import { createTicket } from '../api/tickets.js'
import AttachmentPicker from '../components/AttachmentPicker.jsx'
import CcEmailInput from '../components/CcEmailInput.jsx'
import FormSection from '../components/FormSection.jsx'
import SubmissionSuccess from '../components/SubmissionSuccess.jsx'
import useAttachments from '../hooks/useAttachments.js'
import {
  COMPLAINT_TYPES,
  MESSAGE_MAX,
  PRIORITIES,
  validateField,
  validateForm,
} from '../utils/validation.js'

const EMPTY_FORM = {
  customerName: '',
  email: '',
  ccEmails: [],
  contactNo: '',
  organizationName: '',
  cloudUsername: '',
  serverNameOrIp: '',
  complaintType: '',
  priority: '',
  subject: '',
  message: '',
}

const FIELD_ORDER = Object.keys(EMPTY_FORM)
const fullWidth = { gridColumn: '1 / -1' }

function toPayload(values) {
  const { ccEmails, ...rest } = values
  const payload = Object.fromEntries(
    Object.entries(rest).map(([key, value]) => [key, value.trim()]),
  )
  if (ccEmails.length > 0) payload.ccEmails = ccEmails.join(',')
  return payload
}

function capitalise(text) {
  return text ? text[0].toUpperCase() + text.slice(1) : text
}

export default function SubmitRequestPage() {
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const attachments = useAttachments()

  const formRef = useRef(null)
  const alertRef = useRef(null)
  const inFlight = useRef(false)

  function setField(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
    // Re-check a field that already shows an error so it clears as soon as it's fixed
    if (errors[name]) setErrors((current) => ({ ...current, [name]: validateField(name, value) }))
  }

  function checkField(name) {
    setErrors((current) => ({ ...current, [name]: validateField(name, values[name]) }))
  }

  function focusField(name) {
    const input = formRef.current?.querySelector(`[name="${name}"]`)
    const control = input?.closest('.MuiFormControl-root')
    const target =
      control?.querySelector('input:not([aria-hidden]), textarea:not([aria-hidden]), [role="combobox"]') ??
      input
    target?.focus()
  }

  function showFormError(error) {
    setFormError(error)
    requestAnimationFrame(() => alertRef.current?.focus())
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (inFlight.current) return

    const found = validateForm(values)
    setErrors(found)
    setFormError(null)
    const firstInvalid = FIELD_ORDER.find((name) => found[name])
    if (firstInvalid) {
      focusField(firstInvalid)
      return
    }

    inFlight.current = true
    setSubmitting(true)
    try {
      const created = await createTicket(toPayload(values), attachments.files)
      setResult({ ...created, email: values.email.trim() })
      attachments.clear()
      window.scrollTo({ top: 0 })
    } catch (error) {
      const problem = parseApiError(error)
      const fieldErrors = {}
      const otherMessages = []
      for (const [field, message] of Object.entries(problem.fieldErrors)) {
        if (field in EMPTY_FORM) fieldErrors[field] = capitalise(message)
        else otherMessages.push(`${field}: ${message}`)
      }

      setErrors(fieldErrors)
      const firstServerInvalid = FIELD_ORDER.find((name) => fieldErrors[name])
      if (firstServerInvalid) {
        setFormError({
          title: 'Please check the highlighted fields',
          detail: [problem.detail, ...otherMessages].join(' '),
        })
        focusField(firstServerInvalid)
      } else {
        showFormError({ title: "We couldn't submit your request", detail: problem.detail })
      }
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  function handleReset() {
    setValues(EMPTY_FORM)
    setErrors({})
    setFormError(null)
    setResult(null)
    attachments.clear()
  }

  if (result) {
    return (
      <SubmissionSuccess
        ticketNo={result.ticketNo}
        email={result.email}
        attachmentCount={result.attachmentCount}
        onReset={handleReset}
      />
    )
  }

  const text = (name, label, max, extra = {}) => ({
    name,
    label,
    required: true,
    value: values[name],
    onChange: (event) => setField(name, event.target.value),
    onBlur: () => checkField(name),
    error: Boolean(errors[name]),
    helperText: errors[name],
    disabled: submitting,
    ...extra,
    slotProps: { htmlInput: { maxLength: max }, ...extra.slotProps },
  })

  const select = (name, label, options) => (
    <TextField
      select
      name={name}
      label={label}
      required
      value={values[name]}
      onChange={(event) => setField(name, event.target.value)}
      error={Boolean(errors[name])}
      helperText={errors[name]}
      disabled={submitting}
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  )

  const messageLength = values.message.length

  return (
    <>
      <Box component="header" sx={{ mb: 3 }}>
        <Typography variant="h1">Submit a Support Request</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          Required fields are marked with *
        </Typography>
      </Box>

      {formError && (
        <Alert
          ref={alertRef}
          tabIndex={-1}
          severity="error"
          sx={{ mb: 2.5, outline: 'none' }}
          onClose={() => setFormError(null)}
        >
          <AlertTitle>{formError.title}</AlertTitle>
          {formError.detail}
        </Alert>
      )}

      <Paper variant="outlined" component="form" ref={formRef} noValidate onSubmit={handleSubmit}>
        <FormSection title="Your details" description="How we can reach you about this request.">
          <TextField {...text('customerName', 'Full name', 100, { autoComplete: 'name' })} />
          <TextField
            {...text('email', 'Email', 255, { type: 'email', autoComplete: 'email' })}
          />
          <Box sx={fullWidth}>
            <CcEmailInput
              value={values.ccEmails}
              onChange={(list) => setField('ccEmails', list)}
              error={errors.ccEmails}
              disabled={submitting}
            />
          </Box>
          <TextField
            {...text('contactNo', 'Contact number', 20, {
              type: 'tel',
              autoComplete: 'tel',
              placeholder: '+91 9876543210',
            })}
          />
          <TextField
            {...text('organizationName', 'Organization', 150, { autoComplete: 'organization' })}
          />
        </FormSection>

        <FormSection title="Cloud account" description="The account and server this request is about.">
          <TextField {...text('cloudUsername', 'Cloud Username (Account)', 100)} />
          <TextField
            {...text('serverNameOrIp', 'Server Name or IP Address', 100, {
              placeholder: 'srv-cx-01 / 192.168.4.10',
            })}
          />
        </FormSection>

        <FormSection title="Request" description="Tell us what you need. Screenshots help us respond faster.">
          {select('complaintType', 'Request type', COMPLAINT_TYPES)}
          {select('priority', 'Priority', PRIORITIES)}
          <TextField {...text('subject', 'Subject', 200)} sx={fullWidth} />
          <TextField
            {...text('message', 'Message', MESSAGE_MAX, { multiline: true, minRows: 6 })}
            sx={fullWidth}
            helperText={
              <Box component="span" sx={{ display: 'flex', gap: 2 }}>
                <span>{errors.message}</span>
                <Box component="span" sx={{ ml: 'auto', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                  {messageLength} / {MESSAGE_MAX}
                </Box>
              </Box>
            }
          />
          <Box sx={fullWidth}>
            <AttachmentPicker
              items={attachments.items}
              errors={attachments.errors}
              onAdd={attachments.add}
              onRemove={attachments.remove}
              disabled={submitting}
            />
          </Box>
        </FormSection>

        <Box
          sx={{
            px: { xs: 2.5, sm: 4 },
            py: 2.5,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: 'grey.50',
            borderBottomLeftRadius: 'inherit',
            borderBottomRightRadius: 'inherit',
            display: 'flex',
            flexDirection: { xs: 'column-reverse', sm: 'row' },
            alignItems: { xs: 'stretch', sm: 'center' },
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Typography variant="body2" color="text.secondary">
            We'll email you a confirmation with your ticket number.
          </Typography>
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : null}
            sx={{ minWidth: 180 }}
          >
            {submitting ? 'Submitting…' : 'Submit request'}
          </Button>
        </Box>
      </Paper>
    </>
  )
}
