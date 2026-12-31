// Every photo on the site and where it goes, in one list. Each church photo is used in one place only.
// A place without a photo shows "Photo coming soon" and `want`, so everyone can see what is needed there.
// To fill one: put the photo in src/assets/photos, import it here, and add `src`, `alt` and, where it helps, `caption`.
// Only church photos go here, and only with the consent of anyone who can be recognised: see AGENTS.md.
import type { ImageMetadata } from 'astro';
import angels from '../assets/photos/angel-window.webp';
import altar from '../assets/photos/bishop-at-altar.webp';
import crocuses from '../assets/photos/churchyard-crocus.webp';
import spring from '../assets/photos/churchyard-spring.webp';
import eastWindow from '../assets/photos/east-window.webp';
import blossom from '../assets/photos/tower-blossom.jpg';
import sunset from '../assets/photos/tower-sunset.webp';

export interface Place {
  /** The photo we would like here, in words that make sense to a visitor */
  want: string;
  src?: ImageMetadata;
  alt?: string;
  caption?: string;
}

const list = {
  // Home
  past: { want: 'The oldest photo of the church' },
  memory: { want: 'The church in living memory' },
  today: { want: 'A big day from recent years' },
  door: { want: 'The church door open on a Sunday morning' },
  full: { want: 'The church full on a Sunday' },
  chat: { want: 'People talking over coffee after the service' },
  findGrave: { want: 'The churchyard in flower', src: crocuses },
  // Home, round the ways to give: what a gift looks after
  organ: { want: 'Organ' },
  roof: { want: 'Roof' },
  windows: { want: 'Glass' },
  candles: { want: 'Candles' },
  flowers: { want: 'Flowers' },
  tower: { want: 'Tower' },
  graves: { want: 'Graves' },
  // The top of each page. Links to a page show its photo too.
  sundays: { want: 'Holy Communion at the altar', src: altar },
  messyChurch: { want: 'The craft table at Messy Church' },
  coffee: { want: 'Tea, cake and a full table' },
  lifeEvents: { want: 'A family at the church door' },
  whatsOn: { want: 'The church dressed for Christmas, Easter or Harvest' },
  notices: { want: 'The church porch and its notice board' },
  visit: { want: 'The tower from the road', src: blossom },
  churchyard: { want: 'The churchyard in spring', src: spring },
  give: { want: 'The stained glass', src: angels },
  history: { want: 'The tower at sunset', src: sunset },
  // Further down the pages
  nave: { want: 'The nave on a Sunday morning' },
  font: { want: 'The font, ready for a baptism' },
  wedding: { want: 'The church ready for a wedding' },
  funeral: { want: 'Candles lit in the quiet of the church' },
  chapel: { want: 'The whole church seen from the churchyard' },
  arcades: { want: 'The nave arcades, from about 1250' },
  sandstone: {
    want: 'The great east window',
    src: eastWindow,
    alt: 'The east window glowing between the sandstone arches of the nave',
    caption: 'The great east window: the opening is from about 1340, the glass from 1864.',
  },
  tombs: { want: 'The Littleton tombs in the chancel' },
  screen: { want: 'The wrought-iron chancel screen, made in 1778' },
  members: { want: 'Volunteers getting the church ready' },
  avDesk: { want: 'The AV desk on a Sunday' },
} satisfies Record<string, Place>;

export const photos: Record<keyof typeof list, Place> = list;
