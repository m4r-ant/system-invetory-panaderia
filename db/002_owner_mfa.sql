ALTER TABLE users ADD COLUMN owner_mfa_last_step bigint;
ALTER TABLE sessions ADD COLUMN owner_mfa_verified boolean NOT NULL DEFAULT false;
