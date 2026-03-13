// @ts-nocheck
export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { streamConsolidation } from '@/lib/claude/report'

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}))
  const { segmentIds, sectorIds } = body as { segmentIds?: string[]; sectorIds?: string[] }

  const supabase = createServiceClient()

  // Fetch all active findings with relations
  let findingsQuery = supabase
    .from('findings')
    .select(`
      *,
      finding_themes(themes(id, name, trend)),
      finding_segments(segments(id, name)),
      finding_sectors(sectors(id, name))
    `)
    .in('status', ['auto', 'reviewed', 'validated'])

  const { data: findingsRaw, error: findingsError } = await findingsQuery

  if (findingsError) return NextResponse.json({ error: findingsError.message }, { status: 500 })

  let findings = (findingsRaw || []).map((f) => ({
    ...f,
    themes: f.finding_themes?.map((ft: { themes: unknown }) => ft.themes) || [],
    segments: f.finding_segments?.map((fs: { segments: unknown }) => fs.segments) || [],
    sectors: f.finding_sectors?.map((fs: { sectors: unknown }) => fs.sectors) || [],
  }))

  // Apply optional scope filter
  if (segmentIds && segmentIds.length > 0) {
    findings = findings.filter((f) =>
      f.segments.some((s: { id: string }) => segmentIds.includes(s.id))
    )
  }
  if (sectorIds && sectorIds.length > 0) {
    findings = findings.filter((f) =>
      f.sectors.some((s: { id: string }) => sectorIds.includes(s.id))
    )
  }

  // Get coverage gaps (cells with recency_score = 0 or null)
  const { data: coverage } = await supabase
    .from('coverage_cache')
    .select('segment_id, sector_id, recency_score, segments(name), sectors(name)')
    .lte('recency_score', 0.1)

  const coverageGaps = (coverage || []).map((c) => ({
    segment: (c.segments as unknown as { name: string } | null)?.name || '',
    sector: (c.sectors as unknown as { name: string } | null)?.name || '',
  }))

  // Get top themes by finding count
  const { data: themeData } = await supabase
    .from('themes')
    .select('name, trend, finding_themes(findings(status))')

  const topThemes = (themeData || [])
    .map((t) => ({
      name: t.name,
      trend: t.trend as string,
      count: (t.finding_themes || []).filter(
        (ft: { findings: unknown }) => {
          const f = ft.findings as { status: string } | null
          return f && f.status !== 'discarded'
        }
      ).length,
    }))
    .sort((a, b) => b.count - a.count)

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of streamConsolidation({ findings, coverageGaps, topThemes })) {
          controller.enqueue(encoder.encode(chunk))
        }
        controller.close()
      } catch (err) {
        controller.error(err)
      }
    },
  })

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'X-Finding-Count': String(findings.length),
    },
  })
}
