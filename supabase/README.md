# Members area: backend and setup

The members area lets church members sign in, see the rotas, mark the dates they are away, ask for and take swaps, and get an email reminder the week before they are on. Admins invite people and edit the What's on page without touching the HTML.

**No real names go in until the PCC has agreed the plan and the privacy notice** (see the PRIORITY section of the main README). Until then, use a local Supabase with the made-up people in `seed.sql`.

## What is where

- `supabase/migrations/20261021000000_members_area.sql` - the whole database: tables, row-level security, the actions the pages call, and the starting content (the AV rota and the current Coming up dates)
- `supabase/migrations/20261118000000_notice_board_pictures.sql` - pictures pinned to the Notices page, and their storage bucket
- `supabase/migrations/20261119000000_bygone_notices.sql` - the "Keep it in Bygone days" tick box on notices, and the rule that shows kept notices under Past events once their last day has passed
- `supabase/migrations/20261223000000_join_request_emails.sql` - calls `notify-admins` when someone asks to join.
- `supabase/migrations/20261230000000_editors.sql` - editors, who change the public pages without seeing contact details. Apply it before the website that uses it goes live.
- `supabase/migrations/20261231000000_groups_and_newsletter.sql` - clubs beside rotas, asking to join a group, ideas for new ones, and the newsletter. Apply it, and deploy `send-newsletter` and `notify-admins`, before the website that uses it goes live.
- `supabase/migrations/20261231120000_cover_emails.sql` - calls `notify-team` when someone asks for cover. Deploy that function first
- `supabase/functions/` - seven edge functions, for the jobs that need the secret key:
  - `invite-member` - admins invite someone (sends the invite email, approves them, puts them on teams)
  - `remove-member` - admins remove someone and everything held about them
  - `delete-me` - anyone deletes their own account
  - `send-reminders` - run once a day: emails everyone on a rota in the next seven days, once, and clears out old records
  - `notify-admins` - emails the admins when someone asks to join, or sends an idea for a group
  - `notify-team` - emails a rota team when one of them can't make a date, leaving out anyone away or already down for it
  - `send-newsletter` - emails a newsletter, once, to everyone who asked for it and has confirmed their address
- `supabase/templates/` - the sign-in and invite emails
- `supabase/seed.sql` - made-up people for a local database only
- `supabase/tests/members.test.mjs` - end-to-end checks of who can do what (local only)
- `supabase/config.toml` - settings for running it all locally with the Supabase CLI
- `src/pages/members/` - the pages: `index` (sign in, your next date, your groups), `my-rota` (your dates and away dates), `rota` (every group, or one group), `suggest`, `newsletter`, `account`, `requests`, `editor`, `people`, and `privacy` (draft notice for the PCC)
- `src/lib/live.ts` also holds the project address and public key
- `src/scripts/members/live.js` - all reads and writes. The tests swap it for made-up people (`tests/fake-members.js`)
- `src/scripts/members/app.js` and the files beside it, `src/styles/members.css` - drawing the pages
- `src/lib/live.ts` and `src/scripts/live.ts` - put dates, notices, pictures and service details on the public pages, at build time and again in the browser

## Who can do what

- **Visitors** see published Coming up events, current notices and Notices page pictures, past notices the office chose to keep, and the service details. Nothing else
- **Anyone with an account** sees the names of the groups (not who is in them), the newsletters and their own details. They can ask to join a group, send an idea and get the newsletter
- **Members** (approved, by an invite or by an admin letting them into their first group) see who is in their own groups and on their rotas, their own contact details, ask for swaps on their own dates, take swaps on their own teams, and manage their own away dates
- **Rota leads** (per rota) also see their team's contact details and away dates, add dates, put people on and take them off, manage the team and the jobs on their rota
- **Admins** do everything, but only after their two-step code (an authenticator app) in that session. Without it they are treated as a member

All of this is enforced by the database (row-level security), not just hidden in the pages. The publishable key in `src/lib/live.ts` is safe to publish for that reason. The service role key must never go in the site or in git.

## Setting up the real project

1. **Create the project** at supabase.com: a new project in the London region (eu-west-2), with a strong database password kept in a password manager. The free plan is enough for a church this size. At the time of writing, free projects pause after a week without any use and can be restored from the dashboard; the What's on page and the daily reminders count as use.
2. **Create the database.** Either run `npx supabase login`, `npx supabase link --project-ref <ref>` and `npx supabase db push` from the repo folder, or paste the migration files into the dashboard's SQL editor and run them in date order. The second one (notice board pictures) also creates the `notice-board` storage bucket. The third adds the Bygone days tick box. Do not run `seed.sql` on the real project.
3. **Sign-in settings** (dashboard, Authentication):
   - Sign-ups: turn off "Allow new users to sign up", so people only get in by invite. **Once the PCC has agreed the privacy notice**, anyone can be allowed to make an account: turn it on, and set `open: true` in `src/scripts/members/live.js`
   - URL configuration: Site URL `https://<the site>/members/`, and add `https://<the site>/members/**` to the redirect URLs
   - Email templates: paste `templates/magic_link.html` into Magic Link (subject "Your sign-in link for St Michael's") and `templates/invite.html` into Invite user (subject "You're invited to the St Michael's members area")
   - SMTP: Supabase's own email is only for testing and is heavily limited. Add custom SMTP, for example Resend (host `smtp.resend.com`, port 465, user `resend`, password a Resend API key) with a sender address on the church's domain
   - Multi-factor: make sure TOTP (authenticator app) is enabled
