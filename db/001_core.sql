-- Development baseline, not a production migration system.
CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), username text UNIQUE NOT NULL,
 display_name text NOT NULL, password_hash text NOT NULL,
 role text NOT NULL CHECK(role IN ('owner','baker','pastry','helper','seller')),
 areas text[] NOT NULL DEFAULT '{}', active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id),
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sku text UNIQUE NOT NULL, name text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('ingredient','finished','merchandise')),
 unit text NOT NULL, areas text[] NOT NULL, min_stock integer NOT NULL CHECK(min_stock>=0),
 sellable boolean NOT NULL DEFAULT false, active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS product_prices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id),
 cents integer NOT NULL CHECK(cents BETWEEN 1 AND 10000000),
 effective_from timestamptz NOT NULL DEFAULT now(), effective_to timestamptz,
 CHECK(effective_to IS NULL OR effective_to>effective_from)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_price ON product_prices(product_id) WHERE effective_to IS NULL;
CREATE TABLE IF NOT EXISTS stock_balances (
 product_id uuid PRIMARY KEY REFERENCES products(id), quantity bigint NOT NULL DEFAULT 0,
 confidence text NOT NULL DEFAULT 'uninitialized' CHECK(confidence IN ('uninitialized','recorded','uncertain')),
 version bigint NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS inventory_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), type text NOT NULL CHECK(type IN ('initial','receipt','depletion','sale','production','adjustment','waste','transformation','reversal')),
 actor_id uuid NOT NULL REFERENCES users(id), occurred_at timestamptz NOT NULL DEFAULT now(),
 operational_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Lima')::date),
 reason text, reversal_of_id uuid UNIQUE REFERENCES inventory_movements(id)
);
CREATE TABLE IF NOT EXISTS movement_lines (
 movement_id uuid NOT NULL REFERENCES inventory_movements(id), product_id uuid NOT NULL REFERENCES products(id),
 delta integer NOT NULL CHECK(delta<>0), PRIMARY KEY(movement_id,product_id)
);
CREATE INDEX IF NOT EXISTS movement_product_idx ON movement_lines(product_id);
CREATE TABLE IF NOT EXISTS sales (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seller_id uuid NOT NULL REFERENCES users(id),
 movement_id uuid UNIQUE NOT NULL REFERENCES inventory_movements(id), total_cents bigint NOT NULL CHECK(total_cents>0),
 payment_method text CHECK(payment_method IN ('cash','yape')), created_at timestamptz NOT NULL DEFAULT now(),
 operational_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Lima')::date),
 status text NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','reversed'))
);
CREATE INDEX IF NOT EXISTS sales_date_idx ON sales(operational_date);
CREATE TABLE IF NOT EXISTS sale_lines (
 sale_id uuid NOT NULL REFERENCES sales(id), product_id uuid NOT NULL REFERENCES products(id),
 quantity integer NOT NULL CHECK(quantity>0), unit_price_cents integer NOT NULL CHECK(unit_price_cents>0),
 PRIMARY KEY(sale_id,product_id)
);
CREATE TABLE IF NOT EXISTS production_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id),
 created_by uuid NOT NULL REFERENCES users(id), operational_date date NOT NULL,
 shift text NOT NULL CHECK(shift IN ('day','night')), target integer NOT NULL CHECK(target>=0),
 created_at timestamptz NOT NULL DEFAULT now(), supersedes_id uuid UNIQUE REFERENCES production_plans(id),
 active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS one_plan_active ON production_plans(product_id,operational_date,shift) WHERE active;
CREATE TABLE IF NOT EXISTS production_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id),
 actor_id uuid NOT NULL REFERENCES users(id), plan_id uuid REFERENCES production_plans(id),
 actual integer NOT NULL CHECK(actual>=0), operational_date date NOT NULL,
 shift text NOT NULL CHECK(shift IN ('day','night')), movement_id uuid UNIQUE REFERENCES inventory_movements(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS reconciliation_cases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id),
 opened_at timestamptz NOT NULL DEFAULT now(), reason text NOT NULL, resolved_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_case ON reconciliation_cases(product_id) WHERE resolved_at IS NULL;
CREATE TABLE IF NOT EXISTS alerts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id),
 opened_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_alert ON alerts(product_id) WHERE resolved_at IS NULL;
CREATE TABLE IF NOT EXISTS idempotency_keys (
 actor_id uuid NOT NULL REFERENCES users(id), key text NOT NULL, request_hash text NOT NULL,
 result jsonb, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(actor_id,key)
);
CREATE TABLE IF NOT EXISTS audit_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL REFERENCES users(id),
 action text NOT NULL, entity_id uuid, metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_counts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id),
 actor_id uuid NOT NULL REFERENCES users(id), counted integer NOT NULL CHECK(counted>=0),
 ledger_before bigint NOT NULL, expected_version bigint NOT NULL, reason text NOT NULL,
 movement_id uuid UNIQUE REFERENCES inventory_movements(id), created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_attempts (
 username_key text PRIMARY KEY, attempts integer NOT NULL CHECK(attempts>0), window_start timestamptz NOT NULL
);
