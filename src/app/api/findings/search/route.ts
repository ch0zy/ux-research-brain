import { NextRequest, NextResponse } from 'next/server'
import { searchFindings } from '@/lib/search/semantic'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const q = searchParams.get('q')

  if (!q || q.trim().length < 2) {
    return NextResponse.json({ error: 'Query too short' }, { status: 400 })
  }

  try {
    const findings = await searchFindings(q, {
      threshold: parseFloat(searchParams.get('threshold') || '0.65'),
      limit: Math.min(parseInt(searchParams.get('limit') || '20'), 50),
      filterSegments: searchParams.getAll('segment') || undefined,
      filterSectors: searchParams.getAll('sector') || undefined,
      filterThemes: searchParams.getAll('theme') || undefined,
    })

    return NextResponse.json({ findings, count: findings.length })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Search failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
