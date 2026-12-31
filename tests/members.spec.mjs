// The members area. Its database file is swapped for made-up people (fake-members.js), so no real data is touched.
// The real file's sign-in is checked against a pretend Supabase.
import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const fake = read('fake-members.js').replace(/^import .*shared\.js';$/m, () => read('../src/scripts/members/shared.js'));
const built = new URL('../dist/_astro/', import.meta.url);
const databaseFile = readdirSync(built).find((name) => name.endsWith('.js') && readFileSync(new URL(name, built), 'utf8').includes('shouldCreateUser:'));

const usePeople = async (page, role = 'member') => {
  await page.route(`**/${databaseFile}`, (route) => route.fulfill({ contentType: 'text/javascript', body: fake }));
  await page.addInitScript((who) => localStorage.setItem('fake-role', who), role);
};
const signIn = async (page, role) => {
  await usePeople(page, role);
  await page.goto('/members/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/^(Good (morning|afternoon|evening)|Welcome), /);
};
const unlock = async (page) => {
  await page.getByLabel('Code from your authenticator app').fill('123456');
  await page.getByRole('button', { name: 'Unlock admin tools' }).click();
  await expect(page.getByText('Admin tools unlocked.')).toBeVisible();
};
const checkAccessible = async (page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
};
const checkFits = async (page) => {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, 'no sideways scroll').toBeLessThanOrEqual(0);
};

test('signs in with an emailed code and signs out', async ({ page }) => {
  await usePeople(page);
  await page.goto('/members/');
  await checkAccessible(page);
  await page.getByLabel('Email').fill('not an email');
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByText('Please put in a full email address')).toBeVisible();
  await page.getByLabel('Email').fill('daniel@example.org');
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Send the link again in \d+s/ })).toBeDisabled();
  await checkAccessible(page);
  await page.getByLabel(/6-digit code/).fill('123456');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Daniel');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test("the church's name always goes to the website's home page", async ({ page }) => {
  await signIn(page);
  for (const path of ['', 'newsletter.html', 'account.html']) {
    await page.goto(`/members/${path}`);
    await page.getByRole('link', { name: "St Michael's", exact: true }).click();
    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
  }
});

test('someone new can ask to join', async ({ page }) => {
  await usePeople(page);
  await page.goto('/members/');
  await page.getByRole('button', { name: 'Ask to join' }).click();
  await page.getByLabel('Your name').fill('Alex Green');
  await page.getByLabel('Email').fill('alex@example.org');
  await checkAccessible(page);
  await page.getByRole('button', { name: 'Ask to join' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible();
});

test('an admin is told on their home page when someone is asking to join', async ({ page }) => {
  await signIn(page, 'admin');
  await expect(page.getByText('waiting for an answer')).toHaveCount(0);
  await unlock(page);
  await expect(page.getByRole('heading', { name: '3 people are waiting for an answer' })).toBeVisible();
  await checkAccessible(page);
  await page.getByRole('link', { name: 'See who' }).click();
  await expect(page.getByRole('heading', { name: 'Asking to join the members area' })).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
  await page.getByRole('link', { name: 'Invite Chris Adeyemi' }).click();
  await expect(page.getByLabel('Email address')).toHaveValue('chris.adeyemi@example.org');
  await page.getByRole('button', { name: 'Send the invite' }).click();
  await expect(page.getByText('Invite sent to chris.adeyemi@example.org.')).toBeVisible();
});

test('a member asks for cover, changes their mind, and adds away dates', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('link', { name: 'People' })).toHaveCount(0);
  await page.getByRole('button', { name: "I can't make it" }).first().click();
  await page.getByLabel(/^Why\?/).fill('Away that weekend');
  await page.getByRole('button', { name: 'Ask the team' }).click();
  await expect(page.getByText('Looking for cover')).toBeVisible();
  await page.getByRole('button', { name: 'I can make it after all' }).click();
  await expect(page.getByText('Looking for cover')).toHaveCount(0);

  await page.getByRole('navigation', { name: 'Members area' }).getByRole('link', { name: 'My rota' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My rota' })).toBeVisible();
  await expect(page.getByRole('button', { name: "I can't make it" })).not.toHaveCount(0);
  await page.getByLabel('From').fill('2099-08-01');
  await page.getByLabel('To', { exact: true }).fill('2099-08-14');
  await page.getByRole('button', { name: 'Add these dates' }).click();
  await expect(page.getByRole('button', { name: /^Remove .*2099/ })).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
});

test('a member takes a date someone else can not make', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: "I'll do it" }).click();
  await page.getByRole('button', { name: "Yes, I'll do it" }).click();
  await expect(page.getByText(/is now yours/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Can you cover/ })).toHaveCount(0);
});

