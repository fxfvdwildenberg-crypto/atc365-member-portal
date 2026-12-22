-- Short-lived, server-only state for Roblox OAuth PKCE account linking.
CREATE TABLE IF NOT EXISTS public.roblox_oauth_states (
  state text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code_verifier text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS roblox_oauth_states_expires_at_idx
  ON public.roblox_oauth_states (expires_at);

ALTER TABLE public.roblox_oauth_states ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.roblox_oauth_states FROM anon, authenticated;
GRANT ALL ON public.roblox_oauth_states TO service_role;
