// Stands in for src/scripts/members/live.js in the tests: the same functions, with made-up people kept in the browser.
// Never part of the site. The tests choose who to be with localStorage 'fake-role': member, lead, editor, admin or new (an account nobody has let in yet).
import { slugify, startOfToday, todayISO } from '../src/scripts/members/shared.js';

export function liveApi() {
  const KEY = 'fake-members';
  let memory = null;
  const listeners = [];
  let n = 0;
  function id() {
    n += 1;
    return `d${Date.now().toString(36)}${n}`;
  }

  function sundays(count) {
    const out = [],
      d = new Date();
    d.setHours(10, 30, 0, 0);
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    if (d < new Date()) d.setDate(d.getDate() + 7);
    while (out.length < count) {
      if (!(d.getDate() >= 15 && d.getDate() <= 21)) out.push(new Date(d));
      d.setDate(d.getDate() + 7);
    }
    return out;
  }
  function addDays(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function fresh() {
    const names = ['Alex Morgan', 'Ruth Ashby', 'Daniel Okafor', 'Margaret Hill', 'Sam Patel', 'Joy Bennett', 'Peter Lowe', 'Helen Ward'];
    const people = names.map((name, i) => ({
      id: `p${i + 1}`,
      full_name: name,
      is_admin: i === 0,
      is_editor: i === 4,
      approved: true,
      email: `${name.toLowerCase().replace(' ', '.')}@example.org`,
      phone: i === 2 ? '07700 900123' : '',
    }));
    people.push({ id: 'p9', full_name: 'Priya Shah', is_admin: false, is_editor: false, approved: false, email: 'priya.shah@example.org', phone: '' });
    const services = sundays(8).map((d, i) => ({
      id: `s${i + 1}`,
      starts_at: d.toISOString(),
      title: 'Holy Communion',
      notes: '',
    }));
    const team = people.slice(1, 8).map((p, i) => ({
      rota_id: 'r1',
      profile_id: p.id,
      is_lead: i === 0,
    }));
    const assignments = services.map((s, i) => ({
      id: `a${i + 1}`,
      service_id: s.id,
      position_id: 'pos1',
      profile_id: team[i % team.length].profile_id,
    }));
    return {
      role: localStorage.getItem('fake-role') || 'member',
      signedIn: false,
      aal2: false,
      mfaEnrolled: { p1: true },
      people,
      rotas: [
        { id: 'r1', slug: 'av', name: 'AV team', description: 'Running the words on the screens (PowerPoint) for the 10:30 service.', sort: 1, kind: 'rota' },
        { id: 'r2', slug: 'coffee', name: 'Coffee mornings', description: 'Making tea and setting out.', sort: 2, kind: 'rota' },
        { id: 'r3', slug: 'walking', name: 'Walking group', description: 'A gentle walk once a month.', sort: 3, kind: 'club' },
      ],
      asked: [{ rota_id: 'r1', profile_id: 'p1', created_at: new Date().toISOString() }],
      ideas: [{ id: 'i1', profile_id: 'p3', kind: 'club', name: 'Bell ringing taster day', about: 'One Saturday morning to have a go.', can_help: true, status: 'new', created_at: new Date().toISOString() }],
      news: ['p2'],
      letters: [{ id: 'l1', title: 'January newsletter', body: 'A happy new year from everyone at St Michael\'s.\n\nCoffee mornings start again soon.', sent_at: new Date().toISOString(), updated_at: new Date().toISOString() }],
      positions: [{ id: 'pos1', rota_id: 'r1', name: 'Screens', needed: 1, sort: 1 }],
      team,
      services,
      assignments,
      swaps: [{ id: 'w1', assignment_id: 'a4', requested_by: assignments[3].profile_id, note: 'Visiting family that weekend', status: 'open' }],
      away: [{ id: 'aw1', profile_id: 'p4', starts_on: addDays(20), ends_on: addDays(34) }],
      requests: [
        {
          id: 'q1',
          full_name: 'Chris Adeyemi',
          email: 'chris.adeyemi@example.org',
          message: 'I help with coffee after the service and would like to see the rota.',
          created_at: new Date().toISOString(),
        },
      ],
      events: [
        {
          id: 'e1',
          starts_on: '2026-11-08',
          start_time: null,
          title: 'Remembrance Sunday',
          summary: "We remember those who have died in war, with two minutes' silence.",
          published: true,
        },
        {
          id: 'e2',
          starts_on: '2026-11-29',
          start_time: null,
          title: 'Advent Sunday',
          summary: 'The start of the church year, and the four weeks of getting ready for Christmas.',
          published: true,
        },
        {
          id: 'e3',
          starts_on: '2026-12-24',
          start_time: null,
          title: 'Christmas Eve',
          summary: 'Services on Christmas Eve. Times go up nearer the day.',
          published: true,
        },
        {
          id: 'e4',
          starts_on: '2026-12-25',
          start_time: null,
          title: 'Christmas Day',
          summary: "Celebrate Christmas morning at St Michael's. Times go up nearer the day.",
          published: true,
        },
      ],
      notices: [
        {
          id: 'n1',
          title: 'Car park resurfacing',
          body: "The church car park is closed on Saturday while it is resurfaced. Please park on St Michael's Square.",
          show_from: todayISO(),
          show_until: addDays(6),
          published: true,
        },
      ],
      siteText: [
        {
          key: 'messy_church_when',
          label: 'Messy Church: when it meets',
          help: 'For example "Second Saturday of the month, 3:30 to 5:30". Leave empty to point people to Facebook.',
          value: '',
        },
        {
          key: 'coffee_morning_when',
          label: 'Coffee mornings: when they are',
          help: 'For example "Every Wednesday, 10 to 12". Leave empty to point people to Facebook.',
          value: '',
        },
        {
          key: 'third_sunday',
          label: 'Third Sunday of the month',
          help: 'What happens on the third Sunday. Leave empty to point people to Facebook.',
          value: '',
        },
      ],
      activity: [],
    };
  }

  function load() {
    if (memory) return memory;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) memory = JSON.parse(raw);
    } catch (e) {
      /* private window: keep it in memory */
    }
    if (!memory) memory = fresh();
    return memory;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(memory));
    } catch (e) {
      /* memory only */
    }
  }
  function db() {
    return load();
  }
  function wait() {
    return new Promise((r) => {
      setTimeout(r, 120);
    });
  }
  function deny() {
    throw new Error("You don't have permission to do that.");
  }
  function meId() {
    return { member: 'p3', lead: 'p2', editor: 'p5', admin: 'p1', new: 'p9' }[db().role] || 'p3';
  }
  function me() {
    const m = meId();
    return db().people.filter((p) => p.id === m)[0];
  }
  function isAdmin() {
    return Boolean(me() && me().is_admin && db().aal2);
  }
  function isEditor() {
    return Boolean(me() && (me().is_admin || me().is_editor) && db().aal2);
  }
  function leads(rotaId) {
    return isAdmin() || db().team.some((t) => t.rota_id === rotaId && t.profile_id === meId() && t.is_lead);
  }
  function leadsAny() {
    return isAdmin() || db().team.some((t) => t.profile_id === meId() && t.is_lead);
  }
  function inRota(rotaId) {
    return db().team.some((t) => t.rota_id === rotaId && t.profile_id === meId());
  }
  function rotaOfPosition(pid) {
    const p = db().positions.filter((x) => x.id === pid)[0];
    return p && p.rota_id;
  }
  function log(table, action, row) {
    db().activity.unshift({ at: new Date().toISOString(), actor: meId(), table_name: table, action, row_id: row });
  }
  function changed() {
    save();
    listeners.forEach((cb) => {
      cb('CHANGED');
    });
  }
  function signedIn() {
    if (!db().signedIn) throw new Error('Please sign in.');
  }
  function copy(x) {
    return JSON.parse(JSON.stringify(x));
  }

  return {
    async session() {
      return db().signedIn ? { id: meId(), email: me().email } : null;
    },
    onAuthChange(cb) {
      listeners.push(cb);
    },
    async sendLink() {
      await wait();
    },
    async verifyCode() {
      await wait();
      db().signedIn = true;
      db().aal2 = false;
      save();
    },
    google: true,
    async signInWithGoogle() {
      await wait();
      db().signedIn = true;
      db().aal2 = false;
      save();
      listeners.forEach((cb) => cb('SIGNED_IN'));
    },
    async signOut() {
      db().signedIn = false;
      db().aal2 = false;
      save();
    },
    async access() {
      const s = db();
      if (!s.signedIn) return { signed_in: false, approved: false, admin_account: false, admin: false, editor_account: false, editor: false, aal: '', full_name: '', leads: [], rotas: [] };
      const m = me();
      return {
        signed_in: true,
        approved: m.approved,
        admin_account: m.is_admin,
        admin: isAdmin(),
        editor_account: m.is_admin || m.is_editor,
        editor: isEditor(),
        aal: s.aal2 ? 'aal2' : 'aal1',
        full_name: m.full_name,
        leads: s.team.filter((t) => t.profile_id === m.id && t.is_lead).map((t) => t.rota_id),
        rotas: s.team.filter((t) => t.profile_id === m.id).map((t) => t.rota_id),
      };
    },
    async mfaFactors() {
      return db().mfaEnrolled[meId()] ? [{ id: `f-${meId()}`, status: 'verified' }] : [];
    },
    async mfaEnroll() {
      await wait();
      return { factorId: `f-${meId()}`, qr: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>', secret: 'FAKEFAKEFAKEFAKE' };
    },
    async mfaVerify(_factorId, code) {
      await wait();
      if (!/^\d{6}$/.test(code)) throw new Error('Type the 6 numbers from the app.');
      db().mfaEnrolled[meId()] = true;
      db().aal2 = true;
      changed();
    },

    open: localStorage.getItem('fake-open') === 'yes',
    async makeAccount(name, email, newsletter) {
      await wait();
      const s = db();
      const person = s.people.find((p) => p.id === 'p9');
      Object.assign(person, { full_name: name, email });
      s.role = 'new';
      if (newsletter) s.news.push('p9');
      save();
    },

    async joinRequests() {
      return copy(db().asked.filter((q) => q.profile_id === meId() || (me().approved && leads(q.rota_id))));
    },
    async askToJoin(rotaId) {
      await wait();
      db().asked.push({ rota_id: rotaId, profile_id: meId(), created_at: new Date().toISOString() });
      changed();
    },
    async takeBackRequest(rotaId) {
      db().asked = db().asked.filter((q) => q.rota_id !== rotaId || q.profile_id !== meId());
      changed();
    },
    async answerJoin(rotaId, pid, yes) {
      await wait();
      if (!leads(rotaId)) deny();
      const s = db();
      const person = s.people.find((p) => p.id === pid);
      if (yes && !person.approved && !isAdmin()) throw new Error('They are new here, so an admin has to let them in');
      s.asked = s.asked.filter((q) => q.rota_id !== rotaId || q.profile_id !== pid);
      if (yes) {
        person.approved = true;
        s.team.push({ rota_id: rotaId, profile_id: pid, is_lead: false });
      }
      changed();
    },
    async suggestions() {
      return copy(db().ideas.filter((i) => i.profile_id === meId() || isAdmin()));
    },
    async suggest(d) {
      await wait();
      db().ideas.unshift({ id: id(), profile_id: meId(), status: 'new', created_at: new Date().toISOString(), ...d });
      changed();
    },
    async answerSuggestion(iid, yes) {
      if (!isAdmin()) deny();
      const s = db();
      const idea = s.ideas.find((i) => i.id === iid);
      idea.status = yes ? 'yes' : 'no';
      let slug = null;
      if (yes && idea.kind !== 'other') {
        const group = { id: id(), slug: slugify(idea.name), name: idea.name, description: idea.about, kind: idea.kind, sort: s.rotas.length + 1 };
        s.rotas.push(group);
        if (idea.can_help) s.team.push({ rota_id: group.id, profile_id: idea.profile_id, is_lead: true });
        slug = group.slug;
      }
      changed();
      return slug;
    },

    async getsNewsletter() {
      return db().news.includes(meId());
    },
    async setNewsletter(on) {
      const s = db();
      s.news = s.news.filter((p) => p !== meId());
      if (on) s.news.push(meId());
      changed();
    },
    async stopNewsletter() {
      await wait();
    },
    async newsletters() {
      return copy(db().letters.filter((l) => l.sent_at || isEditor()));
    },
    async saveNewsletter(d) {
      if (!isEditor()) deny();
      const s = db();
      if (d.id) s.letters = s.letters.map((l) => (l.id === d.id ? { ...l, ...d } : l));
      else s.letters.unshift({ ...d, id: id(), sent_at: null, updated_at: new Date().toISOString() });
      changed();
    },
    async deleteNewsletter(lid) {
      if (!isEditor()) deny();
      db().letters = db().letters.filter((l) => l.id !== lid);
      changed();
    },
    async newestNewsletter() {
      return db().letters.filter((l) => l.sent_at).map((l) => l.sent_at).sort().at(-1);
    },
    async sendNewsletter(lid) {
      await wait();
      if (!isEditor()) deny();
      db().letters.find((l) => l.id === lid).sent_at = new Date().toISOString();
      changed();
      return { ok: true, sent: db().news.length, missed: 0 };
    },

    async requestAccess(name, email, message) {
      await wait();
      if (!name.trim()) throw new Error('Please give your name');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Please give a valid email address');
      db().requests.push({ id: id(), full_name: name, email: email.toLowerCase(), message: message || '', created_at: new Date().toISOString() });
      save();
    },

    async people() {
      signedIn();
      return copy(
        db().people.filter((p) => p.id === meId() || isAdmin() || (p.approved && me().approved && (leadsAny() || db().team.some((t) => t.profile_id === p.id && inRota(t.rota_id)))) || db().asked.some((q) => q.profile_id === p.id && me().approved && leads(q.rota_id))).map((p) => ({
          id: p.id,
          full_name: p.full_name,
          is_admin: p.is_admin,
          is_editor: Boolean(p.is_editor),
          approved: p.approved,
        })),
      );
    },
    async contacts() {
      signedIn();
      const s = db();
      return s.people
        .filter((p) => {
          if (p.id === meId() || isAdmin()) return true;
          return s.team.some((mine) => mine.profile_id === meId() && mine.is_lead && s.team.some((t) => t.rota_id === mine.rota_id && t.profile_id === p.id));
        })
        .map((p) => ({
          profile_id: p.id,
          email: p.email,
          phone: p.phone,
        }));
    },
    async myDetails() {
      const m = me();
      return { id: m.id, full_name: m.full_name, email: m.email, phone: m.phone };
    },
    async saveMyDetails(d) {
      await wait();
      const m = me();
      m.full_name = d.full_name;
      m.phone = d.phone;
      changed();
    },
    async setAdmin(pid, value) {
      if (!isAdmin()) deny();
      const s = db();
      if (!value && s.people.filter((p) => p.is_admin && p.id !== pid).length === 0) throw new Error('There must always be at least one admin');
      s.people.forEach((p) => {
        if (p.id === pid) p.is_admin = value;
      });
      log('profiles', value ? 'made admin' : 'admin removed', pid);
      changed();
    },
    async setEditor(pid, value) {
      if (!isAdmin()) deny();
      db().people.forEach((p) => {
        if (p.id === pid) p.is_editor = value;
      });
      log('profiles', value ? 'made editor' : 'editor removed', pid);
      changed();
    },
    async accessRequests() {
      if (!isAdmin()) return [];
      return copy(db().requests);
    },
    async waiting() {
      return db().requests.length + db().ideas.filter((i) => i.status === 'new').length;
    },
    async declineRequest(rid) {
      if (!isAdmin()) deny();
      db().requests = db().requests.filter((r) => r.id !== rid);
      changed();
    },
    async invite(d) {
      await wait();
      if (!isAdmin()) throw new Error('Only an admin who has signed in with their two-step code can do this');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '')) throw new Error('Please give a valid email address');
      if (!(d.full_name || '').trim()) throw new Error('Please give their name');
      const s = db();
      const known = s.people.filter((p) => p.email === d.email.toLowerCase())[0];
      const pid = known ? known.id : id();
      if (!known) s.people.push({ id: pid, full_name: d.full_name, is_admin: false, approved: true, email: d.email.toLowerCase(), phone: '' });
      (d.rota_ids || []).forEach((r) => {
        if (!s.team.some((t) => t.rota_id === r && t.profile_id === pid)) s.team.push({ rota_id: r, profile_id: pid, is_lead: false });
      });
      s.requests = s.requests.filter((r) => r.id !== d.request_id && r.email !== d.email.toLowerCase());
      log('profiles', known ? 'approved' : 'invited', pid);
      changed();
      return { ok: true, user_id: pid, already_had_account: Boolean(known) };
    },
    async removeMember(pid) {
      await wait();
      if (!isAdmin()) deny();
      if (pid === meId()) throw new Error('To remove your own account, use Delete my account on My details');
      const s = db();
      const target = s.people.filter((p) => p.id === pid)[0];
      if (target && target.is_admin && s.people.filter((p) => p.is_admin && p.id !== pid).length === 0)
        throw new Error('There must always be at least one admin');
      s.people = s.people.filter((p) => p.id !== pid);
      s.team = s.team.filter((t) => t.profile_id !== pid);
      const gone = s.assignments.filter((a) => a.profile_id === pid).map((a) => a.id);
      s.assignments = s.assignments.filter((a) => a.profile_id !== pid);
      s.swaps = s.swaps.filter((w) => !gone.includes(w.assignment_id));
      s.away = s.away.filter((a) => a.profile_id !== pid);
      log('profiles', 'removed', pid);
      changed();
    },
    async activity() {
      if (!isAdmin()) return [];
      return copy(db().activity.slice(0, 40));
    },
    async myData() {
      const s = db(),
        m = me();
      return {
        exported_at: new Date().toISOString(),
        profile: { full_name: m.full_name, is_admin: m.is_admin },
        contact_details: { email: m.email, phone: m.phone },
        teams: s.team
          .filter((t) => t.profile_id === m.id)
          .map((t) => ({
            rota: 'AV team',
            lead: t.is_lead,
          })),
        dates: s.assignments
          .filter((a) => a.profile_id === m.id)
          .map((a) => {
            const sv = s.services.filter((x) => x.id === a.service_id)[0];
            return { service: sv.title, starts_at: sv.starts_at };
          }),
        away_dates: s.away
          .filter((a) => a.profile_id === m.id)
          .map((a) => ({
            from: a.starts_on,
            to: a.ends_on,
          })),
        note: 'Made-up names only',
      };
    },
    async deleteMe() {
      throw new Error("The tests can't delete the made-up people.");
    },

    async rotas() {
      signedIn();
      return copy(db().rotas).sort((a, b) => a.sort - b.sort);
    },
    async addRota(name, description) {
      if (!isAdmin()) deny();
      const s = db();
      const base = slugify(name);
      let slug = base;
      let k = 2;
      while (s.rotas.some((r) => r.slug === slug)) slug = `${base}-${k++}`;
      const r = { id: id(), slug, name, description: description || '', kind: 'rota', sort: s.rotas.length + 1 };
      s.rotas.push(r);
      s.positions.push({ id: id(), rota_id: r.id, name: 'On duty', needed: 1, sort: 1 });
      changed();
      return r;
    },
    async saveRota(rid, d) {
      if (!leads(rid)) deny();
      db().rotas.forEach((r) => {
        if (r.id === rid) {
          r.name = d.name;
          r.description = d.description;
        }
      });
      changed();
    },
    async rota(slug) {
      signedIn();
      const s = db();
      const rota = s.rotas.filter((r) => r.slug === slug)[0];
      if (!rota) return null;
      if (!inRota(rota.id) && !isAdmin()) return copy({ rota, positions: [], team: [], services: [], assignments: [], swaps: [], away: [] });
      const since = startOfToday();
      const positions = s.positions.filter((p) => p.rota_id === rota.id).sort((a, b) => a.sort - b.sort);
      const services = s.services.filter((x) => x.starts_at >= since).sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1));
      const posIds = positions.map((p) => p.id);
      const assignments = s.assignments.filter((a) => posIds.includes(a.position_id));
      const asgIds = assignments.map((a) => a.id);
      const canSeeAway = (pid) =>
        pid === meId() ||
        isAdmin() ||
        s.team.some((mine) => mine.profile_id === meId() && mine.is_lead && s.team.some((t) => t.rota_id === mine.rota_id && t.profile_id === pid));
      return copy({
        rota,
        positions,
        team: s.team
          .filter((t) => t.rota_id === rota.id)
          .map((t) => ({
            profile_id: t.profile_id,
            is_lead: t.is_lead,
          })),
        services,
        assignments,
        swaps: s.swaps.filter((w) => w.status === 'open' && asgIds.includes(w.assignment_id)),
        away: s.away.filter((a) => a.ends_on >= todayISO() && canSeeAway(a.profile_id)),
      });
    },
    async setTeamMember(rotaId, pid, member, lead) {
      await wait();
      if (!leads(rotaId)) throw new Error('Only the rota lead or an admin can change this team');
      const s = db();
      const cur = s.team.filter((t) => t.rota_id === rotaId && t.profile_id === pid)[0];
      if (!member) {
        if (cur && cur.is_lead && !isAdmin()) throw new Error('Only an admin can take a lead off the team');
        s.team = s.team.filter((t) => t !== cur);
        const now = new Date().toISOString();
        const futurePos = s.positions.filter((p) => p.rota_id === rotaId).map((p) => p.id);
        s.assignments = s.assignments.filter((a) => {
          const sv = s.services.filter((x) => x.id === a.service_id)[0];
          return !(a.profile_id === pid && futurePos.includes(a.position_id) && sv && sv.starts_at > now);
        });
      } else {
        if (Boolean(cur && cur.is_lead) !== Boolean(lead) && !isAdmin()) throw new Error('Only an admin can choose who leads a rota');
        if (cur) cur.is_lead = Boolean(lead);
        else s.team.push({ rota_id: rotaId, profile_id: pid, is_lead: Boolean(lead) });
      }
      log('rota_members', member ? 'update' : 'delete', `${rotaId}:${pid}`);
      changed();
    },
    async addPosition(rotaId, name, needed, sort) {
      if (!leads(rotaId)) deny();
      db().positions.push({ id: id(), rota_id: rotaId, name, needed: needed || 1, sort: sort || 0 });
      changed();
    },
    async savePosition(pid, d) {
      const p = db().positions.filter((x) => x.id === pid)[0];
      if (!p || !leads(p.rota_id)) deny();
      p.name = d.name;
      p.needed = d.needed;
      changed();
    },
    async deletePosition(pid) {
      const s = db(),
        p = s.positions.filter((x) => x.id === pid)[0];
      if (!p || !leads(p.rota_id)) deny();
      s.positions = s.positions.filter((x) => x.id !== pid);
      s.assignments = s.assignments.filter((a) => a.position_id !== pid);
      changed();
    },
    async addSundays(from, weeks, time, title, skipThird) {
      await wait();
      if (!leadsAny()) throw new Error('Only rota leads and admins can add dates');
      const s = db();
      let added = 0;
      let count = 0;
      const parts = from.split('-'),
        tp = time.split(':');
      const d = new Date(+parts[0], +parts[1] - 1, +parts[2], +tp[0], +tp[1]);
      d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
      while (count < weeks) {
        if (!(skipThird && d.getDate() >= 15 && d.getDate() <= 21)) {
          const iso = d.toISOString();
          if (!s.services.some((x) => x.starts_at === iso)) {
            s.services.push({ id: id(), starts_at: iso, title, notes: '' });
            added++;
          }
          count++;
        }
        d.setDate(d.getDate() + 7);
      }
      changed();
      return added;
    },
    async addService(date, time, title) {
      if (!leadsAny()) deny();
      const p = date.split('-'),
        t = time.split(':');
      db().services.push({ id: id(), starts_at: new Date(+p[0], +p[1] - 1, +p[2], +t[0], +t[1]).toISOString(), title, notes: '' });
      changed();
    },
    async saveService(sid, d) {
      if (!leadsAny()) deny();
      db().services.forEach((x) => {
        if (x.id === sid) {
          x.title = d.title;
          x.notes = d.notes;
        }
      });
      changed();
    },
    async deleteService(sid) {
      if (!isAdmin()) deny();
      const s = db();
      const gone = s.assignments.filter((a) => a.service_id === sid).map((a) => a.id);
      s.services = s.services.filter((x) => x.id !== sid);
      s.assignments = s.assignments.filter((a) => a.service_id !== sid);
      s.swaps = s.swaps.filter((w) => !gone.includes(w.assignment_id));
      changed();
    },
    async assign(sid, pid, person) {
      const s = db(),
        rotaId = rotaOfPosition(pid);
      if (!leads(rotaId)) deny();
      if (!s.team.some((t) => t.rota_id === rotaId && t.profile_id === person)) throw new Error("That person is not on this rota's team");
      if (s.assignments.some((a) => a.service_id === sid && a.position_id === pid && a.profile_id === person)) return;
      s.assignments.push({ id: id(), service_id: sid, position_id: pid, profile_id: person });
      log('assignments', 'insert', sid);
      changed();
    },
    async unassign(aid) {
      const s = db(),
        a = s.assignments.filter((x) => x.id === aid)[0];
      if (!a || !leads(rotaOfPosition(a.position_id))) deny();
      s.assignments = s.assignments.filter((x) => x.id !== aid);
      s.swaps = s.swaps.filter((w) => w.assignment_id !== aid);
      log('assignments', 'delete', aid);
      changed();
    },

    async myDates() {
      const s = db(),
        now = new Date().toISOString();
      return s.assignments
        .filter((a) => a.profile_id === meId())
        .map((a) => {
          const sv = s.services.filter((x) => x.id === a.service_id)[0];
          const pos = s.positions.filter((x) => x.id === a.position_id)[0];
          const rota = s.rotas.filter((x) => x.id === pos.rota_id)[0];
          const swap = s.swaps.filter((w) => w.assignment_id === a.id && w.status === 'open')[0];
          return { id: a.id, starts_at: sv.starts_at, service: sv.title, job: pos.name, rota: rota.name, slug: rota.slug, swap_id: swap ? swap.id : null };
        })
        .filter((x) => x.starts_at > now)
        .sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1));
    },
    async openSwaps() {
      const s = db(),
        now = new Date().toISOString();
      return s.swaps
        .filter((w) => w.status === 'open' && w.requested_by !== meId())
        .map((w) => {
          const a = s.assignments.filter((x) => x.id === w.assignment_id)[0];
          if (!a) return null;
          const sv = s.services.filter((x) => x.id === a.service_id)[0];
          const pos = s.positions.filter((x) => x.id === a.position_id)[0];
          const rota = s.rotas.filter((x) => x.id === pos.rota_id)[0];
          if (!inRota(rota.id)) return null;
          return {
            id: w.id,
            note: w.note,
            requested_by: w.requested_by,
            starts_at: sv.starts_at,
            service: sv.title,
            job: pos.name,
            rota: rota.name,
            slug: rota.slug,
          };
        })
        .filter((x) => x && x.starts_at > now);
    },
    async requestSwap(aid, note) {
      await wait();
      const s = db(),
        a = s.assignments.filter((x) => x.id === aid)[0];
      if (!a || a.profile_id !== meId()) throw new Error('You can only ask for a swap on your own future dates');
      if (s.swaps.some((w) => w.assignment_id === aid && w.status === 'open')) throw new Error('You have already asked for a swap on this date');
      const w = { id: id(), assignment_id: aid, requested_by: meId(), note: note || '', status: 'open' };
      s.swaps.push(w);
      changed();
      return w.id;
    },
    async cancelSwap(wid) {
      const s = db(),
        w = s.swaps.filter((x) => x.id === wid)[0];
      if (!w || w.status !== 'open') throw new Error('That swap request is not open, or it is not yours to cancel');
      const a = s.assignments.filter((x) => x.id === w.assignment_id)[0];
      if (w.requested_by !== meId() && !(a && leads(rotaOfPosition(a.position_id))))
        throw new Error('That swap request is not open, or it is not yours to cancel');
      w.status = 'cancelled';
      changed();
    },
    async takeSwap(wid) {
      await wait();
      const s = db(),
        w = s.swaps.filter((x) => x.id === wid)[0];
      if (!w || w.status !== 'open') throw new Error('Someone has already taken this date, or the request was cancelled');
      const a = s.assignments.filter((x) => x.id === w.assignment_id)[0];
      if (!inRota(rotaOfPosition(a.position_id))) throw new Error('Only people on this team can take the date');
      if (w.requested_by === meId()) throw new Error('You cannot take your own date');
      if (s.assignments.some((x) => x.service_id === a.service_id && x.position_id === a.position_id && x.profile_id === meId())) {
        throw new Error('You are already down for this job on that date');
      }
      a.profile_id = meId();
      w.status = 'taken';
      w.taken_by = meId();
      log('assignments', 'update', a.id);
      changed();
    },

    async myAway() {
      return copy(db().away.filter((a) => a.profile_id === meId() && a.ends_on >= todayISO())).sort((a, b) => (a.starts_on < b.starts_on ? -1 : 1));
    },
    async addAway(from, to) {
      if (!from || !to || to < from) throw new Error("Check the dates: the last day can't be before the first.");
      db().away.push({ id: id(), profile_id: meId(), starts_on: from, ends_on: to });
      changed();
    },
    async removeAway(aid) {
      db().away = db().away.filter((a) => a.id !== aid || a.profile_id !== meId());
      changed();
    },

    async events() {
      if (!isEditor()) deny();
      return copy(db().events).sort((a, b) => (a.starts_on < b.starts_on ? -1 : 1));
    },
    async saveEvent(d) {
      if (!isEditor()) deny();
      if (!d.title.trim() || !d.starts_on) throw new Error('Give the event a date and a title.');
      const s = db();
      if (d.id) s.events = s.events.map((e) => (e.id === d.id ? d : e));
      else {
        d.id = id();
        s.events.push(d);
      }
      log('events', d.id ? 'update' : 'insert', d.id);
      changed();
    },
    async deleteEvent(eid) {
      if (!isEditor()) deny();
      db().events = db().events.filter((e) => e.id !== eid);
      log('events', 'delete', eid);
      changed();
    },
    async notices() {
      if (!isEditor()) deny();
      return copy(db().notices);
    },
    async publicNotices() {
      return copy(db().notices.filter((n) => n.published && n.show_from <= todayISO() && (!n.show_until || n.show_until >= todayISO())));
    },
    async saveNotice(d) {
      if (!isEditor()) deny();
      if (!d.title.trim()) throw new Error('Give the notice a title.');
      const s = db();
      if (d.id) s.notices = s.notices.map((x) => (x.id === d.id ? d : x));
      else {
        d.id = id();
        s.notices.unshift(d);
      }
      log('notices', 'update', d.id);
      changed();
    },
    async deleteNotice(nid) {
      if (!isEditor()) deny();
      db().notices = db().notices.filter((x) => x.id !== nid);
      log('notices', 'delete', nid);
      changed();
    },
    // The stand-in keeps each picture in this browser as text, so it has to stay small
    async pictures() {
      if (!isEditor()) deny();
      return copy(db().pictures || []);
    },
    async savePicture(d, file) {
      if (!isEditor()) deny();
      const row = copy(d);
      if (file) {
        row.src = await new Promise((done, fail) => {
          const r = new FileReader();
          r.onload = () => {
            done(r.result);
          };
          r.onerror = () => {
            fail(new Error("That picture couldn't be read. Try another."));
          };
          r.readAsDataURL(file);
        });
        if (row.src.length > 1500000) throw new Error('That picture is too big. Try a smaller one.');
      }
      const s = db();
      s.pictures = s.pictures || [];
      if (row.id) s.pictures = s.pictures.map((x) => (x.id === row.id ? row : x));
      else {
        row.id = id();
        s.pictures.unshift(row);
      }
      log('board_pictures', d.id ? 'update' : 'insert', row.id);
      changed();
    },
    async deletePicture(p) {
      if (!isEditor()) deny();
      db().pictures = (db().pictures || []).filter((x) => x.id !== p.id);
      log('board_pictures', 'delete', p.id);
      changed();
    },
    async siteText() {
      return copy(db().siteText);
    },
    async saveSiteText(key, value) {
      if (!isEditor()) deny();
      db().siteText.forEach((t) => {
        if (t.key === key) t.value = value;
      });
      log('site_text', 'update', key);
      changed();
    },
  };
}
