-- An email is optional. Only a confirmed one can recover the password.
ALTER TABLE users
 ADD COLUMN email text CHECK(char_length(email) BETWEEN 3 AND 254 AND email=lower(email)),
 ADD COLUMN email_verified_at timestamptz,
 ADD CONSTRAINT users_verified_email CHECK(email IS NOT NULL OR email_verified_at IS NULL);
CREATE UNIQUE INDEX users_email_unique ON users(email);

-- The last code of each kind for each account. A null hash means it was used or cancelled.
CREATE TABLE email_codes (
 user_id uuid NOT NULL REFERENCES users(id),
 purpose text NOT NULL CHECK(purpose IN ('confirm','reset')),
 email text NOT NULL,
 code_hash text,
 expires_at timestamptz NOT NULL,
 attempts integer NOT NULL DEFAULT 0,
 sent_at timestamptz NOT NULL DEFAULT now(),
 window_start timestamptz NOT NULL DEFAULT now(),
 sends integer NOT NULL DEFAULT 1,
 PRIMARY KEY(user_id,purpose)
);

-- Written only in development while real sending is off.
CREATE TABLE test_mail (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient text NOT NULL,
 subject text NOT NULL,
 body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
