import { inngest } from '../client'
import { runExtractionPipeline } from '@/lib/extraction/pipeline'

export const extractFindings = inngest.createFunction(
  {
    id: 'extract-findings',
    name: 'Extract findings from uploaded artifact',
    retries: 2,
    timeouts: { finish: '10m' },
  },
  { event: 'research/source.uploaded' },
  async ({ event, step }) => {
    const { sourceId } = event.data as { sourceId: string }

    await step.run('run-extraction-pipeline', async () => {
      await runExtractionPipeline(sourceId)
    })

    return { sourceId, status: 'complete' }
  }
)
