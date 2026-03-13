import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { inngest } from '@/inngest/client'

const ALLOWED_TYPES: Record<string, string> = {
  'application/pdf':                                                     'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/csv':                                                            'csv',
  'application/vnd.ms-excel':                                            'xlsx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':  'xlsx',
  'application/json':                                                    'json',
  'text/plain':                                                          'txt',
  'text/markdown':                                                       'md',
}

const MAX_SIZE = 50 * 1024 * 1024 // 50MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const team = formData.get('team') as string | null
    const researcher = formData.get('researcher') as string | null
    const method = formData.get('method') as string | null
    const research_date = formData.get('research_date') as string | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'File too large (max 50MB)' }, { status: 400 })
    }

    const fileType = ALLOWED_TYPES[file.type]
    if (!fileType) {
      // Try to infer from filename extension
      const ext = file.name.split('.').pop()?.toLowerCase()
      const extTypes: Record<string, string> = { pdf: 'pdf', docx: 'docx', pptx: 'pptx', csv: 'csv', xlsx: 'xlsx', json: 'json', txt: 'txt', md: 'md' }
      if (!ext || !extTypes[ext]) {
        return NextResponse.json({ error: `Unsupported file type: ${file.type}` }, { status: 400 })
      }
    }

    const supabase = createServiceClient()
    const buffer = Buffer.from(await file.arrayBuffer())
    const storagePath = `${Date.now()}-${crypto.randomUUID()}/${file.name}`

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('artifacts')
      .upload(storagePath, buffer, { contentType: file.type })

    if (uploadError) {
      return NextResponse.json({ error: `Storage upload failed: ${uploadError.message}` }, { status: 500 })
    }

    const { data: { publicUrl } } = supabase.storage
      .from('artifacts')
      .getPublicUrl(storagePath)

    // Create source record
    const { data: source, error: dbError } = await supabase
      .from('sources')
      .insert({
        file_name: file.name,
        file_url: publicUrl,
        storage_path: storagePath,
        file_type: fileType || file.name.split('.').pop()?.toLowerCase() || 'txt',
        team: team || null,
        researcher: researcher || null,
        method: method || null,
        research_date: research_date || null,
        status: 'pending',
      })
      .select('id, file_name, status')
      .single()

    if (dbError || !source) {
      return NextResponse.json({ error: `Database error: ${dbError?.message}` }, { status: 500 })
    }

    // Trigger Inngest extraction job
    await inngest.send({
      name: 'research/source.uploaded',
      data: { sourceId: source.id },
    })

    return NextResponse.json({ source }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
