// @ts-nocheck
'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { CoverageCell, ThemeMapNode, Finding } from '@/types'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

function recencyDotColor(score: number): string {
  if (score >= 0.7) return 'bg-green-500'
  if (score >= 0.3) return 'bg-amber-400'
  return 'bg-red-500'
}

function recencyCellBg(score: number): string {
  if (score >= 0.7) return 'bg-green-50 border-green-200'
  if (score >= 0.3) return 'bg-amber-50 border-amber-200'
  return 'bg-red-50 border-red-200'
}

function SeverityStars({ severity }: { severity: number | null }) {
  const s = severity ?? 0
  return (
    <span>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < s ? 'text-orange-400' : 'text-gray-200'}>
          ★
        </span>
      ))}
    </span>
  )
}

function CoverageGrid({ cells }: { cells: CoverageCell[] }) {
  const segments = Array.from(new Set(cells.map((c) => c.segment_name)))
  const sectors = Array.from(new Set(cells.map((c) => c.sector_name)))

  if (segments.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400 text-sm">
        No coverage data yet. Upload some research to get started.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs border-collapse">
        <thead>
          <tr>
            <th className="text-left p-2 font-medium text-gray-500 w-32" />
            {sectors.map((sector) => (
              <th
                key={sector}
                className="text-center p-2 font-medium text-gray-600 min-w-[80px]"
              >
                {sector}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {segments.map((segment) => (
            <tr key={segment}>
              <td className="p-2 font-medium text-gray-700 text-xs whitespace-nowrap">{segment}</td>
              {sectors.map((sector) => {
                const cell = cells.find(
                  (c) => c.segment_name === segment && c.sector_name === sector
                )
                if (!cell) {
                  return (
                    <td key={sector} className="p-1">
                      <div className="w-full h-10 rounded bg-gray-100 border border-gray-200" />
                    </td>
                  )
                }
                return (
                  <td key={sector} className="p-1">
                    <div
                      className={`group relative w-full h-10 rounded border cursor-default transition-opacity hover:opacity-80 ${recencyCellBg(cell.recency_score)}`}
                    >
                      <div className="flex items-center justify-center h-full gap-1">
                        <div
                          className={`w-2 h-2 rounded-full ${recencyDotColor(cell.recency_score)}`}
                        />
                        <span className="text-[10px] font-medium text-gray-600">
                          {cell.finding_count}
                        </span>
                      </div>
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 bg-gray-800 text-white text-[10px] rounded px-2 py-1 whitespace-nowrap opacity-0 group-hover:opacity-100 z-10 pointer-events-none">
                        {cell.finding_count} findings
                        {cell.last_study_date && (
                          <> &bull; {new Date(cell.last_study_date).toLocaleDateString()}</>
                        )}
                      </div>
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function DashboardPage() {
  const { data: coverageData, isLoading: coverageLoading } = useSWR('/api/coverage', fetcher)
  const { data: themesData, isLoading: themesLoading } = useSWR('/api/themes/map', fetcher)
  const { data: findingsData, isLoading: findingsLoading } = useSWR(
    '/api/findings?limit=200',
    fetcher
  )

  const cells: CoverageCell[] = coverageData?.cells ?? []
  const findings: Finding[] = findingsData?.findings ?? []
  const totalFindings: number = findingsData?.count ?? 0
  const themes: ThemeMapNode[] = themesData?.themes ?? []
  const coverageGaps = cells.filter((c) => c.recency_score < 0.3).length
  const uniqueSources = new Set(findings.map((f) => f.source_id)).size

  const topPainPoints = [...findings]
    .filter((f) => f.finding_type === 'pain_point')
    .sort((a, b) => (b.severity ?? 0) - (a.severity ?? 0))
    .slice(0, 5)

  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
  const emergingSignals = findings
    .filter(
      (f) =>
        (f.finding_type === 'opportunity' || f.finding_type === 'risk') &&
        new Date(f.created_at) > thirtyDaysAgo
    )
    .slice(0, 5)

  const isLoading = coverageLoading || themesLoading || findingsLoading

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">UX Research Command Centre</p>
        </div>
        <Link href="/consolidate">
          <Button className="bg-indigo-600 hover:bg-indigo-700 text-white">
            Generate Briefing
          </Button>
        </Link>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-8 w-16 mb-2" />
                  <Skeleton className="h-4 w-24" />
                </CardContent>
              </Card>
            ))
          : [
              { label: 'Total Findings', value: totalFindings, color: 'text-indigo-600' },
              { label: 'Sources Processed', value: uniqueSources, color: 'text-indigo-600' },
              { label: 'Active Themes', value: themes.length, color: 'text-indigo-600' },
              { label: 'Coverage Gaps', value: coverageGaps, color: 'text-red-500' },
            ].map((stat) => (
              <Card key={stat.label}>
                <CardContent className="p-4">
                  <div className={`text-3xl font-bold ${stat.color}`}>{stat.value}</div>
                  <div className="text-sm text-gray-500 mt-1">{stat.label}</div>
                </CardContent>
              </Card>
            ))}
      </div>

      {/* Coverage grid */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base">Coverage Map</CardTitle>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
                Current (&ge;0.7)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                Aging (&ge;0.3)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
                Stale (&lt;0.3)
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {coverageLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <CoverageGrid cells={cells} />
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top pain points */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Top Pain Points</CardTitle>
              <Link
                href="/findings?type=pain_point"
                className="text-xs text-indigo-600 hover:underline"
              >
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {findingsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : topPainPoints.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">No pain points found yet.</p>
            ) : (
              <div className="space-y-3">
                {topPainPoints.map((f) => (
                  <div key={f.id} className="flex items-start gap-2 py-1">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 line-clamp-2">{f.summary}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <SeverityStars severity={f.severity} />
                        <Badge
                          variant="secondary"
                          className={`text-[10px] px-1 py-0 ${
                            f.confidence === 'high'
                              ? 'bg-green-100 text-green-700'
                              : f.confidence === 'medium'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {f.confidence}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Emerging signals */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Emerging Signals</CardTitle>
              <span className="text-xs text-gray-400">Last 30 days</span>
            </div>
          </CardHeader>
          <CardContent>
            {findingsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : emergingSignals.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">
                No emerging signals in the last 30 days.
              </p>
            ) : (
              <div className="space-y-3">
                {emergingSignals.map((f) => (
                  <div key={f.id} className="flex items-start gap-2 py-1">
                    <Badge
                      className={`text-[10px] shrink-0 mt-0.5 ${
                        f.finding_type === 'opportunity'
                          ? 'bg-blue-100 text-blue-700 border-blue-200'
                          : 'bg-orange-100 text-orange-700 border-orange-200'
                      }`}
                      variant="outline"
                    >
                      {f.finding_type}
                    </Badge>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 line-clamp-2">{f.summary}</p>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {new Date(f.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