test('a rota lead adds dates and puts someone on', async ({ page }) => {
  await signIn(page, 'lead');
  await page.goto('/members/rota.html?rota=av');
  await expect(page.getByRole('heading', { level: 1, name: 'AV team' })).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
  await page.getByRole('button', { name: 'Add the dates' }).click();
  await expect(page.getByText('Added 8 dates.')).toBeVisible();
  const empty = page.getByRole('row').filter({ hasNot: page.locator('.m-chip') }).filter({ has: page.locator('select') }).first();
  await empty.locator('select').selectOption({ label: 'Joy Bennett' });
  await expect(page.locator('.m-chip', { hasText: 'Joy Bennett' }).last()).toBeVisible();
});

test('admin pages stay locked until the two-step code, then work', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/members/editor.html');
  await expect(page.getByRole('heading', { name: 'Admin tools are locked' })).toBeVisible();
  await expect(page.getByText(/^An authenticator app is a free app on your phone/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get it on the App Store' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get it on Google Play' })).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
  await unlock(page);

  await page.getByText('Add a notice').click();
  const form = page.locator('form', { has: page.getByRole('button', { name: 'Add the notice' }) });
  await form.getByLabel('Title').fill('Choir <b>practice</b>');
  await form.getByLabel('The notice', { exact: true }).fill('All welcome.');
  await form.getByRole('button', { name: 'Add the notice' }).click();
  await expect(page.getByRole('heading', { name: 'Choir <b>practice</b>' })).toBeVisible();

  await page.getByText('Pin a picture').click();
  await page.getByLabel('Picture', { exact: true }).setInputFiles('src/assets/photos/tower-blossom.jpg');
  await expect.poll(() => page.locator('.m-crop img').evaluate((img) => img.naturalWidth), 'the preview shows').toBeGreaterThan(0);
  await checkAccessible(page);
  await checkFits(page);

  await page.goto('/members/');
  await expect(page.getByRole('heading', { name: 'Choir <b>practice</b>' })).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);

  await page.goto('/members/people.html');
  await page.getByLabel('Name', { exact: true }).fill('Alex Green');
  await page.getByLabel('Email address').fill('alex@example.org');
  await page.getByRole('button', { name: 'Send the invite' }).click();
  await expect(page.getByText('Invite sent to alex@example.org.')).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
});

