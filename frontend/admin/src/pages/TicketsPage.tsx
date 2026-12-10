import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { DataGrid, type GridColDef, type GridSortDirection } from '@mui/x-data-grid'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Snackbar from '@mui/material/Snackbar'
import Tooltip from '@mui/material/Tooltip'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import AttachFileIcon from '@mui/icons-material/AttachFile'
import FilterAltOffOutlinedIcon from '@mui/icons-material/FilterAltOffOutlined'
import { listTickets } from '../api/tickets.ts'
import PageHeader from '../components/PageHeader.tsx'
import PriorityChip from '../components/PriorityChip.tsx'
import SearchField from '../components/SearchField.tsx'
import StatusChip from '../components/StatusChip.tsx'
import useRequest, { AUTO_REFRESH_MS } from '../hooks/useRequest.ts'
import { formatDateTime } from '../utils/format.ts'
import { PRIORITIES, STATUSES } from '../utils/labels.ts'
import { PAGE_SIZES, readTicketQuery, writeTicketQuery } from '../utils/ticketQuery.ts'
import TicketCards from '../components/TicketCards.tsx'
import type { Priority, TicketListItem, TicketQuery, TicketStatus } from '../types.ts'

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const

function TicketLink({ row, children }: { row: TicketListItem; children: ReactNode }) {
  return (
    <Link
      component={RouterLink}
      to={`/tickets/${row.id}`}
      state={{ fromList: true }}
      underline="hover"
      onClick={(event) => event.stopPropagation()}
      sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
    >
      {children}
    </Link>
  )
}

function TwoLines({ primary, secondary }: { primary: ReactNode; secondary: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0, lineHeight: 1.35 }}>
      <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{primary}</Box>
      <Typography
        variant="body2"
        color="text.secondary"
        noWrap
        sx={{ fontSize: '0.8125rem', lineHeight: 1.35 }}
      >
        {secondary}
      </Typography>
    </Box>
  )
}

// Narrower screens fold columns together instead of scrolling sideways
function buildColumns({ compact, inlineEmail }: { compact: boolean; inlineEmail: boolean }): GridColDef<TicketListItem>[] {
  const ticketColumn: GridColDef<TicketListItem> = compact
    ? {
        field: 'ticketNo',
        headerName: 'Ticket',
        flex: 1,
        minWidth: 180,
        cellClassName: 'cell--stack',
        renderCell: ({ row }) => (
          <TwoLines primary={<TicketLink row={row}>{row.ticketNo}</TicketLink>} secondary={row.subject} />
        ),
      }
    : {
        field: 'ticketNo',
        headerName: 'Ticket ID',
        width: 156,
        renderCell: ({ row }) => <TicketLink row={row}>{row.ticketNo}</TicketLink>,
      }

  return [
    ticketColumn,
    {
      field: 'customerName',
      headerName: 'Customer',
      flex: 1,
      minWidth: inlineEmail ? 200 : 140,
      cellClassName: inlineEmail ? 'cell--stack' : undefined,
      renderCell: inlineEmail
        ? ({ row }) => <TwoLines primary={row.customerName} secondary={row.email} />
        : undefined,
    },
    { field: 'email', headerName: 'Email', flex: 1.1, minWidth: 190 },
    { field: 'subject', headerName: 'Subject', flex: 1.4, minWidth: 170 },
    {
      field: 'priority',
      headerName: 'Priority',
      width: 96,
      sortable: false,
      renderCell: ({ row }) => <PriorityChip priority={row.priority} />,
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 118,
      sortable: false,
      renderCell: ({ row }) => <StatusChip status={row.status} />,
    },
    {
      field: 'attachmentCount',
      headerName: 'Attachments',
      width: 64,
      sortable: false,
      align: 'center',
      headerAlign: 'center',
      renderHeader: () => (
        <Tooltip title="Attachments">
          <Box component="span" sx={{ display: 'inline-flex' }}>
            <AttachFileIcon aria-hidden sx={{ fontSize: 18, transform: 'rotate(45deg)', color: 'text.secondary' }} />
            <Box component="span" sx={visuallyHidden}>
              Attachments
            </Box>
          </Box>
        </Tooltip>
      ),
      renderCell: ({ value }) =>
        value ? (
          <Box
            component="span"
            aria-label={`${value} attachment${value === 1 ? '' : 's'}`}
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: 'text.secondary' }}
          >
            <AttachFileIcon sx={{ fontSize: 15, transform: 'rotate(45deg)' }} aria-hidden />
            {value}
          </Box>
        ) : (
          <Box component="span" aria-label="No attachments" sx={{ color: 'text.disabled' }}>
            –
          </Box>
        ),
    },
    {
      field: 'createdAt',
      headerName: 'Created On',
      width: 176,
      valueFormatter: (value: string) => formatDateTime(value),
    },
  ]
}

