-- ITER-12 read projections only: no source fact rewrite or synthetic snapshots.
CREATE INDEX documents_org_id_store_id_business_date_id_idx ON documents(org_id,store_id,business_date,id);
CREATE INDEX stock_movements_org_id_store_id_business_date_id_idx ON stock_movements(org_id,store_id,business_date,id);
CREATE INDEX expense_charges_org_id_store_id_service_month_idx ON expense_charges(org_id,store_id,service_month);
