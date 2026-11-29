# Turning on notifications (v0.7e)

Four steps in Supabase, then one on the phone. About 10 minutes. No keys to copy: the push key pair is made by the server on first use and never leaves it.

## 1. Run the database update

Supabase dashboard › SQL Editor › New query. Paste all of `supabase/migrations/20261128_0005_notifications.sql` and press Run. It adds the notifications list, push settings, devices and the alert queue, each locked to its owner.

## 2. Deploy the push sender

Supabase dashboard › Edge Functions › Deploy a new function › Via Editor.

- Name it exactly `bbr-push`.
- Replace the sample code with all of `supabase/functions/bbr-push/index.ts`.
- Press Deploy.
- Open the function's Details (or Settings) and turn **Verify JWT / Enforce JWT verification off**, then save. The scheduler proves itself with its own secret instead, and the only open action is reading the public key.

Check: open `https://qveorakhxxehrsysqsqa.supabase.co/functions/v1/bbr-push` in a browser. It should show `{"publicKey":"B…"}`.

## 3. Start the scheduler

SQL Editor › New query. Paste all of `supabase/setup/push-scheduler.sql` and press Run. It turns on `pg_cron` and `pg_net` and checks every 5 seconds for alerts that are due.

## 4. Turn on alerts on the iPhone

1. In Safari, open BBR, tap Share › Add to Home Screen (skip if it is already there). Needs iOS 16.4 or later.
2. Open BBR from the Home Screen icon.
3. Settings › Notifications › Turn on alerts › Allow.
4. Tap Send a test alert and lock the phone. It should arrive in about 5 seconds.

Do step 4 on each device you want alerts on.

## If something is off

- No test alert: check Edge Functions › bbr-push › Logs, and that the scheduler is running (SQL: `select * from cron.job_run_details order by start_time desc limit 5;`).
- iPhone shows no "Turn on alerts" button: BBR is open in Safari, not from the Home Screen icon.
- To stop everything: `select cron.unschedule('bbr-push-tick');`
