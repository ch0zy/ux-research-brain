import { getClaudeClient, CLAUDE_MODEL } from './client'
import type { FindingWithSimilarity } from '@/types'

export async function* streamQAResponse(
  question: string,
  findings: FindingWithSimilarity[]
): AsyncGenerator<string> {
  const claude = getClaudeClient()

  const findingsContext = findings
    .map((f, i) => {
      const quote = f.verbatim_quote ? `\n  Quote: "${f.verbatim_quote}"` : ''
      const meta = [
        f.segments?.map((s) => s.name).join(', '),
        f.sectors?.map((s) => s.name).join(', '),
        f.finding_type,
        f.severity ? `severity ${f.severity}/5` : null,
      ]
        .filter(Boolean)
        .join(' · ')
      return `[${i + 1}] ${f.summary}${quote}\n  Context: ${meta} (${f.status})`
    })
    .join('\n\n')

  const systemPrompt = `You are a UX research analyst assistant helping a product team understand their research data.

Answer questions based only on the provided research findings. Be direct and specific.
Structure your response as:
1. A direct answer to the question
2. Key evidence (cite findings by number like [1], [2])
3. Nuances or contradictions if relevant
4. Gaps: note if the data is limited or if the question can't be fully answered

Keep responses concise. Use plain language, not research jargon.`

  const userMessage = `Question: ${question}

Research findings (${findings.length} relevant results):
${findingsContext}

Answer based on these findings.`

  const stream = await claude.messages.stream({
    model: CLAUDE_MODEL,
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }],
  })

  for await (const chunk of stream) {
    if (
      chunk.type === 'content_block_delta' &&
      chunk.delta.type === 'text_delta'
    ) {
      yield chunk.delta.text
    }
  }
}
