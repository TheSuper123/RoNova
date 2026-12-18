BEGIN;
ALTER TABLE ronova.revisions ADD COLUMN created_at timestamptz NOT NULL DEFAULT statement_timestamp();
CREATE INDEX revisions_account_time_idx ON ronova.revisions(account_id, created_at);
GRANT DELETE ON ronova.revisions TO ronova_runtime;
COMMIT;
