// Loads every page of the site on a phone and a desktop and checks the four standards
// that a machine can check: no errors, nothing missing, accessible, fast.
import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { LAUNCHED, PAGE_WEIGHT_KB, PRIVATE, SKIP_PAGES } from './site.config.mjs';

const SITE = 'dist';

function findPages(dir = SITE) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return findPages(path);
    if (!e.name.endsWith('.html') || /^google[\w-]*\.html$/.test(e.name)) return [];
    return ['/' + relative(SITE, path).split(sep).join('/')];
  });
}

const pages = findPages().filter((p) => !SKIP_PAGES.includes(p)).sort();

test('the site has pages to test', () => expect(pages.length).toBeGreaterThan(0));

for (const path of pages) {
  test(path, async ({ page, baseURL }, { project }) => {
    const problems = [];
    page.on('pageerror', (e) => problems.push(`JavaScript error: ${e.message}`));
    page.on('console', (m) => {
      const from = m.location().url || baseURL;
      if (m.type() === 'error' && from.startsWith(baseURL) && !m.text().startsWith('Failed to load resource')) {
        problems.push(`Console error: ${m.text()}`);
      }
    });
    page.on('response', (r) => {
      if (r.url().startsWith(baseURL) && r.status() >= 400) problems.push(`Missing file (${r.status()}): ${new URL(r.url()).pathname}`);
    });

    const res = await page.goto(path, { waitUntil: 'load' });
    expect(res?.status(), 'page loads').toBeLessThan(400);
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});

    expect.soft(problems, 'no JavaScript errors or missing files').toEqual([]);
    expect.soft((await page.title()).trim(), 'page has a <title>').not.toBe('');
    expect.soft(await page.locator('html').getAttribute('lang'), '<html> has a lang').toBeTruthy();

    const imgs = page.locator('img');
    const noAlt = await imgs.evaluateAll((els) => els.filter((e) => !e.hasAttribute('alt')).map((e) => e.getAttribute('src')));
    expect.soft(noAlt, 'every image has alt text').toEqual([]);
    const noSize = await imgs.evaluateAll((els) => els.filter((e) => !e.hasAttribute('width') || !e.hasAttribute('height')).map((e) => e.getAttribute('src')));
    expect.soft(noSize, 'every image has width and height (stops the page jumping)').toEqual([]);

    const noindex = await page.locator('meta[name="robots" i][content*="noindex" i]').count();
    if (PRIVATE.some((p) => path.startsWith(p))) expect.soft(noindex, 'private page stays hidden from Google (noindex)').toBeGreaterThan(0);
    else if (LAUNCHED) expect.soft(noindex, 'public page is not hidden from Google after launch').toBe(0);

    const canonical = page.locator('link[rel="canonical"]');
    if (noindex) expect.soft(await canonical.count(), 'hidden page has no canonical link').toBe(0);
    else {
      const address = `https://stmichaelspenkridge.co.uk${path.replace(/index\.html$/, '')}`;
      expect.soft(await canonical.getAttribute('href'), 'canonical link is this page').toBe(address);
      expect.soft(await page.locator('meta[name="description"]').getAttribute('content'), 'page has a description').toBeTruthy();
      expect.soft(await page.locator('meta[property="og:image"]').count(), 'page has a sharing picture').toBe(1);
    }
    expect.soft(await page.locator('h1').count(), 'page has one main heading').toBe(1);

    if (project.name === 'phone') {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect.soft(overflow, 'no sideways scrolling on a phone').toBeLessThanOrEqual(1);
    }

    if (project.name === 'desktop') {
      const kb = await page.evaluate(() =>
        Math.round(performance.getEntries().reduce((sum, e) => sum + (e.transferSize || e.encodedBodySize || 0), 0) / 1024));
      expect.soft(kb, `page downloads under ${PAGE_WEIGHT_KB}KB on first load`).toBeLessThanOrEqual(PAGE_WEIGHT_KB);

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .exclude('iframe')
        .analyze();
      const serious = violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => `${v.id}: ${v.help} (${v.nodes.length}x, e.g. ${v.nodes[0]?.target.join(' ')})`);
      expect.soft(serious, 'no serious accessibility problems (WCAG 2.2 AA)').toEqual([]);
    }
  });
}

