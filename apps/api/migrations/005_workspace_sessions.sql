BEGIN;
ALTER TABLE ronova.sessions ADD COLUMN scope text NOT NULL DEFAULT 'account'
  CHECK (scope IN ('account', 'workspace'));
CREATE FUNCTION ronova.authenticate_workspace_session(token_digest text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$ SELECT account_id FROM ronova.sessions
      WHERE digest = token_digest AND scope = 'workspace' AND expires_at > statement_timestamp() $$;
REVOKE ALL ON FUNCTION ronova.authenticate_workspace_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ronova.authenticate_workspace_session(text) TO ronova_runtime;
GRANT SELECT (scope, expires_at) ON ronova.sessions TO ronova_runtime;
CREATE OR REPLACE FUNCTION ronova.authenticate_session(token_digest text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$ SELECT account_id FROM ronova.sessions
      WHERE digest = token_digest AND scope = 'account' AND expires_at > statement_timestamp() $$;
COMMIT;
