/** Distance and sort choices for the list of similar properties. */
import { dissimilarity } from './similarity.js';

/** Fixed distance choices, in miles. The largest is what gets fetched; smaller ones are filtered in the browser. */
export const DISTANCES = [0.25, 0.5, 1, 2, 3, 5, 10, 15, 25, 50, 75, 100];
export const DEFAULT_DISTANCE = 1;
export const MAX_DISTANCE = DISTANCES[DISTANCES.length - 1];
export const distanceLabel = (miles) => `${miles} mi`;

const byPrice = (dir) => (a, b) => {
  if (a.price == null) return b.price == null ? 0 : 1; // unknown prices go last either way
  if (b.price == null) return -1;
  return dir * (a.price - b.price);
};

export const SORTS = [
  { id: 'similar', label: 'Most similar', compare: (subject) => (a, b) => dissimilarity(subject, a) - dissimilarity(subject, b) },
  { id: 'price-asc', label: 'Price: low to high', compare: () => byPrice(1) },
  { id: 'price-desc', label: 'Price: high to low', compare: () => byPrice(-1) },
  { id: 'distance', label: 'Distance: closest first', compare: () => (a, b) => a.distance - b.distance },
];
export const DEFAULT_SORT = 'similar';

export function sortComps(subject, comps, sortId) {
  const sort = SORTS.find((s) => s.id === sortId) ?? SORTS[0];
  return [...comps].sort(sort.compare(subject));
}
