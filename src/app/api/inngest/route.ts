import { serve } from 'inngest/next'
import { inngest } from '@/inngest/client'
import { extractFindings } from '@/inngest/functions/extract'

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [extractFindings],
})
