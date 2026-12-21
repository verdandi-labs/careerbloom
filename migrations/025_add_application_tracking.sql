ALTER TABLE applications
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'applied',
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

UPDATE applications
SET updated_at = created_at
WHERE updated_at IS NULL;

ALTER TABLE applications
    ALTER COLUMN updated_at SET DEFAULT NOW(),
    ALTER COLUMN updated_at SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'applications_status_check'
          AND conrelid = 'applications'::regclass
    ) THEN
        ALTER TABLE applications
            ADD CONSTRAINT applications_status_check
            CHECK (status IN ('applied', 'contacted', 'interview', 'closed'));
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'applications_notes_length_check'
          AND conrelid = 'applications'::regclass
    ) THEN
        ALTER TABLE applications
            ADD CONSTRAINT applications_notes_length_check
            CHECK (notes IS NULL OR char_length(notes) <= 300);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_applications_user_updated
    ON applications (user_id, updated_at DESC);
