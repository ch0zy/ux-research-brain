// @ts-nocheck
import { createServiceClient } from '@/lib/supabase/server'
import { extractFindingsFromChunk } from '@/lib/claude/extraction'
import { embedTexts } from '@/lib/embeddings/embed'
import { findDuplicates } from '@/lib/search/semantic'
import { chunkText } from './chunker'
import { parsePdf } from './parsers/pdf'
import { parseDocx } from './parsers/docx'
import { parsePptx } from './parsers/pptx'
import { parseCsv } from './parsers/csv'
import { parseDovetail } from './parsers/dovetail'
import type { ExtractedFinding } from '@/types'

async function parseFile(buffer: Buffer, fileType: string, text: string): Promise<string> {
  if (text) return text // use pre-extracted text if available

  switch (fileType) {
    case 'pdf':  return parsePdf(buffer)
    case 'docx': return parseDocx(buffer)
    case 'pptx': return parsePptx(buffer)
    case 'csv':
    case 'xlsx': return parseCsv(buffer.toString('utf-8'))
    case 'json': {
      try {
        return parseDovetail(JSON.parse(buffer.toString('utf-8')))
      } catch {
        return buffer.toString('utf-8')
      }
    }
    default: return buffer.toString('utf-8')
  }
}

async function loadTaxonomy(supabase: ReturnType<typeof createServiceClient>) {
  const [themes, segments, sectors] = await Promise.all([
    supabase.from('themes').select('name').order('name'),
    supabase.from('segments').select('name').order('name'),
    supabase.from('sectors').select('name').order('name'),
  ])
  return {
    themes: themes.data?.map((t) => t.name) || [],
    segments: segments.data?.map((s) => s.name) || [],
    sectors: sectors.data?.map((s) => s.name) || [],
  }
}

async function resolveOrCreateTaxonomyIds(
  supabase: ReturnType<typeof createServiceClient>,
  names: string[],
  table: 'themes' | 'segments' | 'sectors'
): Promise<string[]> {
  if (names.length === 0) return []

  const { data: existing } = await supabase
    .from(table)
    .select('id, name')
    .in('name', names)

  const existingMap = new Map((existing || []).map((r) => [r.name.toLowerCase(), r.id]))
  const ids: string[] = []

  for (const name of names) {
    const key = name.toLowerCase()
    if (existingMap.has(key)) {
      ids.push(existingMap.get(key)!)
    } else {
      // Auto-create new taxonomy entry
      const { data: created } = await supabase
        .from(table)
        .insert({ name })
        .select('id')
        .single()
      if (created) ids.push(created.id)
    }
  }

  return ids
}

