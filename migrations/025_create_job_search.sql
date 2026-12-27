ALTER TYPE conversation_feature ADD VALUE IF NOT EXISTS 'job_search';

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS job_search_explainer_seen BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS job_search (
    job_search_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    titles JSONB NOT NULL,
    places JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_job_search_user_created
  ON job_search (user_id, created_at DESC);
