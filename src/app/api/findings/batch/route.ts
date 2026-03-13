import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

const ACTION_STATUS: Record<string, string> = {
  approve:  'reviewed',
  validate: 'validated',
  discard:  'discarded',
}

export async function POST(request: NextRequest) {
  const { ids, action } = await request.json()

  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: 'ids must be a non-empty array' }, { status: 400 })
  }

  const status = ACTION_STATUS[action]
  if (!status) {
    return NextResponse.json({ error: `Invalid action: ${action}` }, { status: 400 })
  }

  const supabase = createServiceClient()
  const { error, count } = await supabase
    .from('findings')
    .update({ status })
    .in('id', ids)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ updated: count })
}
