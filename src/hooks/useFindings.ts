// @ts-nocheck
'use client'

import useSWR from 'swr'

export interface FindingsFilter {
  status?: string[]
  type?: string[]
  confidence?: string[]
  severity_min?: number
  severity_max?: number
  date_from?: string
  date_to?: string
  source_id?: string
  theme?: string
  page?: number
  limit?: number
  q?: string
}

interface FindingsResponse {
  findings: any[]
  count: number
  totalPages: number
}

const fetcher = (url: string) => fetch(url).then((r) => r.json())

function buildQueryString(filters: FindingsFilter): string {
  const params = new URLSearchParams()

  if (filters.status?.length) {
    filters.status.forEach((s) => params.append('status', s))
  }
  if (filters.type?.length) {
    filters.type.forEach((t) => params.append('type', t))
  }
  if (filters.confidence?.length) {
    filters.confidence.forEach((c) => params.append('confidence', c))
  }
  if (filters.severity_min !== undefined) {
    params.set('severity_min', String(filters.severity_min))
  }
  if (filters.severity_max !== undefined) {
    params.set('severity_max', String(filters.severity_max))
  }
  if (filters.date_from) params.set('date_from', filters.date_from)
  if (filters.date_to) params.set('date_to', filters.date_to)
  if (filters.source_id) params.set('source_id', filters.source_id)
  if (filters.theme) params.set('theme', filters.theme)
  if (filters.page !== undefined) params.set('page', String(filters.page))
  if (filters.limit !== undefined) params.set('limit', String(filters.limit))

  return params.toString()
}

export function useFindings(filters: FindingsFilter = {}) {
  const isSearch = Boolean(filters.q)
  const url = isSearch
    ? `/api/findings/search?q=${encodeURIComponent(filters.q || '')}`
    : `/api/findings?${buildQueryString(filters)}`

  const { data, error, isLoading, mutate } = useSWR<FindingsResponse>(url, fetcher)

  return {
    findings: data?.findings ?? [],
    count: data?.count ?? 0,
    totalPages: data?.totalPages ?? 1,
    isLoading,
    error,
    mutate,
  }
}
