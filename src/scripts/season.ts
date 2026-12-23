import { seasonOn, seasons, type Season } from '../lib/season';

// Add ?season=easter (or any other season) to an address to preview it
const preview = new URLSearchParams(location.search).get('season') as Season | null;
document.documentElement.dataset.season = preview && seasons.includes(preview) ? preview : seasonOn(new Date());
