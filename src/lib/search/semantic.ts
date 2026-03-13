// @ts-nocheck
import { createServiceClient } from '@/lib/supabase/server'
import { embedText } from '@/lib/embeddings/embed'
import type { FindingWithSimilarity } from '@/types'

interface SearchOptions {
  threshold?: number
  limit?: number
  filterStatus?: string[]
  filterSegments?: string[]
  filterSectors?: string[]
  filterThemes?: string[]
}

export async function searchFindings(
  query: string,
  options: SearchOptions = {}
): Promise<FindingWithSimilarity[]> {
  const {
    threshold = 0.65,
    limit = 20,
    filterStatus,
    filterSegments,
    filterSectors,
    filterThemes,
  } = options

  const embedding = await embedText(query)
  const supabase = createServiceClient()

  const { data, error } = await supabase.rpc('match_findings', {
    query_embedding: embedding,
    match_threshold: threshold,
    match_count: limit,
    filter_status: filterStatus || null,
    filter_segments: filterSegments || null,
    filter_sectors: filterSectors || null,
    filter_themes: filterThemes || null,
  })

  if (error) throw new Error(`Semantic search failed: ${error.message}`)

  const ids = (data || []).map((r: { id: string }) => r.id)
  if (ids.length === 0) return []

  // Fetch full finding details with relations
  const { data: fullFindings, error: findingsError } = await supabase
    .from('findings')
    .select(`
      *,
      sources(id, file_name, research_date, method, team),
      finding_themes(themes(id, name, trend)),
      finding_segments(segments(id, name)),
      finding_sectors(sectors(id, name))
    `)
    .in('id', ids)

  if (findingsError) throw new Error(`Failed to fetch finding details: ${findingsError.message}`)

  // Map similarity scores back
  const similarityMap = new Map(
    (data || []).map((r: { id: string; similarity: number }) => [r.id, r.similarity])
  )

  return (fullFindings || [])
    .map((f: Record<string, unknown>) => ({
      ...f,
      themes: (f.finding_themes as { themes: unknown }[] | null)?.map((ft) => ft.themes) || [],
      segments: (f.finding_segments as { segments: unknown }[] | null)?.map((fs) => fs.segments) || [],
      sectors: (f.finding_sectors as { sectors: unknown }[] | null)?.map((fs) => fs.sectors) || [],
      similarity: similarityMap.get(f.id as string) || 0,
    }))
    .sort((a: FindingWithSimilarity, b: FindingWithSimilarity) => b.similarity - a.similarity) as FindingWithSimilarity[]
}

export async function findDuplicates(
  embedding: number[],
  excludeSourceId?: string
): Promise<FindingWithSimilarity[]> {
  const supabase = createServiceClient()

  const { data, error } = await supabase.rpc('match_findings', {
    query_embedding: embedding,
    match_threshold: 0.92,
    match_count: 5,
    filter_status: null,
    filter_segments: null,
    filter_sectors: null,
    filter_themes: null,
  })

  if (error) return []

  const results = (data || []) as { id: string; source_id: string; similarity: number; summary: string }[]

  return results
    .filter((r) => !excludeSourceId || r.source_id !== excludeSourceId)
    .map((r) => ({ ...r } as FindingWithSimilarity))
}
