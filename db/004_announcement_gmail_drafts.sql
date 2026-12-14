ALTER TABLE announcement_outbox
 ADD COLUMN gmail_draft_id text,
 ADD COLUMN gmail_attempted_at timestamptz;
