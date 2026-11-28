import { useState, useCallback, useEffect, useRef } from 'react'
import { useToast } from '../components/ui/Toast'

interface UseAsyncResult<T> {
  data: T | null
  loading: boolean
  error: Error | null
  execute: () => Promise<void>
  setData: (data: T | null) => void
}

/**
 * useAsync - A hook for managing async operations and UI states.
 * 
 * @param asyncFunction The promise-returning function to execute
 * @param immediate If true, runs the function immediately on mount
 * @param initialData Optional initial data
 * @param simulatedDelayMs Artificial delay to simulate network latency for loading states
 */
export function useAsync<T>(
  asyncFunction: () => Promise<T>,
  immediate = true,
  initialData: T | null = null,
  simulatedDelayMs = 1200
): UseAsyncResult<T> {
  const [data, setData] = useState<T | null>(initialData)
  const [loading, setLoading] = useState<boolean>(immediate)
  const [error, setError] = useState<Error | null>(null)
  
  const { error: toastError } = useToast()

  // Store asyncFunction in a ref so execute() stays stable even with inline lambdas
  const asyncFnRef = useRef(asyncFunction)
  asyncFnRef.current = asyncFunction

  const execute = useCallback(async () => {
    setLoading(true)
    setError(null)
    
    try {
      // Execute the actual function
      const result = await asyncFnRef.current()
      
      // Simulate network delay if requested, to show loading states properly
      if (simulatedDelayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, simulatedDelayMs))
      }
      
      setData(result)
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error(String(err))
      setError(errorObj)
      toastError('Operation Failed', errorObj.message)
      console.error('useAsync error:', err)
    } finally {
      setLoading(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulatedDelayMs, toastError])

  // Auto-execute only on initial mount
  useEffect(() => {
    if (immediate) {
      execute()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  
  return { data, loading, error, execute, setData }
}
