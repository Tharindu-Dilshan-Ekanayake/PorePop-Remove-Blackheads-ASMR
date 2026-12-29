import { useEffect } from 'react'

/** Runs `fn` when key `code` is pressed, unless it's part of a shortcut or a text. */
export function useKey(code, fn) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== code || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return
      fn()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [code, fn])
}

export default useKey
