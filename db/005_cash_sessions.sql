-- One shared cash register. The seller who opens it leads that shift until it is closed.
CREATE TABLE cash_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 leader_id uuid NOT NULL REFERENCES users(id),
 shift text NOT NULL CHECK(shift IN ('day','night')),
 operational_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Lima')::date),
 opened_at timestamptz NOT NULL DEFAULT now(),
 opening_cents integer NOT NULL CHECK(opening_cents>=0),
 closed_at timestamptz,
 closed_by uuid REFERENCES users(id),
 counted_cents integer CHECK(counted_cents>=0),
 expected_cents bigint CHECK(expected_cents>=0),
 closing_note text CHECK(char_length(closing_note) BETWEEN 1 AND 300),
 CHECK((closed_at IS NULL)=(closed_by IS NULL) AND (closed_at IS NULL)=(counted_cents IS NULL) AND (closed_at IS NULL)=(expected_cents IS NULL))
);
CREATE UNIQUE INDEX one_open_cash_session ON cash_sessions((true)) WHERE closed_at IS NULL;
CREATE INDEX cash_sessions_recent_idx ON cash_sessions(opened_at DESC);

CREATE TABLE cash_session_leftovers (
 session_id uuid NOT NULL REFERENCES cash_sessions(id),
 product_id uuid NOT NULL REFERENCES products(id),
 kept integer NOT NULL CHECK(kept>=0),
 waste integer NOT NULL CHECK(waste>=0),
 PRIMARY KEY(session_id,product_id)
);

-- Sales recorded before this migration keep a null session.
ALTER TABLE sales
 ADD COLUMN cash_session_id uuid REFERENCES cash_sessions(id),
 ADD COLUMN attended_by uuid REFERENCES users(id);
CREATE INDEX sales_cash_session_idx ON sales(cash_session_id);

CREATE TABLE sale_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 cash_session_id uuid NOT NULL REFERENCES cash_sessions(id),
 created_by uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 note text CHECK(char_length(note) BETWEEN 1 AND 120),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','charged','cancelled')),
 sale_id uuid UNIQUE REFERENCES sales(id),
 CHECK((status='charged')=(sale_id IS NOT NULL))
);
CREATE INDEX sale_orders_session_idx ON sale_orders(cash_session_id,created_at);

CREATE TABLE sale_order_lines (
 order_id uuid NOT NULL REFERENCES sale_orders(id),
 product_id uuid NOT NULL REFERENCES products(id),
 quantity integer NOT NULL CHECK(quantity>0),
 unit_price_cents integer NOT NULL CHECK(unit_price_cents>0),
 PRIMARY KEY(order_id,product_id)
);

-- Units of homemade products sold beyond the recorded stock, for the owner to review.
CREATE TABLE stock_notices (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 sale_id uuid NOT NULL REFERENCES sales(id),
 product_id uuid NOT NULL REFERENCES products(id),
 missing integer NOT NULL CHECK(missing>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 seen_at timestamptz
);
CREATE INDEX stock_notices_unseen_idx ON stock_notices(product_id) WHERE seen_at IS NULL;
