-- Money that enters or leaves the register during a shift, and other events worth recording.
CREATE TABLE cash_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 session_id uuid NOT NULL REFERENCES cash_sessions(id),
 actor_id uuid NOT NULL REFERENCES users(id),
 kind text NOT NULL CHECK(kind IN ('supplier','purchase','withdrawal','deposit','other')),
 direction text NOT NULL CHECK(direction IN ('in','out','none')),
 amount_cents integer NOT NULL CHECK(amount_cents>=0),
 note text CHECK(char_length(note) BETWEEN 1 AND 300),
 created_at timestamptz NOT NULL DEFAULT now(),
 voided_at timestamptz,
 CHECK((direction='none')=(amount_cents=0)),
 CHECK(kind<>'other' OR note IS NOT NULL)
);
CREATE INDEX cash_events_session_idx ON cash_events(session_id,created_at);
-- Recorded exits can exceed what the register should hold.
ALTER TABLE cash_sessions DROP CONSTRAINT cash_sessions_expected_cents_check;

CREATE TABLE product_categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 40),
 position integer GENERATED ALWAYS AS IDENTITY
);
CREATE UNIQUE INDEX product_categories_name_idx ON product_categories(lower(name));
INSERT INTO product_categories(name) VALUES('Panes'),('Pasteles'),('Bebidas'),('Snacks');
ALTER TABLE products ADD COLUMN category_id uuid REFERENCES product_categories(id);
-- First guess for the products already registered. The owner can change it.
UPDATE products SET category_id=(SELECT id FROM product_categories WHERE name='Panes') WHERE kind='finished' AND 'bakery'=ANY(areas);
UPDATE products SET category_id=(SELECT id FROM product_categories WHERE name='Pasteles') WHERE kind='finished' AND category_id IS NULL;
UPDATE products SET category_id=(SELECT id FROM product_categories WHERE name='Bebidas') WHERE kind='merchandise' AND name ~* '\m(agua|gaseosa|jugo|bebida|refresco)s?\M';
