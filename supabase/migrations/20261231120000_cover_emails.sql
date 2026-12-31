-- Tell a team by email when one of them can't make a date.
-- The email itself is sent by the notify-team edge function, which must be deployed first.
alter table public.swap_requests add column told_team boolean not null default false;
update public.swap_requests set told_team = true;

create function public.tell_team()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://stqfkdwxexrdwqvjhizh.supabase.co/functions/v1/notify-team',
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  return null;
exception when others then
  -- Asking for cover matters more than the email about it
  raise warning 'notify-team was not called: %', sqlerrm;
  return null;
end;
$$;
create trigger swap_requests_tell_team after insert on public.swap_requests
  for each statement execute function public.tell_team();

-- Who to email about requests nobody has been told of. It marks them as told in the same step, so two calls at once can't
-- both send. It leaves out anyone who is away or already doing that job that day, and a date the team heard about in the
-- last day, so asking and cancelling over and over can't fill people's inboxes.
create function public.claim_cover_emails()
returns table (swap_id uuid, email text, full_name text, rota text, job text, service text, starts_at timestamptz)
language sql volatile security definer set search_path = ''
as $$
  with claimed as (
    update public.swap_requests set told_team = true
    where not told_team and status = 'open'
    returning id, assignment_id, requested_by
  )
  select c.id, d.email, p.full_name, r.name, j.name, s.title, s.starts_at
  from claimed c
  join public.assignments a on a.id = c.assignment_id
  join public.services s on s.id = a.service_id and s.starts_at > now()
  join public.rota_positions j on j.id = a.position_id
  join public.rotas r on r.id = j.rota_id
  join public.rota_members m on m.rota_id = r.id and m.profile_id <> c.requested_by
  join public.profiles p on p.id = m.profile_id and p.approved
  join public.contact_details d on d.profile_id = p.id and d.email <> ''
  where not exists (
      select 1 from public.away_dates w
      where w.profile_id = p.id and (s.starts_at at time zone 'Europe/London')::date between w.starts_on and w.ends_on)
    and not exists (
      select 1 from public.assignments b
      where b.service_id = a.service_id and b.position_id = a.position_id and b.profile_id = p.id)
    and not exists (
      select 1 from public.swap_requests o
      where o.assignment_id = a.id and o.id <> c.id and o.told_team and o.created_at > now() - interval '1 day');
$$;

revoke execute on function public.tell_team(), public.claim_cover_emails() from public, anon, authenticated;
grant execute on function public.claim_cover_emails() to service_role;
