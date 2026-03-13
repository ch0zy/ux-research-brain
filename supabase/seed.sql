-- Seed taxonomy data

INSERT INTO segments (name, description) VALUES
  ('SME', 'Small and medium enterprises'),
  ('Enterprise', 'Large enterprise customers'),
  ('Consumer', 'Individual consumers'),
  ('Sole Trader', 'Sole traders and freelancers')
ON CONFLICT (name) DO NOTHING;

INSERT INTO sectors (name, description) VALUES
  ('Construction', 'Construction and property development'),
  ('Retail', 'Retail and e-commerce'),
  ('Financial Services', 'Banking, insurance, and financial services'),
  ('Health', 'Healthcare and wellness'),
  ('Government', 'Government and public sector'),
  ('Transport', 'Transport and logistics')
ON CONFLICT (name) DO NOTHING;

INSERT INTO themes (name, description) VALUES
  ('Onboarding complexity', 'Friction and confusion during initial setup and onboarding'),
  ('Trust in data sharing', 'Concerns about data privacy and security'),
  ('Payment friction', 'Problems with payment flows and checkout processes'),
  ('Reporting clarity', 'Difficulty understanding and interpreting reports'),
  ('Mobile experience', 'Issues specific to mobile device usage'),
  ('Support quality', 'Experiences with customer support and help resources'),
  ('Pricing transparency', 'Confusion or frustration around pricing and costs')
ON CONFLICT (name) DO NOTHING;

INSERT INTO product_areas (name, description) VALUES
  ('Onboarding', 'User onboarding and account setup'),
  ('Payments', 'Payment processing and billing'),
  ('Reporting', 'Analytics and reporting features'),
  ('Mobile App', 'Mobile application'),
  ('Integrations', 'Third-party integrations'),
  ('Settings', 'Account and product settings'),
  ('Support', 'Help and support features')
ON CONFLICT (name) DO NOTHING;

-- Initialise coverage cache for all segment × sector pairs (all at zero)
INSERT INTO coverage_cache (segment_id, sector_id, finding_count, recency_score)
SELECT s.id, sec.id, 0, 0
FROM segments s CROSS JOIN sectors sec
ON CONFLICT (segment_id, sector_id) DO NOTHING;