test('an editor changes the notice board, and sees nobody\'s details', async ({ page }) => {
  await signIn(page, 'editor');
  const menu = page.getByRole('navigation', { name: 'Running the site' });
  await expect(menu.getByRole('link', { name: 'Notice board' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'People' })).toHaveCount(0);
  await page.goto('/members/editor.html');
  await expect(page.getByRole('heading', { name: 'Turn on two-step sign-in' })).toBeVisible();
  await expect(page.getByText(/^You're an editor, so you need a second code before the notice board opens/)).toBeVisible();
  await expect(page.getByText('Add a notice')).toHaveCount(0);
  await checkAccessible(page);

  await page.getByRole('link', { name: 'Set it up' }).click();
  await page.getByRole('button', { name: 'Set it up' }).click();
  await page.getByLabel('The 6 numbers').fill('123456');
  await page.getByRole('button', { name: 'Turn it on' }).click();
  await expect(page.getByText('Two-step sign-in is on.')).toBeVisible();

  // Next time, it asks for the code
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.goto('/members/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('heading', { name: 'Unlock the notice board' })).toBeVisible();
  await page.getByLabel('Code from your authenticator app').fill('123456');
  await page.getByRole('button', { name: 'Unlock the notice board' }).click();
  await expect(page.getByText('Notice board unlocked.')).toBeVisible();

  await page.goto('/members/editor.html');
  await page.getByText('Add a notice').click();
  const form = page.locator('form', { has: page.getByRole('button', { name: 'Add the notice' }) });
  await expect(form.getByText(/^Anyone can read this, not only members/)).toBeVisible();
  await form.getByLabel('Title').fill('Harvest supper');
  await form.getByRole('button', { name: 'Add the notice' }).click();
  await expect(page.getByRole('heading', { name: 'Harvest supper' })).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);

  await page.goto('/members/people.html');
  await expect(page.getByText('This page is for the parish office and other admins.')).toBeVisible();
  await expect(page.getByText('@example.org')).toHaveCount(0);
});

test('an admin makes someone an editor, and stops them being one', async ({ page }) => {
  await signIn(page, 'admin');
  await unlock(page);
  await page.goto('/members/people.html');
  const joy = page.getByRole('row', { name: /Joy Bennett/ });
  await joy.getByRole('button', { name: 'Make editor' }).click();
  await joy.getByRole('button', { name: 'Yes, make editor' }).click();
  await expect(page.getByText(/^Joy Bennett is now an editor/)).toBeVisible();
  await expect(joy.getByText('Editor', { exact: true })).toBeVisible();
  await expect(page.getByText('made Joy Bennett an editor')).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
  await joy.getByRole('button', { name: 'Remove editor' }).click();
  await joy.getByRole('button', { name: 'Yes, remove editor' }).click();
  await expect(joy.getByRole('button', { name: 'Make editor' })).toBeVisible();
  // An admin can already do it all
  await expect(page.getByRole('row', { name: /Alex Morgan/ }).getByRole('button', { name: 'Make editor' })).toHaveCount(0);
});

test('members can not open admin pages', async ({ page }) => {
  await signIn(page);
  await page.goto('/members/people.html');
  await expect(page.getByText('This page is for the parish office and other admins.')).toBeVisible();
  await expect(page.getByLabel('Name')).toHaveCount(0);
});

test('my details saves a phone number', async ({ page }) => {
  await signIn(page);
  await page.goto('/members/account.html');
  await page.getByLabel('Phone (optional)').fill('07700 900456');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
});

test('someone new makes an account, asks to join a group, sends an idea and gets the newsletter', async ({ page }) => {
  await usePeople(page);
  await page.addInitScript(() => localStorage.setItem('fake-open', 'yes'));
  await page.goto('/members/');
  await page.getByRole('button', { name: 'Make an account' }).click();
  await expect(page.getByLabel('Send me the church newsletter by email'), 'nobody is signed up unless they ask').not.toBeChecked();
  await checkAccessible(page);
  await checkFits(page);
  await page.getByLabel('Your name').fill('Priya Shah');
  await page.getByLabel('Email', { exact: true }).fill('priya@example.org');
  await page.getByRole('button', { name: 'Make my account' }).click();
  await page.getByLabel(/6-digit code/).fill('123456');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome, Priya' })).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Members area' });
  await expect(menu.getByRole('link', { name: 'My rota' }), 'My rota is only for people on one').toHaveCount(0);
  await checkAccessible(page);
  await checkFits(page);

  await page.getByRole('button', { name: 'Send it to me' }).click();
  await expect(page.getByText("You're on the list for the newsletter.")).toBeVisible();

  await page.getByRole('link', { name: 'See the groups' }).click();
  await page.getByRole('button', { name: 'Ask to join AV team' }).click();
  await expect(page.getByText("You've asked")).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
  await page.goto('/members/rota.html?rota=av');
  await expect(page.getByRole('heading', { level: 1, name: 'AV team' })).toBeVisible();
  await expect(page.getByText('Ruth Ashby'), 'names are for people the church has let in').toHaveCount(0);

  await page.goto('/members/suggest.html');
  await page.getByLabel('A club or group').check();
  await page.getByLabel('What would you call it?').fill('Knit <b>and</b> natter');
  await page.getByLabel('I could help run it').check();
  await page.getByRole('button', { name: 'Send my idea' }).click();
  await expect(page.getByRole('heading', { name: 'Knit <b>and</b> natter' })).toBeVisible();
  await expect(page.getByText('Being looked at')).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
});

test('a member sees who is in their own groups, and nobody else\'s', async ({ page }) => {
  await signIn(page);
  await page.goto('/members/rota.html?rota=av');
  await expect(page.getByText('Ruth Ashby')).not.toHaveCount(0);
  await page.goto('/members/rota.html?rota=walking');
  await expect(page.getByRole('button', { name: 'Ask to join Walking group' })).toBeVisible();
  await expect(page.getByRole('heading', { name: "Who's in it" })).toHaveCount(0);
});

