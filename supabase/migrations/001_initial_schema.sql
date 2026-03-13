-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- ─── Taxonomy tables ─────────────────────────────────────────────────────────

CREATE TABLE themes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  parent_id   UUID REFERENCES themes(id) ON DELETE SET NULL,
  trend       TEXT CHECK (trend IN ('rising', 'stable', 'declining')) DEFAULT 'stable',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE segments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sectors (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE product_areas (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Sources ─────────────────────────────────────────────────────────────────

CREATE TABLE sources (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name      TEXT NOT NULL,
  file_url       TEXT,
  storage_path   TEXT NOT NULL,
  file_type      TEXT NOT NULL,
  method         TEXT,
  team           TEXT,
  researcher     TEXT,
  research_date  DATE,
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'processing', 'complete', 'error')),
  error_message  TEXT,
  finding_count  INTEGER DEFAULT 0,
  raw_text       TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Findings ────────────────────────────────────────────────────────────────

CREATE TABLE findings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id        UUID NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  verbatim_quote   TEXT,
  summary          TEXT NOT NULL,
  finding_type     TEXT NOT NULL DEFAULT 'pain_point'
                   CHECK (finding_type IN ('pain_point', 'need', 'behaviour', 'attitude', 'opportunity', 'risk', 'delight')),
  severity         INTEGER CHECK (severity BETWEEN 1 AND 5),
  sentiment        TEXT CHECK (sentiment IN ('positive', 'negative', 'neutral', 'mixed')),
  confidence       TEXT NOT NULL DEFAULT 'medium'
                   CHECK (confidence IN ('high', 'medium', 'low')),
  status           TEXT NOT NULL DEFAULT 'auto'
                   CHECK (status IN ('auto', 'reviewed', 'validated', 'discarded')),
  source_location  TEXT,
  embedding_model  TEXT DEFAULT 'text-embedding-3-small',
  embedding        vector(1536),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX findings_source_idx     ON findings(source_id);
CREATE INDEX findings_status_idx     ON findings(status);
CREATE INDEX findings_confidence_idx ON findings(confidence);
CREATE INDEX findings_type_idx       ON findings(finding_type);
CREATE INDEX findings_severity_idx   ON findings(severity);
CREATE INDEX findings_created_idx    ON findings(created_at DESC);

CREATE INDEX findings_embedding_idx
  ON findings USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- ─── Junction tables ─────────────────────────────────────────────────────────

CREATE TABLE finding_themes (
  finding_id UUID NOT NULL REFERENCES findings(id) ON DELETE CASCADE,
  theme_id   UUID NOT NULL REFERENCES themes(id)   ON DELETE CASCADE,
  PRIMARY KEY (finding_id, theme_id)
);

CREATE TABLE finding_segments (
  finding_id UUID NOT NULL REFERENCES findings(id)   ON DELETE CASCADE,
  segment_id UUID NOT NULL REFERENCES segments(id)   ON DELETE CASCADE,
  PRIMARY KEY (finding_id, segment_id)
);

CREATE TABLE finding_sectors (
  finding_id UUID NOT NULL REFERENCES findings(id)   ON DELETE CASCADE,
  sector_id  UUID NOT NULL REFERENCES sectors(id)    ON DELETE CASCADE,
  PRIMARY KEY (finding_id, sector_id)
);

CREATE TABLE finding_product_areas (
  finding_id      UUID NOT NULL REFERENCES findings(id)       ON DELETE CASCADE,
  product_area_id UUID NOT NULL REFERENCES product_areas(id)  ON DELETE CASCADE,
  PRIMARY KEY (finding_id, product_area_id)
);

-- ─── Segment profiles ────────────────────────────────────────────────────────

CREATE TABLE segment_profiles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  segment_id      UUID NOT NULL UNIQUE REFERENCES segments(id) ON DELETE CASCADE,
  narrative       TEXT,
  last_updated_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Reports ─────────────────────────────────────────────────────────────────

CREATE TABLE reports (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title        TEXT NOT NULL,
  content      TEXT,
  finding_ids  UUID[] NOT NULL DEFAULT '{}',
  report_type  TEXT NOT NULL DEFAULT 'custom'
               CHECK (report_type IN ('custom', 'consolidation')),
  status       TEXT NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft', 'final')),
  created_by   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Coverage cache ───────────────────────────────────────────────────────────

CREATE TABLE coverage_cache (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  segment_id      UUID NOT NULL REFERENCES segments(id) ON DELETE CASCADE,
  sector_id       UUID NOT NULL REFERENCES sectors(id)  ON DELETE CASCADE,
  finding_count   INTEGER DEFAULT 0,
  last_study_date DATE,
  recency_score   NUMERIC(4,2) DEFAULT 0,
  refreshed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (segment_id, sector_id)
);

-- ─── Auto-update updated_at ───────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sources_updated_at   BEFORE UPDATE ON sources   FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER findings_updated_at  BEFORE UPDATE ON findings  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER themes_updated_at    BEFORE UPDATE ON themes    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER reports_updated_at   BEFORE UPDATE ON reports   FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── pgvector semantic search function ───────────────────────────────────────

CREATE OR REPLACE FUNCTION match_findings(
  query_embedding   vector(1536),
  match_threshold   FLOAT     DEFAULT 0.65,
  match_count       INT       DEFAULT 20,
  filter_status     TEXT[]    DEFAULT NULL,
  filter_segments   UUID[]    DEFAULT NULL,
  filter_sectors    UUID[]    DEFAULT NULL,
  filter_themes     UUID[]    DEFAULT NULL
)
RETURNS TABLE (
  id              UUID,
  summary         TEXT,
  verbatim_quote  TEXT,
  finding_type    TEXT,
  severity        INT,
  sentiment       TEXT,
  confidence      TEXT,
  status          TEXT,
  source_id       UUID,
  similarity      FLOAT
)
LANGUAGE sql STABLE
AS $$
  SELECT
    f.id, f.summary, f.verbatim_quote, f.finding_type,
    f.severity, f.sentiment, f.confidence, f.status, f.source_id,
    1 - (f.embedding <=> query_embedding) AS similarity
  FROM findings f
  WHERE
    f.embedding IS NOT NULL
    AND f.status != 'discarded'
    AND 1 - (f.embedding <=> query_embedding) >= match_threshold
    AND (filter_status   IS NULL OR f.status = ANY(filter_status))
    AND (filter_segments IS NULL OR EXISTS (
          SELECT 1 FROM finding_segments fs WHERE fs.finding_id = f.id AND fs.segment_id = ANY(filter_segments)))
    AND (filter_sectors  IS NULL OR EXISTS (
          SELECT 1 FROM finding_sectors fse WHERE fse.finding_id = f.id AND fse.sector_id = ANY(filter_sectors)))
    AND (filter_themes   IS NULL OR EXISTS (
          SELECT 1 FROM finding_themes   ft  WHERE ft.finding_id  = f.id AND ft.theme_id   = ANY(filter_themes)))
  ORDER BY f.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- ─── Coverage refresh function ────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION refresh_coverage_cache()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO coverage_cache (segment_id, sector_id, finding_count, last_study_date, recency_score, refreshed_at)
  SELECT
    fs.segment_id,
    fse.sector_id,
    COUNT(DISTINCT f.id) AS finding_count,
    MAX(s.research_date) AS last_study_date,
    CASE
      WHEN MAX(s.research_date) IS NULL THEN 0
      WHEN NOW()::date - MAX(s.research_date) <= 30  THEN 1.0
      WHEN NOW()::date - MAX(s.research_date) <= 90  THEN 0.7
      WHEN NOW()::date - MAX(s.research_date) <= 180 THEN 0.4
      WHEN NOW()::date - MAX(s.research_date) <= 365 THEN 0.1
      ELSE 0
    END AS recency_score,
    NOW()
  FROM findings f
  JOIN finding_segments fs  ON fs.finding_id = f.id
  JOIN finding_sectors  fse ON fse.finding_id = f.id
  JOIN sources s ON s.id = f.source_id
  WHERE f.status != 'discarded'
  GROUP BY fs.segment_id, fse.sector_id
  ON CONFLICT (segment_id, sector_id) DO UPDATE SET
    finding_count   = EXCLUDED.finding_count,
    last_study_date = EXCLUDED.last_study_date,
    recency_score   = EXCLUDED.recency_score,
    refreshed_at    = NOW();
END;
$$;
