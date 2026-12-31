-- Groups, ideas for new ones, and the newsletter.
--
--   account    Anyone signed in. Sees the list of groups, the newsletter and their own details. Nobody else's name.
--   member     profiles.approved, as before. Someone becomes one when an admin lets them into their first group.
--              Sees who is in their own groups. Being in some groups says something private, so nobody sees the others.
--
-- A group is a row in rotas, so everything that runs a rota works as it did. A club is a group with no jobs or dates.

alter table public.rotas add column kind text not null default 'rota' check (kind in ('rota', 'club'));

create table public.group_requests (
  rota_id uuid not null references public.rotas (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  told_admins boolean not null default false,
  primary key (rota_id, profile_id)
);
create index on public.group_requests (profile_id);

create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('rota', 'club', 'other')),
  name text not null check (char_length(name) between 1 and 60),
  about text not null default '' check (char_length(about) <= 300),
  can_help boolean not null default false,
  status text not null default 'new' check (status in ('new', 'yes', 'no')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  told_admins boolean not null default false
);
create index on public.suggestions (profile_id);

-- Being in this table is the person's consent, and agreed_at is when they gave it. Stopping deletes the row.
create table public.newsletter_signups (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  agreed_at timestamptz not null default now(),
  token uuid not null unique default gen_random_uuid()
);

create table public.newsletters (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 8000),
  sent_at timestamptz,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null
);
create trigger newsletters_touch before insert or update on public.newsletters
  for each row execute function public.touch_updated();
create trigger newsletters_log after insert or update or delete on public.newsletters
  for each row execute function public.log_activity();

-- ---------------------------------------------------------------------------
-- Who may read and change what
-- ---------------------------------------------------------------------------