test('until sign-up is opened, nobody can make their own account', async ({ page }) => {
  await usePeople(page);
  await page.goto('/members/');
  await expect(page.getByRole('button', { name: 'Ask to join' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make an account' })).toHaveCount(0);
});

test('an admin lets someone into a group and makes a new one', async ({ page }) => {
  await signIn(page, 'admin');
  await unlock(page);
  await page.goto('/members/requests.html');
  await page.getByRole('button', { name: 'Let them in' }).click();
  await expect(page.getByText('is in the group now.')).toBeVisible();
  await page.getByRole('button', { name: 'Make the group' }).click();
  await expect(page.getByText('Bell ringing taster day is on the Groups page.')).toBeVisible();
  await page.goto('/members/rota.html?rota=bell-ringing-taster-day');
  await expect(page.getByText('Daniel Okafor')).not.toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Add dates' }), 'a club has no rota').toHaveCount(0);
  await checkAccessible(page);
  await checkFits(page);
});

test('an editor writes a newsletter and sends it once', async ({ page }) => {
  await signIn(page, 'admin');
  await unlock(page);
  await page.goto('/members/newsletter.html');
  await page.getByLabel('Title').fill('February newsletter');
  await page.getByLabel('The newsletter', { exact: true }).fill('Lent begins on 10 February.');
  await expect(page.getByRole('button', { name: 'Send it', exact: true }), 'it has to be saved and read first').toHaveCount(0);
  await page.getByRole('button', { name: 'Save for later' }).click();
  await expect(page.getByText('Nobody has been sent it yet.')).toBeVisible();
  await checkAccessible(page);
  await checkFits(page);
  await page.getByRole('button', { name: 'Send it', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, email everyone now' }).click();
  await expect(page.getByText('Sent to 1 person.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'February newsletter' })).toBeVisible();
});

test('a newsletter can be stopped from its email without signing in', async ({ page }) => {
  await usePeople(page);
  await page.goto('/members/newsletter.html?stop=00000000-0000-0000-0000-000000000000');
  await checkAccessible(page);
  await page.getByRole('button', { name: 'Stop the newsletter' }).click();
  await expect(page.getByText("You won't get any more newsletters.")).toBeVisible();
});

test('the menu counts what is waiting for you, and clears as you deal with it', async ({ page }) => {
  await signIn(page);
  const menu = page.getByRole('navigation', { name: 'Members area' });
  const rota = menu.getByRole('link', { name: /^My rota/ });
  const news = menu.getByRole('link', { name: /^(Newsletter|News)/ });
  await expect(rota).toHaveAccessibleName(/1 needing cover$/);
  await expect(news).toHaveAccessibleName(/new$/);
  await expect(menu.getByRole('link', { name: /^Home/ }).locator('.m-badge')).toHaveCount(0);
  await expect(menu.getByRole('link', { name: /^Groups/ }).locator('.m-badge'), 'only for people who can answer').toHaveCount(0);
  await checkAccessible(page);
  await checkFits(page);

  await rota.click();
  await page.getByRole('button', { name: "I'll do it" }).click();
  await page.getByRole('button', { name: "Yes, I'll do it" }).click();
  await expect(page.getByText(/is now yours/)).toBeVisible();
  await expect(rota.locator('.m-badge')).toHaveCount(0);

  await news.click();
  await expect(page.getByRole('heading', { name: 'January newsletter' })).toBeVisible();
  await menu.getByRole('link', { name: /^Home/ }).click();
  await page.waitForURL('**/members/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(news.locator('.m-badge'), 'it has been opened').toHaveCount(0);
});

test('leads and admins see how many people are waiting for them', async ({ page }) => {
  await signIn(page, 'lead');
  await expect(page.getByRole('navigation', { name: 'Members area' }).getByRole('link', { name: /^Groups/ })).toHaveAccessibleName(/1 asking to join$/);
  await page.evaluate(() => localStorage.clear());
  await signIn(page, 'admin');
  const requests = page.getByRole('navigation', { name: 'Running the site' }).getByRole('link', { name: /^Requests/ });
  await expect(requests.locator('.m-badge'), 'not before the two-step code').toHaveCount(0);
  await unlock(page);
  await expect(requests).toHaveAccessibleName(/3 waiting$/);
  await requests.click();
  await checkAccessible(page);
  await checkFits(page);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(requests).toHaveAccessibleName(/2 waiting$/);
});

test('the menu shows where you are and never covers the end of a page', async ({ page }) => {
  await signIn(page);
  const menu = page.getByRole('navigation', { name: 'Members area' });
  for (const [name, path] of [[/^Groups/, 'rota.html'], [/^(Newsletter|News)/, 'newsletter.html'], [/^(My details|Me)$/, 'account.html']]) {
    await menu.getByRole('link', { name }).click();
    await page.waitForURL(`**/${path}`);
    await expect(menu.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
  }
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  const last = await page.locator('.m-foot a').last().boundingBox();
  const bar = await menu.boundingBox();
  const { width } = page.viewportSize();
  if (width < 960) expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
  else expect(last.x).toBeGreaterThan(bar.x + bar.width);
});

test("every word is in the site's own two fonts and five sizes", async ({ page }) => {
  await signIn(page, 'admin');
  await unlock(page);
  for (const path of ['', 'my-rota.html', 'rota.html', 'rota.html?rota=av', 'suggest.html', 'newsletter.html', 'account.html', 'requests.html', 'people.html', 'editor.html']) {
    await page.goto(`/members/${path}`);
    await expect(page.locator('.m-main h1')).toBeVisible();
    const odd = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const plain = (list) => list.replace(/["']/g, '').replace(/\s*,\s*/g, ',').trim();
      const body = plain(getComputedStyle(document.body).fontFamily);
      const heading = plain(root.getPropertyValue('--font-head'));
      const found = new Set();
      for (const el of document.querySelectorAll('#members-app *')) {
        if (!el.checkVisibility() || (![...el.childNodes].some((node) => node.nodeType === 3 && node.data.trim()) && !el.matches('input:not([type=checkbox], [type=radio], [type=range]), select, textarea'))) continue;
        const { fontFamily, fontSize, fontWeight } = getComputedStyle(el);
        if (![body, heading].includes(plain(fontFamily))) found.add(`${el.tagName} is in ${fontFamily}`);
        if (el.matches('h1') && plain(fontFamily) !== heading) found.add('a page title is not in the heading font');
        if (!['300', '400', '500'].includes(fontWeight)) found.add(`${el.tagName} has weight ${fontWeight}`);
        if (parseFloat(fontSize) < 16) found.add(`${el.tagName} is ${fontSize}`);
      }
      return [...found];
    });
    expect.soft(odd, path || 'home').toEqual([]);
  }
});

test.describe('the live version', () => {
  test('never says whether an email address is a member', async ({ page }) => {
    let asked;
    await page.route(/supabase\.co\/auth\/v1\/otp/, (route) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      asked = route.request().postDataJSON();
      return route.fulfill({ status: 422, headers, json: { code: 'otp_disabled', msg: 'Signups not allowed for otp' } });
    });
    await page.goto('/members/?demo');
    await expect(page.getByText(/made-up names/)).toHaveCount(0);
    await page.getByLabel('Email').fill('stranger@example.org');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    expect(asked).toMatchObject({ email: 'stranger@example.org', create_user: false });
  });

  test('explains a sign-in link that has run out', async ({ page }) => {
    await page.goto('/members/#error=access_denied&error_description=Email+link+is+invalid+or+has+expired');
    await expect(page.getByText('That sign-in link has run out')).toBeVisible();
  });

  test('sends a request to join to the database', async ({ page }) => {
    let asked;
    await page.route(/supabase\.co\/rest\/v1\/rpc\/request_access/, (route) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      asked = route.request().postDataJSON();
      return route.fulfill({ status: 204, headers });
    });
    await page.goto('/members/');
    await page.getByRole('button', { name: 'Ask to join' }).click();
    await page.getByLabel('Your name').fill('Alex Green');
    await page.getByLabel('Email').fill('alex@example.org');
    await page.getByLabel(/Anything we should know/).fill('I help with coffee');
    await page.getByRole('button', { name: 'Ask to join' }).click();
    await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible();
    expect(asked).toEqual({ p_name: 'Alex Green', p_email: 'alex@example.org', p_message: 'I help with coffee' });
  });
});
