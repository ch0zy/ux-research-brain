export type FindingType = 'pain_point' | 'need' | 'behaviour' | 'attitude' | 'opportunity' | 'risk' | 'delight'
export type Confidence = 'high' | 'medium' | 'low'
export type FindingStatus = 'auto' | 'reviewed' | 'validated' | 'discarded'
export type Sentiment = 'positive' | 'negative' | 'neutral' | 'mixed'
export type Trend = 'rising' | 'stable' | 'declining'
export type SourceStatus = 'pending' | 'processing' | 'complete' | 'error'
export type ReportType = 'custom' | 'consolidation'

export interface Theme {
  id: string
  name: string
  description: string | null
  parent_id: string | null
  trend: Trend
  created_at: string
  updated_at: string
}

export interface Segment {
  id: string
  name: string
  description: string | null
  created_at: string
}

export interface Sector {
  id: string
  name: string
  description: string | null
  created_at: string
}

export interface ProductArea {
  id: string
  name: string
  description: string | null
  created_at: string
}

export interface Source {
  id: string
  file_name: string
  file_url: string | null
  storage_path: string
  file_type: string
  method: string | null
  team: string | null
  researcher: string | null
  research_date: string | null
  status: SourceStatus
  error_message: string | null
  finding_count: number
  created_at: string
  updated_at: string
}

export interface Finding {
  id: string
  source_id: string
  verbatim_quote: string | null
  summary: string
  finding_type: FindingType
  severity: number | null
  sentiment: Sentiment | null
  confidence: Confidence
  status: FindingStatus
  source_location: string | null
  created_at: string
  updated_at: string
  // Joined relations
  sources?: Pick<Source, 'id' | 'file_name' | 'research_date' | 'method' | 'team'>
  themes?: Theme[]
  segments?: Segment[]
  sectors?: Sector[]
  product_areas?: ProductArea[]
}

export interface FindingWithSimilarity extends Finding {
  similarity: number
}

export interface SegmentProfile {
  id: string
  segment_id: string
  narrative: string | null
  last_updated_at: string | null
  created_at: string
  segments?: Segment
}

export interface Report {
  id: string
  title: string
  content: string | null
  finding_ids: string[]
  report_type: ReportType
  status: 'draft' | 'final'
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface CoverageCell {
  segment_id: string
  sector_id: string
  segment_name: string
  sector_name: string
  finding_count: number
  last_study_date: string | null
  recency_score: number
}

export interface ThemeMapNode {
  id: string
  name: string
  trend: Trend
  finding_count: number
  children?: ThemeMapNode[]
}

export interface ExtractedFinding {
  verbatim_quote?: string
  summary: string
  finding_type: FindingType
  themes: string[]
  segments: string[]
  sectors: string[]
  sentiment?: Sentiment
  severity_suggestion?: number
  confidence: Confidence
  source_location?: string
}

export interface ExtractionResult {
  findings: ExtractedFinding[]
  coverage_note?: string
  overlap_warnings?: string[]
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  citations?: FindingWithSimilarity[]
  timestamp: Date
}

export interface FindingsFilter {
  status?: FindingStatus[]
  segments?: string[]
  sectors?: string[]
  themes?: string[]
  finding_type?: FindingType[]
  severity_min?: number
  severity_max?: number
  date_from?: string
  date_to?: string
  source_id?: string
  search?: string
  page?: number
  limit?: number
}
