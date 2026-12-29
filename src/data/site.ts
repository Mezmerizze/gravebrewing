/**
 * Shared brand facts and outbound links.
 * Every URL marked PLACEHOLDER points at a page or service that doesn't exist yet —
 * swap them for the real store, stockist locator, trade portal and policy pages.
 */

export const brand = {
  name: 'Grave Brewing Co.',
  hqLabel: 'Brewery & HQ',
  hqNote: 'Production brewery, not open to the public',
  street: '666 Ossuary Row',
  city: 'Portland, OR 97214',
  mapsHref: 'https://maps.google.com/?q=666+Ossuary+Row+Portland+OR',
  email: 'crypt@gravebrewing.co',
  tradeEmail: 'trade@gravebrewing.co',
  pressEmail: 'press@gravebrewing.co',
};

export const links = {
  shopAll: '/shop',
  shopBeer: '/shop?cat=beer',
  shopMerch: '/shop?cat=merch',
  shopGlassware: '/shop?cat=glassware',
  giftCards: '/shop?cat=gifts',
  stockists: '/stockists',
  trade: 'mailto:trade@gravebrewing.co?subject=Stocking%20Grave%20Brewing',
  distributors: '/trade/distributors',
  pressKit: '/press',
  instagram: 'https://instagram.com/',
};

/** Primary navigation, shared by the header and the footer. */
export const nav = [
  { label: 'Our beers', href: '/beers' },
  { label: 'Our story', href: '/story' },
  { label: 'Where to buy', href: '#stockists' },
  { label: 'Drops', href: '#drops' },
  { label: 'Merch', href: '#shop' },
  { label: 'Contact', href: '#contact' },
];
