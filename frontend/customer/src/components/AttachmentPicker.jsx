import { useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { alpha } from '@mui/material/styles'
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import CloseIcon from '@mui/icons-material/Close'
import { formatFileSize } from '../utils/format.js'
import { ALLOWED_FILE_TYPES, MAX_FILES, MAX_TOTAL_BYTES } from '../utils/validation.js'

export default function AttachmentPicker({ items, errors, onAdd, onRemove, disabled }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  const totalBytes = items.reduce((sum, item) => sum + item.file.size, 0)
  const full = items.length >= MAX_FILES

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    if (!disabled && event.dataTransfer.files.length) onAdd(event.dataTransfer.files)
  }

  return (
    <Box>
      <Typography id="attachments-label" variant="body2" sx={{ fontWeight: 500, mb: 1 }}>
        Screenshots
      </Typography>

      <Box
        role="group"
        aria-labelledby="attachments-label"
        aria-describedby="attachments-hint attachments-usage"
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        sx={(theme) => ({
          border: '1px dashed',
          borderColor: dragging ? 'primary.main' : theme.palette.grey[400],
          borderRadius: 1,
          bgcolor: dragging ? alpha(theme.palette.primary.main, 0.04) : theme.palette.grey[50],
          px: 2,
          py: 3,
          textAlign: 'center',
          transition: 'border-color 120ms, background-color 120ms',
        })}
      >
        <Button
          variant="outlined"
          startIcon={<AddPhotoAlternateOutlinedIcon />}
          onClick={() => inputRef.current?.click()}
          disabled={disabled || full}
          sx={{ bgcolor: 'background.paper' }}
        >
          Add images
        </Button>
        <Typography
          id="attachments-hint"
          variant="body2"
          color="text.secondary"
          sx={{ mt: 1.25, display: { xs: 'none', sm: 'block' } }}
        >
          or drag and drop them here
        </Typography>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
          PNG or JPG · up to {MAX_FILES} files · {formatFileSize(MAX_TOTAL_BYTES)} in total
        </Typography>
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_FILE_TYPES.join(',')}
          multiple
          hidden
          data-testid="file-input"
          onChange={(event) => {
            onAdd(event.target.files)
            event.target.value = ''
          }}
        />
      </Box>

      <Typography
        id="attachments-usage"
        variant="caption"
        color="text.secondary"
        component="p"
        aria-live="polite"
        sx={{ mt: 1 }}
      >
        {items.length} of {MAX_FILES} files · {totalBytes ? formatFileSize(totalBytes) : '0 MB'} of{' '}
        {formatFileSize(MAX_TOTAL_BYTES)}
      </Typography>

      {errors.length > 0 && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          {errors.map((message) => (
            <div key={message}>{message}</div>
          ))}
        </Alert>
      )}

      {items.length > 0 && (
        <Box
          component="ul"
          sx={{
            listStyle: 'none',
            p: 0,
            m: 0,
            mt: 1.5,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            gap: 1.25,
          }}
        >
          {items.map(({ id, file, previewUrl }) => (
            <Box
              component="li"
              key={id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                p: 1,
                pr: 0.5,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: 'background.paper',
              }}
            >
              <Box
                component="img"
                src={previewUrl}
                alt=""
                sx={{
                  width: 48,
                  height: 48,
                  objectFit: 'cover',
                  borderRadius: 0.75,
                  flexShrink: 0,
                  bgcolor: 'grey.100',
                }}
              />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" noWrap title={file.name}>
                  {file.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatFileSize(file.size)}
                </Typography>
              </Box>
              <IconButton
                size="small"
                aria-label={`Remove ${file.name}`}
                onClick={() => onRemove(id)}
                disabled={disabled}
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
