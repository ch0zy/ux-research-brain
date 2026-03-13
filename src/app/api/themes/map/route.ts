// @ts-nocheck
export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = createServiceClient()

  const { data, error } = await supabase
    .from('themes')
    .select(`
      id, name, description, parent_id, trend,
      finding_themes(
        findings(status)
      )
    `)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const themes = (data || []).map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    parent_id: t.parent_id,
    trend: t.trend,
    finding_count: (t.finding_themes || []).filter(
      (ft: { findings: { status: string } | null }) =>
        ft.findings && ft.findings.status !== 'discarded'
    ).length,
  }))

  // Build tree structure
  const rootThemes = themes.filter((t) => !t.parent_id)
  const childMap: Record<string, typeof themes> = {}
  for (const t of themes.filter((t) => t.parent_id)) {
    if (!childMap[t.parent_id!]) childMap[t.parent_id!] = []
    childMap[t.parent_id!].push(t)
  }

  const tree = rootThemes.map((t) => ({
    ...t,
    children: (childMap[t.id] || []).map((c) => ({
      ...c,
      children: childMap[c.id] || [],
    })),
  }))

  return NextResponse.json({ themes, tree })
}