export async function runExtractionPipeline(sourceId: string): Promise<void> {
  const supabase = createServiceClient()

  // 1. Load source record
  const { data: source, error: sourceError } = await supabase
    .from('sources')
    .select('*')
    .eq('id', sourceId)
    .single()

  if (sourceError || !source) throw new Error(`Source not found: ${sourceId}`)
  if (source.status !== 'pending') return // Already processed

  // Set status to processing
  await supabase
    .from('sources')
    .update({ status: 'processing' })
    .eq('id', sourceId)

  try {
    // 2. Download file from Supabase Storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from('artifacts')
      .download(source.storage_path)

    if (downloadError || !fileData) throw new Error(`Failed to download file: ${downloadError?.message}`)

    const buffer = Buffer.from(await fileData.arrayBuffer())

    // 3. Parse to text
    const rawText = await parseFile(buffer, source.file_type, source.raw_text || '')

    if (!rawText || rawText.trim().length < 50) {
      throw new Error('Could not extract meaningful text from this file')
    }

    // Store raw text
    await supabase
      .from('sources')
      .update({ raw_text: rawText.slice(0, 500000) }) // Cap at 500KB
      .eq('id', sourceId)

    // 4. Chunk the text
    const chunks = chunkText(rawText)
    if (chunks.length === 0) throw new Error('No text chunks produced')

    // 5. Load taxonomy for prompt context
    const taxonomy = await loadTaxonomy(supabase)

    // 6. Extract findings from each chunk
    const allExtracted: (ExtractedFinding & { chunkIndex: number })[] = []

    for (let i = 0; i < chunks.length; i++) {
      try {
        const result = await extractFindingsFromChunk(chunks[i], taxonomy, i)
        for (const f of result.findings) {
          allExtracted.push({ ...f, chunkIndex: i })
        }
        // Small delay to avoid rate limits
        if (i < chunks.length - 1) {
          await new Promise((r) => setTimeout(r, 300))
        }
      } catch (err) {
        console.error(`Chunk ${i} extraction error:`, err)
        // Continue with other chunks on error
      }
    }

    if (allExtracted.length === 0) {
      await supabase
        .from('sources')
        .update({ status: 'complete', finding_count: 0 })
        .eq('id', sourceId)
      return
    }

    // 7. Generate embeddings for all summaries
    const summaries = allExtracted.map((f) => f.summary)
    const embeddings = await embedTexts(summaries)

    // 8. Insert findings
    let insertedCount = 0
    const lowConfidenceFindings: string[] = []

    for (let i = 0; i < allExtracted.length; i++) {
      const f = allExtracted[i]
      const embedding = embeddings[i]

      // Duplicate detection
      let overlapNote = ''
      try {
        const dups = await findDuplicates(embedding, sourceId)
        if (dups.length > 0) {
          overlapNote = `Potential duplicate of: ${dups[0].summary.slice(0, 80)}...`
        }
      } catch { /* non-critical */ }

      // Insert finding
      const { data: inserted, error: insertError } = await supabase
        .from('findings')
        .insert({
          source_id: sourceId,
          verbatim_quote: f.verbatim_quote || null,
          summary: f.summary + (overlapNote ? ` [⚠️ ${overlapNote}]` : ''),
          finding_type: f.finding_type,
          severity: f.severity_suggestion || null,
          sentiment: f.sentiment || null,
          confidence: f.confidence,
          status: 'auto',
          source_location: f.source_location || null,
          embedding,
        })
        .select('id')
        .single()

      if (insertError || !inserted) {
        console.error('Failed to insert finding:', insertError)
        continue
      }

      insertedCount++
      if (f.confidence === 'low') lowConfidenceFindings.push(f.summary)

      // Insert junction table rows
      const [themeIds, segmentIds, sectorIds] = await Promise.all([
        resolveOrCreateTaxonomyIds(supabase, f.themes || [], 'themes'),
        resolveOrCreateTaxonomyIds(supabase, f.segments || [], 'segments'),
        resolveOrCreateTaxonomyIds(supabase, f.sectors || [], 'sectors'),
      ])

      if (themeIds.length > 0) {
        await supabase.from('finding_themes').insert(
          themeIds.map((id) => ({ finding_id: inserted.id, theme_id: id }))
        )
      }
      if (segmentIds.length > 0) {
        await supabase.from('finding_segments').insert(
          segmentIds.map((id) => ({ finding_id: inserted.id, segment_id: id }))
        )
      }
      if (sectorIds.length > 0) {
        await supabase.from('finding_sectors').insert(
          sectorIds.map((id) => ({ finding_id: inserted.id, sector_id: id }))
        )
      }
    }

    // 9. Update source record
    await supabase
      .from('sources')
      .update({ status: 'complete', finding_count: insertedCount })
      .eq('id', sourceId)

    // 10. Refresh coverage cache
    await supabase.rpc('refresh_coverage_cache')

    // 11. Slack notification for low-confidence findings
    if (lowConfidenceFindings.length > 0 && process.env.SLACK_WEBHOOK_URL) {
      await notifySlack(source.file_name, lowConfidenceFindings)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    await supabase
      .from('sources')
      .update({ status: 'error', error_message: message })
      .eq('id', sourceId)
    throw err
  }
}

async function notifySlack(fileName: string, lowConfidenceFindings: string[]) {
  try {
    await fetch(process.env.SLACK_WEBHOOK_URL!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `🔴 *${lowConfidenceFindings.length} low-confidence findings* from *${fileName}* need review.\n\n${lowConfidenceFindings.slice(0, 3).map((f) => `• ${f.slice(0, 100)}`).join('\n')}`,
      }),
    })
  } catch (err) {
    console.error('Slack notification failed:', err)
  }
}
