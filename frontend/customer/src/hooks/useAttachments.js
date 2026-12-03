import { useEffect, useRef, useState } from 'react'
import { checkNewFiles } from '../utils/validation.js'

let nextId = 1

export default function useAttachments() {
  const [items, setItems] = useState([])
  const [errors, setErrors] = useState([])

  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  }, [items])
  useEffect(() => () => itemsRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl)), [])

  function add(fileList) {
    const { accepted, errors: rejected } = checkNewFiles(
      items.map((item) => item.file),
      Array.from(fileList),
    )
    setErrors(rejected)
    if (accepted.length > 0) {
      const added = accepted.map((file) => ({
        id: nextId++,
        file,
        previewUrl: URL.createObjectURL(file),
      }))
      setItems([...items, ...added])
    }
  }

  function remove(id) {
    const item = items.find((i) => i.id === id)
    if (item) URL.revokeObjectURL(item.previewUrl)
    setItems(items.filter((i) => i.id !== id))
    setErrors([])
  }

  function clear() {
    items.forEach((item) => URL.revokeObjectURL(item.previewUrl))
    setItems([])
    setErrors([])
  }

  return { items, files: items.map((item) => item.file), errors, add, remove, clear }
}
