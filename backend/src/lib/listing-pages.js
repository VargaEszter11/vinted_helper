// ---------------------------------------------------------------------------
// Telling a single item's page from a list (category, search, seller or brand page). A list
// shows many unrelated things, so a price taken from it says nothing about one item.
//
// Second-hand listings use an allow list: only addresses recognised as one item's page count.
// An unknown kind of address is left out, so a new site's list pages can't slip through.
// New-price shops have too many address styles for that, so there the known lists are blocked.
// ---------------------------------------------------------------------------

/** Marketplaces: the only address style that is a single item. */
const ITEM_PATHS = [
  ['vinted', /\/items\/\d+/],
  ['ebay', /\/itm\/(?:[^/]+\/)?\d+/],
  ['wallapop', /^\/item\/[^/]+-\d+/],
  ['marktplaats', /\/m\d{6,}-/],
  ['2dehands', /\/m\d{6,}-/],
  ['2ememain', /\/m\d{6,}-/],
  ['leboncoin', /^\/(?:ad\/)?[a-z_]+\/\d{6,}(?:\.htm)?\/?$/],
  ['jofogas', /_\d{6,}\.htm$/],
  ['vatera', /-\d{7,}\.html$/],
  ['olx', /\/oferta\/|-id[a-z0-9]+\.html$/],
  ['kleinanzeigen', /^\/s-anzeige\//],
  ['willhaben', /\/d\/[^/]+-\d{6,}\/?$/],
  ['subito', /-\d{6,}\.htm$/],
  ['bazos', /^\/inzerat\/\d+/],
  ['sbazar', /\/detail\/\d+/],
  ['gumtree', /^\/p\/.+\/\d{6,}/],
  ['mercari', /\/items?\/[a-z0-9-]{6,}/],
  ['halooglasi', /^\/oglasi\/(?!korisnik-)[^/]+\/[^/]+\/\d{8,}/],
  ['limundo', /^\/kupovina\/.+\/\d{6,}\/?$/],
  ['snkrdunk', /\/used\/\d+/],
  ['shopping.yahoo', /^\/[^/]+\/[^/]+\.html$/],
];

/** Other shops: a "product" part of the address followed by the product itself. */
const SHOP_ITEM_PATH = /\/(?:products?|termek|items?|itm|listings?)\/(?!page(?:\/|$))[^/]+(?:\/\d+)?\/?$/;

const RESULT_COUNT_TITLE =
  /^\s*\d[\d\s.,]*\+?\s*(results? for|résultats? pour|resultaten voor|ergebnisse für|risultati per|resultados (?:para|de)|wyników dla|találat)/i;

const LIST_TITLES = [
  RESULT_COUNT_TITLE,
  // Vatera: "... - árak, akciók, vásárlás olcsón - Vatera.hu".
  /árak,\s*akciók,\s*vásárlás/i,
  // A stock count: "... (2000 db) - Divatod.hu".
  /\(\s*\d+\s*db\s*\)/i,
  // halooglasi: "ads of the advertiser ...".
  /^oglasi oglašivača/i,
];

function parse(url) {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname.toLowerCase().replace(/^www\./, ''),
      path: parsed.pathname.toLowerCase(),
      query: parsed.searchParams,
    };
  } catch {
    return null;
  }
}

/** Sites also answer on subdomains, like befr.ebay.be. */
const onSite = (host, site) => host.startsWith(`${site}.`) || host.includes(`.${site}.`);

/** True when the title or the address shows that this is a list of things. */
export function isIndexPage(url, title = '') {
  if (LIST_TITLES.some((pattern) => pattern.test(title))) return true;
  const page = parse(url);
  if (!page) return false;
  const { host, path, query } = page;
  if (onSite(host, 'vinted') && /^\/(catalog|brand|member)(\/|$)/.test(path)) return true;
  if (onSite(host, 'ebay') && /^\/(sch|b)\//.test(path)) return true;
  if (onSite(host, 'olx') && /\/q-[^/]+/.test(path)) return true;
  if (['q', 'search', 'search_text', 'keyword', 'keywords'].some((name) => query.has(name))) return true;
  return /\/(search|kereses|kereso)(\/|$|\.)/.test(path);
}

/** True only when the address is recognised as one item's own page. */
export function isItemPage(url, title = '') {
  const page = parse(url);
  if (!page || isIndexPage(url, title)) return false;
  const known = ITEM_PATHS.find(([site]) => onSite(page.host, site));
  return (known ? known[1] : SHOP_ITEM_PATH).test(page.path);
}
