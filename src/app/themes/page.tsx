// @ts-nocheck
'use client'

import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { Treemap, ResponsiveContainer, Tooltip } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import type { ThemeMapNode, Trend } from '@/types'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

const TREND_COLORS: Record<Trend, string> = {
  rising: '#22c55e',
  stable: '#3b82f6',
  declining: '#f59e0b',
}

const TREND_LABELS: Record<Trend, string> = {
  rising: '↑ Rising',
  stable: '→ Stable',
  declining: '↓ Declining',
}

function CustomContent(props: any) {
  const { x, y, width, height, name, root, trend, finding_count } = props
  const color = TREND_COLORS[trend as Trend] ?? '#6366f1'

  if (width < 30 || height < 20) return null

  return (
    <g>
      <rect
        x={x + 1}
        y={y + 1}
        width={width - 2}
        height={height - 2}
        rx={4}
        fill={color}
        fillOpacity={0.75}
        stroke={color}
        strokeWidth={1}
      />
      {width > 60 && height > 30 && (
        <>
          <text
            x={x + width / 2}
            y={y + height / 2 - (height > 50 ? 8 : 0)}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="white"
            fontSize={Math.max(10, Math.min(14, width / 10))}
            fontWeight="600"
          >
            {name}
          </text>
          {height > 50 && (
            <text
              x={x + width / 2}
              y={y + height / 2 + 12}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="rgba(255,255,255,0.85)"
              fontSize={10}
            >
              {finding_count} findings
            </text>
          )}
        </>
      )}
    </g>
  )
}

export default function ThemesPage() {
  const router = useRouter()
  const { data, isLoading } = useSWR('/api/themes/map', fetcher)

  const themes: ThemeMapNode[] = data?.themes ?? []

  const treemapData = themes.map((t) => ({
    name: t.name,
    size: t.finding_count || 1,
    trend: t.trend,
    id: t.id,
    finding_count: t.finding_count,
  }))

  function handleClick(data: any) {
    if (data && data.id) {
      router.push(`/findings?theme=${data.id}`)
    }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Theme Map</h1>
        <p className="text-sm text-gray-500 mt-1">
          Research themes sized by finding count. Click a theme to explore its findings.
        </p>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-sm">
        {(Object.entries(TREND_COLORS) as [Trend, string][]).map(([trend, color]) => (
          <span key={trend} className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-sm inline-block"
              style={{ backgroundColor: color }}
            />
            <span className="text-gray-600">{TREND_LABELS[trend]}</span>
          </span>
        ))}
      </div>

      {/* Treemap */}
      <Card>
        <CardContent className="p-4">
          {isLoading ? (
            <Skeleton className="h-96 w-full" />
          ) : treemapData.length === 0 ? (
            <div className="h-96 flex items-center justify-center text-gray-400">
              <div className="text-center">
                <p className="text-4xl mb-3">🗺️</p>
                <p>No themes found. Upload research to generate themes.</p>
              </div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={400}>
              <Treemap
                data={treemapData}
                dataKey="size"
                nameKey="name"
                content={<CustomContent />}
                onClick={handleClick}
              >
                <Tooltip
                  content={({ payload }) => {
                    if (!payload?.length) return null
                    const d = payload[0].payload
                    return (
                      <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg text-sm">
                        <p className="font-semibold text-gray-800">{d.name}</p>
                        <p className="text-gray-500">{d.finding_count} findings</p>
                        <p className="text-gray-500 capitalize">{d.trend}</p>
                      </div>
                    )
                  }}
                />
              </Treemap>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Theme list */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Themes</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : themes.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">No themes yet.</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {[...themes]
                .sort((a, b) => b.finding_count - a.finding_count)
                .map((theme) => (
                  <div
                    key={theme.id}
                    className="flex items-center justify-between py-3 hover:bg-gray-50 px-2 rounded cursor-pointer"
                    onClick={() => router.push(`/findings?theme=${theme.id}`)}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: TREND_COLORS[theme.trend] ?? '#6366f1' }}
                      />
                      <span className="text-sm font-medium text-gray-800">{theme.name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className="text-xs font-medium"
                        style={{ color: TREND_COLORS[theme.trend] ?? '#6366f1' }}
                      >
                        {TREND_LABELS[theme.trend]}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {theme.finding_count} findings
                      </Badge>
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
