// @ts-nocheck
'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useFindings } from '@/hooks/useFindings'
import type { Finding, FindingType, FindingStatus, Confidence } from '@/types'

const FINDING_TYPE_COLORS: Record<string, string> = {
  pain_point: 'bg-red-100 text-red-700',
  need: 'bg-purple-100 text-purple-700',
  behaviour: 'bg-blue-100 text-blue-700',
  attitude: 'bg-yellow-100 text-yellow-700',
  opportunity: 'bg-green-100 text-green-700',
  risk: 'bg-orange-100 text-orange-700',
  delight: 'bg-pink-100 text-pink-700',
}

const STATUS_COLORS: Record<string, string> = {
  auto: 'bg-gray-100 text-gray-600',
  reviewed: 'bg-blue-100 text-blue-700',
  validated: 'bg-green-100 text-green-700',
  discarded: 'bg-red-100 text-red-600',
}

const ALL_TYPES: FindingType[] = [
  'pain_point', 'need', 'behaviour', 'attitude', 'opportunity', 'risk', 'delight',
]
const ALL_STATUSES: FindingStatus[] = ['auto', 'reviewed', 'validated', 'discarded']
const ALL_CONFIDENCES: Confidence[] = ['high', 'medium', 'low']

function SeverityStars({ severity }: { severity: number | null }) {
  const s = severity ?? 0
  return (
    <span>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < s ? 'text-orange-400 text-xs' : 'text-gray-200 text-xs'}>
          ★
        </span>
      ))}
    </span>
  )
}

