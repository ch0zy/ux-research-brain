// @ts-nocheck
export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = createServiceClient()

  const { data, error } = await supabase
    .from('coverage_cache')
    .select(`
      segment_id, sector_id, finding_count, last_study_date, recency_score,
      segments(id, name),
      sectors(id, name)
    `)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const cells = (data || []).map((row) => ({
    segment_id: row.segment_id,
    sector_id: row.sector_id,
    segment_name: (row.segments as unknown as { name: string } | null)?.name || '',
    sector_name: (row.sectors as unknown as { name: string } | null)?.name || '',
    finding_count: row.finding_count || 0,
    last_study_date: row.last_study_date,
    recency_score: parseFloat(row.recency_score) || 0,
  }))

  return NextResponse.json({ cells })
}