test('every address the old site had still works', async ({ request }) => {
  const old = ['', 'index', 'sundays', 'events', 'life-events', 'notices', 'bygone', 'gallery', 'visit', 'churchyard', 'donate', 'privacy', 'accessibility'];
  for (const name of old) {
    const path = name && `${name}.html`;
    expect.soft((await request.get(`/${path}`)).status(), `/${path}`).toBe(200);
  }
});

test('the first Sunday is on the home page and has a page of its own, whose questions match what search engines read', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#first-sunday').getByRole('heading', { name: 'Your first Sunday' })).toBeAttached();
  await page.locator('#main').getByRole('link', { name: 'Your first Sunday', exact: true }).click();
  await expect(page).toHaveURL(/first-sunday/);
  await expect(page.getByRole('heading', { level: 1, name: 'Your first Sunday' })).toBeVisible();
  const { mainEntity } = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(mainEntity.length).toBeGreaterThan(0);
  for (const { name, acceptedAnswer } of mainEntity) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await expect(page.getByText(acceptedAnswer.text)).toBeVisible();
  }
});

test('Google Maps always shows, with no question first, and is the only outside service on these pages', async ({ page }) => {
  const others = [];
  page.on('request', (request) => {
    const { hostname, protocol } = new URL(request.url());
    // The dates and notices come from the church's own database. Everything else should be this website.
    if (protocol.startsWith('http') && !['localhost', 'www.google.com'].includes(hostname) && !hostname.endsWith('.supabase.co')) others.push(request.url());
  });
  await page.route('https://www.google.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>Google map</p>' }));
  const google = page.frameLocator('[data-map] iframe').getByText('Google map');
  for (const path of ['/visit.html', '/']) {
    await page.goto(path);
    await page.locator('[data-map]').scrollIntoViewIfNeeded();
    await expect(google).toBeVisible();
    await expect(page.getByRole('region', { name: 'Cookies' })).toHaveCount(0);
  }
  const spare = await page.locator('#visit').evaluate((el) => innerHeight - document.querySelector('[data-header]').offsetHeight - el.offsetHeight);
  expect(spare, 'the whole section fits on one screen').toBeGreaterThanOrEqual(-1);
  expect(others).toEqual([]);
});

