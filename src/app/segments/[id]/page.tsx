// @ts-nocheck
'use client'

import { use } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import type { Finding, CoverageCell } from '@/types'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

function recencyColor(score: number): string {
  if (score >= 0.7) return 'bg-green-500'
  if (score >= 0.3) return 'bg-amber-400'
  return 'bg-red-500'
}

function recencyLabel(score: number): string {
  if (score >= 0.7) return 'Current'
  if (score >= 0.3) return 'Aging'
  return 'Stale'
}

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

function renderNarrative(text: string): string {
  return text
    .replace(/\n\n+/g, '\n\n')
    .split('\n\n')
    .map((para) => `<p>${para.replace(/\n/g, '<br/>')}</p>`)
    .join('')
}

const FINDING_TYPE_COLORS: Record<string, string> = {
  pain_point: 'bg-red-100 text-red-700',
  need: 'bg-purple-100 text-purple-700',
  behaviour: 'bg-blue-100 text-blue-700',
  attitude: 'bg-yellow-100 text-yellow-700',
  opportunity: 'bg-green-100 text-green-700',
  risk: 'bg-orange-100 text-orange-700',
  delight: 'bg-pink-100 text-pink-700',
}

export default function SegmentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, isLoading } = useSWR(`/api/segments/${id}/profile`, fetcher)
  const { data: coverageData } = useSWR('/api/coverage', fetcher)

  const segment = data?.segment
  const narrative: string = data?.narrative ?? ''
  const findings: Finding[] = data?.findings ?? []
  const findingCount: number = data?.finding_count ?? 0

  const cells: CoverageCell[] = coverageData?.cells ?? []
  const segmentCells = cells.filter((c) => c.segment_id === id)

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!segment) {
    return (
      <div className="p-6 max-w-4xl mx-auto text-center py-16 text-gray-400">
        <p className="text-4xl mb-3">👤</p>
        <p>Segment not found.</p>
        <Link href="/segments" className="text-indigo-600 text-sm hover:underline mt-2 inline-block">
          &larr; Back to Segments
        </Link>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link href="/segments" className="text-xs text-indigo-600 hover:underline mb-2 inline-block">
            &larr; All Segments
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">{segment.name}</h1>
          <p className="text-sm text-gray-500 mt-1">{findingCount} findings</p>
        </div>
      </div>

      {/* Coverage per sector */}
      {segmentCells.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Coverage by Sector</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {segmentCells.map((cell) => (
                <div
                  key={cell.sector_id}
                  className="flex items-center gap-2 p-2 rounded-lg border border-gray-100"
                >
                  <div className={`w-3 h-3 rounded-full shrink-0 ${recencyColor(cell.recency_score)}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-gray-700 truncate">{cell.sector_name}</p>
                    <p className="text-[10px] text-gray-400">
                      {cell.finding_count} findings &bull; {recencyLabel(cell.recency_score)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Narrative */}
      {narrative && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Research Narrative</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className="prose prose-sm max-w-none text-gray-700 leading-relaxed [&_p]:mb-3"
              dangerouslySetInnerHTML={{ __html: renderNarrative(narrative) }}
            />
          </CardContent>
        </Card>
      )}

      {/* Top findings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Key Findings</CardTitle>
        </CardHeader>
        <CardContent>
          {findings.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">No findings yet.</p>
          ) : (
            <div className="space-y-4">
              {findings
                .filter((f) => f.status === 'validated' || f.status === 'reviewed')
                .sort((a, b) => (b.severity ?? 0) - (a.severity ?? 0))
                .map((f) => (
                  <div key={f.id} className="space-y-1.5 py-3 border-b border-gray-100 last:border-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={`text-[10px] ${FINDING_TYPE_COLORS[f.finding_type] ?? ''}`}
                      >
                        {f.finding_type.replace('_', ' ')}
                      </Badge>
                      <SeverityStars severity={f.severity} />
                    </div>
                    <p className="text-sm text-gray-800">{f.summary}</p>
                    {f.verbatim_quote && (
                      <blockquote className="border-l-3 border-gray-200 pl-3 text-sm text-gray-500 italic text-xs">
                        &ldquo;{f.verbatim_quote}&rdquo;
                      </blockquote>
                    )}
                    <div className="flex flex-wrap gap-1">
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
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