declare module '@mui/x-data-grid' {
  interface NoRowsOverlayPropsOverrides {
    filtered: boolean
    onClear: () => void
  }
}

function NoTickets({ filtered = false, onClear }: { filtered?: boolean; onClear?: () => void }) {
  return (
    <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center', p: 3 }}>
      <Box>
        <Typography sx={{ fontWeight: 500 }}>
          {filtered ? 'No tickets match your filters' : 'No support requests yet'}
        </Typography>
        {filtered && (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Try a different search, or clear the filters to see every ticket.
            </Typography>
            <Button size="small" onClick={onClear} sx={{ mt: 1.5 }}>
              Clear filters
            </Button>
          </>
        )}
      </Box>
    </Box>
  )
}

export default function TicketsPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  // A message handed over by another page, e.g. "Ticket … deleted." after a delete
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const theme = useTheme()
  const belowXl = useMediaQuery(theme.breakpoints.down('xl'))
  const belowLg = useMediaQuery(theme.breakpoints.down('lg'))
  const belowMd = useMediaQuery(theme.breakpoints.down('md'))
  const belowSm = useMediaQuery(theme.breakpoints.down('sm'))
  const columns = useMemo(
    () => buildColumns({ compact: belowSm, inlineEmail: belowXl }),
    [belowSm, belowXl],
  )

  const query = useMemo(() => readTicketQuery(searchParams), [searchParams])
  const { page, size, search, status, priority, sort } = query
  const filtered = Boolean(search || status || priority)

  const load = useCallback(
    () => listTickets({ page, size, search, status, priority, sort }),
    [page, size, search, status, priority, sort],
  )
  const { data, loading, error, retry } = useRequest(load, { refreshEvery: AUTO_REFRESH_MS })

  const update = useCallback(
    (changes: Partial<TicketQuery>, { replace = false } = {}) => {
      // Any change other than paging starts again from the first page
      const resetPage = !('page' in changes)
      const next = { ...readTicketQuery(searchParams), ...changes, ...(resetPage && { page: 0 }) }
      const search = writeTicketQuery(next)
      navigate({ search: search ? `?${search}` : '' }, { replace })
    },
    [searchParams, navigate],
  )

  const handleSearch = useCallback((value: string) => update({ search: value }, { replace: true }), [update])

  // A stale link can point past the last page, e.g. after filters shrink the list
  const totalPages = data?.page.totalPages ?? 0
  useEffect(() => {
    if (!loading && totalPages > 0 && page >= totalPages) {
      update({ page: totalPages - 1 }, { replace: true })
    }
  }, [loading, page, totalPages, update])

  // Stable objects: the grid treats a new sortModel as a sort change and jumps to page 1
  const sortModel = useMemo(() => {
    const [field, direction] = sort.split(',')
    return [{ field, sort: direction as GridSortDirection }]
  }, [sort])
  const paginationModel = useMemo(() => ({ page, pageSize: size }), [page, size])
  const total = data?.page.totalElements

  function openTicket(id: number | string) {
    navigate(`/tickets/${id}`, { state: { fromList: true } })
  }

  function clearFilters() {
    update({ search: '', status: '', priority: '' })
  }

  return (
    <>
      <PageHeader
        title="Support Requests"
        subtitle={
          total === undefined
            ? 'Loading tickets…'
            : filtered
              ? `${total} matching ${total === 1 ? 'ticket' : 'tickets'}`
              : `${total} ${total === 1 ? 'ticket' : 'tickets'} in total`
        }
      />

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={retry}>
              Retry
            </Button>
          }
        >
          Couldn't load tickets. {error.detail}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ overflow: 'hidden', borderRadius: 3 }}>
        <Box
          role="search"
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1.5,
            p: 2,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <SearchField
            value={search}
            onSearch={handleSearch}
            label="Search"
            placeholder="Ticket ID, name or email"
            sx={{ width: { xs: '100%', sm: 300 } }}
          />
          <TextField
            select
            size="small"
            fullWidth={false}
            label="Status"
            value={status}
            onChange={(event) => update({ status: event.target.value as TicketStatus | '' })}
            sx={{ minWidth: 150, flex: { xs: 1, sm: 'none' } }}
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">All statuses</MenuItem>
            {Object.entries(STATUSES).map(([value, { label }]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            fullWidth={false}
            label="Priority"
            value={priority}
            onChange={(event) => update({ priority: event.target.value as Priority | '' })}
            sx={{ minWidth: 140, flex: { xs: 1, sm: 'none' } }}
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">All priorities</MenuItem>
            {Object.entries(PRIORITIES).map(([value, { label }]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <Button
            onClick={clearFilters}
            disabled={!filtered}
            startIcon={<FilterAltOffOutlinedIcon />}
            sx={{ ml: { sm: 'auto' } }}
          >
            Clear filters
          </Button>
        </Box>

        {belowSm ? (
          <TicketCards
            tickets={data?.content}
            loading={loading}
            page={page}
            totalPages={totalPages}
            sort={sort}
            filtered={filtered}
            onPage={(next) => update({ page: next })}
            onSort={(next) => update({ sort: next })}
            onClear={clearFilters}
          />
        ) : (
        <DataGrid
          aria-label="Support requests"
          rows={data?.content ?? []}
          columns={columns}
          rowCount={total ?? 0}
          loading={loading}
          autoHeight
          paginationMode="server"
          sortingMode="server"
          paginationModel={paginationModel}
          onPaginationModelChange={(model) =>
            update(
              model.pageSize !== size ? { size: model.pageSize } : { page: model.page },
            )
          }
          pageSizeOptions={PAGE_SIZES}
          sortingOrder={['asc', 'desc']}
          sortModel={sortModel}
          onSortModelChange={(model) => {
            const [first] = model
            update({ sort: first?.sort ? `${first.field},${first.sort}` : 'createdAt,desc' })
          }}
          columnVisibilityModel={{
            email: !belowXl,
            createdAt: !belowLg,
            attachmentCount: !belowMd,
            priority: !belowMd,
            customerName: !belowSm,
            subject: !belowSm,
          }}
          onRowClick={({ id }) => openTicket(id)}
          onCellKeyDown={({ id }, event) => {
            if (event.key === 'Enter') openTicket(id)
          }}
          disableColumnMenu
          disableColumnFilter
          disableRowSelectionOnClick
          slots={{ noRowsOverlay: NoTickets }}
          slotProps={{ noRowsOverlay: { filtered, onClear: clearFilters } }}
          sx={{
            border: 0,
            borderRadius: 0,
            '--DataGrid-overlayHeight': '240px',
            '--DataGrid-containerBackground': 'var(--mui-palette-background-default)',
            '--DataGrid-rowBorderColor': 'var(--mui-palette-divider)',
            '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 600, color: 'text.secondary' },
            '& .MuiDataGrid-row:hover': { bgcolor: 'action.hover' },
            '& .MuiDataGrid-row': { cursor: 'pointer' },
            '& .cell--stack': { display: 'flex', alignItems: 'center' },
            '& .MuiDataGrid-cell:focus, & .MuiDataGrid-columnHeader:focus': { outlineOffset: -2 },
          }}
        />
        )}
      </Paper>

      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={4000}
        onClose={(_event, reason) => reason !== 'clickaway' && setNotice(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {notice ? (
          <Alert severity="success" variant="filled" onClose={() => setNotice(null)} sx={{ width: '100%' }}>
            {notice}
          </Alert>
        ) : undefined}
      </Snackbar>
    </>
  )
}
