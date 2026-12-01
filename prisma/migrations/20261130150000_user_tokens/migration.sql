-- Enlaces de un solo uso para que una persona cree su contrasena: invitacion al crear su usuario
-- y restablecimiento pedido por un maestro. Solo se guarda el hash SHA-256 del token, nunca el token.
CREATE TABLE user_tokens (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     text        NOT NULL CHECK (purpose IN ('invite', 'reset')),
  token_hash  text        NOT NULL UNIQUE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz NULL,
  CHECK (expires_at > created_at)
);
CREATE INDEX ix_user_tokens_user_open ON user_tokens (user_id) WHERE used_at IS NULL;
