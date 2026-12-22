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
      { href: '/donate.html', label: 'Give' },
      { href: '/members/', label: 'Members area' },
    ],
  },
];

const everyPage = menu.flatMap((group) => group.pages);
const pick = (href: string) => everyPage.find((page) => page.href === href)!;

// The links beside the Menu button on wide screens
export const topLinks = ['/sundays.html', '/events.html', '/churchyard.html', '/members/'].map(pick);

// The full-screen menu: what most people come for in large letters, everything else beside it
export const mainPages = ['/sundays.html', '/events.html', '/life-events.html', '/churchyard.html', '/donate.html'].map(pick);
export const otherPages = everyPage.filter((page) => !mainPages.includes(page));

export const policies: Page[] = [
  { href: '/privacy.html', label: 'Privacy and cookies' },
  { href: '/accessibility.html', label: 'Accessibility' },
];

// Pages reached from Life at St Michael's and What's on rather than from the menu
const lifePages = ['/messy-church.html', '/coffee-mornings.html'];

export const sitemapPaths = ['/', ...lifePages, ...[...everyPage, ...policies].map((page) => page.href).filter((href) => !href.startsWith('/members/'))];
