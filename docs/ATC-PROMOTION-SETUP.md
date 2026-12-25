# ATC365 Promotion System Setup

## 1. Supabase migration

The ATC365 Supabase project must have these migrations applied:

- `20261225120000_atc_promotion_system.sql`
- `fix_atc_rank_certification_defaults`

They create the promotion request table, row-level security policies, staff review function, and public rank field. Members without a passed ATC exam remain uncertified; passing the ATC exam awards S1.

## 2. Promotion video review

Applicants submit a YouTube video URL. The website checks that the URL is a valid YouTube video link, but it does **not** call the YouTube API or automatically check video duration or privacy.

ATC365 staff manually watch the submitted video and verify that it shows at least 30 minutes of ATC365 controlling before accepting or denying the request. Staff must provide a reason for either decision.

No `YOUTUBE_API_KEY` is required.

## 3. Vercel server environment variables

The server routes need these variables in the Vercel project:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `DISCORD_BOT_TOKEN`
- `DISCORD_GUILD_ID` (optional; defaults to `1490740444466909184`)

Never expose `DISCORD_BOT_TOKEN` or `SUPABASE_SERVICE_ROLE_KEY` as `VITE_*` variables.

## 4. Discord bot requirements

The bot must:

- Be a member of the ATC365 Discord server.
- Have **Manage Roles** permission.
- Have its highest role positioned above every ATC rank role.
- Be able to manage these roles:

| Rank | Discord role ID |
|---|---|
| S1 | `1493256521772044470` |
| S2 | `1585744583122231406` |
| S3 | `1585744776383172618` |
| C1 | `1585744853269086389` |
| C2 | `1585745363166429194` |

Members must have their Discord account linked to their ATC365 profile. The website uses the linked Discord user ID, not the username, to assign roles.

## 5. End-to-end test

1. Sign in as a member who has not passed the ATC Exam. The Promotions page should say that S1 is required.
2. Pass the ATC Exam. The profile should receive S1 and the bot should assign the S1 Discord role.
3. Submit a YouTube video link for the next rank.
4. Sign in as an existing ATC365 staff member and open **Staff → Promotion requests**.
5. Manually check that the video contains at least 30 minutes of ATC365 controlling.
6. Accept or deny with a reason of at least five characters.
7. On acceptance, confirm the website rank changes and the Discord rank role is updated. If Discord is temporarily unavailable, use **Retry Discord role sync**.
8. Withdraw a test application and confirm it remains visible in staff history with its withdrawal timestamp.
