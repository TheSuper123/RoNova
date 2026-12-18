BEGIN;
CREATE ROLE ronova_runtime NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA ronova TO ronova_runtime;
GRANT SELECT, INSERT, DELETE ON ronova.accounts TO ronova_runtime;
-- PostgreSQL requires UPDATE on at least one column for SELECT FOR UPDATE.
GRANT UPDATE (created_at) ON ronova.accounts TO ronova_runtime;
GRANT INSERT, DELETE ON ronova.sessions TO ronova_runtime;
GRANT SELECT (account_id) ON ronova.sessions TO ronova_runtime;
GRANT SELECT, INSERT, UPDATE ON ronova.patronages TO ronova_runtime;
GRANT SELECT, INSERT ON ronova.revisions TO ronova_runtime;
GRANT EXECUTE ON FUNCTION ronova.authenticate_session(text), ronova.patronage_links() TO ronova_runtime;
COMMIT;
