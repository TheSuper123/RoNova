BEGIN;
CREATE TABLE ronova.identity_exchanges (
  nonce text PRIMARY KEY CHECK (nonce ~ '^[A-Za-z0-9_-]{24}$'),
  expires_at timestamptz NOT NULL
);
CREATE INDEX identity_exchange_expiry ON ronova.identity_exchanges(expires_at);
REVOKE ALL ON ronova.identity_exchanges FROM PUBLIC;

CREATE FUNCTION ronova.claim_identity_exchange(assertion_nonce text, assertion_expiry timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
BEGIN
  IF assertion_expiry <= statement_timestamp() OR assertion_expiry > statement_timestamp() + interval '20 seconds' THEN
    RETURN false;
  END IF;
  DELETE FROM ronova.identity_exchanges WHERE expires_at <= statement_timestamp();
  INSERT INTO ronova.identity_exchanges(nonce, expires_at) VALUES (assertion_nonce, assertion_expiry)
    ON CONFLICT DO NOTHING;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION ronova.claim_identity_exchange(text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ronova.claim_identity_exchange(text, timestamptz) TO ronova_runtime;
GRANT SELECT (digest) ON ronova.sessions TO ronova_runtime;
COMMIT;
