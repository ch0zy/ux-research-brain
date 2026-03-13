// @ts-nocheck
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { embedText } from '@/lib/embeddings/embed'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await request.json()
  const supabase = createServiceClient()

  const { themes, segments, sectors, ...directFields } = body

  // Only allow specific fields to be updated
  const allowed = ['status', 'summary', 'verbatim_quote', 'severity', 'sentiment', 'finding_type']
  const updates: Record<string, unknown> = {}
  for (const key of allowed) {
    if (key in directFields) updates[key] = directFields[key]
  }

  // Re-embed if summary changed
  if (updates.summary) {
    updates.embedding = await embedText(updates.summary as string)
  }

  if (Object.keys(updates).length > 0) {
    const { error } = await supabase
      .from('findings')
      .update(updates)
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Update junction tables if provided
  if (Array.isArray(themes)) {
    await supabase.from('finding_themes').delete().eq('finding_id', id)
    if (themes.length > 0) {
      await supabase.from('finding_themes').insert(
        themes.map((theme_id: string) => ({ finding_id: id, theme_id }))
      )
    }
  }

  if (Array.isArray(segments)) {
    await supabase.from('finding_segments').delete().eq('finding_id', id)
    if (segments.length > 0) {
      await supabase.from('finding_segments').insert(
        segments.map((segment_id: string) => ({ finding_id: id, segment_id }))
      )
    }
  }

  if (Array.isArray(sectors)) {
    await supabase.from('finding_sectors').delete().eq('finding_id', id)
    if (sectors.length > 0) {
      await supabase.from('finding_sectors').insert(
        sectors.map((sector_id: string) => ({ finding_id: id, sector_id }))
      )
    }
  }

  // Return updated finding
  const { data, error } = await supabase
    .from('findings')
    .select(`
      *,
      sources(id, file_name),
      finding_themes(themes(id, name, trend)),
      finding_segments(segments(id, name)),
      finding_sectors(sectors(id, name))
    `)
    .eq('id', id)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    ...data,
    themes: data.finding_themes?.map((ft: { themes: unknown }) => ft.themes) || [],
    segments: data.finding_segments?.map((fs: { segments: unknown }) => fs.segments) || [],
    sectors: data.finding_sectors?.map((fs: { sectors: unknown }) => fs.sectors) || [],
  })
}
