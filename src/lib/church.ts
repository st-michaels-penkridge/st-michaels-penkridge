// Every fact about the church that more than one page uses. Change it here and the whole site follows.
// Never guess a fact: leave a TODO and ask the parish.
export const church = {
  name: 'St Michael and All Angels',
  shortName: "St Michael's",
  legalName: 'The PCC of St Michael and All Angels, Penkridge',
  charityNumber: '1131086',
  // TODO: confirm church address and postcode with Greg
  address: { street: 'Church Road', town: 'Penkridge', post: 'Stafford', postcode: 'ST19 5AW' },
  office: { street: 'The Rectory, New Road', town: 'Penkridge', postcode: 'ST19 5DN' },
  phone: { display: '01785 714344', link: 'tel:+441785714344', international: '+44 1785 714344' },
  geo: { latitude: 52.72503, longitude: -2.11776 },
  // TODO: confirm service pattern with Greg
  sunday: { time: '10:30', summary: 'Holy Communion, Sundays at 10:30', exception: 'except the third Sunday of the month' },
  // TODO: the PCC sets up both accounts, then their public payment page addresses go here
  giving: { once: '', monthly: '' },
  links: {
    directions: 'https://www.google.com/maps/dir/?api=1&destination=52.72503,-2.11776',
    googleMaps: 'https://www.google.com/maps/search/?api=1&query=52.72503,-2.11776',
    appleMaps: 'https://maps.apple.com/?ll=52.72503,-2.11776&q=St%20Michael%20and%20All%20Angels',
    // Shown inside the page, and only after a visitor agrees to Google's cookies (Map.astro)
    embed: 'https://www.google.com/maps?q=52.72503,-2.11776&z=16&hl=en-GB&output=embed',
    facebook: 'https://www.facebook.com/penkridgeparishchurch',
    achurchnearyou: 'https://www.achurchnearyou.com/church/4431/',
    gravefindr: 'https://gravefindr.co.uk/graveyards/st-michaels-penkridge',
  },
} as const;
