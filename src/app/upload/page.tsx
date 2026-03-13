'use client'

import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import Link from 'next/link'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'

const ACCEPTED_TYPES: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'text/csv': ['.csv'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/json': ['.json'],
  'text/plain': ['.txt'],
  'text/markdown': ['.md'],
}

function fileTypeIcon(type: string): string {
  if (type.includes('pdf')) return '📄'
  if (type.includes('word') || type.includes('docx')) return '📝'
  if (type.includes('presentation') || type.includes('pptx')) return '📊'
  if (type.includes('csv') || type.includes('excel') || type.includes('sheet')) return '📋'
  if (type.includes('json')) return '{ }'
  return '📁'
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

type UploadStatus = 'idle' | 'uploading' | 'processing' | 'complete' | 'error'

interface UploadedFile {
  file: File
  status: UploadStatus
  sourceId?: string
  findingCount?: number
  errorMsg?: string
}

export default function UploadPage() {
  const [team, setTeam] = useState('')
  const [researcher, setResearcher] = useState('')
  const [method, setMethod] = useState('')
  const [researchDate, setResearchDate] = useState('')
  const [files, setFiles] = useState<UploadedFile[]>([])

  const onDrop = useCallback((accepted: File[]) => {
    setFiles((prev) => [
      ...prev,
      ...accepted.map((f) => ({ file: f, status: 'idle' as UploadStatus })),
    ])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    multiple: true,
  })

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function pollSource(sourceId: string, index: number) {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/sources/${sourceId}`)
        const data = await res.json()
        if (data.status === 'complete') {
          clearInterval(interval)
          setFiles((prev) =>
            prev.map((f, i) =>
              i === index
                ? { ...f, status: 'complete', findingCount: data.finding_count }
                : f
            )
          )
          toast.success(`Processing complete: ${data.finding_count} findings extracted`)
        } else if (data.status === 'error') {
          clearInterval(interval)
          setFiles((prev) =>
            prev.map((f, i) =>
              i === index
                ? { ...f, status: 'error', errorMsg: data.error_message ?? 'Processing failed' }
                : f
            )
          )
          toast.error('Processing failed')
        }
      } catch {
        // keep polling
      }
    }, 3000)
  }

  async function uploadFile(index: number) {
    const entry = files[index]
    if (!entry || entry.status !== 'idle') return

    setFiles((prev) =>
      prev.map((f, i) => (i === index ? { ...f, status: 'uploading' } : f))
    )

    const formData = new FormData()
    formData.append('file', entry.file)
    if (team) formData.append('team', team)
    if (researcher) formData.append('researcher', researcher)
    if (method) formData.append('method', method)
    if (researchDate) formData.append('research_date', researchDate)

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      if (!res.ok) throw new Error('Upload failed')
      const data = await res.json()
      const sourceId = data.source?.id ?? data.id
      setFiles((prev) =>
        prev.map((f, i) =>
          i === index ? { ...f, status: 'processing', sourceId } : f
        )
      )
      toast.success('File uploaded, processing...')
      pollSource(sourceId, index)
    } catch (err) {
      setFiles((prev) =>
        prev.map((f, i) =>
          i === index ? { ...f, status: 'error', errorMsg: 'Upload failed' } : f
        )
      )
      toast.error('Upload failed')
    }
  }

  async function uploadAll() {
    const idleIndexes = files
      .map((f, i) => (f.status === 'idle' ? i : -1))
      .filter((i) => i >= 0)
    for (const idx of idleIndexes) {
      await uploadFile(idx)
    }
  }

  const hasIdle = files.some((f) => f.status === 'idle')

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload Research</h1>
        <p className="text-sm text-gray-500 mt-1">
          Upload interview transcripts, surveys, usability reports and more.
        </p>
      </div>

      {/* Metadata form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Study Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="team">Team</Label>
            <Input
              id="team"
              placeholder="e.g. Growth, Core UX"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="researcher">Researcher</Label>
            <Input
              id="researcher"
              placeholder="Name of researcher"
              value={researcher}
              onChange={(e) => setResearcher(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="method">Method</Label>
            <select
              id="method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select method</option>
              <option value="interview">Interview</option>
              <option value="survey">Survey</option>
              <option value="usability">Usability</option>
              <option value="diary study">Diary Study</option>
              <option value="secondary research">Secondary Research</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="research_date">Research Date</Label>
            <Input
              id="research_date"
              type="date"
              value={researchDate}
              onChange={(e) => setResearchDate(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
          isDragActive
            ? 'border-indigo-400 bg-indigo-50'
            : 'border-gray-300 bg-gray-50 hover:border-indigo-300 hover:bg-indigo-50/30'
        }`}
      >
        <input {...getInputProps()} />
        <div className="text-4xl mb-3">📂</div>
        {isDragActive ? (
          <p className="text-indigo-600 font-medium">Drop files here...</p>
        ) : (
          <>
            <p className="text-gray-600 font-medium">Drag & drop files here, or click to select</p>
            <p className="text-xs text-gray-400 mt-2">
              Supported: PDF, DOCX, PPTX, CSV, XLSX, JSON, TXT, MD
            </p>
          </>
        )}
      </div>

      {/* File list */}
      {files.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Files ({files.length})</CardTitle>
              {hasIdle && (
                <Button
                  size="sm"
                  onClick={uploadAll}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  Upload All
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {files.map((entry, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 bg-gray-50"
              >
                <span className="text-2xl">{fileTypeIcon(entry.file.type)}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{entry.file.name}</p>
                  <p className="text-xs text-gray-400">{formatBytes(entry.file.size)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {entry.status === 'idle' && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => uploadFile(idx)}>
                        Upload
                      </Button>
                      <button
                        onClick={() => removeFile(idx)}
                        className="text-gray-400 hover:text-red-500 text-xs"
                      >
                        ✕
                      </button>
                    </>
                  )}
                  {entry.status === 'uploading' && (
                    <Badge className="bg-blue-100 text-blue-700 border-blue-200" variant="outline">
                      Uploading...
                    </Badge>
                  )}
                  {entry.status === 'processing' && (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs text-indigo-600">Processing...</span>
                    </div>
                  )}
                  {entry.status === 'complete' && (
                    <div className="flex items-center gap-2">
                      <Badge className="bg-green-100 text-green-700 border-green-200" variant="outline">
                        {entry.findingCount ?? 0} findings
                      </Badge>
                      <Link href="/review" className="text-xs text-indigo-600 hover:underline">
                        Review &rarr;
                      </Link>
                    </div>
                  )}
                  {entry.status === 'error' && (
                    <Badge className="bg-red-100 text-red-700 border-red-200" variant="outline">
                      {entry.errorMsg ?? 'Error'}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
