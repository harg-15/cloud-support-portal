import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'
import BrokenImageOutlinedIcon from '@mui/icons-material/BrokenImageOutlined'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import { getAttachmentBlob } from '../api/tickets.js'
import { formatFileSize } from '../utils/format.js'

const ALLOWED_TYPES = ['image/png', 'image/jpeg']

function saveFile(url, fileName) {
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
}

// The files need the bearer token, so they're fetched as blobs instead of
// pointing <img src> at the API.
export default function AttachmentGallery({ ticketId, attachments }) {
  const [urls, setUrls] = useState({})
  const [preview, setPreview] = useState(null)
  const ids = attachments.map((a) => a.id).join(',')

  useEffect(() => {
    let active = true
    const created = []
    for (const id of ids ? ids.split(',') : []) {
      getAttachmentBlob(ticketId, id).then(
        (blob) => {
          // Only ever render images, whatever the server sends back
          if (!ALLOWED_TYPES.includes(blob.type)) {
            if (active) setUrls((current) => ({ ...current, [id]: null }))
            return
          }
          const url = URL.createObjectURL(blob)
          if (!active) {
            URL.revokeObjectURL(url)
            return
          }
          created.push(url)
          setUrls((current) => ({ ...current, [id]: url }))
        },
        () => {
          if (active) setUrls((current) => ({ ...current, [id]: null }))
        },
      )
    }
    return () => {
      active = false
      created.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [ticketId, ids])

  if (attachments.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No attachments.
      </Typography>
    )
  }

  const previewUrl = preview ? urls[preview.id] : null

  return (
    <>
      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          gap: 2,
        }}
      >
        {attachments.map((file) => {
          const url = urls[file.id]
          const loaded = typeof url === 'string'
          return (
            <Box
              component="li"
              key={file.id}
              sx={{ border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}
            >
              <ButtonBase
                onClick={() => setPreview(file)}
                disabled={!loaded}
                aria-label={`Preview ${file.originalFileName}`}
                sx={{ display: 'block', width: '100%', aspectRatio: '4 / 3', bgcolor: 'grey.100' }}
              >
                {loaded ? (
                  <Box
                    component="img"
                    src={url}
                    alt=""
                    sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : url === null ? (
                  <Box
                    sx={{
                      height: '100%',
                      display: 'grid',
                      placeItems: 'center',
                      color: 'text.secondary',
                      textAlign: 'center',
                    }}
                  >
                    <Box>
                      <BrokenImageOutlinedIcon aria-hidden />
                      <Typography variant="caption" component="p">
                        Couldn't load image
                      </Typography>
                    </Box>
                  </Box>
                ) : (
                  <Skeleton variant="rectangular" width="100%" height="100%" />
                )}
              </ButtonBase>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: 1.5, pr: 0.5, py: 0.75 }}>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" noWrap title={file.originalFileName}>
                    {file.originalFileName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatFileSize(file.sizeBytes)}
                  </Typography>
                </Box>
                <IconButton
                  size="small"
                  aria-label={`Download ${file.originalFileName}`}
                  disabled={!loaded}
                  onClick={() => saveFile(url, file.originalFileName)}
                >
                  <DownloadIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>
          )
        })}
      </Box>

      <Dialog
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        maxWidth="lg"
        aria-labelledby="attachment-preview-title"
      >
        {preview && (
          <>
            <DialogTitle
              id="attachment-preview-title"
              sx={{ display: 'flex', alignItems: 'center', gap: 2, pr: 1.5, fontSize: '1rem' }}
            >
              <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {preview.originalFileName}
              </Box>
              <IconButton aria-label="Close preview" onClick={() => setPreview(null)}>
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers sx={{ p: 0, bgcolor: 'grey.100', display: 'grid', placeItems: 'center' }}>
              <Box
                component="img"
                src={previewUrl}
                alt={preview.originalFileName}
                sx={{ display: 'block', maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain' }}
              />
            </DialogContent>
            <DialogActions sx={{ px: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mr: 'auto', pl: 1 }}>
                {formatFileSize(preview.sizeBytes)}
              </Typography>
              <Button
                startIcon={<DownloadIcon />}
                onClick={() => saveFile(previewUrl, preview.originalFileName)}
              >
                Download
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  )
}