3b. **Google and Apple sign-in (optional)**. People still have to be invited first: Google or Apple only lets someone in when that account's email address matches the one they were invited with (sign-ups are off), and Supabase then links the two automatically.
   - Google (free): in Google Cloud Console make a project, fill in the OAuth consent screen (app name, a support email, and the link to `/members/privacy.html`), then Credentials, Create OAuth client ID, Web application. Put the site's address under Authorised JavaScript origins, and the Callback URL from Supabase's Google provider page (`https://<project-ref>.supabase.co/auth/v1/callback`) under Authorised redirect URIs. Paste the client ID and secret into Supabase (Authentication, Sign In / Providers, Google) and turn it on
   - Apple (needs the paid Apple Developer Program): make an App ID with Sign in with Apple ticked, then a Services ID (this is the client ID) with the domain `<project-ref>.supabase.co` and the return URL `https://<project-ref>.supabase.co/auth/v1/callback`. Make a signing key and download its `.p8` file (keep it in the password manager, it only downloads once). Make the secret key from it with Supabase's generator on the Apple provider page, paste it with the Services ID into Supabase and turn Apple on. **Apple's secret key stops working after six months**, so put a repeating reminder in the calendar to make a new one
   - Then set `google: true` in `src/scripts/members/live.js` to show the button. The site offers Google only, because Apple charges for it
   - Apple's "Hide My Email" gives a made-up address that won't match an invite. Those members choose "Share My Email" or use the email link
4. **Deploy the functions**: `npx supabase functions deploy invite-member remove-member delete-me send-reminders notify-admins notify-team send-newsletter`, then set their secrets:
   ```
   npx supabase secrets set SITE_URL=https://<the site> RESEND_API_KEY=re_... MAIL_FROM="St Michael's Penkridge <rota@<church domain>>" CRON_SECRET=<a long random string>
   ```
   `ALLOWED_ORIGIN=https://<the site>` is optional and narrows who can call the functions from a browser.
5. **Daily reminders**: in Database, Extensions, turn on `pg_cron` and `pg_net`, then run this in the SQL editor (times are UTC, so this is 8 or 9am in the UK):
   ```sql
   select cron.schedule('rota-reminders', '0 8 * * *', $$
     select net.http_post(
       url := 'https://<project-ref>.supabase.co/functions/v1/send-reminders',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
       body := '{}'::jsonb
     );
   $$);
   ```
6. **Connect the site**: put the Project URL and the publishable (anon) key from Project Settings, API Keys into `src/lib/live.ts` and commit it.
7. **The first admin**: invite yourself from the dashboard (Authentication, Users, Invite user), then run:
   ```sql
   update public.profiles set approved = true, is_admin = true, full_name = '<your name>'
   where id = (select id from auth.users where email = '<your email>');
   ```
   Accept the invite, open My details, turn on two-step sign-in, and invite everyone else from People.
8. **Check it**: sign in as yourself, add a test event in the Notice board and see it on What's on, invite a second address you own, put it on the AV rota, ask for a swap from one account and take it from the other, then remove the test account.

## Running it locally

Needs Docker and the Supabase CLI (`npx supabase`).

1. `npx supabase start`, then `npx supabase db reset` (creates the database and loads the made-up people)
2. Put the local API URL and anon key that `supabase start` prints into `src/lib/live.ts`, but do not commit them
3. `npm run dev` and open http://localhost:4321/members/. Sign-in emails go to the local mail viewer that `supabase start` lists
4. Functions: create `supabase/functions/.env` (it is git-ignored) with `SITE_URL=http://127.0.0.1:8000`, `CRON_SECRET=local`, `RESEND_API_KEY` and `MAIL_FROM`, then `npx supabase functions serve`
5. Tests: `npm install`, then `SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... CRON_SECRET=local npm run test:members`. They refuse to run against anything but a local address

## Looking after it

- **Someone leaves**: People, Remove. Their account, contact details, team places, dates and away dates are deleted
- **An admin loses their phone**: another admin cannot reset it from the site. In the SQL editor: `delete from auth.mfa_factors where user_id = (select id from auth.users where email = '<their email>');` then they set two-step up again
- **There must always be one admin**: the site will not let the last admin remove themselves
- **Old records** are cleared every day: rota dates after 13 months, finished swaps after 3 months, away dates a month after they end, unanswered requests to join after 60 days, the change log after 12 months
- **Adding the other rotas** (readers, coffee, flowers, welcomers): People, Rotas, Add the rota, then choose its lead on the rota's page

## Still to do

- The real jobs on the AV rota (it starts with one, "Screens")
- The privacy notice finished and published, and the real project set up as above (the PCC has approved the members area)
