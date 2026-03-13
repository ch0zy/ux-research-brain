// @ts-nocheck
'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { CoverageCell } from '@/types'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export default function ConsolidatePage() {
  const router = useRouter()
  const { data: coverageData, isLoading: coverageLoading } = useSWR('/api/coverage', fetcher)

  const cells: CoverageCell[] = coverageData?.cells ?? []
  const segments = Array.from(
    new Map(cells.map((c) => [c.segment_id, { id: c.segment_id, name: c.segment_name }])).values()
  )
  const sectors = Array.from(
    new Map(cells.map((c) => [c.sector_id, { id: c.sector_id, name: c.sector_name }])).values()
  )

  const [selectedSegments, setSelectedSegments] = useState<Set<string>>(new Set())
  const [selectedSectors, setSelectedSectors] = useState<Set<string>>(new Set())
  const [streaming, setStreaming] = useState(false)
  const [output, setOutput] = useState('')
  const [done, setDone] = useState(false)
  const [lastGenerated, setLastGenerated] = useState<Date | null>(null)
  const [savingReport, setSavingReport] = useState(false)

  function toggleSegment(id: string) {
    setSelectedSegments((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSector(id: string) {
    setSelectedSectors((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function generate() {
    setStreaming(true)
    setOutput('')
    setDone(false)

    try {
      const body: Record<string, string[]> = {}
      if (selectedSegments.size > 0) body.segmentIds = Array.from(selectedSegments)
      if (selectedSectors.size > 0) body.sectorIds = Array.from(selectedSectors)

      const res = await fetch('/api/consolidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) throw new Error('Consolidation failed')
      if (!res.body) throw new Error('No response body')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let accumulated = ''

      while (true) {
        const { done: streamDone, value } = await reader.read()
        if (streamDone) break
        accumulated += decoder.decode(value, { stream: true })
        setOutput(accumulated)
      }

      setDone(true)
      setLastGenerated(new Date())
    } catch {
      toast.error('Generation failed. Please try again.')
    } finally {
      setStreaming(false)
    }
  }

  function copyOutput() {
    navigator.clipboard.writeText(output)
    toast.success('Copied to clipboard')
  }

  async function saveAsReport() {
    if (!output.trim()) return
    setSavingReport(true)
    try {
      const res = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Central Brain Briefing — ${new Date().toLocaleDateString()}`,
          audience: 'All stakeholders',
          format: 'executive',
          content: output,
          findingIds: [],
        }),
      })
      if (!res.ok) throw new Error('Failed to save')
      const data = await res.json()
      toast.success('Saved as report')
      const reportId = data.report?.id ?? data.id
      if (reportId) router.push(`/reports/${reportId}`)
    } catch {
      toast.error('Failed to save report')
    } finally {
      setSavingReport(false)
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Central Brain Briefing</h1>
        <p className="text-sm text-gray-500 mt-1 max-w-2xl">
          This document synthesises everything your team knows about a given scope of users and
          product areas. Select segments and sectors below, or leave blank to generate across all
          research.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Segment selector */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Segments</CardTitle>
          </CardHeader>
          <CardContent>
            {coverageLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : segments.length === 0 ? (
              <p className="text-sm text-gray-400">No segments defined yet.</p>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2 mb-3">
                  <button
                    className="text-xs text-indigo-600 hover:underline"
                    onClick={() => setSelectedSegments(new Set(segments.map((s) => s.id)))}
                  >
                    All
                  </button>
                  <span className="text-gray-300">|</span>
                  <button
                    className="text-xs text-gray-500 hover:underline"
                    onClick={() => setSelectedSegments(new Set())}
                  >
                    None
                  </button>
                </div>
                {segments.map((seg) => (
                  <label key={seg.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedSegments.has(seg.id)}
                      onChange={() => toggleSegment(seg.id)}
                      className="accent-indigo-600"
                    />
                    <span className="text-sm text-gray-700">{seg.name}</span>
                    {selectedSegments.has(seg.id) && (
                      <Badge variant="secondary" className="text-[10px] bg-indigo-50 text-indigo-600 ml-auto">
                        Selected
                      </Badge>
                    )}
                  </label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sector selector */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sectors / Product Areas</CardTitle>
          </CardHeader>
          <CardContent>
            {coverageLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : sectors.length === 0 ? (
              <p className="text-sm text-gray-400">No sectors defined yet.</p>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2 mb-3">
                  <button
                    className="text-xs text-indigo-600 hover:underline"
                    onClick={() => setSelectedSectors(new Set(sectors.map((s) => s.id)))}
                  >
                    All
                  </button>
                  <span className="text-gray-300">|</span>
                  <button
                    className="text-xs text-gray-500 hover:underline"
                    onClick={() => setSelectedSectors(new Set())}
                  >
                    None
                  </button>
                </div>
                {sectors.map((sec) => (
                  <label key={sec.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedSectors.has(sec.id)}
                      onChange={() => toggleSector(sec.id)}
                      className="accent-indigo-600"
                    />
                    <span className="text-sm text-gray-700">{sec.name}</span>
                    {selectedSectors.has(sec.id) && (
                      <Badge variant="secondary" className="text-[10px] bg-indigo-50 text-indigo-600 ml-auto">
                        Selected
                      </Badge>
                    )}
                  </label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Scope summary */}
      {(selectedSegments.size > 0 || selectedSectors.size > 0) && (
        <div className="flex flex-wrap gap-2">
          <span className="text-xs text-gray-500">Scope:</span>
          {Array.from(selectedSegments).map((id) => {
            const seg = segments.find((s) => s.id === id)
            return seg ? (
              <Badge key={id} variant="secondary" className="text-xs">
                {seg.name}
              </Badge>
            ) : null
          })}
          {Array.from(selectedSectors).map((id) => {
            const sec = sectors.find((s) => s.id === id)
            return sec ? (
              <Badge key={id} variant="secondary" className="text-xs bg-blue-50 text-blue-600">
                {sec.name}
              </Badge>
            ) : null
          })}
        </div>
      )}

      {/* Generate button */}
      <div className="flex items-center gap-4">
        <Button
          onClick={generate}
          disabled={streaming}
          size="lg"
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-8"
        >
          {streaming ? (
            <span className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Generating...
            </span>
          ) : (
            'Generate Central Brain Briefing'
          )}
        </Button>
        {lastGenerated && !streaming && (
          <p className="text-xs text-gray-400">
            Last generated: {lastGenerated.toLocaleTimeString()}
          </p>
        )}
      </div>

      {/* Output */}
      {(output || streaming) && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                Briefing Document
                {streaming && (
                  <span className="ml-2 inline-flex items-center gap-1 text-indigo-500 text-sm font-normal">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
                    Generating...
                  </span>
                )}
              </CardTitle>
              {done && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={copyOutput}>
                    Copy
                  </Button>
                  <Button
                    size="sm"
                    onClick={saveAsReport}
                    disabled={savingReport}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    {savingReport ? 'Saving...' : 'Save as Report'}
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="bg-gray-50 rounded-lg p-6 min-h-32">
              <pre className="whitespace-pre-wrap font-sans text-sm text-gray-800 leading-relaxed">
                {output}
                {streaming && (
                  <span className="inline-block w-0.5 h-4 bg-indigo-500 animate-pulse ml-0.5 align-text-bottom" />
                )}
              </pre>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
