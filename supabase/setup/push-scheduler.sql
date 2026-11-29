-- Run once in the Supabase SQL Editor, after the bbr-push Edge Function is deployed.
-- Turns on the two scheduling extensions and checks every 5 seconds for alerts that are due.
-- The check itself is a tiny query; the bbr-push function is only called when an alert is due.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Replace an older copy of the job if this file is run again.
select cron.unschedule(jobid) from cron.job where jobname in ('bbr-push-tick', 'bbr-push-tidy');

select cron.schedule(
  'bbr-push-tick',
  '5 seconds',
  $$select public.bbr_push_tick('https://qveorakhxxehrsysqsqa.supabase.co/functions/v1/bbr-push')$$
);

-- Keep the scheduler's own run log small (it would otherwise grow by about 17,000 rows a day).
select cron.schedule(
  'bbr-push-tidy',
  '17 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '1 day'$$
);
