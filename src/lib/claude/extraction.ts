import { getClaudeClient, CLAUDE_MODEL } from './client'
import type { ExtractionResult, FindingType, Confidence, Sentiment } from '@/types'

const EXTRACT_TOOL = {
  name: 'extract_findings',
  description: 'Save extracted UX research findings from the provided text',
  input_schema: {
    type: 'object' as const,
    required: ['findings'],
    properties: {
      findings: {
        type: 'array',
        items: {
          type: 'object',
          required: ['summary', 'finding_type', 'confidence'],
          properties: {
            verbatim_quote:      { type: 'string', description: 'Exact words from the source, if present' },
            summary:             { type: 'string', description: 'One-sentence synthesis of the finding' },
            finding_type:        { type: 'string', enum: ['pain_point', 'need', 'behaviour', 'attitude', 'opportunity', 'risk', 'delight'] },
            themes:              { type: 'array', items: { type: 'string' }, description: 'Match to existing theme names where possible' },
            segments:            { type: 'array', items: { type: 'string' }, description: 'Customer segments mentioned or implied' },
            sectors:             { type: 'array', items: { type: 'string' }, description: 'Industry sectors mentioned or implied' },
            sentiment:           { type: 'string', enum: ['positive', 'negative', 'neutral', 'mixed'] },
            severity_suggestion: { type: 'integer', minimum: 1, maximum: 5, description: '1=minor inconvenience, 5=critical blocker' },
            confidence:          { type: 'string', enum: ['high', 'medium', 'low'], description: 'high=clear quote, medium=implied, low=speculative' },
            source_location:     { type: 'string', description: 'Page number, row, or slide reference' },
          },
        },
      },
      coverage_note:    { type: 'string', description: 'Which segments/sectors this source primarily covers' },
      overlap_warnings: { type: 'array', items: { type: 'string' }, description: 'Potential duplicates of findings already in the system' },
    },
  },
}

export async function extractFindingsFromChunk(
  chunk: string,
  taxonomyContext: { themes: string[]; segments: string[]; sectors: string[] },
  chunkIndex: number
): Promise<ExtractionResult> {
  const claude = getClaudeClient()

  const systemPrompt = `You are a senior UX research analyst. Extract discrete, citable research findings from the provided text.

Rules:
- Each finding must be a single, specific insight — not a summary
- Always include verbatim_quote when the source has direct customer quotes
- Do NOT paraphrase if a direct quote is available
- Map themes/segments/sectors to existing taxonomy names where possible
- Confidence: high = clearly stated with direct quote, medium = implied or partial quote, low = speculative or researcher commentary
- Severity: 1 = minor inconvenience, 3 = moderate friction, 5 = critical blocker or churn risk
- If a chunk has no extractable findings, return an empty findings array

Available taxonomy:
Themes: ${taxonomyContext.themes.join(', ') || 'none yet — suggest new ones'}
Segments: ${taxonomyContext.segments.join(', ')}
Sectors: ${taxonomyContext.sectors.join(', ')}`

  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 4096,
    system: systemPrompt,
    tools: [EXTRACT_TOOL],
    tool_choice: { type: 'auto' },
    messages: [
      {
        role: 'user',
        content: `Extract all UX research findings from this excerpt (chunk ${chunkIndex + 1}):\n\n<text>\n${chunk}\n</text>`,
      },
    ],
  })

  // Find the tool_use block
  const toolUseBlock = response.content.find((b) => b.type === 'tool_use')
  if (!toolUseBlock || toolUseBlock.type !== 'tool_use') {
    // Claude returned text only — no findings in this chunk
    return { findings: [] }
  }

  const result = toolUseBlock.input as ExtractionResult
  return {
    findings: (result.findings || []).map((f) => ({
      ...f,
      finding_type: (f.finding_type || 'pain_point') as FindingType,
      confidence: (f.confidence || 'medium') as Confidence,
      sentiment: f.sentiment as Sentiment | undefined,
    })),
    coverage_note: result.coverage_note,
    overlap_warnings: result.overlap_warnings || [],
  }
}
