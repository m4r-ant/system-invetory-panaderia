CREATE TABLE announcement_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 author_id uuid NOT NULL REFERENCES users(id),
 subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 120),
 message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX announcement_outbox_recent_idx ON announcement_outbox (created_at DESC, id DESC);