function exportToCSV(findings: Finding[]) {
  const headers = ['id', 'summary', 'finding_type', 'severity', 'confidence', 'status', 'created_at', 'verbatim_quote']
  const rows = findings.map((f) => [
    f.id,
    `"${(f.summary ?? '').replace(/"/g, '""')}"`,
    f.finding_type,
    f.severity ?? '',
    f.confidence,
    f.status,
    f.created_at,
    `"${(f.verbatim_quote ?? '').replace(/"/g, '""')}"`,
  ])
  const csv = [headers, ...rows].map((r) => r.join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `findings-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

import { Suspense } from 'react'

function FindingsPageInner() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [selectedStatuses, setSelectedStatuses] = useState<FindingStatus[]>([])
  const [selectedTypes, setSelectedTypes] = useState<FindingType[]>([])
  const [selectedConfidences, setSelectedConfidences] = useState<Confidence[]>([])
  const [severityMin, setSeverityMin] = useState<number | undefined>()
  const [severityMax, setSeverityMax] = useState<number | undefined>()
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // Read initial type from URL
  useEffect(() => {
    const t = searchParams.get('type')
    if (t && ALL_TYPES.includes(t as FindingType)) {
      setSelectedTypes([t as FindingType])
    }
    const theme = searchParams.get('theme')
    // theme filter handled in query
  }, [])

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 500)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const themeFilter = searchParams.get('theme') ?? undefined

  const { findings, count, totalPages, isLoading } = useFindings({
    status: selectedStatuses,
    type: selectedTypes,
    confidence: selectedConfidences,
    severity_min: severityMin,
    severity_max: severityMax,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    theme: themeFilter,
    source_id: searchParams.get('source_id') ?? undefined,
    page,
    limit: 25,
    q: debouncedQuery || undefined,
  })

  function toggleFilter<T>(item: T, arr: T[], setArr: (v: T[]) => void) {
    if (arr.includes(item)) setArr(arr.filter((x) => x !== item))
    else setArr([...arr, item])
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Findings</h1>
          <p className="text-sm text-gray-500 mt-1">
            {isLoading ? 'Loading...' : `${count} findings`}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => exportToCSV(findings)}
          disabled={findings.length === 0}
        >
          Export CSV
        </Button>
      </div>

      <div className="flex gap-6">
        {/* Filter sidebar */}
        <aside className="w-56 shrink-0 space-y-5">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Status
            </p>
            <div className="space-y-1">
              {ALL_STATUSES.map((s) => (
                <label key={s} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedStatuses.includes(s)}
                    onChange={() =>
                      toggleFilter(s, selectedStatuses, setSelectedStatuses)
                    }
                    className="accent-indigo-600"
                  />
                  <span className="text-sm text-gray-700 capitalize">{s}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Type
            </p>
            <div className="space-y-1">
              {ALL_TYPES.map((t) => (
                <label key={t} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedTypes.includes(t)}
                    onChange={() => toggleFilter(t, selectedTypes, setSelectedTypes)}
                    className="accent-indigo-600"
                  />
                  <span className="text-sm text-gray-700">{t.replace('_', ' ')}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Confidence
            </p>
            <div className="space-y-1">
              {ALL_CONFIDENCES.map((c) => (
                <label key={c} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedConfidences.includes(c)}
                    onChange={() =>
                      toggleFilter(c, selectedConfidences, setSelectedConfidences)
                    }
                    className="accent-indigo-600"
                  />
                  <span className="text-sm text-gray-700 capitalize">{c}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Severity
            </p>
            <div className="flex gap-1 items-center">
              <Input
                type="number"
                min={1}
                max={5}
                placeholder="Min"
                value={severityMin ?? ''}
                onChange={(e) =>
                  setSeverityMin(e.target.value ? Number(e.target.value) : undefined)
                }
                className="w-16 text-xs"
              />
              <span className="text-gray-400 text-xs">-</span>
              <Input
                type="number"
                min={1}
                max={5}
                placeholder="Max"
                value={severityMax ?? ''}
                onChange={(e) =>
                  setSeverityMax(e.target.value ? Number(e.target.value) : undefined)
                }
                className="w-16 text-xs"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Date Range
            </p>
            <div className="space-y-1">
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="text-xs"
              />
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full text-xs"
            onClick={() => {
              setSelectedStatuses([])
              setSelectedTypes([])
              setSelectedConfidences([])
              setSeverityMin(undefined)
              setSeverityMax(undefined)
              setDateFrom('')
              setDateTo('')
              setPage(1)
            }}
          >
            Clear Filters
          </Button>
        </aside>

        {/* Main content */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Search */}
          <Input
            placeholder="Semantic search findings..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setPage(1)
            }}
            className="max-w-md"
          />

          {/* Table */}
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : findings.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-4xl mb-3">🔍</p>
              <p>No findings match your filters.</p>
            </div>
          ) : (
            <div className="rounded-lg border border-gray-200 overflow-hidden">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 w-28">
                      Type
                    </th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">
                      Summary
                    </th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 hidden md:table-cell">
                      Segments
                    </th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 w-24 hidden lg:table-cell">
                      Severity
                    </th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 w-20 hidden lg:table-cell">
                      Confidence
                    </th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 w-24">
                      Status
                    </th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 w-24 hidden xl:table-cell">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {findings.map((f) => (
                    <>
                      <tr
                        key={f.id}
                        className="hover:bg-gray-50 cursor-pointer"
                        onClick={() => setExpandedId(expandedId === f.id ? null : f.id)}
                      >
                        <td className="px-3 py-2">
                          <Badge
                            variant="secondary"
                            className={`text-[10px] ${FINDING_TYPE_COLORS[f.finding_type] ?? ''}`}
                          >
                            {f.finding_type.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-gray-800 max-w-xs">
                          <p className="line-clamp-1">{f.summary}</p>
                        </td>
                        <td className="px-3 py-2 hidden md:table-cell">
                          <div className="flex flex-wrap gap-1">
                            {f.segments?.slice(0, 2).map((seg) => (
                              <Badge key={seg.id} variant="secondary" className="text-[10px]">
                                {seg.name}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2 hidden lg:table-cell">
                          <SeverityStars severity={f.severity} />
                        </td>
                        <td className="px-3 py-2 hidden lg:table-cell">
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded-full ${
                              f.confidence === 'high'
                                ? 'bg-green-100 text-green-700'
                                : f.confidence === 'medium'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {f.confidence}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded-full ${STATUS_COLORS[f.status] ?? ''}`}
                          >
                            {f.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-400 hidden xl:table-cell">
                          {new Date(f.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                      {expandedId === f.id && (
                        <tr key={`${f.id}-expanded`} className="bg-indigo-50">
                          <td colSpan={7} className="px-4 py-4">
                            <div className="space-y-3">
                              <div className="flex flex-wrap gap-2">
                                <SeverityStars severity={f.severity} />
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] ${FINDING_TYPE_COLORS[f.finding_type] ?? ''}`}
                                >
                                  {f.finding_type.replace('_', ' ')}
                                </Badge>
                                <Badge variant="secondary" className="text-[10px]">
                                  {f.confidence} confidence
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-800">{f.summary}</p>
                              {f.verbatim_quote && (
                                <blockquote className="border-l-4 border-indigo-300 pl-3 text-sm text-gray-500 italic">
                                  &ldquo;{f.verbatim_quote}&rdquo;
                                </blockquote>
                              )}
                              <div className="flex flex-wrap gap-1">
                                {f.segments?.map((seg) => (
                                  <Badge key={seg.id} variant="secondary" className="text-[10px]">
                                    {seg.name}
                                  </Badge>
                                ))}
                                {f.sectors?.map((sec) => (
                                  <Badge
                                    key={sec.id}
                                    variant="secondary"
                                    className="text-[10px] bg-blue-50 text-blue-600"
                                  >
                                    {sec.name}
                                  </Badge>
                                ))}
                                {f.themes?.map((th) => (
                                  <Badge
                                    key={th.id}
                                    variant="secondary"
                                    className="text-[10px] bg-purple-50 text-purple-600"
                                  >
                                    {th.name}
                                  </Badge>
                                ))}
                              </div>
                              {f.sources && (
                                <p className="text-xs text-gray-400">
                                  Source: {f.sources.file_name}
                                  {f.sources.research_date &&
                                    ` • ${new Date(f.sources.research_date).toLocaleDateString()}`}
                                </p>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-gray-400">
                Page {page} of {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  &larr; Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  Next &rarr;
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function FindingsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-muted-foreground">Loading findings...</div>}>
      <FindingsPageInner />
    </Suspense>
  )
}
