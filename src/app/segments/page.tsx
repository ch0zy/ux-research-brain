// @ts-nocheck
'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { CoverageCell } from '@/types'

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

interface SegmentSummary {
  id: string
  name: string
  sectors: { sector_id: string; sector_name: string; recency_score: number; finding_count: number }[]
  totalFindings: number
}

export default function SegmentsPage() {
  const { data: coverageData, isLoading } = useSWR('/api/coverage', fetcher)

  const cells: CoverageCell[] = coverageData?.cells ?? []

  const segmentMap: Record<string, SegmentSummary> = {}
  cells.forEach((cell) => {
    if (!segmentMap[cell.segment_id]) {
      segmentMap[cell.segment_id] = {
        id: cell.segment_id,
        name: cell.segment_name,
        sectors: [],
        totalFindings: 0,
      }
    }
    segmentMap[cell.segment_id].sectors.push({
      sector_id: cell.sector_id,
      sector_name: cell.sector_name,
      recency_score: cell.recency_score,
      finding_count: cell.finding_count,
    })
    segmentMap[cell.segment_id].totalFindings += cell.finding_count
  })

  const segments = Object.values(segmentMap).sort((a, b) => b.totalFindings - a.totalFindings)

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Segments</h1>
        <p className="text-sm text-gray-500 mt-1">
          User segments and their research coverage across product areas.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : segments.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-3">👥</p>
          <p>No segments yet. Upload research and define segments in Admin.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {segments.map((segment) => (
            <Link key={segment.id} href={`/segments/${segment.id}`}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{segment.name}</CardTitle>
                  <p className="text-xs text-gray-500">{segment.totalFindings} findings</p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                      Coverage by sector
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {segment.sectors.map((sec) => (
                        <div
                          key={sec.sector_id}
                          className="flex items-center gap-1.5"
                          title={`${sec.sector_name}: ${sec.finding_count} findings (${recencyLabel(sec.recency_score)})`}
                        >
                          <div
                            className={`w-2.5 h-2.5 rounded-full ${recencyColor(sec.recency_score)}`}
                          />
                          <span className="text-xs text-gray-600">{sec.sector_name}</span>
                        </div>
                      ))}
                    </div>
                    {segment.sectors.length > 0 && (
                      <div className="flex gap-1 mt-2">
                        {['Current', 'Aging', 'Stale'].map((label) => {
                          const count = segment.sectors.filter(
                            (s) => recencyLabel(s.recency_score) === label
                          ).length
                          if (count === 0) return null
                          const color =
                            label === 'Current'
                              ? 'text-green-600'
                              : label === 'Aging'
                                ? 'text-amber-600'
                                : 'text-red-600'
                          return (
                            <span key={label} className={`text-[10px] ${color}`}>
                              {count} {label.toLowerCase()}
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
