const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const num0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const money = (n) => (n == null ? '—' : usd0.format(n));
export const number = (n) => (n == null ? '—' : num0.format(n));

/** $1.25M / $845K style for tight spaces. */
export function moneyShort(n) {
  if (n == null) return '—';
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return usd0.format(n);
}

export const pricePerSqft = (p) => (p.price && p.sqft ? Math.round(p.price / p.sqft) : null);

export function date(iso) {
  if (!iso) return '—';
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function median(values) {
  const v = values.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export const statusLabel = { sold: 'Sold', active: 'For sale', pending: 'Pending', 'off-market': 'Off market' };