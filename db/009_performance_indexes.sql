-- Lists that would otherwise read a whole table once there are months of records.
CREATE INDEX inventory_movements_recent_idx ON inventory_movements(occurred_at DESC);
CREATE INDEX inventory_movements_actor_idx ON inventory_movements(actor_id,occurred_at DESC);
CREATE INDEX sales_recent_idx ON sales(created_at DESC,id DESC);
CREATE INDEX audit_events_entity_idx ON audit_events(entity_id);
CREATE INDEX stock_counts_product_idx ON stock_counts(product_id,created_at DESC);
CREATE INDEX production_plans_product_idx ON production_plans(product_id,created_at DESC);
CREATE INDEX production_records_product_idx ON production_records(product_id,operational_date,shift);
CREATE INDEX cash_session_leftovers_product_idx ON cash_session_leftovers(product_id);
