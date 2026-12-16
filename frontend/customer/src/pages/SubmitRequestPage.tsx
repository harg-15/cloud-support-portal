import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import TextField, { type TextFieldProps } from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import MarkEmailReadOutlinedIcon from '@mui/icons-material/MarkEmailReadOutlined'
import SupportAgentOutlinedIcon from '@mui/icons-material/SupportAgentOutlined'
import { parseApiError } from '../api/errors.ts'
import { onDraft } from '../chat/draft.ts'
import serverRack from '../assets/server-rack.webp'
import { createTicket } from '../api/tickets.ts'
import AttachmentPicker from '../components/AttachmentPicker.tsx'
import CcEmailInput from '../components/CcEmailInput.tsx'
import FormProgress from '../components/FormProgress.tsx'
import FormSection from '../components/FormSection.tsx'
import StatusPreview from '../components/StatusPreview.tsx'
import SubmissionSuccess, { type SubmittedSummary } from '../components/SubmissionSuccess.tsx'
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '../contact.ts'
import useAttachments from '../hooks/useAttachments.ts'
import type { FieldErrors, FieldName, Option, RequestForm, TicketPayload } from '../types.ts'
import {
  COMPLAINT_TYPES,
  MESSAGE_MAX,
  PRIORITIES,
  validateField,
  validateForm,
} from '../utils/validation.ts'
import { completedCount, type SectionProgress } from '../utils/progress.ts'