-- Did this person ask to join a group I lead? Then I need to see their name to answer
create function public.asked_me(person uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_member() and exists (
    select 1 from public.group_requests q
    join public.rota_members m on m.rota_id = q.rota_id
    where q.profile_id = person and m.profile_id = (select auth.uid()) and m.is_lead
  );
$$;

create function public.shares_group(person uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_member() and exists (
    select 1 from public.rota_members me
    join public.rota_members them on them.rota_id = me.rota_id
    where me.profile_id = (select auth.uid()) and them.profile_id = person
  );
$$;

-- You see the people in your groups. Leads see every member, so they can add them, and whoever has asked to join.
-- An account that isn't in a group yet can only be seen by its owner, the admins and the leads it asked.
alter policy "Members see names" on public.profiles
  using (id = (select auth.uid()) or public.shares_group(id) or public.asked_me(id) or (approved and public.leads_any_rota()) or public.is_admin());
alter policy "Members see teams" on public.rota_members using (public.in_rota(rota_id) or public.is_admin());
alter policy "Members see who is on" on public.assignments
  using (public.in_rota(public.rota_of_position(position_id)) or public.is_admin());

-- Only names and descriptions of groups, so that people can choose one to ask to join
alter policy "Members see rotas" on public.rotas using ((select auth.uid()) is not null);

alter table public.group_requests enable row level security;
alter table public.suggestions enable row level security;
alter table public.newsletter_signups enable row level security;
alter table public.newsletters enable row level security;
revoke all on public.group_requests, public.suggestions, public.newsletter_signups, public.newsletters from anon, authenticated;
grant all on public.group_requests, public.suggestions, public.newsletter_signups, public.newsletters to service_role;

grant select (rota_id, profile_id, created_at), delete on public.group_requests to authenticated;
create policy "See requests you made or answer" on public.group_requests
  for select to authenticated using (profile_id = (select auth.uid()) or public.leads_rota(rota_id));
create policy "Take back your request" on public.group_requests
  for delete to authenticated using (profile_id = (select auth.uid()));

grant select (id, profile_id, kind, name, about, can_help, status, created_at) on public.suggestions to authenticated;
create policy "See your ideas" on public.suggestions
  for select to authenticated using (profile_id = (select auth.uid()) or public.is_admin());

grant select (profile_id, agreed_at) on public.newsletter_signups to authenticated;
create policy "See your sign-up" on public.newsletter_signups
  for select to authenticated using (profile_id = (select auth.uid()) or public.is_admin());

grant select, insert (title, body), update (title, body), delete on public.newsletters to authenticated;
create policy "Read sent newsletters" on public.newsletters
  for select to authenticated using (sent_at is not null or public.is_editor());
create policy "Editors write newsletters" on public.newsletters
  for insert to authenticated with check (public.is_editor());
create policy "Editors change newsletters before they go" on public.newsletters
  for update to authenticated using (public.is_editor() and sent_at is null) with check (public.is_editor() and sent_at is null);
create policy "Editors remove newsletters" on public.newsletters
  for delete to authenticated using (public.is_editor());

-- ---------------------------------------------------------------------------
-- What people can do
-- ---------------------------------------------------------------------------

create function public.ask_to_join(p_rota uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in' using errcode = '42501';
  end if;
  if exists (select 1 from public.rota_members where rota_id = p_rota and profile_id = (select auth.uid())) then
    raise exception 'You are already in this group' using errcode = '22023';
  end if;
  insert into public.group_requests (rota_id, profile_id) values (p_rota, (select auth.uid()))
  on conflict do nothing;
end;
$$;

-- A lead can answer someone the church already knows. Letting in someone new makes them a member, so that takes an admin.
create function public.answer_join(p_rota uuid, p_profile uuid, p_yes boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.leads_rota(p_rota) then
    raise exception 'Only the group''s leader or an admin can answer this' using errcode = '42501';
  end if;
  delete from public.group_requests where rota_id = p_rota and profile_id = p_profile;
  if not found then
    raise exception 'Someone has already answered this, or they changed their mind' using errcode = '22023';
  end if;
  if not p_yes then
    return;
  end if;
  if not (select approved from public.profiles where id = p_profile) then
    if not public.is_admin() then
      raise exception 'They are new here, so an admin has to let them in' using errcode = '42501';
    end if;
    update public.profiles set approved = true where id = p_profile;
  end if;
  insert into public.rota_members (rota_id, profile_id) values (p_rota, p_profile) on conflict do nothing;
end;
$$;

create function public.suggest_group(p_kind text, p_name text, p_about text default '', p_can_help boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Please give it a name' using errcode = '22023';
  end if;
  if (select count(*) from public.suggestions where profile_id = (select auth.uid()) and status = 'new') >= 5 then
    raise exception 'You have five ideas waiting for an answer. Please wait for those first' using errcode = '54000';
  end if;
  insert into public.suggestions (profile_id, kind, name, about, can_help)
  values ((select auth.uid()), p_kind, left(trim(p_name), 60), left(trim(coalesce(p_about, '')), 300), coalesce(p_can_help, false));
end;
$$;

-- Yes to a rota or a club makes it, led by the person who had the idea if they offered to help run it
create function public.answer_suggestion(p_id uuid, p_yes boolean)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  idea public.suggestions%rowtype;
  base text;
  new_slug text;
  new_id uuid;
  n integer := 1;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this' using errcode = '42501';
  end if;
  update public.suggestions set status = case when p_yes then 'yes' else 'no' end, answered_at = now()
  where id = p_id and status = 'new' returning * into idea;
  if not found then
    raise exception 'Someone has already answered this' using errcode = '22023';
  end if;
  if not p_yes or idea.kind = 'other' then
    return null;
  end if;

  base := left(trim(both '-' from regexp_replace(lower(idea.name), '[^a-z0-9]+', '-', 'g')), 36);
  if base = '' then
    base := idea.kind;
  end if;
  new_slug := base;
  while exists (select 1 from public.rotas where slug = new_slug) loop
    n := n + 1;
    new_slug := base || '-' || n;
  end loop;
  insert into public.rotas (slug, name, description, kind, sort)
  values (new_slug, idea.name, idea.about, idea.kind, (select coalesce(max(sort), 0) + 1 from public.rotas))
  returning id into new_id;
  if idea.kind = 'rota' then
    insert into public.rota_positions (rota_id, name, sort) values (new_id, 'On duty', 1);
  end if;
  if idea.can_help then
    update public.profiles set approved = true where id = idea.profile_id and not approved;
    insert into public.rota_members (rota_id, profile_id, is_lead) values (new_id, idea.profile_id, true);
  end if;
  return new_slug;
end;
$$;

create function public.set_newsletter(p_on boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in' using errcode = '42501';
  end if;
  if p_on then
    insert into public.newsletter_signups (profile_id) values ((select auth.uid())) on conflict do nothing;
  else
    delete from public.newsletter_signups where profile_id = (select auth.uid());
  end if;
end;
$$;

-- The link at the foot of every newsletter. It works without signing in, and says nothing about who it was for.
create function public.stop_newsletter(p_token uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.newsletter_signups where token = p_token;
$$;

-- For the function that sends it. Only addresses whose owner has signed in at least once, so nobody can sign up someone else.
create function public.newsletter_addresses()
returns table (email text, token uuid)
language sql stable security definer set search_path = ''
as $$
  select u.email, s.token
  from public.newsletter_signups s
  join auth.users u on u.id = s.profile_id
  where u.email_confirmed_at is not null and u.email <> ''
  order by s.agreed_at;
$$;

revoke execute on function
  public.shares_group(uuid), public.asked_me(uuid), public.ask_to_join(uuid), public.answer_join(uuid, uuid, boolean),
  public.suggest_group(text, text, text, boolean), public.answer_suggestion(uuid, boolean),
  public.set_newsletter(boolean), public.stop_newsletter(uuid), public.newsletter_addresses()
  from public, anon, authenticated;
grant execute on function
  public.shares_group(uuid), public.asked_me(uuid), public.ask_to_join(uuid), public.answer_join(uuid, uuid, boolean),
  public.suggest_group(text, text, text, boolean), public.answer_suggestion(uuid, boolean),
  public.set_newsletter(boolean)
  to authenticated;
grant execute on function public.stop_newsletter(uuid) to anon, authenticated;
grant execute on function public.newsletter_addresses() to service_role;

-- ---------------------------------------------------------------------------
-- Changes to what was there
-- ---------------------------------------------------------------------------

-- Making an account can carry the newsletter tick with it
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  insert into public.contact_details (profile_id, email)
  values (new.id, coalesce(new.email, ''));
  if new.raw_user_meta_data ->> 'newsletter' = 'true' then
    insert into public.newsletter_signups (profile_id) values (new.id);
  end if;
  return new;
end;
$$;

-- The admins hear about these by email too
create trigger group_requests_tell_admins after insert on public.group_requests
  for each statement execute function public.tell_admins();
create trigger suggestions_tell_admins after insert on public.suggestions
  for each statement execute function public.tell_admins();

create or replace function public.my_data()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = (select auth.uid())),
    'contact_details', (select to_jsonb(c) from public.contact_details c where c.profile_id = (select auth.uid())),
    'teams', coalesce((select jsonb_agg(jsonb_build_object('rota', r.name, 'lead', m.is_lead))
                       from public.rota_members m join public.rotas r on r.id = m.rota_id
                       where m.profile_id = (select auth.uid())), '[]'::jsonb),
    'dates', coalesce((select jsonb_agg(jsonb_build_object('service', s.title, 'starts_at', s.starts_at, 'rota', r.name, 'job', p.name) order by s.starts_at)
                       from public.assignments a
                       join public.services s on s.id = a.service_id
                       join public.rota_positions p on p.id = a.position_id
                       join public.rotas r on r.id = p.rota_id
                       where a.profile_id = (select auth.uid())), '[]'::jsonb),
    'away_dates', coalesce((select jsonb_agg(jsonb_build_object('from', starts_on, 'to', ends_on))
                            from public.away_dates where profile_id = (select auth.uid())), '[]'::jsonb),
    'swap_requests', coalesce((select jsonb_agg(jsonb_build_object('note', note, 'status', status, 'created_at', created_at))
                               from public.swap_requests where requested_by = (select auth.uid())), '[]'::jsonb),
    'newsletter_since', (select agreed_at from public.newsletter_signups where profile_id = (select auth.uid())),
    'asked_to_join', coalesce((select jsonb_agg(jsonb_build_object('group', r.name, 'asked_at', q.created_at))
                               from public.group_requests q join public.rotas r on r.id = q.rota_id
                               where q.profile_id = (select auth.uid())), '[]'::jsonb),
    'ideas', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'about', about, 'answer', status, 'sent_at', created_at))
                       from public.suggestions where profile_id = (select auth.uid())), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;

-- Also clears accounts that were started but never confirmed by email, and old ideas and requests
create or replace function public.tidy_old_data()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.services where starts_at < now() - interval '13 months';
  delete from public.swap_requests where status <> 'open' and resolved_at < now() - interval '3 months';
  delete from public.away_dates where ends_on < current_date - 30;
  delete from public.access_requests where created_at < now() - interval '60 days';
  delete from public.group_requests where created_at < now() - interval '60 days';
  delete from public.suggestions where status <> 'new' and answered_at < now() - interval '12 months';
  delete from public.activity_log where at < now() - interval '12 months';
  delete from public.events where starts_on < current_date - 400;
  delete from auth.users where email_confirmed_at is null and invited_at is null and created_at < now() - interval '7 days';
$$;
