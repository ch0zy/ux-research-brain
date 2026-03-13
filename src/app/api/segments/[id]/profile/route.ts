// @ts-nocheck
export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getClaudeClient, CLAUDE_MODEL } from '@/lib/claude/client'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = createServiceClient()

  // Get segment info
  const { data: segment } = await supabase
    .from('segments')
    .select('id, name')
    .eq('id', id)
    .single()

  if (!segment) return NextResponse.json({ error: 'Segment not found' }, { status: 404 })

  // Get top findings for this segment
  const { data: findings } = await supabase
    .from('findings')
    .select(`
      id, summary, verbatim_quote, finding_type, severity, status,
      finding_themes(themes(name)),
      finding_sectors(sectors(name))
    `)
    .in('status', ['reviewed', 'validated'])
    .order('severity', { ascending: false, nullsFirst: false })
    .limit(20)

  // Filter to those with this segment (junction query)
  const { data: segmentFindings } = await supabase
    .from('finding_segments')
    .select('finding_id')
    .eq('segment_id', id)

  const segmentFindingIds = new Set((segmentFindings || []).map((sf) => sf.finding_id))
  const filteredFindings = (findings || []).filter((f) => segmentFindingIds.has(f.id))

  // Get or generate profile narrative
  const { data: profile } = await supabase
    .from('segment_profiles')
    .select('*')
    .eq('segment_id', id)
    .single()

  let narrative = profile?.narrative || null

  // Auto-generate narrative if it doesn't exist or is stale (>7 days)
  const isStale = !profile?.last_updated_at ||
    Date.now() - new Date(profile.last_updated_at).getTime() > 7 * 24 * 60 * 60 * 1000

  if (filteredFindings.length > 0 && (!narrative || isStale)) {
    try {
      const claude = getClaudeClient()
      const findingsText = filteredFindings.slice(0, 10).map((f) => {
        const sectors = f.finding_sectors?.map((fs: { sectors: unknown }) => (fs.sectors as { name: string }).name).join(', ')
        return `- [${f.finding_type}] ${f.summary}${f.verbatim_quote ? ` — "${f.verbatim_quote}"` : ''} (sectors: ${sectors || 'n/a'})`
      }).join('\n')

      const response = await claude.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 600,
        messages: [{
          role: 'user',
          content: `Write a concise 3-paragraph profile of the "${segment.name}" customer segment based on these research findings. Cover: who they are, their main pain points, and key opportunities. Be specific and cite evidence.\n\nFindings:\n${findingsText}`,
        }],
      })

      const textBlock = response.content.find((b) => b.type === 'text')
      if (textBlock && textBlock.type === 'text') {
        narrative = textBlock.text
        await supabase
          .from('segment_profiles')
          .upsert({
            segment_id: id,
            narrative,
            last_updated_at: new Date().toISOString(),
          }, { onConflict: 'segment_id' })
      }
    } catch (err) {
      console.error('Failed to generate segment profile:', err)
    }
  }

  return NextResponse.json({
    segment,
    narrative,
    findings: filteredFindings.map((f) => ({
      ...f,
      themes: f.finding_themes?.map((ft: { themes: { name: string } }) => ft.themes) || [],
      sectors: f.finding_sectors?.map((fs: { sectors: { name: string } }) => fs.sectors) || [],
    })),
    finding_count: segmentFindingIds.size,
  })
}
