// @ts-nocheck
'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Source, SourceStatus } from '@/types'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

function fileTypeIcon(type: string): string {
  if (!type) return '📁'
  if (type.includes('pdf')) return '📄'
  if (type.includes('word') || type.includes('docx')) return '📝'
  if (type.includes('presentation') || type.includes('pptx')) return '📊'
  if (type.includes('csv') || type.includes('excel') || type.includes('sheet')) return '📋'
  if (type.includes('json')) return '{ }'
  if (type.includes('text') || type.includes('markdown')) return '📃'
  return '📁'
}

const STATUS_STYLES: Record<SourceStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-gray-100 text-gray-600' },
  processing: { label: 'Processing', className: 'bg-blue-100 text-blue-700' },
  complete: { label: 'Complete', className: 'bg-green-100 text-green-700' },
  error: { label: 'Error', className: 'bg-red-100 text-red-700' },
}

export default function SourcesPage() {
  const { data, isLoading } = useSWR('/api/sources', fetcher)

  const sources: Source[] = data?.sources ?? data ?? []

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Source Library</h1>
          <p className="text-sm text-gray-500 mt-1">
            All uploaded research files and their processing status.
          </p>
        </div>
        <Link href="/upload">
          <Button className="bg-indigo-600 hover:bg-indigo-700 text-white">
            + Upload New Source
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : !Array.isArray(sources) || sources.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-3">📂</p>
          <p>No sources yet.</p>
          <Link href="/upload" className="text-indigo-600 text-sm hover:underline mt-2 inline-block">
            Upload your first research file &rarr;
          </Link>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-200 overflow-hidden">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">File</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 hidden md:table-cell">
                  Team
                </th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 hidden md:table-cell">
                  Researcher
                </th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 hidden lg:table-cell">
                  Date
                </th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 w-28">
                  Status
                </th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 w-24 hidden sm:table-cell">
                  Findings
                </th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sources.map((source) => {
                const statusInfo = STATUS_STYLES[source.status] ?? STATUS_STYLES.pending
                return (
                  <tr
                    key={source.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{fileTypeIcon(source.file_type)}</span>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-800 truncate max-w-[200px]">
                            {source.file_name}
                          </p>
                          <p className="text-xs text-gray-400 capitalize">{source.method ?? '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600 hidden md:table-cell">
                      {source.team ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-gray-600 hidden md:table-cell">
                      {source.researcher ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs hidden lg:table-cell">
                      {source.research_date
                        ? new Date(source.research_date).toLocaleDateString()
                        : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${statusInfo.className}`}
                      >
                        {source.status === 'processing' && (
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                        )}
                        {statusInfo.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {source.status === 'complete' ? (
                        <Badge variant="secondary" className="text-xs">
                          {source.finding_count}
                        </Badge>
                      ) : (
                        <span className="text-gray-300">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {source.status === 'complete' && (
                        <Link
                          href={`/findings?source_id=${source.id}`}
                          className="text-xs text-indigo-600 hover:underline whitespace-nowrap"
                        >
                          View &rarr;
                        </Link>
                      )}
                      {source.status === 'error' && source.error_message && (
                        <span
                          className="text-xs text-red-500 cursor-help"
                          title={source.error_message}
                        >
                          Error ⚠
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
