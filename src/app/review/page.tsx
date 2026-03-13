// @ts-nocheck
'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useReviewQueue } from '@/hooks/useReviewQueue'
import type { Finding, FindingType } from '@/types'

const FINDING_TYPE_COLORS: Record<string, string> = {
  pain_point: 'bg-red-100 text-red-700 border-red-200',
  need: 'bg-purple-100 text-purple-700 border-purple-200',
  behaviour: 'bg-blue-100 text-blue-700 border-blue-200',
  attitude: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  opportunity: 'bg-green-100 text-green-700 border-green-200',
  risk: 'bg-orange-100 text-orange-700 border-orange-200',
  delight: 'bg-pink-100 text-pink-700 border-pink-200',
}

const CONFIDENCE_STYLES: Record<string, string> = {
  high: 'bg-green-100 text-green-700 border-green-200',
  medium: 'bg-amber-100 text-amber-700 border-amber-200',
  low: 'bg-red-100 text-red-700 border-red-200',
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

interface EditState {
  summary: string
  severity: number
  finding_type: FindingType
}

function FindingCard({
  finding,
  selected,
  onSelect,
  onApprove,
  onDiscard,
}: {
  finding: Finding
  selected: boolean
  onSelect: (id: string) => void
  onApprove: (id: string) => void
  onDiscard: (id: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [editState, setEditState] = useState<EditState>({
    summary: finding.summary,
    severity: finding.severity ?? 3,
    finding_type: finding.finding_type,
  })
  const [saving, setSaving] = useState(false)

  async function saveEdit() {
    setSaving(true)
    try {
      const res = await fetch(`/api/findings/${finding.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editState),
      })
      if (!res.ok) throw new Error('Failed to save')
      toast.success('Finding updated')
      setEditing(false)
    } catch {
      toast.error('Failed to save changes')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card
      className={`transition-all ${selected ? 'ring-2 ring-indigo-400' : ''} ${
        finding.status === 'discarded' ? 'opacity-50' : ''
      }`}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onSelect(finding.id)}
            className="mt-1 accent-indigo-600"
          />
          <div className="flex-1 min-w-0 space-y-2">
            {/* Header badges */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={`text-[10px] ${FINDING_TYPE_COLORS[finding.finding_type] ?? ''}`}
              >
                {finding.finding_type.replace('_', ' ')}
              </Badge>
              <Badge
                variant="outline"
                className={`text-[10px] ${CONFIDENCE_STYLES[finding.confidence] ?? ''}`}
              >
                {finding.confidence} confidence
              </Badge>
              <SeverityStars severity={finding.severity} />
            </div>

            {/* Summary */}
            {editing ? (
              <div className="space-y-2">
                <Textarea
                  value={editState.summary}
                  onChange={(e) => setEditState((s) => ({ ...s, summary: e.target.value }))}
                  className="text-sm"
                  rows={3}
                />
                <div className="flex gap-2">
                  <select
                    value={editState.finding_type}
                    onChange={(e) =>
                      setEditState((s) => ({
                        ...s,
                        finding_type: e.target.value as FindingType,
                      }))
                    }
                    className="text-xs rounded border border-gray-200 px-2 py-1"
                  >
                    {[
                      'pain_point',
                      'need',
                      'behaviour',
                      'attitude',
                      'opportunity',
                      'risk',
                      'delight',
                    ].map((t) => (
                      <option key={t} value={t}>
                        {t.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={editState.severity}
                    onChange={(e) =>
                      setEditState((s) => ({ ...s, severity: Number(e.target.value) }))
                    }
                    className="w-20 text-xs"
                    placeholder="Severity 1-5"
                  />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveEdit} disabled={saving}>
                    {saving ? 'Saving...' : 'Save'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-800">{finding.summary}</p>
            )}

            {/* Verbatim quote */}
            {finding.verbatim_quote && (
              <blockquote className="border-l-4 border-gray-200 pl-3 text-sm text-gray-500 italic">
                &ldquo;{finding.verbatim_quote}&rdquo;
              </blockquote>
            )}

            {/* Tags */}
            <div className="flex flex-wrap gap-1">
              {finding.segments?.map((seg) => (
                <Badge key={seg.id} variant="secondary" className="text-[10px]">
                  {seg.name}
                </Badge>
              ))}
              {finding.sectors?.map((sec) => (
                <Badge key={sec.id} variant="secondary" className="text-[10px] bg-blue-50 text-blue-600">
                  {sec.name}
                </Badge>
              ))}
              {finding.themes?.map((th) => (
                <Badge key={th.id} variant="secondary" className="text-[10px] bg-purple-50 text-purple-600">
                  {th.name}
                </Badge>
              ))}
            </div>
          </div>

          {/* Actions */}
          {!editing && (
            <div className="flex flex-col gap-1 shrink-0">
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white text-xs px-3"
                onClick={() => onApprove(finding.id)}
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-xs px-3 text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => onDiscard(finding.id)}
              >
                Discard
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-xs px-3"
                onClick={() => setEditing(true)}
              >
                Edit
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default function ReviewPage() {
  const { findings, isLoading, approve, discard, batchApprove, batchDiscard, mutate } =
    useReviewQueue()
  const [selected, setSelected] = useState<Set<string>>(new Set())

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function selectAll() {
    setSelected(new Set(findings.map((f: Finding) => f.id)))
  }

  function clearSelection() {
    setSelected(new Set())
  }

  async function approveAllHighConfidence() {
    const highIds = findings
      .filter((f: Finding) => f.confidence === 'high')
      .map((f: Finding) => f.id)
    if (highIds.length === 0) {
      toast.info('No high-confidence findings to approve')
      return
    }
    await batchApprove(highIds)
  }

  const grouped = findings.reduce((acc: Record<string, Finding[]>, f: Finding) => {
    const key = f.sources?.file_name ?? f.source_id
    if (!acc[key]) acc[key] = []
    acc[key].push(f)
    return acc
  }, {})

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 pb-24">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Review Queue</h1>
          <p className="text-sm text-gray-500 mt-1">
            {isLoading ? 'Loading...' : `${findings.length} findings pending review`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={selectAll}>
            Select All
          </Button>
          <Button
            size="sm"
            className="bg-green-600 hover:bg-green-700 text-white"
            onClick={approveAllHighConfidence}
          >
            Approve All High Confidence
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : findings.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">✅</div>
          <p className="text-gray-500">Queue is empty — all findings have been reviewed.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([sourceName, sourceFindings]) => (
            <div key={sourceName}>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2 px-1">
                {sourceName}
                <span className="ml-2 text-gray-400 font-normal normal-case">
                  ({sourceFindings.length} findings)
                </span>
              </h2>
              <div className="space-y-3">
                {sourceFindings.map((f) => (
                  <FindingCard
                    key={f.id}
                    finding={f}
                    selected={selected.has(f.id)}
                    onSelect={toggleSelect}
                    onApprove={approve}
                    onDiscard={discard}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg p-4 flex items-center justify-between gap-4 z-50">
          <span className="text-sm text-gray-600">
            {selected.size} item{selected.size !== 1 ? 's' : ''} selected
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={clearSelection}>
              Clear
            </Button>
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={() => {
                batchApprove(Array.from(selected))
                clearSelection()
              }}
            >
              Approve selected
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => {
                batchDiscard(Array.from(selected))
                clearSelection()
              }}
            >
              Discard selected
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
