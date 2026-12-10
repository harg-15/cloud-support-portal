import { useEffect, useState } from 'react'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import type { SxProps, Theme } from '@mui/material/styles'
import SearchIcon from '@mui/icons-material/Search'

const DEBOUNCE_MS = 400

/** Search box that reports its value after the user stops typing. */
interface Props {
  value: string
  onSearch: (value: string) => void
  label: string
  placeholder?: string
  sx?: SxProps<Theme>
}

export default function SearchField({ value, onSearch, label, placeholder, sx }: Props) {
  const [draft, setDraft] = useState(value)
  const [lastValue, setLastValue] = useState(value)

  // Follow outside changes such as back/forward or "Clear filters"
  if (value !== lastValue) {
    setLastValue(value)
    setDraft(value)
  }

  useEffect(() => {
    if (draft.trim() === value) return undefined
    const timer = setTimeout(() => onSearch(draft.trim()), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [draft, value, onSearch])

  return (
    <TextField
      size="small"
      fullWidth={false}
      type="search"
      label={label}
      placeholder={placeholder}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      sx={sx}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" />
            </InputAdornment>
          ),
        },
      }}
    />
  )
}
