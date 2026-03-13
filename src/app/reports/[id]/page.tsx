// @ts-nocheck
'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

function renderMarkdown(md: string): string {
  return md
    .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mt-6 mb-3 text-gray-900">$1</h1>')
    .replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mt-5 mb-2 text-gray-800">$1</h2>')
    .replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-4 mb-2 text-gray-700">$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 list-decimal">$2</li>')
    .replace(/(<li.*<\/li>\n?)+/g, (match) => `<ul class="mb-3 space-y-1">${match}</ul>`)
    .replace(/^(?!<[h|u|l])(.*\S.*)$/gm, '<p class="mb-3 text-gray-700 leading-relaxed">$1</p>')
    .replace(/<p class="[^"]*"><\/p>/g, '')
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

export default function ReportViewerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, isLoading, mutate } = useSWR(`/api/reports/${id}`, fetcher)

  const [editingTitle, setEditingTitle] = useState(false)
  const [titleValue, setTitleValue] = useState('')
  const [savingTitle, setSavingTitle] = useState(false)

  const report = data?.report ?? data

  function copyMarkdown() {
    if (!report?.content) return
    navigator.clipboard.writeText(report.content)
    toast.success('Markdown copied to clipboard')
  }

  function downloadPDF() {
    window.print()
  }

  async function saveTitle() {
    if (!titleValue.trim()) return
    setSavingTitle(true)
    try {
      const res = await fetch(`/api/reports/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: titleValue }),
      })
      if (!res.ok) throw new Error('Failed to save')
      toast.success('Title updated')
      mutate()
      setEditingTitle(false)
    } catch {
      toast.error('Failed to update title')
    } finally {
      setSavingTitle(false)
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (!report) {
    return (
      <div className="p-6 max-w-4xl mx-auto text-center py-16 text-gray-400">
        <p className="text-4xl mb-3">📄</p>
        <p>Report not found.</p>
        <Link href="/reports" className="text-indigo-600 text-sm hover:underline mt-2 inline-block">
          &larr; Back to Reports
        </Link>
      </div>
    )
  }

  return (
    <>
      {/* Print styles */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-content { padding: 0; max-width: 100%; }
        }
      `}</style>

      <div className="p-6 max-w-4xl mx-auto space-y-6 print-content">
        {/* Header */}
        <div className="no-print">
          <Link href="/reports" className="text-xs text-indigo-600 hover:underline mb-2 inline-block">
            &larr; All Reports
          </Link>

          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              {editingTitle ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={titleValue}
                    onChange={(e) => setTitleValue(e.target.value)}
                    className="text-2xl font-bold h-auto py-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveTitle()
                      if (e.key === 'Escape') setEditingTitle(false)
                    }}
                    autoFocus
                  />
                  <Button size="sm" onClick={saveTitle} disabled={savingTitle}>
                    Save
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditingTitle(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <h1
                  className="text-2xl font-bold text-gray-900 cursor-pointer hover:text-indigo-600 transition-colors"
                  onClick={() => {
                    setTitleValue(report.title ?? '')
                    setEditingTitle(true)
                  }}
                  title="Click to edit title"
                >
                  {report.title}
                  <span className="ml-2 text-sm text-gray-300 font-normal">✎</span>
                </h1>
              )}
              <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                {report.created_at && (
                  <span>{new Date(report.created_at).toLocaleDateString()}</span>
                )}
                {report.report_type && (
                  <Badge variant="outline" className="text-xs">
                    {report.report_type}
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={copyMarkdown}>
                Copy Markdown
              </Button>
              <Button variant="outline" size="sm" onClick={downloadPDF}>
                Download PDF
              </Button>
            </div>
          </div>
        </div>

        {/* Report content */}
        <Card className="print:shadow-none print:border-none">
          <CardContent className="p-6 sm:p-8">
            {report.content ? (
              <div
                className="prose prose-gray max-w-none"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(report.content) }}
              />
            ) : (
              <p className="text-gray-400 text-center py-8">No content available.</p>
            )}
          </CardContent>
        </Card>

        {/* Source findings */}
        {report.findings && report.findings.length > 0 && (
          <Card className="no-print">
            <CardHeader>
              <CardTitle className="text-base">
                Source Findings ({report.findings.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {report.findings.map((f: any) => (
                  <div
                    key={f.id}
                    className="flex items-start gap-2 py-2 border-b border-gray-100 last:border-0"
                  >
                    <Badge
                      variant="secondary"
                      className={`text-[10px] shrink-0 mt-0.5 ${FINDING_TYPE_COLORS[f.finding_type] ?? ''}`}
                    >
                      {f.finding_type?.replace('_', ' ')}
                    </Badge>
                    <p className="text-sm text-gray-700">{f.summary}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  )
}
