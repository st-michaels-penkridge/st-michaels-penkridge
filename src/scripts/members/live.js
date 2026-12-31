// The real members area: every read and change goes through here to Supabase, whose own rules decide who may do what
import { createClient } from '@supabase/supabase-js';
import { key, project, readNotices } from '../../lib/live';
import { slugify, startOfToday, todayISO } from './shared.js';

// Turn database errors into something a person can act on. Messages the
// app itself raises on purpose (e.g. "Please give your name") are safe to
// show as-is; anything that looks like a raw database/driver error is
// replaced so column, table and constraint names never reach the screen.
const RAW_DB_ERROR = /constraint|relation|column|duplicate key|syntax error|violates|null value|is not present in table|out of range|too long for type/i;
function friendly(err) {
  let msg = (err && (err.message || err.error_description || err.msg)) || 'Something went wrong. Please try again.';
  if (/row-level security|permission denied|not allowed|42501/i.test(msg)) msg = "You don't have permission to do that.";
  else if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) msg = "Couldn't reach the members area. Check your connection and try again.";
  else if (/JWT expired|invalid JWT|refresh token/i.test(msg)) msg = 'Your sign-in has run out. Please sign in again.';
  else if (RAW_DB_ERROR.test(msg)) {
    console.error('Members area error:', err);
    msg = 'Something went wrong. Please try again.';
  }
  const e = new Error(msg);
  e.original = err;
  return e;
}

