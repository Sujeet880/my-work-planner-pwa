-- ==============================================================================
-- Operational Scheduler Setup: dispatch-task-reminders (Supabase Cron + Vault + pg_net)
-- Version-controlled outside supabase/migrations/ to avoid migration-ordering dependencies
-- with unrelated pending migrations (20261123000014 / 20261123000015).
--
-- SECURITY: Contains ZERO hardcoded secrets. Both the Edge Function URL and
-- CRON_SECRET are fetched at runtime from supabase_vault (`vault.decrypted_secrets`).
-- ==============================================================================

-- 1. Enable required scheduling & async HTTP extensions (idempotent)
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- 2. One-time Vault setup (run manually in Supabase SQL Editor with real secret values; never commit secrets):
-- select vault.create_secret('https://tefxkrigwvyiescuctmb.supabase.co', 'dispatch_project_url');
-- select vault.create_secret('<HIGH_ENTROPY_CRON_SECRET>', 'cron_secret');
-- Ensure matching Edge Function secret is set:
--   npx supabase secrets set CRON_SECRET=<HIGH_ENTROPY_CRON_SECRET> --project-ref tefxkrigwvyiescuctmb

-- 3. Remove any existing job with the same name so duplicate schedules can never accumulate
do $$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job where jobname = 'dispatch-task-reminders-every-minute'
  loop
    perform cron.unschedule(v_job_id);
  end loop;
end $$;

-- 4. Schedule minute-level authenticated HTTP POST to dispatch-task-reminders
-- Overlap safety: dispatch-task-reminders atomically claims rows (`status: scheduled -> sent`)
-- before dispatching Web Push requests, preventing duplicate notifications across overlapping ticks.
select cron.schedule(
  'dispatch-task-reminders-every-minute',
  '* * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'dispatch_project_url' limit 1)
           || '/functions/v1/dispatch-task-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret' limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  )
  where exists (
    select 1 from vault.decrypted_secrets where name = 'dispatch_project_url'
  )
  and exists (
    select 1 from vault.decrypted_secrets where name = 'cron_secret'
  );
  $$
);

-- ==============================================================================
-- Verification & Failure Monitoring Queries (run manually when inspecting health)
-- ==============================================================================
-- Inspect active cron job:
--   select jobid, jobname, schedule, active from cron.job where jobname = 'dispatch-task-reminders-every-minute';
--
-- Inspect recent cron execution runs:
--   select runid, status, return_message, start_time, end_time
--   from cron.job_run_details
--   where jobid = (select jobid from cron.job where jobname = 'dispatch-task-reminders-every-minute')
--   order by start_time desc limit 20;
--
-- Inspect pg_net HTTP responses (non-200 status or timeouts):
--   select id, status_code, timed_out, error_msg, created
--   from net._http_response
--   order by created desc limit 20;

-- ==============================================================================
-- Disable / Rollback Procedure
-- ==============================================================================
-- To pause/disable reminder cron cleanly without deleting Vault secrets:
--   select cron.unschedule('dispatch-task-reminders-every-minute');
-- To rotate cron_secret later:
--   update vault.secrets set secret = '<NEW_HIGH_ENTROPY_SECRET>' where name = 'cron_secret';
--   npx supabase secrets set CRON_SECRET=<NEW_HIGH_ENTROPY_SECRET> --project-ref tefxkrigwvyiescuctmb
