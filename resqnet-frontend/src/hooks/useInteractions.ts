import { useEffect, useRef, RefObject } from 'react'

/**
 * Fires callback when a click/touch occurs outside the referenced element(s).
 */
export function useClickOutside(
  refs: RefObject<HTMLElement | null> | RefObject<HTMLElement | null>[],
  callback: () => void,
  enabled = true
) {
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  useEffect(() => {
    if (!enabled) return
    const refArray = Array.isArray(refs) ? refs : [refs]

    const handler = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node
      const isOutside = refArray.every(r => r.current && !r.current.contains(target))
      if (isOutside) callbackRef.current()
    }

    document.addEventListener('mousedown', handler)
    document.addEventListener('touchstart', handler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('touchstart', handler)
    }
  }, [enabled, refs])
}

/**
 * Simple form validation helpers.
 */
export const validators = {
  required: (v: string) => v.trim().length === 0 ? 'This field is required' : '',
  email: (v: string) => {
    if (!v.trim()) return 'Email is required'
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address'
  },
  phone: (v: string) => {
    if (!v.trim()) return 'Phone number is required'
    return /^[+]?[\d\s\-()]{7,15}$/.test(v.trim()) ? '' : 'Enter a valid phone number'
  },
  minLength: (min: number) => (v: string) =>
    v.trim().length < min ? `Must be at least ${min} characters` : '',
  maxLength: (max: number) => (v: string) =>
    v.trim().length > max ? `Must be at most ${max} characters` : '',
  positiveNumber: (v: string) => {
    const n = Number(v)
    return !v || isNaN(n) || n <= 0 ? 'Enter a valid positive amount' : ''
  },
}
