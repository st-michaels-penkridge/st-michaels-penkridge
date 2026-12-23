import { church } from './church';

// Every public page, once. The menu, footer and sitemap are all built from this list.
export interface Page {
  href: string;
  label: string;
}

export const menu: { title: string; pages: Page[] }[] = [
  {
    title: 'Worship',
    pages: [
      { href: '/sundays.html', label: 'Sundays' },
      { href: '/events.html', label: "What's on" },
      { href: '/notices.html', label: 'Notices' },
      { href: '/life-events.html', label: 'Baptisms, weddings and funerals' },
    ],
  },
  {
    title: 'Our church',
    pages: [
      { href: '/gallery.html', label: 'History' },
      { href: '/bygone.html', label: 'Bygone days' },
      { href: '/churchyard.html', label: 'Find a grave' },
    ],
  },
  {
    title: 'Get involved',
    pages: [
      { href: '/visit.html', label: 'Visit' },
      { href: '/contact.html', label: 'Contact us' },
      { href: '/donate.html', label: 'Give' },
      { href: '/members/', label: 'Sign in' },
    ],
  },
];

const everyPage = menu.flatMap((group) => group.pages);
const pick = (href: string) => everyPage.find((page) => page.href === href)!;

// The tabs along the top on wide screens, where Give and the sign-in icon follow them. A tab with several pages opens a small list.
export interface Tab {
  label: string;
  pages: (Page & { note?: string })[];
}
const tab = (label: string, ...pages: [href: string, note?: string][]): Tab => ({ label, pages: pages.map(([href, note]) => ({ ...pick(href), note })) });

export const tabs: Tab[] = [
  { label: 'Home', pages: [{ href: '/', label: 'Home' }] },
  tab('Worship', ['/sundays.html', 'Holy Communion at 10:30'], ['/events.html', 'Services, coffee mornings, Messy Church'], ['/life-events.html']),
  tab('Notices', ['/notices.html', 'News from the parish'], ['/bygone.html', 'The church and village as they were']),
  tab('About us', ['/gallery.html', "The story of St Michael's"], ['/visit.html', 'Where we are and how to get here']),
  tab('Find a grave', ['/churchyard.html']),
  {
    label: 'Contact us',
    pages: [
      { href: church.phone.link, label: `Call ${church.phone.display}`, note: 'The parish office' },
      { href: church.links.facebook, label: 'Send a message', note: 'On our Facebook page' },
      { href: '/contact.html', label: 'Write or visit', note: 'Our addresses and a map' },
    ],
  },
];

// The full-screen menu on phones and small screens: what most people come for in large letters, everything else beside it
export const mainPages = ['/sundays.html', '/events.html', '/life-events.html', '/churchyard.html', '/donate.html'].map(pick);
export const otherPages = everyPage.filter((page) => !mainPages.includes(page));

export const policies: Page[] = [
  { href: '/privacy.html', label: 'Privacy and cookies' },
  { href: '/accessibility.html', label: 'Accessibility' },
];

// Pages reached from Life at St Michael's and What's on rather than from the menu
const lifePages = ['/messy-church.html', '/coffee-mornings.html'];

export const sitemapPaths = ['/', ...lifePages, ...[...everyPage, ...policies].map((page) => page.href).filter((href) => !href.startsWith('/members/'))];
