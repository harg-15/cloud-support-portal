import type { CommentType, ComplaintType, Priority, Role, TicketStatus } from '../types.ts'
import { pngSize, type Rgb } from './mock-images.ts'

// All people and companies below are made up.
const FIRST_NAMES = [
  'Rahul', 'Priya', 'Amit', 'Sneha', 'Vikram', 'Ananya', 'Arjun', 'Kavya', 'Rohan', 'Neha',
  'Siddharth', 'Pooja', 'Karthik', 'Divya', 'Aditya', 'Meera', 'Suresh', 'Lakshmi', 'Nikhil',
  'Ishita', 'Manoj', 'Shreya', 'Varun', 'Anjali', 'Harish', 'Deepika', 'Gaurav', 'Ritu',
]
const LAST_NAMES = [
  'Sharma', 'Verma', 'Iyer', 'Nair', 'Reddy', 'Patel', 'Gupta', 'Menon', 'Kulkarni', 'Joshi',
  'Rao', 'Banerjee', 'Singh', 'Agarwal', 'Desai', 'Pillai', 'Bhat', 'Mehta', 'Kapoor', 'Saxena',
]
const ORGANIZATIONS: [string, string, string][] = [
  ['Sahyadri Logistics', 'sahyadri-logistics.example.in', 'sahyadri'],
  ['Kaveri Textiles', 'kaveritex.example.in', 'kaveri'],
  ['Nilgiri Health Labs', 'nilgirilabs.example.in', 'nilgiri'],
  ['Ganga Agro Foods', 'gangaagro.example.in', 'gangaagro'],
  ['Vindhya Software Services', 'vindhyasoft.example.in', 'vindhya'],
  ['Coromandel Retail', 'coromandelretail.example.in', 'coromandel'],
  ['Aravali Infra Projects', 'aravali-infra.example.in', 'aravali'],
  ['Deccan EduTech', 'deccanedu.example.in', 'deccanedu'],
  ['Malabar Spice Exports', 'malabarspice.example.in', 'malabar'],
  ['Narmada Finserv', 'narmadafin.example.in', 'narmada'],
  ['Thar Solar Energy', 'tharsolar.example.in', 'tharsolar'],
  ['Konkan Marine Traders', 'konkanmarine.example.in', 'konkan'],
]

const REQUESTS = [
  {
    type: 'COMPLAINT',
    subject: 'Server Slow Performance',
    message:
      'Since this morning our application server has been responding very slowly. Pages that normally load in about a second are taking 15–20 seconds.\n\nCPU on the monitoring graph stays above 90% most of the time. We have not deployed anything this week. Can you check whether something is wrong on the host?',
    files: ['cpu-usage.png', 'slow-page.png'],
  },
  {
    type: 'COMPLAINT',
    subject: 'Unable to connect over SSH',
    message:
      "SSH to the server times out from our office network since last night. The website on 443 is still reachable, so the VM itself looks up.\n\nWe haven't changed any firewall rules on our side.",
    files: ['ssh-timeout.png'],
  },
  {
    type: 'COMPLAINT',
    subject: 'Website down after reboot',
    message:
      "We restarted the VM from the control panel around 10:30 and the site hasn't come back. It looks like nginx isn't starting on boot.\n\nThis is our production website, so please treat it as urgent.",
    files: ['502-error.png'],
  },
  {
    type: 'COMPLAINT',
    subject: 'Disk almost full on database server',
    message:
      "The data disk on our DB server is at 97%. We've cleared old logs but it keeps filling up.\n\nWe need help finding what is using the space, and a quote to extend the disk by 200 GB.",
    files: ['disk-usage.png'],
  },
  {
    type: 'COMPLAINT',
    subject: 'Nightly snapshot failing',
    message:
      'The scheduled snapshot for this server has failed three nights in a row. The panel only says "Snapshot failed" with no further detail.',
    files: ['snapshot-failed.png'],
  },
  {
    type: 'COMPLAINT',
    subject: 'SSL certificate did not auto-renew',
    message:
      'Browsers are showing a certificate warning on our customer portal since this morning. Auto-renewal was enabled on the panel. Please renew it or tell us what we need to fix.',
    files: ['certificate-warning.png'],
  },
  {
    type: 'COMPLAINT',
    subject: 'Outgoing emails bouncing',
    message:
      "Order confirmation mails sent from the app server are bouncing with '550 rejected'. It started yesterday afternoon. Could our IP be on a block list?",
    files: [],
  },
  {
    type: 'PURCHASE_ORDER',
    subject: 'PO for two additional VMs',
    message:
      'Please find our purchase order for two additional 4 vCPU / 16 GB VMs for the staging environment. The PO number is on the attached scan.\n\nKindly share the proforma invoice so we can process payment.',
    files: ['purchase-order.png'],
  },
  {
    type: 'PURCHASE_ORDER',
    subject: 'Renewal of annual cloud plan',
    message:
      'Our annual plan expires at the end of this month. We would like to renew on the same configuration. Please send the renewal invoice with GST details.',
    files: [],
  },
  {
    type: 'PURCHASE_ORDER',
    subject: 'Upgrade storage to 1 TB',
    message:
      'We want to upgrade block storage on the file server from 500 GB to 1 TB. Please confirm the revised monthly cost and whether a downtime window is needed.',
    files: [],
  },
  {
    type: 'REQUIREMENT',
    subject: 'Static IP for payment gateway whitelisting',
    message:
      'Our payment gateway provider needs a fixed outbound IP to whitelist. Please allocate a static IP to the app server and share it with us.',
    files: [],
  },
  {
    type: 'REQUIREMENT',
    subject: 'Open port 8443 on firewall',
    message:
      'Please open inbound TCP 8443 on the cloud firewall for this server. It is needed for our vendor’s admin console. Source can be restricted to the IP ranges in the screenshot.',
    files: ['ip-ranges.png'],
  },
  {
    type: 'REQUIREMENT',
    subject: 'Add a new user to the cloud panel',
    message:
      'Please create a panel login for our new system administrator with read and restart permissions only. Name and email are in CC.',
    files: [],
  },
  {
    type: 'REQUIREMENT',
    subject: 'Enable daily database backups',
    message:
      'We would like daily backups of the database server with 14 days of retention. Please let us know the additional cost.',
    files: [],
  },
  {
    type: 'REQUIREMENT',
    subject: 'Set up a staging environment',
    message:
      'We need a copy of the production setup for testing, same OS and software versions, but a smaller VM is fine. Please share the options.',
    files: [],
  },
]

