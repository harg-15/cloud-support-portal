import { useState, type SyntheticEvent } from 'react'
import Autocomplete, { type AutocompleteChangeReason, type AutocompleteInputChangeReason } from '@mui/material/Autocomplete'
import TextField from '@mui/material/TextField'
import { MAX_CC, validateCcAddress } from '../utils/validation.ts'

interface Props {
  value: string[]
  onChange: (list: string[]) => void
  error?: string
  disabled?: boolean
}

export default function CcEmailInput({ value, onChange, error, disabled = false }: Props) {
  const [draft, setDraft] = useState('')
  const [addError, setAddError] = useState('')

  // Adds every valid address in the text and returns the ones that failed
  function addAddresses(text: string) {
    let list = value
    const failed: string[] = []
    let firstProblem = ''

    for (const address of text.split(',').map((part) => part.trim()).filter(Boolean)) {
      const problem = validateCcAddress(address, list)
      if (problem) {
        failed.push(address)
        firstProblem ||= problem
      } else {
        list = [...list, address]
      }
    }

    if (list !== value) onChange(list)
    setAddError(firstProblem)
    return failed
  }

  function handleInputChange(_event: SyntheticEvent, text: string, reason: AutocompleteInputChangeReason) {
    if (reason !== 'input') return
    setAddError('')

    const lastComma = text.lastIndexOf(',')
    if (lastComma === -1) {
      setDraft(text)
      return
    }
    const failed = addAddresses(text.slice(0, lastComma))
    const rest = text.slice(lastComma + 1).trimStart()
    setDraft([...failed, rest].filter(Boolean).join(', '))
  }

  function handleChange(_event: SyntheticEvent, next: string[], reason: AutocompleteChangeReason) {
    if (reason === 'createOption') {
      setDraft(addAddresses(draft).join(', '))
    } else if (reason === 'removeOption') {
      onChange(next)
      setAddError('')
    }
  }

  // Don't silently drop an address the user typed but never confirmed
  function handleBlur() {
    if (draft.trim()) setDraft(addAddresses(draft).join(', '))
  }

  const message = addError || error

  return (
    <Autocomplete<string, true, true, true>
      multiple
      freeSolo
      disableClearable
      options={[]}
      open={false}
      value={value}
      inputValue={draft}
      onInputChange={handleInputChange}
      onChange={handleChange}
      disabled={disabled}
      renderInput={(params) => (
        <TextField
          {...params}
          name="ccEmails"
          label="CC emails"
          placeholder={value.length ? '' : 'colleague@company.com'}
          error={Boolean(message)}
          helperText={
            message ||
            `Optional. Press Enter or comma after each address, up to ${MAX_CC}. They'll get a copy of the confirmation.`
          }
          onBlur={handleBlur}
        />
      )}
    />
  )
}