test('dates and notices from the office appear on the page, and their text stays text', async ({ page }) => {
  const rows = {
    events: [{ starts_on: '2030-12-24', start_time: '15:00:00', title: 'Carols <b>', summary: 'Everyone welcome.' }],
    notices: [{ title: 'Flower rota', body: '<img src=x onerror=alert(1)>', show_until: null }],
    board_pictures: [],
  };
  await page.route(/supabase\.co\/rest/, (route) => {
    const table = new URL(route.request().url()).pathname.split('/').pop();
    return route.fulfill({ json: rows[table] ?? [], headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/notices.html');
  await expect(page.getByRole('heading', { name: 'Carols <b>' })).toBeVisible();
  await expect(page.getByText('Tuesday at 15:00. Everyone welcome.')).toBeVisible();
  await expect(page.getByText('<img src=x onerror=alert(1)>')).toBeVisible();
  await expect(page.locator('main img[src="x"]')).toHaveCount(0);
});

test('the page keeps its words when the members database is down', async ({ page }) => {
  await page.route(/supabase\.co/, (route) => route.abort());
  await page.goto('/events.html');
  await expect(page.locator('[data-live="events"] li').first()).toBeVisible();
});

test('the QR codes around Penkridge still open the welcome', async ({ page }) => {
  await page.goto('/?welcome=1');
  await expect(page.getByRole('dialog', { name: 'Come and visit us' })).toBeVisible();
  await page.getByRole('button', { name: 'Not today' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the top bar carries the Church of England logo and always fits', async ({ page }) => {
  for (const width of [320, 390, 500, 625, 1000, 1199, 1200, 1280, 1700]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const bar = page.locator('[data-header] > .bar');
    const give = await bar.getByRole('link', { name: 'Give' }).boundingBox();
    expect.soft(give.x + give.width, `Give is on screen at ${width}`).toBeLessThanOrEqual(width);
    await expect.soft(bar.getByRole('img', { name: 'The Church of England' }), `at ${width}`).toHaveCount(width >= 625 ? 1 : 0);
  }
});

test('the menu opens, closes with Escape and reaches every page', async ({ page, isMobile }) => {
  // Wide screens have the tabs instead, checked below
  if (!isMobile) await page.setViewportSize({ width: 800, height: 800 });
  await page.goto('/visit.html');
  const menu = page.getByRole('navigation', { name: 'All pages' });
  await expect(menu).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).press('Enter');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link')).toHaveCount(12);
  await expect(menu.getByRole('link', { name: 'Visit' })).toHaveAttribute('aria-current', 'page');
  const { violations } = await new AxeBuilder({ page }).include('#menu').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
});

test.describe('the tabs on wide screens', () => {
  test.skip(({ isMobile }) => isMobile, 'phones have the full-screen menu');

  test('reach every page, with Give and sign in beside them', async ({ page }) => {
    await page.goto('/visit.html');
    await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
    const reached = await page.locator('[data-header] .bar').first().locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    const inMenu = await page.locator('#menu a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    for (const href of inMenu) expect(reached).toContain(href);
  });

  test('open from the keyboard and close with Escape', async ({ page }) => {
    await page.goto('/visit.html');
    const tab = page.getByRole('button', { name: 'About us' });
    const visit = page.locator('[data-tab]').getByRole('link', { name: 'Visit' });
    await tab.press('Enter');
    await expect(visit).toBeVisible();
    await expect(visit).toHaveAttribute('aria-current', 'page');
    const { violations } = await new AxeBuilder({ page }).include('[data-header]').analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(visit).toBeHidden();
    await expect(tab).toBeFocused();
  });

  test('open under the mouse, stay open when pressed and close when it leaves', async ({ page }) => {
    await page.goto('/');
    const tab = page.getByRole('button', { name: 'Worship' });
    const link = page.locator('[data-tab]').getByRole('link', { name: 'Sundays' });
    await tab.hover();
    await expect(link).toBeVisible();
    await tab.click();
    await expect(link).toBeVisible();
    await page.getByRole('button', { name: 'Notices' }).hover();
    await expect(link).toBeHidden();
    await page.mouse.move(640, 700);
    await expect(page.locator('[data-tab] :popover-open')).toHaveCount(0);
    await tab.hover();
    await link.click();
    await expect(page).toHaveURL(/sundays/);
  });
});

for (const [season, colour] of Object.entries({ advent: '#4f2d5c', lent: '#4f2d5c', easter: '#7a5518', christmas: '#1f3d2b', ordinary: '#7a2428' })) {
  test(`the site takes the colour of the season: ${season}`, async ({ page }) => {
    await page.goto(`/?season=${season}`);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe(colour);
  });
}

test.describe('with motion on', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('gliding down the Life rows opens each one under the pointer', async ({ page, isMobile }) => {
    await page.goto('/');
    const rows = page.locator('section:has(+ #first-sunday) .rows > li');
    if (isMobile) return expect(page.locator('section:has(+ #first-sunday) .rows .picture').first()).toBeHidden();
    // Its last line has just come on screen. A little further and the first Sunday swoops up over it.
    await rows.last().evaluate((el) => scrollTo({ top: el.closest('section').getBoundingClientRect().bottom + scrollY - innerHeight, behavior: 'instant' }));
    await page.waitForTimeout(900);
    const rest = await rows.first().boundingBox();
    const list = () => rows.first().evaluate((el) => el.parentElement.offsetHeight);
    const tall = await list();
    for (let i = 0; i < await rows.count(); i += 1) {
      const { x, y, height } = await rows.nth(i).boundingBox();
      await page.mouse.move(x + 300, y + height / 2, { steps: 4 });
      await page.waitForTimeout(900);
      const open = await rows.nth(i).boundingBox();
      expect(await rows.nth(i).evaluate((el) => el.matches(':hover')), `row ${i + 1} is still the one pointed at`).toBe(true);
      expect(open.height, 'it opens taller').toBeGreaterThan(rest.height * 1.5);
      expect(Math.round(open.width), 'and no wider').toBe(Math.round(rest.width));
      expect(await list(), 'the list keeps its height').toBe(tall);
    }
  });

  test('each part of the first Sunday swoops up over the one before', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#first-sunday')).toHaveClass(/line/);
    // Scrolls to just before (-1) or just after a part arrives, then says where everything is, in screens
    const arrive = (part) => page.evaluate(async (part) => {
      const line = document.querySelector('#first-sunday');
      const parts = [...line.children];
      const life = line.previousElementSibling;
      const lead = parseFloat(line.style.paddingTop);
      const turn = Math.max(0, parts[0].offsetHeight - innerHeight) + innerHeight * 0.4 * part;
      scrollTo({ top: line.getBoundingClientRect().top + scrollY + lead + (part < 0 ? -4 : turn + 4), behavior: 'instant' });
      await new Promise((done) => setTimeout(done, 1000));
      return { tops: parts.map((el) => el.getBoundingClientRect().top / innerHeight), life: life.getBoundingClientRect().bottom / innerHeight };
    }, part);
    const before = await arrive(-1);
    expect(before.life, 'the whole of Life has been seen first').toBeLessThanOrEqual(1.01);
    for (const top of before.tops) expect(top, 'nothing covers it early').toBeGreaterThan(0.99);
    for (const part of [0, 1, 2, 1, 0]) {
      const { tops } = await arrive(part);
      tops.forEach((top, i) => {
        if (i <= part) expect(top, `part ${i + 1} fills the screen`).toBeLessThan(0.01);
        else expect(top, `part ${i + 1} waits its turn`).toBeGreaterThan(0.99);
      });
    }
  });

  test('the scroll prompt comes and goes, and the arrow goes back to the top', async ({ page }) => {
    await page.goto('/');
    const cue = page.getByRole('button', { name: 'Scroll down' });
    const toTop = page.getByRole('button', { name: 'Back to top' });
    await expect(toTop).toBeHidden();
    await expect(cue).toBeVisible({ timeout: 8000 });
    await expect(cue).toBeInViewport({ ratio: 1 });
    await cue.click();
    await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('[data-hero]').getBoundingClientRect().bottom - document.querySelector('[data-header]').offsetHeight))).toBeLessThanOrEqual(1);
    await expect(cue).toBeHidden();
    await expect(toTop).toBeInViewport({ ratio: 1 });
    await toTop.click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect(toTop).toBeHidden();
  });

  test('the home page film plays, can be paused, and its words are there from the start', async ({ page, isMobile }) => {
    await page.goto('/');
    const title = page.locator('h1');
    const film = page.locator('[data-hero] video');
    const fills = (part) => part.evaluate((el) => [el.getBoundingClientRect().width / innerWidth, el.getBoundingClientRect().height / innerHeight]);
    await expect(title).toBeInViewport({ ratio: 1 });
    expect(await title.evaluate((el) => Number(getComputedStyle(el.closest('.copy')).opacity)), 'the name shows the whole time').toBe(1);
    await expect.poll(() => film.evaluate((el) => !el.paused && el.currentTime > 0 && el.muted && el.loop), 'the film plays silently, round and round').toBe(true);
    await expect(film).toHaveCSS('opacity', '1');
    for (const part of [film, page.locator('[data-hero] img')]) {
      const [width, height] = await fills(part);
      expect(width, 'it fills the screen').toBeCloseTo(1, 1);
      if (!isMobile) expect(height, 'and its height').toBeCloseTo(1, 1);
      // On a phone the film's soft lower part may run on past the bottom of the screen
      else expect(height, 'all the way down on a phone too').toBeGreaterThan(0.99);
    }
    await page.getByRole('button', { name: 'Pause the film' }).click();
    expect(await film.evaluate((el) => el.paused), 'anyone can stop it').toBe(true);
    await page.getByRole('button', { name: 'Play the film' }).click();
    await expect.poll(() => film.evaluate((el) => el.paused)).toBe(false);
    await page.locator('#visit h2').scrollIntoViewIfNeeded();
    await expect(page.locator('#visit h2')).toHaveCSS('opacity', '1');
    await expect(page.locator('[data-header]')).toHaveClass(/solid/);
  });

  test('the 800 years stay put and the arrows move the photos', async ({ page, isMobile }) => {
    await page.goto('/');
    const last = page.locator('[data-years] figure').last();
    const band = page.locator('[data-years]');
    expect(await band.evaluate((el) => el.offsetHeight / innerHeight), 'it is a slim band').toBeLessThan(0.55);
    const photoPlaces = await band.evaluate(async (el) => {
      scrollTo({ top: el.offsetTop - 100, behavior: 'instant' });
      const photo = el.querySelector('figure');
      const seen = new Set();
      for (const start = performance.now(); performance.now() - start < 1100; await new Promise(requestAnimationFrame)) {
        seen.add(Math.round(photo.getBoundingClientRect().left));
      }
      return seen.size;
    });
    expect(photoPlaces, 'the photos keep still while the number counts up').toBe(1);
    await expect(last).not.toBeInViewport({ ratio: 1 });
    const words = page.locator('[data-years] .count > *');
    const places = () => words.evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().left)));
    const before = await places();
    const next = page.getByRole('button', { name: 'Next picture' });
    await expect(page.getByRole('button', { name: 'Previous picture' })).toBeHidden();
    for (let i = 0; i < 3 && await next.isVisible(); i += 1) {
      await next.click();
      await page.waitForTimeout(700);
    }
    await expect(last).toBeInViewport({ ratio: 0.99 });
    await expect(next).toBeHidden();
    await expect(page.getByRole('button', { name: 'Previous picture' })).toBeVisible();
    expect(await places(), 'the words and the number never move').toEqual(before);
    for (const line of await words.all()) await expect(line).toBeInViewport({ ratio: 1 });

    // The photos are one size until you are on one, which grows taller and no wider
    const sizes = (side) => page.locator('[data-years] figure button').evaluateAll((all, side) => all.map((el) => Math.round(el[side])), side);
    if (isMobile) return expect(page.locator('[data-years] figure.on')).toHaveCount(1);
    await page.mouse.move(0, 0);
    await expect.poll(async () => new Set(await sizes('offsetHeight')).size).toBe(1);
    const widths = await sizes('offsetWidth');
    await last.getByRole('button').hover();
    await expect.poll(async () => (await sizes('offsetHeight'))[2] / (await sizes('offsetHeight'))[0]).toBeGreaterThan(1.4);
    expect(await sizes('offsetWidth')).toEqual(widths);
  });

  test('the circling photos stay whole, on one screen and clear of the words', async ({ page }) => {
    for (const [width, height] of [[320, 568], [390, 664], [760, 900], [1024, 600], [1280, 720], [2240, 1010]]) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.locator('#give').scrollIntoViewIfNeeded();
      const seen = await page.evaluate(async () => {
        const box = (el) => el.getBoundingClientRect();
        const section = document.querySelector('#give');
        const worst = { cut: 0, over: 0, tall: section.offsetHeight + document.querySelector('[data-header]').offsetHeight - innerHeight };
        // The lines of text themselves, not the empty space at their ends
        const words = [...section.querySelectorAll('.wrap a')].map(box);
        const texts = document.createTreeWalker(section.querySelector('.wrap'), NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          const line = document.createRange();
          line.selectNodeContents(texts.currentNode);
          if (texts.currentNode.data.trim()) words.push(...line.getClientRects());
        }
        for (let i = 0; i < 40; i++) {
          await new Promise(requestAnimationFrame);
          const edge = box(section);
          for (const photo of section.querySelectorAll('[data-orbit] li')) {
            const p = box(photo);
            worst.cut = Math.max(worst.cut, edge.top - p.top, p.bottom - edge.bottom, edge.left - p.left, p.right - edge.right);
            for (const w of words) worst.over = Math.max(worst.over, Math.min(p.right, w.right) - Math.max(p.left, w.left) > 0 ? Math.min(p.bottom, w.bottom) - Math.max(p.top, w.top) : 0);
          }
        }
        return worst;
      });
      expect.soft(seen.cut, `no photo is cut off at ${width} by ${height}`).toBe(0);
      expect.soft(seen.over, `no photo covers the words at ${width} by ${height}`).toBe(0);
      if (width >= 760 && height > 700) expect.soft(seen.tall, `the section fits the screen at ${width} by ${height}`).toBeLessThanOrEqual(1);
    }
  });

  test('buttons grow slightly under the mouse and keep their colour', async ({ page, isMobile }) => {
    test.skip(isMobile, 'there is no mouse to hover with');
    await page.goto('/sundays.html');
    const header = page.locator('[data-header]');
    for (const button of [page.getByRole('link', { name: 'Get directions' }).first(), page.getByRole('link', { name: 'Add to calendar' }), header.getByRole('link', { name: 'Give' }), page.locator('footer').getByRole('link', { name: 'Message us' })]) {
      await button.scrollIntoViewIfNeeded();
      const before = await button.boundingBox();
      const key = () => button.evaluate((el) => { const { width, backgroundColor } = getComputedStyle(el, '::before'); return { width: parseFloat(width), backgroundColor, color: getComputedStyle(el).color }; });
      const still = await key();
      const grown = async () => (await key()).width - still.width;
      await button.hover({ position: { x: 8, y: before.height / 2 } });
      await expect.poll(grown).toBeCloseTo(10, 1);
      expect(await key()).toMatchObject({ backgroundColor: still.backgroundColor, color: still.color });
      expect(await button.boundingBox(), 'the words keep their size and place, so they stay sharp').toEqual(before);
      await page.mouse.down();
      await expect.poll(grown, 'it dips when pressed').toBeCloseTo(0, 1);
      await page.mouse.move(0, 0);
      await page.mouse.up();
    }
    const next = page.getByRole('button', { name: 'Next' });
    await next.hover();
    await expect(next).toHaveCSS('scale', '1.1');
  });

  test('every button says what it does with an icon, and is big enough for a finger', async ({ page }) => {
    for (const path of ['/', '/sundays.html', '/visit.html', '/donate.html', '/life-events.html']) {
      await page.goto(path);
      const buttons = await page.locator('body > :is(header, main, footer) a.button').evaluateAll((all) => all.filter((el) => el.checkVisibility()).map((el) => ({ name: el.textContent.trim(), icon: !!el.querySelector('svg.icon[aria-hidden="true"]'), height: el.offsetHeight })));
      expect(buttons.filter(({ icon }) => !icon), `buttons with no icon on ${path}`).toEqual([]);
      expect(buttons.filter(({ height }) => height < 44), `buttons too small to press on ${path}`).toEqual([]);
    }
  });

  test('an empty grave search says what to do, with the ring round the whole box', async ({ page }) => {
    await page.goto('/');
    const form = page.locator('form[role="search"]');
    await form.getByRole('button', { name: 'Search' }).click();
    await expect(form.getByRole('status')).toHaveText('Type a surname first, then press Search.');
    const input = form.getByRole('searchbox');
    await expect(input).toBeFocused();
    await expect(form.locator('div'), 'the ring is on the box').toHaveCSS('outline-style', 'solid');
    await expect(input, 'not on part of it').toHaveCSS('outline-style', 'none');
    await input.fill('Smith');
    await expect(form.getByRole('status')).toHaveText(/run by Gravefindr/);
  });

  test('the circling photos can be paused', async ({ page }) => {
    await page.goto('/');
    await page.locator('#give').scrollIntoViewIfNeeded();
    const place = () => page.locator('[data-orbit] li').first().evaluate((el) => el.style.transform);
    const before = await place();
    await expect.poll(place).not.toBe(before);
    const stopped = async () => {
      const paused = await place();
      await page.waitForTimeout(300);
      expect(await place()).toBe(paused);
    };
    const button = page.locator('[data-pause]');
    await expect(button, 'no button shows').toHaveCSS('opacity', '0');
    await page.locator('#give').getByRole('link', { name: 'Give once' }).focus();
    await page.keyboard.press('Tab');
    await expect(button, 'until the keyboard reaches it').toBeFocused();
    await expect(button).toHaveCSS('opacity', '1');
    await page.keyboard.press('Enter');
    await stopped();
    await page.keyboard.press('Enter');
    await expect.poll(place, 'and it starts them again').not.toBe(await place());
    await page.locator('[data-orbit] li').last().dispatchEvent('click');
    await stopped();
  });
});

