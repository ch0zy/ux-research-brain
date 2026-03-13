// @ts-nocheck
'use client'

import useSWR from 'swr'
import { toast } from 'sonner'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export function useReviewQueue() {
  const { data, error, isLoading, mutate } = useSWR(
    '/api/findings?status=auto&limit=100',
    fetcher
  )

  const findings = data?.findings ?? []

  async function approve(id: string) {
    try {
      const res = await fetch(`/api/findings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'reviewed' }),
      })
      if (!res.ok) throw new Error('Failed to approve')
      toast.success('Finding approved')
      mutate()
    } catch {
      toast.error('Failed to approve finding')
    }
  }

  async function discard(id: string) {
    try {
      const res = await fetch(`/api/findings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'discarded' }),
      })
      if (!res.ok) throw new Error('Failed to discard')
      toast.success('Finding discarded')
      mutate()
    } catch {
      toast.error('Failed to discard finding')
    }
  }

  async function batchApprove(ids: string[]) {
    try {
      const res = await fetch('/api/findings/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, action: 'approve' }),
      })
      if (!res.ok) throw new Error('Failed to batch approve')
      toast.success(`${ids.length} findings approved`)
      mutate()
    } catch {
      toast.error('Failed to approve findings')
    }
  }

  async function batchDiscard(ids: string[]) {
    try {
      const res = await fetch('/api/findings/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, action: 'discard' }),
      })
      if (!res.ok) throw new Error('Failed to batch discard')
      toast.success(`${ids.length} findings discarded`)
      mutate()
    } catch {
      toast.error('Failed to discard findings')
    }
  }

  return {
    findings,
    isLoading,
    error,
    approve,
    discard,
    batchApprove,
    batchDiscard,
    mutate,
  }
}
