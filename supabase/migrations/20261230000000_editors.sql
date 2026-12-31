-- Editors: people who keep the public pages up to date, without seeing anyone's contact details.
--
--   editor     profiles.is_editor, and only once they have signed in with their two-step code (aal2), like an admin.
--              Changes notices, events, notice board pictures and page text. In everything else they are a member.
--
-- Every admin can do what an editor can, so nobody needs both.

alter table public.profiles add column is_editor boolean not null default false;

create function public.is_editor() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.approved and (p.is_admin or p.is_editor)
  ) and coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2';
$$;

-- Only admins choose who is an editor
create function public.set_editor(p_profile uuid, p_editor boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this' using errcode = '42501';
  end if;
  update public.profiles set is_editor = p_editor where id = p_profile and approved;
end;
$$;

-- Postgres lets anyone run a function unless told otherwise
revoke execute on function public.is_editor(), public.set_editor(uuid, boolean) from public, anon, authenticated;
-- the rules on public content ask is_editor() for visitors too
grant execute on function public.is_editor() to anon, authenticated;
grant execute on function public.set_editor(uuid, boolean) to authenticated;

-- What the members area needs to know about the person signed in
create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'signed_in', (select auth.uid()) is not null,
    'approved', coalesce(p.approved, false),
    'admin_account', coalesce(p.is_admin and p.approved, false),
    'admin', public.is_admin(),
    'editor_account', coalesce((p.is_admin or p.is_editor) and p.approved, false),
    'editor', public.is_editor(),
    'aal', coalesce((select auth.jwt() ->> 'aal'), ''),
    'full_name', coalesce(p.full_name, ''),
    'leads', coalesce((select jsonb_agg(m.rota_id) from public.rota_members m where m.profile_id = p.id and m.is_lead), '[]'::jsonb),
    'rotas', coalesce((select jsonb_agg(m.rota_id) from public.rota_members m where m.profile_id = p.id), '[]'::jsonb)
  )
  from (select 1) one
  left join public.profiles p on p.id = (select auth.uid());
$$;

-- Record when someone becomes an editor or stops being one, as for admins
create or replace function public.log_admin_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  done text := case
    when new.is_admin is distinct from old.is_admin then (case when new.is_admin then 'made admin' else 'admin removed' end)
    when new.is_editor is distinct from old.is_editor then (case when new.is_editor then 'made editor' else 'editor removed' end)
    when new.approved is distinct from old.approved then (case when new.approved then 'approved' else 'unapproved' end)
  end;
begin
  if done is not null then
    insert into public.activity_log (actor, table_name, action, row_id)
    values ((select auth.uid()), 'profiles', done, new.id::text);
  end if;
  return new;
end;
$$;

-- The public pages: what only admins could change, editors now can
alter policy "Public sees published events" on public.events using (published or public.is_editor());
alter policy "Admins add events" on public.events with check (public.is_editor());
alter policy "Admins change events" on public.events using (public.is_editor()) with check (public.is_editor());
alter policy "Admins remove events" on public.events using (public.is_editor());
alter policy "Admins add events" on public.events rename to "Editors add events";
alter policy "Admins change events" on public.events rename to "Editors change events";
alter policy "Admins remove events" on public.events rename to "Editors remove events";

alter policy "Public sees current and kept notices" on public.notices
  using (
    (published and show_from <= current_date and (show_until is null or show_until >= current_date))
    or (published and keep and show_until < current_date)
    or public.is_editor()
  );
alter policy "Admins add notices" on public.notices with check (public.is_editor());
alter policy "Admins change notices" on public.notices using (public.is_editor()) with check (public.is_editor());
alter policy "Admins remove notices" on public.notices using (public.is_editor());
alter policy "Admins add notices" on public.notices rename to "Editors add notices";
alter policy "Admins change notices" on public.notices rename to "Editors change notices";
alter policy "Admins remove notices" on public.notices rename to "Editors remove notices";

alter policy "Admins change page text" on public.site_text using (public.is_editor()) with check (public.is_editor());
alter policy "Admins change page text" on public.site_text rename to "Editors change page text";

alter policy "Public sees current pictures" on public.board_pictures
  using ((published and show_from <= current_date and (show_until is null or show_until >= current_date)) or public.is_editor());
alter policy "Admins add pictures" on public.board_pictures with check (public.is_editor());
alter policy "Admins change pictures" on public.board_pictures using (public.is_editor()) with check (public.is_editor());
alter policy "Admins remove pictures" on public.board_pictures using (public.is_editor());
alter policy "Admins add pictures" on public.board_pictures rename to "Editors add pictures";
alter policy "Admins change pictures" on public.board_pictures rename to "Editors change pictures";
alter policy "Admins remove pictures" on public.board_pictures rename to "Editors remove pictures";

-- The picture files. Supabase owns this table and won't let a rule on it be renamed, so these are replaced.
-- Deleting a file needs to read its row first, so editors can see them as well
drop policy "Admins upload notice board pictures" on storage.objects;
drop policy "Admins replace notice board pictures" on storage.objects;
drop policy "Admins remove notice board pictures" on storage.objects;
drop policy if exists "Admins see notice board pictures" on storage.objects;
create policy "Editors see notice board pictures" on storage.objects
  for select to authenticated using (bucket_id = 'notice-board' and public.is_editor());
create policy "Editors upload notice board pictures" on storage.objects
  for insert to authenticated with check (bucket_id = 'notice-board' and public.is_editor());
create policy "Editors replace notice board pictures" on storage.objects
  for update to authenticated using (bucket_id = 'notice-board' and public.is_editor()) with check (bucket_id = 'notice-board' and public.is_editor());
create policy "Editors remove notice board pictures" on storage.objects
  for delete to authenticated using (bucket_id = 'notice-board' and public.is_editor());