const ACCENTS: Rgb[] = [
  [30, 58, 138],
  [22, 163, 74],
  [194, 65, 12],
  [124, 58, 237],
  [2, 132, 199],
]

const DAY = 24 * 60 * 60 * 1000

export interface MockAttachment {
  id: number
  originalFileName: string
  contentType: string
  sizeBytes: number
  image: { width: number; height: number; accent: Rgb; seed: number }
}

export interface MockTicket {
  id: number
  ticketNo: string
  customerName: string
  email: string
  ccEmails: string | null
  priority: Priority
  complaintType: ComplaintType
  contactNo: string
  organizationName: string
  cloudUsername: string
  serverNameOrIp: string
  subject: string
  message: string
  status: TicketStatus
  createdAt: string
  updatedAt: string
  attachments: MockAttachment[]
}

export interface MockComment {
  id: number
  ticketId: number
  type: CommentType
  body: string
  authorName: string
  createdAt: string
}

export interface MockMember {
  id: number
  name: string
  email: string
  password: string
  role: Role
  active: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
  createdAt: string
}

export interface MockData {
  team: MockMember[]
  tickets: MockTicket[]
  comments: MockComment[]
}

function random(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pad(value: number, length = 2) {
  return String(value).padStart(length, '0')
}

export function createSeedData(now = Date.now(), count = 60): MockData {
  const rand = random(20261203)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]
  const chance = (p: number) => rand() < p

  const drafts = Array.from({ length: count }, (_, index) => {
    // A few tickets from today, the rest spread over the last six weeks
    const daysAgo = index < 4 ? 0 : Math.floor(rand() * 42)
    const created = new Date(now - daysAgo * DAY)
    created.setHours(9 + Math.floor(rand() * 9), Math.floor(rand() * 60), Math.floor(rand() * 60), 0)
    if (created.getTime() > now) created.setTime(now - Math.floor(rand() * 3600_000))
    return { created, daysAgo }
  })
  drafts.sort((a, b) => a.created.getTime() - b.created.getTime())

  const perDay = new Map<string, number>()
  let attachmentId = 1

  const tickets: MockTicket[] = drafts.map(({ created, daysAgo }, index) => {
    const first = pick(FIRST_NAMES)
    const last = pick(LAST_NAMES)
    const [organizationName, domain, slug] = pick(ORGANIZATIONS)
    const request = pick(REQUESTS)

    const day = `${created.getFullYear()}${pad(created.getMonth() + 1)}${pad(created.getDate())}`
    const sequence = (perDay.get(day) ?? 0) + 1
    perDay.set(day, sequence)

    let status: TicketStatus
    if (daysAgo <= 1) status = chance(0.7) ? 'OPEN' : 'IN_PROGRESS'
    else if (daysAgo <= 10) status = pick<TicketStatus>(['OPEN', 'IN_PROGRESS', 'IN_PROGRESS', 'RESOLVED'])
    else status = pick<TicketStatus>(['RESOLVED', 'RESOLVED', 'CLOSED', 'IN_PROGRESS', 'OPEN'])

    const sinceCreated = Math.min(now - created.getTime(), 30 * 3600_000)
    const updated =
      status === 'OPEN' ? created : new Date(created.getTime() + sinceCreated * (0.2 + rand() * 0.6))

    const cc = chance(0.3)
      ? [`it@${domain}`, chance(0.4) ? `ops@${domain}` : null].filter(Boolean).join(',')
      : null

    const files = request.files.length && chance(0.75) ? request.files : []
    const attachments = files.map((originalFileName: string, i: number) => {
      const width = 360 + ((index * 37 + i * 53) % 5) * 40
      const height = 220 + ((index * 17 + i * 29) % 4) * 30
      return {
        id: attachmentId++,
        originalFileName,
        contentType: 'image/png',
        sizeBytes: pngSize(width, height),
        image: { width, height, accent: ACCENTS[(index + i) % ACCENTS.length], seed: index + i + 3 },
      }
    })

    const phone = `9${Math.floor(rand() * 1e9)
      .toString()
      .padStart(9, '0')}`

    return {
      id: index + 1,
      ticketNo: `CW-${day}-${pad(sequence, 4)}`,
      customerName: `${first} ${last}`,
      email: `${first}.${last}@${domain}`.toLowerCase(),
      ccEmails: cc,
      priority: pick<Priority>(['LOW', 'MEDIUM', 'MEDIUM', 'HIGH']),
      complaintType: request.type as ComplaintType,
      contactNo: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`,
      organizationName,
      cloudUsername: `${slug}-${pick(['prod', 'admin', 'ops'])}`,
      serverNameOrIp: chance(0.5)
        ? `srv-${slug}-${pad(1 + Math.floor(rand() * 4))}`
        : `10.${20 + Math.floor(rand() * 10)}.${Math.floor(rand() * 255)}.${1 + Math.floor(rand() * 254)}`,
      subject: request.subject,
      message: request.message,
      status,
      createdAt: created.toISOString(),
      updatedAt: updated.toISOString(),
      attachments,
    }
  })

  return {
    team: [
      member(1, 'Support Admin', 'admin@compwebsol.in', 'admin123', 'ADMIN', now - 40 * DAY),
      member(2, 'Ankit Rao', 'ankit.rao@compwebsol.in', 'agent-password', 'AGENT', now - 30 * DAY),
      member(3, 'Farah Khan', 'farah.khan@compwebsol.in', 'agent-password', 'AGENT', now - 20 * DAY),
    ],
    tickets,
    comments: createComments(tickets),
  }
}

const STAFF = ['Support Admin', 'Ankit Rao', 'Farah Khan']

function member(id: number, name: string, email: string, password: string, role: Role, created: number): MockMember {
  return {
    id,
    name,
    email,
    password,
    role,
    active: true,
    mustChangePassword: false,
    lastLoginAt: new Date(created + 5 * DAY).toISOString(),
    createdAt: new Date(created).toISOString(),
  }
}

const NOTES = [
  'Checked the host: CPU, memory and disk look normal from our side. Asked the network team to look at the route from their office.',
  'Customer called to follow up. Told them we are on it and will reply by email today.',
  'Same account had a similar issue last month. Checking whether the earlier fix was undone.',
  'Needs a change window. Proposed tonight after 10 PM, waiting for the customer to confirm.',
]

function replyText(name: string, kind: 'first' | 'fixed') {
  const body =
    kind === 'first'
      ? 'Thank you for the details. We are looking into this and will update you shortly.'
      : 'This should be sorted now. Please check on your side and let us know if anything is still not right.'
  return `Hello ${name},\n\n${body}\n\nRegards,\nCompWeb Cloud Support`
}

// Its own random sequence, so adding comments doesn't change the generated tickets
function createComments(tickets: MockTicket[]) {
  const rand = random(20261210)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]
  const comments: MockComment[] = []

  for (const ticket of tickets) {
    if (ticket.status === 'OPEN') continue
    const start = new Date(ticket.createdAt).getTime()
    const end = new Date(ticket.updatedAt).getTime()
    const at = (share: number) => new Date(start + (end - start) * share).toISOString()
    const add = (type: CommentType, body: string, share: number) =>
      comments.push({ id: comments.length + 1, ticketId: ticket.id, type, body, authorName: pick(STAFF), createdAt: at(share) })

    const firstName = ticket.customerName.split(' ')[0]
    add('INTERNAL_NOTE', pick(NOTES), 0.25)
    add('CUSTOMER_REPLY', replyText(firstName, 'first'), 0.5)
    if (ticket.status === 'RESOLVED' || ticket.status === 'CLOSED') {
      add('CUSTOMER_REPLY', replyText(firstName, 'fixed'), 0.95)
    }
  }
  return comments
}
