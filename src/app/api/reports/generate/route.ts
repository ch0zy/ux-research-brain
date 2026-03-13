// @ts-nocheck
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { generateReport } from '@/lib/claude/report'

export async function POST(request: NextRequest) {
  const { findingIds, title, audience, format } = await request.json()

  if (!Array.isArray(findingIds) || findingIds.length === 0) {
    return NextResponse.json({ error: 'findingIds must be a non-empty array' }, { status: 400 })
  }
  if (!title) {
    return NextResponse.json({ error: 'title is required' }, { status: 400 })
  }

  const supabase = createServiceClient()

  // Fetch full findings with relations
  const { data, error } = await supabase
    .from('findings')
    .select(`
      *,
      finding_themes(themes(id, name)),
      finding_segments(segments(id, name)),
      finding_sectors(sectors(id, name))
    `)
    .in('id', findingIds)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const findings = (data || []).map((f) => ({
    ...f,
    themes: f.finding_themes?.map((ft: { themes: unknown }) => ft.themes) || [],
    segments: f.finding_segments?.map((fs: { segments: unknown }) => fs.segments) || [],
    sectors: f.finding_sectors?.map((fs: { sectors: unknown }) => fs.sectors) || [],
  }))

  try {
    const content = await generateReport({ title, findings, audience, format })

    const { data: report, error: reportError } = await supabase
      .from('reports')
      .insert({
        title,
        content,
        finding_ids: findingIds,
        report_type: 'custom',
        status: 'draft',
      })
      .select('id')
      .single()

    if (reportError) return NextResponse.json({ error: reportError.message }, { status: 500 })

    return NextResponse.json({ reportId: report.id, content })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Report generation failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