test('the cards at the foot of a page move one at a time', async ({ page }) => {
  await page.goto('/sundays.html');
  const middle = page.locator('[data-slider] li.mid strong');
  await expect(middle).toHaveText("Coffee mornings");
  // The arrow's middle is in the gap between the main card and the next one
  const [main, beside, arrow] = await page.locator('[data-slider]').evaluate((slider) => [slider.querySelector('li.mid'), slider.querySelector('li.mid + li'), slider.querySelector('.next')].map((el) => el.getBoundingClientRect()));
  expect(arrow.left + arrow.width / 2).toBeGreaterThan(main.right);
  expect(arrow.left + arrow.width / 2).toBeLessThan(beside.left);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(middle).toHaveText("Life's big moments");
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(middle).toHaveText("Coffee mornings");
});

test.describe('moving between pages', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('the colour sweeps from the button and the next page comes out from under it', async ({ page }) => {
    await page.goto('/sundays.html');
    await page.locator('[data-header]').getByRole('link', { name: 'Give' }).click();
    await expect(page.locator('.cover.sweep')).toBeVisible();
    await page.waitForURL('**/donate.html');
    await expect(page.locator('html')).toHaveClass(/arriving-sweep/);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement, '::after').visibility)).toBe('hidden');
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/arriving/);
  });

  test('a card grows into the page it opens', async ({ page }) => {
    await page.goto('/messy-church.html');
    await page.locator('[data-slider]').getByRole('button', { name: 'Previous' }).click();
    await expect(page.locator('[data-slider] li.mid strong')).toHaveText('Sundays');
    await page.locator('[data-slider] .mid a').click();
    await expect(page.locator('.cover.photo img')).toBeVisible();
    await page.waitForURL('**/sundays.html');
    await expect(page.locator('html')).toHaveClass(/arriving-photo/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test("Penkridge in the church's name opens a choice of maps", async ({ page }) => {
  await page.goto('/');
  const place = page.locator('h1').getByRole('button', { name: 'Penkridge' });
  const maps = page.locator('#place-maps');
  await expect(maps).toBeHidden();
  const colour = await place.evaluate((el) => getComputedStyle(el).color);
  await place.hover();
  await expect(place, 'it keeps its colour under the mouse').toHaveCSS('color', colour);
  await place.click();
  await expect(maps.getByRole('link', { name: 'Google Maps' })).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/.*52\.72503,-2\.11776/);
  await expect(maps.getByRole('link', { name: 'Apple Maps' })).toHaveAttribute('href', /^https:\/\/maps\.apple\.com\/.*52\.72503,-2\.11776/);
  const [word, list] = await Promise.all([place.boundingBox(), maps.boundingBox()]);
  expect(Math.abs(list.y - (word.y + word.height)), 'it opens right under the word').toBeLessThan(12);
  expect(list.x).toBeGreaterThanOrEqual(0);
  expect(list.x + list.width).toBeLessThanOrEqual(page.viewportSize().width);
  expect(word.height, 'big enough for a finger').toBeGreaterThanOrEqual(43.5);
  await page.keyboard.press('Escape');
  await expect(maps).toBeHidden();
});

test("nothing swells when a phone browser's bars slide away", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'only phones have bars that slide away');
  // Some browsers make the whole page taller as the bars go, which used to look like a zoom
  const { width, height } = page.viewportSize();
  const heights = () => page.locator('[data-hero], [data-hero] img, [data-head], main section').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  for (const path of ['/', '/sundays']) {
    await page.setViewportSize({ width, height: height - 70 });
    await page.goto(path);
    const before = await heights();
    expect(before.length).toBeGreaterThan(0);
    await page.setViewportSize({ width, height });
    expect(await heights(), path).toEqual(before);
  }
  await page.goto('/');
  await page.setViewportSize({ width: height, height: width });
  await expect.poll(() => page.locator('[data-hero]').evaluate((el) => el.offsetHeight), 'but turning the phone does change it').toBe(width);
});

