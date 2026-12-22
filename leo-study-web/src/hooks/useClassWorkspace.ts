import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  loadClassMemberships,
  type ClassMembership,
} from '../lib/classApi'

export function useClassWorkspace(userId: string | null) {
  const [memberships, setMemberships] = useState<ClassMembership[]>([])
  const [loading, setLoading] = useState(false)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const request = useRef(0)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    const version = ++request.current
    if (!userId) {
      setLoadedFor(null)
      setMemberships([])
      setLoading(false)
      setError('')
      return
    }
    setLoading(true)
    try {
      const rows = await loadClassMemberships(userId)
      if (version !== request.current) return
      setError('')
      setMemberships(rows)
    } catch (err) {
      if (version !== request.current) return
      setError(err instanceof Error ? err.message : 'Could not load class memberships.')
      setMemberships([])
    } finally {
      if (version === request.current) {
        setLoadedFor(userId)
        setLoading(false)
      }
    }
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const activeClass = useMemo(() => {
    if (loadedFor !== userId) return null
    return memberships.find((membership) => membership.isActive) || memberships[0] || null
  }, [memberships, loadedFor, userId])

  const canModerateActiveClass = activeClass?.role === 'class_admin' || activeClass?.role === 'moderator'

  return {
    memberships: loadedFor === userId ? memberships : [],
    activeClass,
    activeClassId: activeClass?.classId || '',
    canModerateActiveClass,
    // Hold the current route while the first membership request begins.
    loading: loading || Boolean(userId && loadedFor !== userId),
    error: loadedFor === userId ? error : '',
    refresh,
  }
}
