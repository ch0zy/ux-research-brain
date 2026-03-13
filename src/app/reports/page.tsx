// @ts-nocheck
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { useFindings } from '@/hooks/useFindings'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export default function ReportsPage() {
  const router = useRouter()
  const { data: reportsData, isLoading: reportsLoading, mutate } = useSWR('/api/reports', fetcher)
  const { findings, isLoading: findingsLoading } = useFindings({ limit: 200 })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [audience, setAudience] = useState('')
  const [format, setFormat] = useState<'executive' | 'detailed'>('executive')
  const [selectedFindingIds, setSelectedFindingIds] = useState<Set<string>>(new Set())
  const [findingSearch, setFindingSearch] = useState('')
  const [generating, setGenerating] = useState(false)

  const reports = reportsData?.reports ?? reportsData ?? []

  const filteredFindings = findings.filter(
    (f) =>
      f.summary.toLowerCase().includes(findingSearch.toLowerCase()) ||
      f.finding_type.includes(findingSearch.toLowerCase())
  )

  function toggleFinding(id: string) {
    setSelectedFindingIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function generateReport() {
    if (!title.trim()) {
      toast.error('Please enter a report title')
      return
    }
    if (selectedFindingIds.size === 0) {
      toast.error('Please select at least one finding')
      return
    }

    setGenerating(true)
    try {
      const res = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          audience,
          format,
          findingIds: Array.from(selectedFindingIds),
        }),
      })
      if (!res.ok) throw new Error('Generation failed')
      const data = await res.json()
      const reportId = data.report?.id ?? data.id
      toast.success('Report generated!')
      mutate()
      router.push(`/reports/${reportId}`)
    } catch {
      toast.error('Failed to generate report')
      setGenerating(false)
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="text-sm text-gray-500 mt-1">Generated research reports and briefings</p>
        </div>
        <Button
          onClick={() => setDialogOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white"
        >
          + New Report
        </Button>
      </div>

      {/* Reports list */}
      {reportsLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : !Array.isArray(reports) || reports.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-3">📋</p>
          <p>No reports yet. Create your first report to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report: any) => (
            <Card
              key={report.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => router.push(`/reports/${report.id}`)}
            >
              <CardContent className="p-4 flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-800">{report.title}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-gray-400">
                      {new Date(report.created_at).toLocaleDateString()}
                    </span>
                    {report.finding_count && (
                      <Badge variant="secondary" className="text-[10px]">
                        {report.finding_count} findings
                      </Badge>
                    )}
                    {report.report_type && (
                      <Badge variant="outline" className="text-[10px]">
                        {report.report_type}
                      </Badge>
                    )}
                  </div>
                </div>
                <span className="text-gray-400 text-sm">&rarr;</span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* New Report Dialog */}
      {dialogOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">New Report</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Select findings and configure your report
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Title */}
              <div className="space-y-1.5">
                <Label htmlFor="report-title">Report Title</Label>
                <Input
                  id="report-title"
                  placeholder="e.g. Q1 2025 UX Research Summary"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              {/* Audience */}
              <div className="space-y-1.5">
                <Label htmlFor="audience">Audience</Label>
                <Input
                  id="audience"
                  placeholder="e.g. Product team, Executive stakeholders"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                />
              </div>

              {/* Format toggle */}
              <div className="space-y-1.5">
                <Label>Format</Label>
                <div className="flex rounded-lg border border-gray-200 overflow-hidden w-fit">
                  <button
                    className={`px-4 py-2 text-sm font-medium transition-colors ${
                      format === 'executive'
                        ? 'bg-indigo-600 text-white'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                    onClick={() => setFormat('executive')}
                  >
                    Executive
                  </button>
                  <button
                    className={`px-4 py-2 text-sm font-medium transition-colors ${
                      format === 'detailed'
                        ? 'bg-indigo-600 text-white'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                    onClick={() => setFormat('detailed')}
                  >
                    Detailed
                  </button>
                </div>
              </div>

              {/* Finding selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Findings ({selectedFindingIds.size} selected)</Label>
                  <button
                    className="text-xs text-indigo-600 hover:underline"
                    onClick={() =>
                      setSelectedFindingIds(new Set(findings.map((f) => f.id)))
                    }
                  >
                    Select all
                  </button>
                </div>
                <Input
                  placeholder="Search findings..."
                  value={findingSearch}
                  onChange={(e) => setFindingSearch(e.target.value)}
                  className="text-sm"
                />
                {findingsLoading ? (
                  <div className="space-y-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-8 w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-1 border border-gray-200 rounded-lg p-2">
                    {filteredFindings.length === 0 ? (
                      <p className="text-xs text-gray-400 text-center py-2">No findings found</p>
                    ) : (
                      filteredFindings.map((f) => (
                        <label
                          key={f.id}
                          className="flex items-start gap-2 p-1.5 rounded hover:bg-gray-50 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedFindingIds.has(f.id)}
                            onChange={() => toggleFinding(f.id)}
                            className="mt-0.5 accent-indigo-600"
                          />
                          <span className="text-xs text-gray-700 line-clamp-2">{f.summary}</span>
                        </label>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t border-gray-100 flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={generating}
              >
                Cancel
              </Button>
              <Button
                onClick={generateReport}
                disabled={generating}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {generating ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Generating...
                  </span>
                ) : (
                  'Generate Report'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
