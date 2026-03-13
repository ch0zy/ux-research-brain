// @ts-nocheck
export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const supabase = createServiceClient()

  const page = parseInt(searchParams.get('page') || '1')
  const limit = Math.min(parseInt(searchParams.get('limit') || '25'), 100)
  const from = (page - 1) * limit

  let query = supabase
    .from('findings')
    .select(`
      *,
      sources(id, file_name, research_date, method, team),
      finding_themes(themes(id, name, trend)),
      finding_segments(segments(id, name)),
      finding_sectors(sectors(id, name))
    `, { count: 'exact' })

  // Filters
  const status = searchParams.getAll('status')
  if (status.length > 0) query = query.in('status', status)

  const type = searchParams.getAll('type')
  if (type.length > 0) query = query.in('finding_type', type)

  const severityMin = searchParams.get('severity_min')
  if (severityMin) query = query.gte('severity', parseInt(severityMin))

  const severityMax = searchParams.get('severity_max')
  if (severityMax) query = query.lte('severity', parseInt(severityMax))

  const dateFrom = searchParams.get('date_from')
  if (dateFrom) query = query.gte('created_at', dateFrom)

  const dateTo = searchParams.get('date_to')
  if (dateTo) query = query.lte('created_at', dateTo)

  const sourceId = searchParams.get('source_id')
  if (sourceId) query = query.eq('source_id', sourceId)

  const confidence = searchParams.getAll('confidence')
  if (confidence.length > 0) query = query.in('confidence', confidence)

  query = query
    .neq('status', 'discarded')
    .order('created_at', { ascending: false })
    .range(from, from + limit - 1)

  const { data, count, error } = await query

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const findings = (data || []).map((f) => ({
    ...f,
    themes: f.finding_themes?.map((ft: { themes: unknown }) => ft.themes) || [],
    segments: f.finding_segments?.map((fs: { segments: unknown }) => fs.segments) || [],
    sectors: f.finding_sectors?.map((fs: { sectors: unknown }) => fs.sectors) || [],
  }))

  return NextResponse.json({
    findings,
    count: count || 0,
    page,
    totalPages: Math.ceil((count || 0) / limit),
  })
}
