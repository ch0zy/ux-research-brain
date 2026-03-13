import { getClaudeClient, CLAUDE_MODEL } from './client'
import type { Finding } from '@/types'

interface ReportOptions {
  title: string
  findings: Finding[]
  audience?: string
  format?: 'executive' | 'detailed'
}

export async function generateReport(options: ReportOptions): Promise<string> {
  const claude = getClaudeClient()
  const { title, findings, audience = 'product and design teams', format = 'detailed' } = options

  // Group findings by theme
  const byTheme: Record<string, Finding[]> = {}
  for (const f of findings) {
    const themes = f.themes?.map((t) => t.name) || ['Uncategorised']
    for (const theme of themes) {
      if (!byTheme[theme]) byTheme[theme] = []
      byTheme[theme].push(f)
    }
  }

  const findingsText = Object.entries(byTheme)
    .map(([theme, fs]) => {
      const items = fs
        .map((f) => {
          const quote = f.verbatim_quote ? `\n    Quote: "${f.verbatim_quote}"` : ''
          const seg = f.segments?.map((s) => s.name).join(', ')
          const sec = f.sectors?.map((s) => s.name).join(', ')
          return `  - [${f.finding_type}] ${f.summary}${quote}\n    Segments: ${seg || 'n/a'} | Sectors: ${sec || 'n/a'} | Severity: ${f.severity || 'n/a'}/5`
        })
        .join('\n')
      return `### ${theme}\n${items}`
    })
    .join('\n\n')

  const prompt = `Write a ${format === 'executive' ? 'concise executive' : 'detailed'} UX research report titled "${title}" for ${audience}.

Use this structure:
1. **Executive Summary** — 3-5 bullets summarising the most critical insights
2. **What Customers Are Saying** — key themes and verbatim evidence
3. **Key Friction Points** — pain points ranked by severity
4. **Opportunities** — opportunity and delight findings
5. **Gaps & Limitations** — what the data doesn't cover
6. **Recommended Next Steps** — 3-5 actionable recommendations

Research findings (${findings.length} total):
${findingsText}

Write in clear, direct language suitable for ${audience}. Use markdown formatting.`

  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 4000,
    messages: [{ role: 'user', content: prompt }],
  })

  const textBlock = response.content.find((b) => b.type === 'text')
  return textBlock && textBlock.type === 'text' ? textBlock.text : ''
}

interface ConsolidationOptions {
  findings: Finding[]
  coverageGaps: { segment: string; sector: string }[]
  topThemes: { name: string; count: number; trend: string }[]
  segmentFilter?: string[]
  sectorFilter?: string[]
}

export async function* streamConsolidation(options: ConsolidationOptions): AsyncGenerator<string> {
  const claude = getClaudeClient()
  const { findings, coverageGaps, topThemes } = options

  const painPoints = findings.filter((f) => f.finding_type === 'pain_point')
  const opportunities = findings.filter((f) => f.finding_type === 'opportunity' || f.finding_type === 'risk')
  const emerging = findings.filter((f) => {
    const age = Date.now() - new Date(f.created_at).getTime()
    return age < 30 * 24 * 60 * 60 * 1000 // last 30 days
  })

  const topVerbatims = findings
    .filter((f) => f.verbatim_quote)
    .slice(0, 10)
    .map((f) => `"${f.verbatim_quote}" — ${f.segments?.map((s) => s.name).join(', ')}`)
    .join('\n')

  const gapsText = coverageGaps
    .map((g) => `${g.segment} × ${g.sector}`)
    .join(', ')

  const themesText = topThemes
    .slice(0, 10)
    .map((t) => `${t.name} (${t.count} findings, ${t.trend})`)
    .join(', ')

  const prompt = `You are a UX research lead synthesising your team's research knowledge base into a master briefing document. This document will be used for planning and decision-making.

Write a comprehensive Central Brain briefing document. Use this structure:

# Central Brain — Research Briefing
## Executive Summary
(3-5 bullets: overall VOC picture, biggest pain points, most promising opportunities)

## What Customers Are Saying
(Top themes with key verbatims and evidence)

## Underserved Segments & Sectors
(Which customer groups need more research attention)

## Key Friction Points
(Top pain points ranked by severity and frequency)

## Opportunities & Emerging Issues
(Recent opportunities and risks, with context)

## Research Coverage Map
(Prose summary of coverage strengths and gaps)

## Recommended Next Steps
(5 research priorities based on gaps and signal strength)

---

Data available:
- Total findings: ${findings.length}
- Pain points: ${painPoints.length}
- Opportunities/risks: ${opportunities.length}
- Emerging signals (last 30d): ${emerging.length}

Top themes: ${themesText}

Key verbatims:
${topVerbatims}

Coverage gaps (no recent research): ${gapsText || 'None identified'}

Write a thorough, actionable document. Use markdown. Be specific — cite themes and verbatims.`

  const stream = await claude.messages.stream({
    model: CLAUDE_MODEL,
    max_tokens: 4000,
    messages: [{ role: 'user', content: prompt }],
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
