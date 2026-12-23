-- Tell the admins by email when someone asks to join.
-- The email itself is sent by the notify-admins edge function, which must be deployed first.
alter table public.access_requests add column told_admins boolean not null default false;

create function public.tell_admins()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://stqfkdwxexrdwqvjhizh.supabase.co/functions/v1/notify-admins',
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  return null;
exception when others then
  -- The request to join matters more than the email about it
  raise warning 'notify-admins was not called: %', sqlerrm;
  return null;
end;
$$;
revoke all on function public.tell_admins() from public, anon, authenticated;

create trigger access_requests_tell_admins after insert on public.access_requests
  for each statement execute function public.tell_admins();