export function liveApi() {
  const sb = createClient(project, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
  });
  function check(r) {
    if (r.error) throw friendly(r.error);
    return r.data;
  }
  async function uid() {
    const r = await sb.auth.getSession();
    return r.data.session ? r.data.session.user.id : null;
  }
  async function invoke(name, body) {
    const r = await sb.functions.invoke(name, { body: body || {} });
    if (r.error) {
      let msg = r.error.message;
      try {
        const j = await r.error.context.json();
        if (j && j.error) msg = j.error;
      } catch (e) {
        /* keep the general message */
      }
      throw new Error(msg);
    }
    return r.data;
  }

  return {
    // Sign-in -----------------------------------------------------------
    async session() {
      const r = await sb.auth.getSession();
      const s = r.data.session;
      return s ? { id: s.user.id, email: s.user.email } : null;
    },
    onAuthChange(cb) {
      sb.auth.onAuthStateChange((event) => {
        setTimeout(() => {
          cb(event);
        }, 0);
      });
    },
    async sendLink(email) {
      const r = await sb.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: new URL('./', location.href).href },
      });
      if (!r.error) return;
      // Unknown addresses get the same answer, so this page never reveals who is a member
      if (r.error.status === 429 || /rate limit|security purposes/i.test(r.error.message)) {
        throw new Error('A link was sent a moment ago. Please wait a minute before asking for another.');
      }
      if (/signups? not allowed|not found|otp_disabled/i.test(r.error.message) || r.error.status === 422) return;
      throw friendly(r.error);
    },
    // Whether anyone may make their own account. It stays false until the PCC has agreed the privacy notice; then turn on
    // "Allow new users to sign up" in Supabase (Authentication, Sign In / Providers) and make this true.
    open: false,
    async makeAccount(name, email, newsletter) {
      const r = await sb.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true, data: { full_name: name, newsletter }, emailRedirectTo: new URL('./', location.href).href },
      });
      if (r.error && (r.error.status === 429 || /rate limit|security purposes/i.test(r.error.message)))
        throw new Error('A link was sent a moment ago. Please wait a minute before asking for another.');
      check(r);
    },
    async verifyCode(email, code) {
      const r = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
      if (r.error) throw new Error("That code didn't work. Check it, or ask for a new link.");
    },
    // The Google account's email has to match an invited member, because sign-ups are switched off in Supabase.
    // Change this to true once Google is switched on there (Authentication, Sign In / Providers).
    google: false,
    async signInWithGoogle() {
      const r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL('./', location.href).href } });
      if (r.error) throw friendly(r.error);
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async access() {
      return check(await sb.rpc('my_access'));
    },

    // Two-step sign-in ----------------------------------------------------
    async mfaFactors() {
      const d = check(await sb.auth.mfa.listFactors());
      return (d.totp || []).filter((f) => f.status === 'verified');
    },
    async mfaEnroll() {
      const list = check(await sb.auth.mfa.listFactors());
      const stale = (list.all || []).filter((f) => f.status !== 'verified');
      for (let i = 0; i < stale.length; i++) await sb.auth.mfa.unenroll({ factorId: stale[i].id });
      const d = check(await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Authenticator app ${Date.now()}` }));
      return { factorId: d.id, qr: d.totp.qr_code, secret: d.totp.secret };
    },
    async mfaVerify(factorId, code) {
      const r = await sb.auth.mfa.challengeAndVerify({ factorId, code });
      if (r.error) throw new Error("That code didn't work. Codes change every 30 seconds, so try the newest one.");
    },

    // Joining ---------------------------------------------------------------
    async requestAccess(name, email, message) {
      check(await sb.rpc('request_access', { p_name: name, p_email: email, p_message: message || '' }));
    },

    // People ----------------------------------------------------------------
    async people() {
      return check(await sb.from('profiles').select('id, full_name, is_admin, is_editor, approved').order('full_name'));
    },
    async contacts() {
      return check(await sb.from('contact_details').select('profile_id, email, phone'));
    },
    async myDetails() {
      const id = await uid();
      const p = check(await sb.from('profiles').select('full_name').eq('id', id).single());
      const c = check(await sb.from('contact_details').select('email, phone').eq('profile_id', id).single());
      return { id, full_name: p.full_name, email: c.email, phone: c.phone || '' };
    },
    async saveMyDetails(d) {
      const id = await uid();
      check(await sb.from('profiles').update({ full_name: d.full_name }).eq('id', id));
      check(
        await sb
          .from('contact_details')
          .update({ phone: d.phone || null })
          .eq('profile_id', id),
      );
    },
    async setAdmin(id, value) {
      check(await sb.rpc('set_admin', { p_profile: id, p_admin: value }));
    },
    async setEditor(id, value) {
      check(await sb.rpc('set_editor', { p_profile: id, p_editor: value }));
    },
    async accessRequests() {
      return check(await sb.from('access_requests').select('id, full_name, email, message, created_at').order('created_at'));
    },
    /** How many people are asking to join the members area, or have sent an idea nobody has answered */
    async waiting() {
      const counts = await Promise.all([
        sb.from('access_requests').select('id', { count: 'exact', head: true }),
        sb.from('suggestions').select('id', { count: 'exact', head: true }).eq('status', 'new'),
      ]);
      counts.forEach(check);
      return counts[0].count + counts[1].count;
    },
    async declineRequest(id) {
      check(await sb.from('access_requests').delete().eq('id', id));
    },
    async invite(d) {
      return invoke('invite-member', d);
    },
    async removeMember(id) {
      return invoke('remove-member', { profile_id: id });
    },
    async activity() {
      return check(await sb.from('activity_log').select('at, actor, table_name, action, row_id').order('at', { ascending: false }).limit(40));
    },
    async myData() {
      return check(await sb.rpc('my_data'));
    },
    async deleteMe() {
      await invoke('delete-me', {});
      // the account is gone, so just forget the sign-in in this browser
      await sb.auth.signOut({ scope: 'local' });
    },

    // Groups, asking to join one, and ideas for new ones ------------------------
    async joinRequests() {
      return check(await sb.from('group_requests').select('rota_id, profile_id, created_at').order('created_at'));
    },
    async askToJoin(rotaId) {
      check(await sb.rpc('ask_to_join', { p_rota: rotaId }));
    },
    async takeBackRequest(rotaId) {
      check(
        await sb
          .from('group_requests')
          .delete()
          .eq('rota_id', rotaId)
          .eq('profile_id', await uid()),
      );
    },
    async answerJoin(rotaId, profileId, yes) {
      check(await sb.rpc('answer_join', { p_rota: rotaId, p_profile: profileId, p_yes: yes }));
    },
    async suggestions() {
      return check(await sb.from('suggestions').select('id, profile_id, kind, name, about, can_help, status, created_at').order('created_at', { ascending: false }));
    },
    async suggest(d) {
      check(await sb.rpc('suggest_group', { p_kind: d.kind, p_name: d.name, p_about: d.about, p_can_help: d.can_help }));
    },
    /** Yes to a rota or a club makes it, and answers with its page */
    async answerSuggestion(id, yes) {
      return check(await sb.rpc('answer_suggestion', { p_id: id, p_yes: yes }));
    },

    // The newsletter ------------------------------------------------------------
    async getsNewsletter() {
      return check(await sb.from('newsletter_signups').select('profile_id').eq('profile_id', await uid())).length > 0;
    },
    async setNewsletter(on) {
      check(await sb.rpc('set_newsletter', { p_on: on }));
    },
    async stopNewsletter(token) {
      check(await sb.rpc('stop_newsletter', { p_token: token }));
    },
    async newsletters() {
      return check(await sb.from('newsletters').select('id, title, body, sent_at, updated_at').order('sent_at', { ascending: false, nullsFirst: true }));
    },
    async saveNewsletter(d) {
      const row = { title: d.title, body: d.body };
      check(d.id ? await sb.from('newsletters').update(row).eq('id', d.id) : await sb.from('newsletters').insert(row));
    },
    async deleteNewsletter(id) {
      check(await sb.from('newsletters').delete().eq('id', id));
    },
    /** When the newest one went out */
    async newestNewsletter() {
      return check(await sb.from('newsletters').select('sent_at').not('sent_at', 'is', null).order('sent_at', { ascending: false }).limit(1))[0]?.sent_at;
    },
    async sendNewsletter(id) {
      return invoke('send-newsletter', { id });
    },

    // Rotas -------------------------------------------------------------------
    async rotas() {
      return check(await sb.from('rotas').select('id, slug, name, description, kind').order('sort').order('name'));
    },
    async addRota(name, description) {
      const existing = check(await sb.from('rotas').select('slug'));
      const base = slugify(name);
      let slug = base;
      let n = 2;
      const taken = existing.map((r) => r.slug);
      while (taken.includes(slug)) slug = `${base}-${n++}`;
      const r = check(
        await sb
          .from('rotas')
          .insert({ slug, name, description: description || '', sort: existing.length + 1 })
          .select('id, slug')
          .single(),
      );
      check(await sb.from('rota_positions').insert({ rota_id: r.id, name: 'On duty', needed: 1, sort: 1 }));
      return r;
    },
    async saveRota(id, d) {
      check(await sb.from('rotas').update({ name: d.name, description: d.description }).eq('id', id));
    },
    async rota(slug) {
      const rota = check(await sb.from('rotas').select('id, slug, name, description, kind').eq('slug', slug).maybeSingle());
      if (!rota) return null;
      const since = startOfToday();
      const res = await Promise.all([
        sb.from('rota_positions').select('id, name, needed, sort').eq('rota_id', rota.id).order('sort'),
        sb.from('rota_members').select('profile_id, is_lead').eq('rota_id', rota.id),
        sb.from('services').select('id, starts_at, title, notes').gte('starts_at', since).order('starts_at').limit(40),
        sb.from('away_dates').select('profile_id, starts_on, ends_on').gte('ends_on', todayISO()),
      ]);
      const positions = check(res[0]),
        team = check(res[1]),
        services = check(res[2]),
        away = check(res[3]);
      let assignments = [],
        swaps = [];
      if (positions.length && services.length) {
        assignments = check(
          await sb
            .from('assignments')
            .select('id, service_id, position_id, profile_id')
            .in(
              'position_id',
              positions.map((p) => p.id),
            )
            .in(
              'service_id',
              services.map((s) => s.id),
            ),
        );
      }
      if (assignments.length) {
        swaps = check(
          await sb
            .from('swap_requests')
            .select('id, assignment_id, requested_by, note')
            .eq('status', 'open')
            .in(
              'assignment_id',
              assignments.map((a) => a.id),
            ),
        );
      }
      return { rota, positions, team, services, assignments, swaps, away };
    },
    async setTeamMember(rotaId, profileId, member, lead) {
      check(await sb.rpc('set_rota_member', { p_rota: rotaId, p_profile: profileId, p_member: member, p_lead: Boolean(lead) }));
    },
    async addPosition(rotaId, name, needed, sort) {
      check(await sb.from('rota_positions').insert({ rota_id: rotaId, name, needed: needed || 1, sort: sort || 0 }));
    },
    async savePosition(id, d) {
      check(await sb.from('rota_positions').update({ name: d.name, needed: d.needed }).eq('id', id));
    },
    async deletePosition(id) {
      check(await sb.from('rota_positions').delete().eq('id', id));
    },
    async addSundays(from, weeks, time, title, skipThird) {
      return check(await sb.rpc('add_sundays', { p_from: from, p_weeks: weeks, p_time: time, p_title: title, p_skip_third: skipThird }));
    },
    async addService(date, time, title) {
      check(await sb.from('services').insert({ starts_at: `${date} ${time}:00 Europe/London`, title }));
    },
    async saveService(id, d) {
      check(await sb.from('services').update({ title: d.title, notes: d.notes }).eq('id', id));
    },
    async deleteService(id) {
      check(await sb.from('services').delete().eq('id', id));
    },
    async assign(serviceId, positionId, profileId) {
      check(await sb.from('assignments').insert({ service_id: serviceId, position_id: positionId, profile_id: profileId }));
    },
    async unassign(id) {
      check(await sb.from('assignments').delete().eq('id', id));
    },

    // Your dates and swaps ------------------------------------------------------
    async myDates() {
      const id = await uid();
      const rows = check(
        await sb
          .from('assignments')
          .select('id, service_id, services!inner(starts_at, title), rota_positions!inner(name, rotas!inner(name, slug))')
          .eq('profile_id', id)
          .gte('services.starts_at', new Date().toISOString()),
      );
      const open = check(await sb.from('swap_requests').select('id, assignment_id').eq('requested_by', id).eq('status', 'open'));
      return rows
        .map((r) => {
          const swap = open.filter((s) => s.assignment_id === r.id)[0];
          return {
            id: r.id,
            starts_at: r.services.starts_at,
            service: r.services.title,
            job: r.rota_positions.name,
            rota: r.rota_positions.rotas.name,
            slug: r.rota_positions.rotas.slug,
            swap_id: swap ? swap.id : null,
          };
        })
        .sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1));
    },
    async openSwaps() {
      const id = await uid();
      const mine = check(await sb.from('rota_members').select('rota_id').eq('profile_id', id)).map((m) => m.rota_id);
      const rows = check(
        await sb
          .from('swap_requests')
          .select('id, note, requested_by, assignments!inner(services!inner(starts_at, title), rota_positions!inner(name, rota_id, rotas!inner(name, slug)))')
          .eq('status', 'open')
          .neq('requested_by', id),
      );
      const now = new Date().toISOString();
      return rows
        .filter((r) => r.assignments.services.starts_at > now && mine.includes(r.assignments.rota_positions.rota_id))
        .map((r) => ({
          id: r.id,
          note: r.note,
          requested_by: r.requested_by,
          starts_at: r.assignments.services.starts_at,
          service: r.assignments.services.title,
          job: r.assignments.rota_positions.name,
          rota: r.assignments.rota_positions.rotas.name,
          slug: r.assignments.rota_positions.rotas.slug,
        }))
        .sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1));
    },
    async requestSwap(assignmentId, note) {
      return check(await sb.rpc('request_swap', { p_assignment: assignmentId, p_note: note || '' }));
    },
    async cancelSwap(id) {
      check(await sb.rpc('cancel_swap', { p_swap: id }));
    },
    async takeSwap(id) {
      check(await sb.rpc('take_swap', { p_swap: id }));
    },

    // Away dates ----------------------------------------------------------------
    async myAway() {
      const id = await uid();
      return check(await sb.from('away_dates').select('id, starts_on, ends_on').eq('profile_id', id).gte('ends_on', todayISO()).order('starts_on'));
    },
    async addAway(from, to) {
      check(await sb.from('away_dates').insert({ starts_on: from, ends_on: to }));
    },
    async removeAway(id) {
      check(await sb.from('away_dates').delete().eq('id', id));
    },

    // Page content ----------------------------------------------------------------
    async events() {
      return check(await sb.from('events').select('id, starts_on, start_time, title, summary, published').order('starts_on'));
    },
    async saveEvent(d) {
      const row = { starts_on: d.starts_on, start_time: d.start_time || null, title: d.title, summary: d.summary, published: d.published };
      if (d.id) check(await sb.from('events').update(row).eq('id', d.id));
      else check(await sb.from('events').insert(row));
    },
    async deleteEvent(id) {
      check(await sb.from('events').delete().eq('id', id));
    },
    async notices() {
      return check(await sb.from('notices').select('id, title, body, show_from, show_until, published, keep').order('show_from', { ascending: false }));
    },
    /** What visitors to the website can see now */
    publicNotices: readNotices,
    async saveNotice(d) {
      const row = { title: d.title, body: d.body, show_from: d.show_from, show_until: d.show_until || null, published: d.published, keep: !!d.keep };
      if (d.id) check(await sb.from('notices').update(row).eq('id', d.id));
      else check(await sb.from('notices').insert(row));
    },
    async deleteNotice(id) {
      check(await sb.from('notices').delete().eq('id', id));
    },
    // Notice board pictures: the file sits in the notice-board bucket, the crop in board_pictures
    async pictures() {
      const rows = check(
        await sb
          .from('board_pictures')
          .select('id, path, alt, caption, shape, zoom, focus_x, focus_y, show_from, show_until, published')
          .order('show_from', { ascending: false }),
      );
      return rows.map((p) => {
        p.src = sb.storage.from('notice-board').getPublicUrl(p.path).data.publicUrl;
        return p;
      });
    },
    async savePicture(d, file) {
      const bucket = sb.storage.from('notice-board');
      const row = {
        alt: d.alt,
        caption: d.caption,
        shape: d.shape,
        zoom: d.zoom,
        focus_x: d.focus_x,
        focus_y: d.focus_y,
        show_from: d.show_from,
        show_until: d.show_until || null,
        published: d.published,
      };
      if (file) {
        row.path = `${crypto.randomUUID()}.jpg`;
        const up = await bucket.upload(row.path, file, { contentType: 'image/jpeg', upsert: false });
        if (up.error) throw friendly(up.error);
      }
      const res = d.id ? await sb.from('board_pictures').update(row).eq('id', d.id) : await sb.from('board_pictures').insert(row);
      if (res.error && file) await bucket.remove([row.path]);
      check(res);
      if (file && d.path) await bucket.remove([d.path]);
    },
    async deletePicture(p) {
      check(await sb.from('board_pictures').delete().eq('id', p.id));
      await sb.storage.from('notice-board').remove([p.path]);
    },
    async siteText() {
      return check(await sb.from('site_text').select('key, label, help, value').order('sort'));
    },
    async saveSiteText(key, value) {
      check(await sb.from('site_text').update({ value }).eq('key', key));
    },
  };
}
