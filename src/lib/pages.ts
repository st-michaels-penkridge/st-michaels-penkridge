// Every public page, once. The menu, footer and sitemap are all built from this list.
export interface Page {
  href: string;
  label: string;
  note?: string;
}

export const menu: { title: string; pages: Page[] }[] = [
  {
    title: 'Worship',
    pages: [
      { href: '/sundays.html', label: 'Sundays', note: 'Holy Communion at 10:30' },
      { href: '/events.html', label: "What's on", note: 'Services, coffee mornings, Messy Church' },
      { href: '/life-events.html', label: 'Baptisms, weddings and funerals' },
    ],
  },
  {
    title: 'News',
    pages: [
      { href: '/notices.html', label: 'Notices', note: 'News from the parish' },
      { href: '/bygone.html', label: 'Bygone days', note: 'Past events, old postcards and photographs' },
    ],
  },
  {
    title: 'About us',
    pages: [
      { href: '/gallery.html', label: 'History' },
      { href: '/visit.html', label: 'Visit', note: 'Where we are and how to get here' },
      { href: '/churchyard.html', label: 'Find a grave' },
      { href: '/donate.html', label: 'Give' },
      { href: '/members/', label: 'Members area' },
    ],
  },
];

const everyPage = menu.flatMap((group) => group.pages);
const pick = (href: string) => everyPage.find((page) => page.href === href)!;

// The five links beside the Menu button on wide screens
export const topLinks = ['/sundays.html', '/events.html', '/churchyard.html', '/visit.html', '/gallery.html'].map(pick);

export const policies: Page[] = [
  { href: '/privacy.html', label: 'Privacy and cookies' },
  { href: '/accessibility.html', label: 'Accessibility' },
];

export const sitemapPaths = ['/', ...[...everyPage, ...policies].map((page) => page.href).filter((href) => !href.startsWith('/members/'))];
