BEGIN;

CREATE SCHEMA ronova;
REVOKE ALL ON SCHEMA ronova FROM PUBLIC;

CREATE TABLE ronova.accounts (
  id text PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 128),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ronova.sessions (
  digest text PRIMARY KEY CHECK (digest ~ '^[0-9a-f]{64}$'),
  account_id text NOT NULL REFERENCES ronova.accounts ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_account_idx ON ronova.sessions(account_id);

CREATE TABLE ronova.patronages (
  account_id text PRIMARY KEY REFERENCES ronova.accounts ON DELETE CASCADE,
  patron_id text UNIQUE NOT NULL,
  version bigint NOT NULL CHECK (version >= 0),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object')
);

CREATE TABLE ronova.revisions (
  account_id text NOT NULL REFERENCES ronova.accounts ON DELETE CASCADE,
  version bigint NOT NULL CHECK (version >= 1),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  PRIMARY KEY (account_id, version)
);

CREATE FUNCTION ronova.current_account() RETURNS text
LANGUAGE sql STABLE SET search_path = pg_catalog
AS $$ SELECT NULLIF(current_setting('ronova.account_id', true), '') $$;

ALTER TABLE ronova.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ronova.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ronova.patronages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ronova.revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_account ON ronova.accounts USING (id = ronova.current_account());
CREATE POLICY own_sessions ON ronova.sessions USING (account_id = ronova.current_account());
CREATE POLICY own_patronage ON ronova.patronages USING (account_id = ronova.current_account());
CREATE POLICY own_revisions ON ronova.revisions USING (account_id = ronova.current_account());

-- The server owns the token digest. This function returns no session metadata.
CREATE FUNCTION ronova.authenticate_session(token_digest text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$ SELECT account_id FROM ronova.sessions
      WHERE digest = token_digest AND expires_at > statement_timestamp() $$;
REVOKE ALL ON FUNCTION ronova.authenticate_session(text) FROM PUBLIC;

-- The polling worker gets only the identities needed to fetch snapshots.
CREATE FUNCTION ronova.patronage_links()
RETURNS TABLE (account_id text, patron_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$ SELECT account_id, patron_id FROM ronova.patronages $$;
REVOKE ALL ON FUNCTION ronova.patronage_links() FROM PUBLIC;

COMMIT;
