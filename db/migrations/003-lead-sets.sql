ALTER TABLE leads ADD COLUMN lead_set TEXT NOT NULL DEFAULT 'raw'
  CHECK (lead_set IN ('raw', 'working', 'completed', 'unqualified'));

UPDATE leads SET lead_set = 'working' WHERE working = 1;

CREATE INDEX leads_by_lead_set ON leads(lead_set, updated_at DESC, id);
