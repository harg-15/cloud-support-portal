import { useRef, useState, type DragEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import type { Attachment } from '../hooks/useAttachments.ts'
import { formatFileSize } from '../utils/format.ts'
import { ALLOWED_FILE_TYPES, MAX_FILES, MAX_TOTAL_BYTES } from '../utils/validation.ts'

interface Props {
  items: Attachment[]
  errors: string[]
  onAdd: (files: FileList | File[]) => void
  onRemove: (id: number) => void
  disabled?: boolean
}

function hasFiles(event: DragEvent) {
  return Array.from(event.dataTransfer.types).includes('Files')
}

export default function AttachmentPicker({ items, errors, onAdd, onRemove, disabled = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  // dragenter and dragleave fire for every child, so count them instead of toggling
  const depth = useRef(0)
  const [dragging, setDragging] = useState(false)

  const totalBytes = items.reduce((sum, item) => sum + item.file.size, 0)
  const full = items.length >= MAX_FILES
  const usedPercent = Math.min(100, (totalBytes / MAX_TOTAL_BYTES) * 100)

  function handleDragEnter(event: DragEvent) {
    if (!hasFiles(event)) return
    event.preventDefault()
    depth.current += 1
    if (!disabled) setDragging(true)
  }

  function handleDragLeave() {
    depth.current = Math.max(0, depth.current - 1)
    if (depth.current === 0) setDragging(false)
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    depth.current = 0
    setDragging(false)
    if (!disabled && event.dataTransfer.files.length) onAdd(event.dataTransfer.files)
  }

  return (
    <Box>
      <Typography id="attachments-label" component="h3" variant="h3">
        Screenshots{' '}
        <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
          (optional)
        </Box>
      </Typography>

      <Box
        role="group"
        aria-labelledby="attachments-label"
        aria-describedby="attachments-hint attachments-usage"
        data-testid="drop-zone"
        data-dragging={dragging || undefined}
        onDragEnter={handleDragEnter}
        onDragOver={(event) => {
          if (hasFiles(event)) event.preventDefault()
        }}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        sx={{
          mt: 1.25,
          border: '2px dashed',
          borderColor: dragging ? 'primary.main' : 'field.border',
          borderRadius: 3,
          bgcolor: dragging ? 'action.selected' : 'transparent',
          px: 2,
          py: { xs: 3, sm: 4 },
          textAlign: 'center',
          transition: 'border-color 150ms ease-out, background-color 150ms ease-out',
        }}
      >
        <ImageOutlinedIcon aria-hidden sx={{ fontSize: 32, color: dragging ? 'primary.main' : 'text.secondary' }} />
        <Typography sx={{ mt: 1, fontWeight: 500 }}>
          {dragging ? 'Drop to attach' : (
            <>
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Drag screenshots here, or{' '}
              </Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>
                Add screenshots of the problem
              </Box>
            </>
          )}
        </Typography>
        <Button
          variant="outlined"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || full}
          sx={{ mt: 1.5 }}
        >
          Browse files
        </Button>
        <Typography id="attachments-hint" variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          PNG or JPG, up to {MAX_FILES} files and {formatFileSize(MAX_TOTAL_BYTES)} in total
        </Typography>
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_FILE_TYPES.join(',')}
          multiple
          hidden
          data-testid="file-input"
          onChange={(event) => {
            if (event.target.files) onAdd(event.target.files)
            event.target.value = ''
          }}
        />
      </Box>

      <Box sx={{ mt: 1.5 }}>
        <Box
          aria-hidden
          sx={{ height: 6, borderRadius: 3, bgcolor: 'divider', overflow: 'hidden' }}
        >
          <Box
            data-testid="usage-bar"
            sx={{
              height: '100%',
              width: `${usedPercent}%`,
              bgcolor: usedPercent > 90 ? 'warning.main' : 'primary.main',
              borderRadius: 3,
              transition: 'width 150ms ease-out',
            }}
          />
        </Box>
        <Typography
          id="attachments-usage"
          variant="body2"
          color="text.secondary"
          aria-live="polite"
          sx={{ mt: 0.75, fontVariantNumeric: 'tabular-nums' }}
        >
          {items.length} of {MAX_FILES} files · {totalBytes ? formatFileSize(totalBytes) : '0 MB'} of{' '}
          {formatFileSize(MAX_TOTAL_BYTES)}
        </Typography>
      </Box>

      {errors.length > 0 && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          {errors.length === 1 ? (
            errors[0]
          ) : (
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </Box>
          )}
        </Alert>
      )}

      {items.length > 0 && (
        <Box
          component="ul"
          aria-label="Attached screenshots"
          sx={{
            listStyle: 'none',
            p: 0,
            m: 0,
            mt: 2,
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' },
            gap: 1.5,
          }}
        >
          {items.map(({ id, file, previewUrl }) => (
            <Box
              component="li"
              key={id}
              sx={{
                position: 'relative',
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                overflow: 'hidden',
                bgcolor: 'background.paper',
              }}
            >
              <Box
                component="img"
                src={previewUrl}
                alt=""
                sx={{ display: 'block', width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', bgcolor: 'action.hover' }}
              />
              <Box sx={{ px: 1.25, py: 1 }}>
                <Typography variant="body2" noWrap title={file.name} sx={{ fontWeight: 500 }}>
                  {file.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {formatFileSize(file.size)}
                </Typography>
              </Box>
              <IconButton
                aria-label={`Remove ${file.name}`}
                onClick={() => onRemove(id)}
                disabled={disabled}
                sx={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  width: 44,
                  height: 44,
                  color: 'text.primary',
                  bgcolor: 'background.paper',
                  boxShadow: 1,
                  '&:hover': { bgcolor: 'background.paper' },
                }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}