const EMPTY_FORM: RequestForm = {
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

const FIELD_ORDER = Object.keys(EMPTY_FORM) as FieldName[]

const FIELD_LABELS: Record<FieldName, string> = {
  customerName: 'Full name',
  email: 'Email',
  ccEmails: 'CC emails',
  contactNo: 'Contact number',
  organizationName: 'Organization',
  cloudUsername: 'Cloud username',
  serverNameOrIp: 'Server name or IP address',
  complaintType: 'Request type',
  priority: 'Priority',
  subject: 'Subject',
  message: 'Message',
}

const SECTIONS: { id: string; title: string; description: string; fields: FieldName[] }[] = [
  {
    id: 'your-details',
    title: 'Your details',
    description: 'How we can reach you about this request.',
    fields: ['customerName', 'email', 'ccEmails', 'contactNo', 'organizationName'],
  },
  {
    id: 'cloud-account',
    title: 'Cloud account',
    description: 'The account and server this request is about.',
    fields: ['cloudUsername', 'serverNameOrIp'],
  },
  {
    id: 'request',
    title: 'Request',
    description: 'Tell us what you need. Screenshots help us understand the problem faster.',
    fields: ['complaintType', 'priority', 'subject', 'message'],
  },
]

const fullWidth = { gridColumn: '1 / -1' }

function toPayload(values: RequestForm): TicketPayload {
  const payload: TicketPayload = {
    customerName: values.customerName.trim(),
    email: values.email.trim(),
    contactNo: values.contactNo.trim(),
    organizationName: values.organizationName.trim(),
    cloudUsername: values.cloudUsername.trim(),
    serverNameOrIp: values.serverNameOrIp.trim(),
    complaintType: values.complaintType,
    priority: values.priority,
    subject: values.subject.trim(),
    message: values.message.trim(),
  }
  if (values.ccEmails.length > 0) payload.ccEmails = values.ccEmails.join(',')
  return payload
}

function capitalise(text: string) {
  return text ? text[0].toUpperCase() + text.slice(1) : text
}

function labelOf(options: Option<string>[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value
}

function describeErrors(names: FieldName[]) {
  const labels = names.map((name) => FIELD_LABELS[name])
  const count = names.length === 1 ? '1 field needs' : `${names.length} fields need`
  return `${count} attention: ${labels.join(', ')}.`
}

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const

interface FormProblem {
  title: string
  detail: string
  retry: boolean
}

export default function SubmitRequestPage() {
  const [values, setValues] = useState<RequestForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<FormProblem | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [summary, setSummary] = useState<SubmittedSummary | null>(null)
  const attachments = useAttachments()

  const formRef = useRef<HTMLFormElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const inFlight = useRef(false)
  // Fields are disabled while a request is in flight, so server errors are focused afterwards
  const focusAfterSubmit = useRef<FieldName | null>(null)

  useEffect(() => {
    if (!submitting && focusAfterSubmit.current) {
      focusField(focusAfterSubmit.current)
      focusAfterSubmit.current = null
    }
  }, [submitting])

  // A request the assistant prepared: fill in what it wrote, keep anything already typed elsewhere,
  // and take the customer to the form to add their details
  useEffect(() => onDraft((draft) => {
    setSummary(null)
    setValues((current) => ({
      ...current,
      subject: draft.subject.slice(0, 150),
      message: draft.description.slice(0, MESSAGE_MAX),
      complaintType: draft.complaintType,
      priority: draft.priority,
    }))
    setErrors({})
    setFormError(null)
    announce('The assistant filled in the request type, priority, subject and message. Add your details and send it.')
    requestAnimationFrame(() => {
      document.getElementById('your-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      focusField('customerName')
    })
  }), [])

  // A file dropped next to the drop zone would make the browser open it and lose the form
  useEffect(() => {
    const block = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [])

  function setField<K extends FieldName>(name: K, value: RequestForm[K]) {
    setValues((current) => ({ ...current, [name]: value }))
    // Re-check a field that already shows an error so it clears as soon as it's fixed
    if (errors[name]) setErrors((current) => ({ ...current, [name]: validateField(name, value) }))
  }

  function checkField(name: FieldName) {
    setErrors((current) => ({ ...current, [name]: validateField(name, values[name]) }))
  }

  function focusField(name: FieldName) {
    const input = formRef.current?.querySelector<HTMLElement>(`[name="${name}"]`)
    const control = input?.closest('.MuiFormControl-root')
    const target =
      control?.querySelector<HTMLElement>(
        'input:not([aria-hidden]), textarea:not([aria-hidden]), [role="combobox"]',
      ) ?? input
    target?.focus()
  }

  // Clearing first makes screen readers repeat the message when the same errors come back
  function announce(message: string) {
    setAnnouncement('')
    requestAnimationFrame(() => setAnnouncement(message))
  }

  function showFormError(problem: FormProblem) {
    setFormError(problem)
    requestAnimationFrame(() => alertRef.current?.focus())
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (inFlight.current) return

    const found = validateForm(values)
    setErrors(found)
    setFormError(null)
    const invalid = FIELD_ORDER.filter((name) => found[name])
    if (invalid.length > 0) {
      announce(describeErrors(invalid))
      focusField(invalid[0])
      return
    }

    inFlight.current = true
    setSubmitting(true)
    setAnnouncement('')
    try {
      const created = await createTicket(toPayload(values), attachments.files)
      setSummary({
        ticketNo: created.ticketNo,
        email: values.email.trim(),
        ccEmails: values.ccEmails,
        subject: values.subject.trim(),
        requestType: labelOf(COMPLAINT_TYPES, values.complaintType),
        priority: labelOf(PRIORITIES, values.priority),
        cloudUsername: values.cloudUsername.trim(),
        serverNameOrIp: values.serverNameOrIp.trim(),
        attachmentCount: created.attachmentCount ?? attachments.files.length,
      })
      attachments.clear()
      window.scrollTo({ top: 0 })
    } catch (error) {
      const problem = parseApiError(error)
      const fieldErrors: FieldErrors = {}
      const otherMessages: string[] = []
      for (const [field, message] of Object.entries(problem.fieldErrors)) {
        if (field in EMPTY_FORM) fieldErrors[field as FieldName] = capitalise(message)
        else otherMessages.push(`${field}: ${message}`)
      }

      setErrors(fieldErrors)
      const serverInvalid = FIELD_ORDER.filter((name) => fieldErrors[name])
      if (serverInvalid.length > 0) {
        setFormError({
          title: 'Please check the highlighted fields',
          detail: [problem.detail, ...otherMessages].join(' '),
          retry: false,
        })
        announce(describeErrors(serverInvalid))
        focusAfterSubmit.current = serverInvalid[0]
      } else {
        // Network trouble and server errors are worth another try; nothing typed is lost
        const retry = problem.status === 0 || problem.status >= 500
        const tooMany = problem.status === 429
        showFormError({
          title: problem.status === 0
            ? "We couldn't reach the server"
            : tooMany
              ? 'Please wait a little before sending again'
              : "We couldn't submit your request",
          // The server's message says how long to wait; a retry button would only fail again before then
          detail: retry || tooMany ? `${problem.detail} Everything you entered is still here.` : problem.detail,
          retry,
        })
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
    setAnnouncement('')
    setSummary(null)
    attachments.clear()
    window.scrollTo({ top: 0 })
  }

  if (summary) {
    return (
      <>
        <Box sx={{ bgcolor: 'band.main', height: { xs: 72, sm: 96 } }} />
        <Container maxWidth={false} sx={{ maxWidth: 1120, mt: { xs: -6, sm: -8 } }}>
          <SubmissionSuccess summary={summary} onReset={handleReset} />
        </Container>
      </>
    )
  }

  const progress: SectionProgress[] = SECTIONS.map((section) => ({
    id: section.id,
    title: section.title,
    remaining: section.fields.filter((name) => validateField(name, values[name])).length,
  }))
  const completed = completedCount(progress)

  const text = (
    name: Exclude<FieldName, 'ccEmails' | 'complaintType' | 'priority'>,
    label: string,
    max: number,
    extra: Partial<TextFieldProps> = {},
  ): TextFieldProps => ({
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
    slotProps: { htmlInput: { maxLength: max } },
  })

  const select = (name: 'complaintType' | 'priority', label: string, options: Option<string>[]) => (
    <TextField
      select
      name={name}
      label={label}
      required
      value={values[name]}
      onChange={(event) => setField(name, event.target.value as RequestForm[typeof name])}
      onBlur={() => checkField(name)}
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
      <Hero />

      <Container
        maxWidth={false}
        sx={{
          maxWidth: 1120,
          mt: { xs: -5, md: -7 },
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '240px minmax(0, 1fr)', lg: '272px minmax(0, 1fr)' },
          columnGap: { md: 5, lg: 6 },
          alignItems: 'start',
        }}
      >
        <Box
          component="aside"
          aria-label="Progress and contact"
          sx={{
            display: { xs: 'none', md: 'block' },
            position: 'sticky',
            top: 24,
            pt: 11,
          }}
        >
          <FormProgress sections={progress} />
          <Box sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider' }}>
            <Typography component="h2" variant="h3">
              Something urgent?
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
              Send the form, then call us on{' '}
              <Link href={SUPPORT_PHONE.href} sx={{ whiteSpace: 'nowrap' }}>
                {SUPPORT_PHONE.label}
              </Link>{' '}
              or write to <Link href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</Link>.
            </Typography>
          </Box>
        </Box>

        <Box sx={{ maxWidth: { xs: 720, md: 'none' }, width: '100%', mx: 'auto' }}>
          <Box role="status" aria-live="assertive" sx={visuallyHidden}>
            {announcement}
          </Box>

          {formError && (
            <Alert
              ref={alertRef}
              tabIndex={-1}
              severity="error"
              variant="filled"
              sx={{ mb: 2.5, outline: 'none' }}
              onClose={() => setFormError(null)}
              action={
                formError.retry ? (
                  <Button color="inherit" size="small" variant="outlined" onClick={() => formRef.current?.requestSubmit()}>
                    Try again
                  </Button>
                ) : undefined
              }
            >
              <AlertTitle>{formError.title}</AlertTitle>
              {formError.detail}
            </Alert>
          )}

          <Paper
            component="form"
            ref={formRef}
            noValidate
            onSubmit={handleSubmit}
            aria-label="Support request"
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 3,
              boxShadow: '0 1px 2px rgba(29, 26, 36, 0.06), 0 24px 48px -24px rgba(54, 21, 90, 0.28)',
            }}
          >
            <FormSection id={SECTIONS[0].id} step={1} title={SECTIONS[0].title} description={SECTIONS[0].description}>
              <TextField {...text('customerName', 'Full name', 100, { autoComplete: 'name' })} />
              <TextField {...text('email', 'Email', 255, { type: 'email', autoComplete: 'email' })} />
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
                  placeholder: '+91 98765 43210',
                })}
              />
              <TextField {...text('organizationName', 'Organization', 150, { autoComplete: 'organization' })} />
            </FormSection>

            <FormSection id={SECTIONS[1].id} step={2} title={SECTIONS[1].title} description={SECTIONS[1].description}>
              <TextField
                {...text('cloudUsername', 'Cloud username', 100, {
                  helperText: errors.cloudUsername || 'The account name you log in with.',
                })}
              />
              <TextField
                {...text('serverNameOrIp', 'Server name or IP address', 100, {
                  placeholder: 'srv-cx-01 or 192.168.4.10',
                })}
              />
            </FormSection>

            <FormSection id={SECTIONS[2].id} step={3} title={SECTIONS[2].title} description={SECTIONS[2].description}>
              {select('complaintType', 'Request type', COMPLAINT_TYPES)}
              {select('priority', 'Priority', PRIORITIES)}
              <TextField {...text('subject', 'Subject', 200)} sx={fullWidth} />
              <TextField
                {...text('message', 'Message', MESSAGE_MAX, {
                  multiline: true,
                  minRows: 6,
                  placeholder: 'What happened, when it started, and what you have already tried.',
                })}
                sx={fullWidth}
                helperText={
                  <Box component="span" sx={{ display: 'flex', gap: 2 }}>
                    <span>{errors.message}</span>
                    <Box
                      component="span"
                      sx={{ ml: 'auto', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
                    >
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
              data-bottom-bar
              sx={{
                position: 'sticky',
                bottom: 0,
                zIndex: 2,
                px: { xs: 2.5, sm: 4 },
                py: { xs: 1.5, sm: 2.5 },
                borderTop: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
                borderBottomLeftRadius: 'inherit',
                borderBottomRightRadius: 'inherit',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                boxShadow: { xs: '0 -8px 16px -12px rgba(29, 26, 36, 0.25)', md: 'none' },
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: { md: 'none' } }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                    {completed} of {SECTIONS.length} sections complete
                  </Typography>
                  <Box aria-hidden sx={{ mt: 0.75, height: 4, borderRadius: 2, bgcolor: 'divider', overflow: 'hidden' }}>
                    <Box
                      sx={{
                        height: '100%',
                        width: `${(completed / SECTIONS.length) * 100}%`,
                        bgcolor: completed === SECTIONS.length ? 'success.main' : 'primary.main',
                        transition: 'width 150ms ease-out',
                      }}
                    />
                  </Box>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', md: 'block' } }}>
                  We'll email you a confirmation with your ticket number.
                </Typography>
              </Box>
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting}
                startIcon={submitting ? <CircularProgress size={18} color="inherit" aria-hidden /> : null}
                sx={{ flexShrink: 0, minWidth: { xs: 0, sm: 184 } }}
              >
                {submitting ? 'Submitting…' : 'Submit request'}
              </Button>
            </Box>
          </Paper>
        </Box>
      </Container>
    </>
  )
}

function Hero() {
  return (
    <Box sx={{ bgcolor: 'band.main', color: 'band.text', pb: { xs: 9, md: 12 } }}>
      <Container
        maxWidth={false}
        sx={{
          maxWidth: 1120,
          pt: { xs: 3, sm: 5, md: 6 },
          display: 'grid',
          gridTemplateColumns: { md: 'minmax(0, 1fr) 340px', lg: 'minmax(0, 1fr) 400px' },
          columnGap: 6,
          alignItems: 'center',
        }}
      >
        <Box>
          <Typography variant="h1">Request cloud support</Typography>
          <Typography sx={{ mt: 1.5, color: 'band.muted', fontSize: { sm: '1.0625rem' }, maxWidth: 560 }}>
            Tell us what's wrong with your server, account or order. Your request goes straight to
            the CompWeb support team.
          </Typography>
          <Box
            component="ul"
            sx={{
              listStyle: 'none',
              p: 0,
              m: 0,
              mt: { xs: 2.5, sm: 3 },
              display: 'flex',
              flexWrap: 'wrap',
              columnGap: 3,
              rowGap: 1,
            }}
          >
            <Reassurance icon={<ConfirmationNumberOutlinedIcon />}>
              You'll get a ticket number straight away
            </Reassurance>
            <Reassurance icon={<MarkEmailReadOutlinedIcon />}>
              Confirmation by email, with a copy to anyone you CC
            </Reassurance>
            <Reassurance icon={<SupportAgentOutlinedIcon />}>Replies come by email</Reassurance>
          </Box>
        </Box>
        {/* A CSS background inside a media query, so phones never download it */}
        <Box
          aria-hidden
          sx={{
            display: { xs: 'none', md: 'block' },
            position: 'relative',
            aspectRatio: '3 / 2',
            borderRadius: 3,
            backgroundImage: { md: `url(${serverRack})` },
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.12), 0 24px 48px -16px rgba(10, 4, 20, 0.5)',
          }}
        >
          <StatusPreview />
        </Box>
      </Container>
    </Box>
  )
}

function Reassurance({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        fontSize: '0.9375rem',
        '& svg': { fontSize: 20, color: 'band.muted' },
      }}
    >
      {icon}
      {children}
    </Box>
  )
}
