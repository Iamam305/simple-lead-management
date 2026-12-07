ALTER TABLE leads ADD COLUMN status TEXT NOT NULL DEFAULT 'not_set'
  CHECK (status IN ('not_set', 'new', 'message_sent', 'in_talks', 'converted', 'lost'));

CREATE INDEX leads_by_status ON leads(status, updated_at DESC, id);