test('the home page film waits to be asked for when less motion is wanted', async ({ page }) => {
  const films = [];
  page.on('request', (request) => request.url().includes('.mp4') && films.push(request.url()));
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('[data-hero] img')).toBeVisible();
  expect(films, 'only the still has downloaded').toEqual([]);
  await page.getByRole('button', { name: 'Play the film' }).click();
  await expect.poll(() => page.locator('[data-hero] video').evaluate((el) => el.paused)).toBe(false);
  expect(films.length, 'and then just one film').toBe(1);
});

test('sign in is one press away on every size of screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-header]').getByRole('link', { name: 'Members sign in' })).toBeInViewport();
});

test('no photo is used in two places', async ({ page }) => {
  // A link to a page may show the photo its page opens with, because it grows into place there
  const seen = {};
  for (const path of ['/', '/sundays', '/first-sunday', '/messy-church', '/coffee-mornings', '/life-events', '/events', '/notices', '/visit', '/churchyard', '/donate', '/gallery', '/members/']) {
    await page.goto(path);
    const files = await page.locator('main :not(a) > img, main figure img, .m-photo img').evaluateAll((all) => all.filter((el) => !el.closest('a, [data-hero]')).map((el) => el.src.split('/').pop().split('.')[0]));
    for (const file of files) (seen[file] ??= []).push(path);
  }
  expect(Object.entries(seen).filter(([, places]) => places.length > 1)).toEqual([]);
  expect(Object.keys(seen).length, 'and there are photos to check').toBeGreaterThan(4);
});

test('a photo in the row opens large and closes again', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-reel]').getByRole('button', { name: 'Photo coming soon' }).first().click();
  const photo = page.getByRole('dialog', { name: 'Photo coming soon' });
  await expect(photo).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('#photo').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(photo).toBeHidden();
});
