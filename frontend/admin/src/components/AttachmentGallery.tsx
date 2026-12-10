import { useEffect, useState, type KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Dialog from '@mui/material/Dialog'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'
import BrokenImageOutlinedIcon from '@mui/icons-material/BrokenImageOutlined'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import { getAttachmentBlob } from '../api/tickets.ts'
import type { Attachment } from '../types.ts'
import { formatFileSize } from '../utils/format.ts'

const ALLOWED_TYPES = ['image/png', 'image/jpeg']

/** null: the image couldn't be loaded */
type Urls = Record<number, string | null>

function saveFile(url: string, fileName: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
}

interface LightboxProps {
  attachments: Attachment[]
  urls: Urls
  index: number | null
  onIndex: (index: number | null) => void
}

function Lightbox({ attachments, urls, index, onIndex }: LightboxProps) {
  const file = index === null ? null : attachments[index]
  const url = file ? urls[file.id] : null
  const many = attachments.length > 1

  const step = (by: number) => {
    if (index === null) return
    onIndex((index + by + attachments.length) % attachments.length)
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (!many) return
    if (event.key === 'ArrowRight') step(1)
    if (event.key === 'ArrowLeft') step(-1)
  }

  return (
    <Dialog
      open={file !== null}
      onClose={() => onIndex(null)}
      onKeyDown={handleKeyDown}
      fullScreen
      aria-labelledby="lightbox-title"
      slotProps={{ paper: { sx: { bgcolor: 'rgba(12, 8, 18, 0.96)', color: '#ffffff' } } }}
    >
      {file && (
        <Box sx={{ height: '100%', display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, px: { xs: 1.5, sm: 3 }, py: 1.5 }}>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography id="lightbox-title" component="h2" noWrap sx={{ fontWeight: 600 }}>
                {file.originalFileName}
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.72)' }}>
                {many ? `${index! + 1} of ${attachments.length}, ` : ''}
                {formatFileSize(file.sizeBytes)}
              </Typography>
            </Box>
            <Button
              color="inherit"
              startIcon={<DownloadIcon />}
              disabled={typeof url !== 'string'}
              onClick={() => url && saveFile(url, file.originalFileName)}
              sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
            >
              Download
            </Button>
            <IconButton color="inherit" aria-label="Close preview" onClick={() => onIndex(null)} sx={{ width: 44, height: 44 }}>
              <CloseIcon />
            </IconButton>
          </Box>

          <Box sx={{ position: 'relative', display: 'grid', placeItems: 'center', px: { xs: 1, sm: 10 }, pb: 2 }}>
            {typeof url === 'string' ? (
              <Box
                component="img"
                src={url}
                alt={file.originalFileName}
                sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 1 }}
              />
            ) : (
              <Typography sx={{ color: 'rgba(255, 255, 255, 0.72)' }}>
                {url === null ? "Couldn't load this image." : 'Loading…'}
              </Typography>
            )}
            {many && (
              <>
                <IconButton
                  aria-label="Previous attachment"
                  onClick={() => step(-1)}
                  sx={{ ...navButton, left: { xs: 8, sm: 24 } }}
                >
                  <ChevronLeftIcon />
                </IconButton>
                <IconButton
                  aria-label="Next attachment"
                  onClick={() => step(1)}
                  sx={{ ...navButton, right: { xs: 8, sm: 24 } }}
                >
                  <ChevronRightIcon />
                </IconButton>
              </>
            )}
          </Box>

          <Box sx={{ display: { xs: 'flex', sm: 'none' }, justifyContent: 'center', pb: 2 }}>
            <Button
              color="inherit"
              variant="outlined"
              startIcon={<DownloadIcon />}
              disabled={typeof url !== 'string'}
              onClick={() => url && saveFile(url, file.originalFileName)}
            >
              Download
            </Button>
          </Box>
        </Box>
      )}
    </Dialog>
  )
}

const navButton = {
  position: 'absolute',
  top: '50%',
  transform: 'translateY(-50%)',
  width: 48,
  height: 48,
  color: '#ffffff',
  bgcolor: 'rgba(255, 255, 255, 0.12)',
  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.22)' },
} as const

// The files need the bearer token, so they're fetched as blobs instead of
// pointing <img src> at the API.
export default function AttachmentGallery({ ticketId, attachments }: { ticketId: number; attachments: Attachment[] }) {
  const [urls, setUrls] = useState<Urls>({})
  const [preview, setPreview] = useState<number | null>(null)
  const ids = attachments.map((a) => a.id).join(',')

  useEffect(() => {
    let active = true
    const created: string[] = []
    for (const id of ids ? ids.split(',').map(Number) : []) {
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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
        <ImageOutlinedIcon fontSize="small" aria-hidden />
        <Typography variant="body2">The customer didn't attach any screenshots.</Typography>
      </Box>
    )
  }

  return (
    <>
      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))',
          gap: 2,
        }}
      >
        {attachments.map((file, index) => {
          const url = urls[file.id]
          const loaded = typeof url === 'string'
          return (
            <Box
              component="li"
              key={file.id}
              sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden', bgcolor: 'background.paper' }}
            >
              <ButtonBase
                onClick={() => setPreview(index)}
                disabled={!loaded}
                aria-label={`Preview ${file.originalFileName}`}
                sx={{
                  display: 'block',
                  width: '100%',
                  aspectRatio: '4 / 3',
                  bgcolor: 'action.hover',
                  overflow: 'hidden',
                  '& img': { transition: 'transform 200ms ease-out' },
                  '&:hover img': { transform: 'scale(1.03)' },
                  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
                }}
              >
                {loaded ? (
                  <Box
                    component="img"
                    src={url}
                    alt=""
                    sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : url === null ? (
                  <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', color: 'text.secondary', textAlign: 'center' }}>
                    <Box>
                      <BrokenImageOutlinedIcon aria-hidden />
                      <Typography variant="body2" component="p">
                        Couldn't load image
                      </Typography>
                    </Box>
                  </Box>
                ) : (
                  <Skeleton variant="rectangular" width="100%" height="100%" />
                )}
              </ButtonBase>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: 1.5, pr: 0.5, py: 0.5 }}>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" noWrap title={file.originalFileName} sx={{ fontWeight: 500 }}>
                    {file.originalFileName}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8125rem' }}>
                    {formatFileSize(file.sizeBytes)}
                  </Typography>
                </Box>
                <IconButton
                  aria-label={`Download ${file.originalFileName}`}
                  disabled={!loaded}
                  onClick={() => url && saveFile(url, file.originalFileName)}
                  sx={{ width: 44, height: 44 }}
                >
                  <DownloadIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>
          )
        })}
      </Box>

      <Lightbox attachments={attachments} urls={urls} index={preview} onIndex={setPreview} />
    </>
  )
}
