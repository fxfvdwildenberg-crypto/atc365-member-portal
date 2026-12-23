-- External network account verification for ATC365 exam exemptions.
-- Ratings and exemption flags are written only by trusted server-side code.
CREATE TABLE IF NOT EXISTS public.external_network_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('vatsim', 'ivao')),
  external_user_id text NOT NULL,
  external_username text,
  pilot_rating text,
  atc_rating text,
  pilot_exempt boolean NOT NULL DEFAULT false,
  atc_exempt boolean NOT NULL DEFAULT false,
  verified_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider),
  UNIQUE (provider, external_user_id)
);

CREATE INDEX IF NOT EXISTS external_network_verifications_user_idx
  ON public.external_network_verifications (user_id);

ALTER TABLE public.external_network_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.external_network_verifications FROM anon, authenticated;
GRANT ALL ON public.external_network_verifications TO service_role;

-- OAuth state is short-lived and only readable/writable by the service role.
CREATE TABLE IF NOT EXISTS public.external_network_oauth_states (
  state text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('vatsim', 'ivao')),
  code_verifier text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS external_network_oauth_states_expires_at_idx
  ON public.external_network_oauth_states (expires_at);

ALTER TABLE public.external_network_oauth_states ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.external_network_oauth_states FROM anon, authenticated;
GRANT ALL ON public.external_network_oauth_states TO service_role;
