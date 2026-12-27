-- What workers prepare for sale enters the stock when a seller confirms what arrived.
-- Records saved before this migration already changed the stock and need no confirmation.
ALTER TABLE production_records
 ALTER COLUMN actual DROP NOT NULL,
 ADD COLUMN wasted integer NOT NULL DEFAULT 0 CHECK(wasted>=0),
 ADD COLUMN waste_reason text CHECK(char_length(waste_reason) BETWEEN 1 AND 300),
 ADD COLUMN needs_receipt boolean NOT NULL DEFAULT false,
 ADD COLUMN received integer CHECK(received>=0),
 ADD COLUMN received_by uuid REFERENCES users(id),
 ADD COLUMN received_at timestamptz,
 ADD COLUMN received_note text CHECK(char_length(received_note) BETWEEN 1 AND 300),
 -- A null amount means that only burnt or spoiled units were reported.
 ADD CONSTRAINT production_records_amount CHECK(actual IS NOT NULL OR wasted>0),
 ADD CONSTRAINT production_records_waste CHECK((wasted>0)=(waste_reason IS NOT NULL)),
 ADD CONSTRAINT production_records_receipt CHECK((received IS NULL)=(received_by IS NULL) AND (received IS NULL)=(received_at IS NULL) AND (needs_receipt OR received IS NULL));
CREATE INDEX production_records_unreceived_idx ON production_records(created_at) WHERE needs_receipt AND received IS NULL;
CREATE INDEX production_records_recent_idx ON production_records(created_at DESC);

-- A worker warns that an ingredient is running low. One open warning for each ingredient.
CREATE TABLE low_notices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 product_id uuid NOT NULL REFERENCES products(id),
 actor_id uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz
);
CREATE UNIQUE INDEX one_open_low_notice ON low_notices(product_id) WHERE resolved_at IS NULL;

-- Leftovers set aside at closing. They leave the stock then, and what comes out of them is a production record.
ALTER TABLE cash_session_leftovers ADD COLUMN transformed integer NOT NULL DEFAULT 0 CHECK(transformed>=0);
CREATE TABLE leftover_uses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_id uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 production_record_id uuid UNIQUE REFERENCES production_records(id),
 discard_reason text CHECK(char_length(discard_reason) BETWEEN 1 AND 300),
 CHECK((production_record_id IS NULL)<>(discard_reason IS NULL))
);
CREATE TABLE leftover_batches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 session_id uuid NOT NULL REFERENCES cash_sessions(id),
 product_id uuid NOT NULL REFERENCES products(id),
 quantity integer NOT NULL CHECK(quantity>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 use_id uuid REFERENCES leftover_uses(id),
 UNIQUE(session_id,product_id)
);
CREATE INDEX leftover_batches_open_idx ON leftover_batches(created_at) WHERE use_id IS NULL;
CREATE INDEX leftover_batches_use_idx ON leftover_batches(use_id);
