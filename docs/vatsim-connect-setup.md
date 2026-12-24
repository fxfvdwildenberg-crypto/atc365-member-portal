# VATSIM Connect setup for ATC365

ATC365 supports the official VATSIM Connect OAuth flow in both the VATSIM sandbox and production. The sandbox is for development only and does not authenticate real VATSIM members or return real member data.

## 1. Create a sandbox OAuth client

1. Open https://auth-dev.vatsim.net.
2. On the sandbox sign-in page, choose **Sign in with your VATSIM account** under **Managing OAuth clients?**. This redirects to the real VATSIM authentication site; the sandbox does not receive your VATSIM password.
3. In the sandbox, choose **Create new organization**. Sandbox organizations are approved immediately.
4. Open **OAuth Clients** and create a client.
5. Set the redirect URI to exactly:
   `https://atc365.vercel.app/api/vatsim/callback`
6. Copy the sandbox Client ID and Client Secret.

The sandbox's published test accounts are synthetic and are not real VATSIM accounts. They are intended only to test the OAuth flow and rating logic.

## 2. Configure Vercel for sandbox testing

Set these server-side environment variables in the Vercel project:

```env
VATSIM_CONNECT_BASE_URL=https://auth-dev.vatsim.net
VATSIM_CLIENT_ID=<sandbox-client-id>
VATSIM_CLIENT_SECRET=<sandbox-client-secret>
VATSIM_REDIRECT_URI=https://atc365.vercel.app/api/vatsim/callback
APP_URL=https://atc365.vercel.app
```

Never expose the client secret through a `VITE_` variable or browser code.

Redeploy after changing environment variables.

## 3. Apply the Supabase migration

Apply the migration in `supabase/migrations/20261223160000_external_network_verifications.sql` to the ATC365 Supabase project before testing. OAuth state and verification rows are written using the server-side Supabase service-role client.

## 4. Test

1. Sign in to ATC365.
2. Open the Pilot Exam or ATC Exam page.
3. Select **Verify VATSIM rating**.
4. Sign in with one of the sandbox's synthetic test accounts and approve the requested `vatsim_details` scope.
5. Confirm that ATC365 returns to the dashboard and stores only the CID and exam-exemption flags.

The sandbox data is separate from production and may be reset without notice. Do not use real or private credentials in the sandbox.

## 5. Switch to production later

Once VATSIM has approved the ATC365 organization and issued a production OAuth client, change:

```env
VATSIM_CONNECT_BASE_URL=https://auth.vatsim.net
VATSIM_CLIENT_ID=<production-client-id>
VATSIM_CLIENT_SECRET=<production-client-secret>
VATSIM_REDIRECT_URI=https://atc365.vercel.app/api/vatsim/callback
APP_URL=https://atc365.vercel.app
```

The production client must have the exact same callback URI configured. Redeploy after changing the variables. Do not use the sandbox for live member verification.
