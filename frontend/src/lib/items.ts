import { randomUUID } from 'expo-crypto';

import { api, API_URL } from '@/lib/api';
import type { Translator } from '@/lib/i18n';
import { vintedCategoryById, type ItemVintedCategory } from '@/lib/item-vinted-categories';
import type {
  Item,
  ItemCondition,
  ItemPhoto,
  ItemStatus,
  ItemValues,
  LocalPhoto,
  StatusChange,
} from '@/lib/types';

const toNumber = (value: unknown) => (value == null ? null : Number(value));

const SEARCHABLE_FIELDS = ['name', 'brand', 'size', 'measurements', 'flaws'] as const;

/** Lower case, without accents or apostrophes, so "levis pulover" finds "Levi's pulóver". */
const searchForm = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘`´]/g, '')
    .toLowerCase();

/**
 * Every word of the query must appear in one of the fields a person would look an item up by.
 * In a query of several words, a very short one ("m") has to start a word.
 */
export function itemMatchesQuery(item: Item, query: string): boolean {
  const words = searchForm(query).split(/\s+/).filter(Boolean);
  const text = searchForm(SEARCHABLE_FIELDS.map((field) => item[field] ?? '').join(' \n '));
  const starts = text.split(/[^\p{L}\p{N}]+/u);
  return words.every((word) =>
    words.length > 1 && word.length <= 2 ? starts.some((s) => s.startsWith(word)) : text.includes(word),
  );
}

export type ItemFilters = {
  brand: string | null;
  size: string | null;
  condition: ItemCondition | null;
  category: ItemVintedCategory | null;
};

export const NO_FILTERS: ItemFilters = { brand: null, size: null, condition: null, category: null };

/** An item matches when it agrees with every filter that is set (`null` filters match anything). */
export function itemMatchesFilters(item: Item, filters: ItemFilters): boolean {
  return (
    (filters.brand === null || item.brand === filters.brand) &&
    (filters.size === null || item.size === filters.size) &&
    (filters.condition === null || item.condition === filters.condition) &&
    (filters.category === null || item.category === filters.category)
  );
}

/** Distinct, sorted values of a text field among the given items (blanks excluded). */
function distinctValues(items: Item[], field: 'brand' | 'size'): string[] {
  const values = new Set<string>();
  for (const item of items) {
    const value = item[field];
    if (value) values.add(value);
  }
  return [...values].sort((a, b) => a.localeCompare(b));
}

/** Distinct Vinted categories among items, sorted by display path. */
function distinctCategories(items: Item[]): { value: ItemVintedCategory; label: string }[] {
  const byId = new Map<ItemVintedCategory, string>();
  for (const item of items) {
    if (!item.category || byId.has(item.category)) continue;
    const entry = vintedCategoryById(item.category);
    byId.set(item.category, entry?.path ?? item.category);
  }
  return [...byId.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Values available to filter by, given the items in the current status tab. */
export function filterOptions(items: Item[]): {
  brands: string[];
  sizes: string[];
  categories: { value: ItemVintedCategory; label: string }[];
} {
  return {
    brands: distinctValues(items, 'brand'),
    sizes: distinctValues(items, 'size'),
    categories: distinctCategories(items),
  };
}

export type ItemSort =
  | 'status_changed_desc'
  | 'status_changed_asc'
  | 'name_asc'
  | 'name_desc'
  | 'price_asc'
  | 'price_desc';

export const DEFAULT_ITEM_SORT: ItemSort = 'status_changed_desc';

const ITEM_SORT_KEYS: ItemSort[] = [
  'status_changed_desc',
  'status_changed_asc',
  'name_asc',
  'name_desc',
  'price_desc',
  'price_asc',
];

export function itemSortOptions(t: Translator): { value: ItemSort; label: string }[] {
  return ITEM_SORT_KEYS.map((value) => ({ value, label: t(`sort.${value}`) }));
}

/** Listed tab: bundle price, then listed, then cost. Sold tab: sold price. */
function sortPrice(item: Item, context: 'listed' | 'sold'): number | null {
  if (context === 'sold') return item.sold_for;
  return item.bundle_listed_for ?? item.listed_for ?? item.bought_for;
}

const compareTime = (a: string, b: string) => new Date(a).getTime() - new Date(b).getTime();

const compareName = (a: Item, b: Item) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

function comparePrice(a: Item, b: Item, ascending: boolean, context: 'listed' | 'sold') {
  const pa = sortPrice(a, context);
  const pb = sortPrice(b, context);
  const aMissing = pa == null;
  const bMissing = pb == null;
  if (aMissing && bMissing) return compareName(a, b);
  if (aMissing) return 1;
  if (bMissing) return -1;
  const diff = pa - pb;
  return ascending ? diff || compareName(a, b) : -diff || compareName(a, b);
}

/** Stable sort for list rows after search and filters. */
export function sortItems(items: Item[], sort: ItemSort, priceContext: 'listed' | 'sold'): Item[] {
  const out = [...items];
  out.sort((a, b) => {
    switch (sort) {
      case 'name_asc':
        return compareName(a, b);
      case 'name_desc':
        return compareName(b, a);
      case 'status_changed_asc':
        return compareTime(a.status_changed_at, b.status_changed_at) || compareName(a, b);
      case 'status_changed_desc':
        return compareTime(b.status_changed_at, a.status_changed_at) || compareName(a, b);
      case 'price_asc':
        return comparePrice(a, b, true, priceContext);
      case 'price_desc':
        return comparePrice(a, b, false, priceContext);
      default:
        return 0;
    }
  });
  return out;
}

function normalizeItem(row: Item): Item {
  return {
    ...row,
    bought_for: Number(row.bought_for),
    listed_for: toNumber(row.listed_for),
    sold_for: toNumber(row.sold_for),
    bundle_listed_for: toNumber(row.bundle_listed_for),
    item_photos: [...(row.item_photos ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((photo) => ({ ...photo, url: `${API_URL}${photo.url}` })),
  };
}

export async function fetchItems(
  statuses: ItemStatus[],
  orderBy: 'created_at' | 'sold_date',
): Promise<Item[]> {
  const rows = await api<Item[]>(`/items?status=${statuses.join(',')}&orderBy=${orderBy}`);
  return rows.map(normalizeItem);
}

export type SuggestCategoryInput = {
  name: string;
  brand?: string | null;
  size?: string | null;
  measurements?: string | null;
  flaws?: string | null;
  /** Client-generated id; lets the server read photos already uploaded for this item. */
  item_id?: string;
  /** Base64 JPEGs picked on this device but not saved yet (at most 3). */
  images?: string[];
};

/** Uses DeepSeek (same provider as Buy check) to suggest a category from the description and photos. */
export function suggestItemCategory(
  input: SuggestCategoryInput,
): Promise<{ category: ItemVintedCategory }> {
  return api('/items/suggest-category', {
    method: 'POST',
    body: {
      name: input.name.trim(),
      brand: input.brand?.trim() || null,
      size: input.size?.trim() || null,
      measurements: input.measurements?.trim() || null,
      flaws: input.flaws?.trim() || null,
      item_id: input.item_id ?? null,
      images: input.images,
    },
  });
}

/**
 * Creates or updates an item and syncs its photos. The id is generated by the
 * caller, so retrying after a failed save updates the same item.
 */
export async function saveItem({
  id,
  values,
  newPhotos,
  removedPhotos,
}: {
  id: string;
  values: ItemValues;
  newPhotos: LocalPhoto[];
  removedPhotos: ItemPhoto[];
}): Promise<void> {
  await api(`/items/${id}`, { method: 'PUT', body: values });

  for (const photo of removedPhotos) {
    await api(`/photos/${photo.id}`, { method: 'DELETE' });
  }

  // One at a time, in order, so the server assigns the positions in the order picked.
  for (const photo of newPhotos) {
    await api(`/items/${id}/photos`, { method: 'POST', body: { data: photo.base64 } });
  }
}

export async function markItemSold(id: string, soldFor: number, soldDate: string): Promise<void> {
  await api(`/items/${id}/sold`, {
    method: 'POST',
    body: { sold_for: soldFor, sold_date: soldDate },
  });
}

/** Every status the item has had, newest first. */
export function fetchStatusHistory(id: string): Promise<StatusChange[]> {
  return api<StatusChange[]>(`/items/${id}/history`);
}

export async function deleteItem(item: Item): Promise<void> {
  // The server removes the item's photos along with it.
  await api(`/items/${item.id}`, { method: 'DELETE' });
}

export function newItemId(): string {
  return randomUUID();
}

/**
 * Creates a bundle from the given items (they become listed) or, without `itemIds`,
 * changes an existing bundle's price. The id is generated by the caller.
 */
export async function saveBundle(id: string, listedFor: number, itemIds?: string[]): Promise<void> {
  await api(`/bundles/${id}`, {
    method: 'PUT',
    body: itemIds ? { listed_for: listedFor, item_ids: itemIds } : { listed_for: listedFor },
  });
}

/** Unbundles: the items stay listed with their own prices. */
export async function deleteBundle(id: string): Promise<void> {
  await api(`/bundles/${id}`, { method: 'DELETE' });
}

/**
 * Sells items the buyer bundled together: creates a new bundle from them and sells it in one
 * step. The id is generated by the caller; the server splits the price evenly.
 */
export async function sellItemsAsBundle(
  id: string,
  itemIds: string[],
  soldFor: number,
  soldDate: string,
): Promise<void> {
  await api(`/bundles/${id}/sold`, {
    method: 'POST',
    body: { item_ids: itemIds, sold_for: soldFor, sold_date: soldDate },
  });
}

/** Sells the bundle's unsold items; the server splits the price evenly between them. */
export async function markBundleSold(id: string, soldFor: number, soldDate: string): Promise<void> {
  await api(`/bundles/${id}/sold`, {
    method: 'POST',
    body: { sold_for: soldFor, sold_date: soldDate },
  });
}
