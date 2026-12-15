// SAMPLE DATA ONLY — invented properties for the prototype.
// Replace with a live provider (see provider.js) before real use.

const P = (id, line, zip, lat, lng, o) => ({
  id,
  address: { line, city: 'Sacramento', state: 'CA', zip },
  lat,
  lng,
  type: 'Single family',
  photos: [],
  ...o,
});

export const sampleProperties = [
  P('p01', '4512 J St', '95819', 38.5702, -121.4498, { status: 'off-market', price: null, lastSalePrice: 612000, lastSaleDate: '2017-06-14', beds: 3, baths: 2, sqft: 1840, lotSqft: 6100, yearBuilt: 1938 }),
  P('p02', '4630 J St', '95819', 38.5706, -121.4476, { status: 'sold', price: 1185000, date: '2026-10-02', beds: 3, baths: 2, sqft: 1910, lotSqft: 6200, yearBuilt: 1936, mls: '226004812' }),
  P('p03', '4401 McKinley Blvd', '95819', 38.5751, -121.4522, { status: 'sold', price: 1320000, date: '2026-09-18', beds: 4, baths: 2.5, sqft: 2240, lotSqft: 7000, yearBuilt: 1940, mls: '226003977' }),
  P('p04', '1220 44th St', '95819', 38.5689, -121.4531, { status: 'active', price: 1049000, date: '2026-11-21', beds: 3, baths: 1.5, sqft: 1650, lotSqft: 5600, yearBuilt: 1931, mls: '226006120' }),
  P('p05', '1415 46th St', '95819', 38.5671, -121.4489, { status: 'sold', price: 968000, date: '2026-08-29', beds: 2, baths: 2, sqft: 1520, lotSqft: 5400, yearBuilt: 1928, mls: '226002954' }),
  P('p06', '4720 H St', '95819', 38.5733, -121.4451, { status: 'pending', price: 1275000, date: '2026-11-08', beds: 4, baths: 3, sqft: 2105, lotSqft: 6500, yearBuilt: 1947, mls: '226005733' }),
  P('p07', '5020 Folsom Blvd', '95819', 38.5641, -121.4417, { status: 'sold', price: 899000, date: '2026-07-11', beds: 3, baths: 2, sqft: 1580, lotSqft: 5000, yearBuilt: 1951, mls: '226001882' }),
  P('p08', '4300 Moraga Way', '95819', 38.5775, -121.4558, { status: 'sold', price: 1410000, date: '2026-10-24', beds: 4, baths: 3, sqft: 2380, lotSqft: 7800, yearBuilt: 1939, mls: '226005104' }),
  P('p09', '1601 Elvas Ave', '95819', 38.5662, -121.4562, { status: 'active', price: 1125000, date: '2026-12-03', beds: 3, baths: 2, sqft: 1795, lotSqft: 5900, yearBuilt: 1934, mls: '226006588' }),
  P('p10', '4815 Monterey Way', '95819', 38.5760, -121.4440, { status: 'sold', price: 1240000, date: '2026-06-30', beds: 3, baths: 2.5, sqft: 2010, lotSqft: 6800, yearBuilt: 1941, mls: '226001433' }),
  P('p11', '4160 C St', '95819', 38.5788, -121.4601, { status: 'sold', price: 1015000, date: '2026-09-05', beds: 3, baths: 2, sqft: 1702, lotSqft: 5500, yearBuilt: 1926, mls: '226003250' }),
  P('p12', '1050 Santa Ynez Way', '95816', 38.5710, -121.4588, { status: 'active', price: 1395000, date: '2026-11-30', beds: 4, baths: 3, sqft: 2290, lotSqft: 7100, yearBuilt: 1937, mls: '226006441' }),
  P('p13', '5225 Carlson Dr', '95819', 38.5655, -121.4380, { status: 'sold', price: 845000, date: '2026-08-12', beds: 3, baths: 1, sqft: 1430, lotSqft: 6000, yearBuilt: 1950, mls: '226002417' }),
  P('p14', '4900 T St', '95819', 38.5618, -121.4459, { status: 'sold', price: 1090000, date: '2026-10-15', beds: 3, baths: 2, sqft: 1880, lotSqft: 5800, yearBuilt: 1948, mls: '226004566' }),
  P('p15', '1301 San Antonio Way', '95819', 38.5722, -121.4410, { status: 'sold', price: 1165000, date: '2026-11-01', beds: 3, baths: 2, sqft: 1960, lotSqft: 6400, yearBuilt: 1942, mls: '226005390' }),
  P('p16', '3925 Folsom Blvd', '95816', 38.5640, -121.4625, { status: 'active', price: 789000, date: '2026-12-09', beds: 2, baths: 1, sqft: 1210, lotSqft: 4200, yearBuilt: 1925, mls: '226006702' }),
  P('p17', '4520 Rosemont Ave', '95819', 38.5696, -121.4440, { status: 'sold', price: 1295000, date: '2026-09-27', beds: 4, baths: 2, sqft: 2150, lotSqft: 6900, yearBuilt: 1939, mls: '226004188' }),
  P('p18', '2018 47th St', '95819', 38.5600, -121.4502, { status: 'off-market', price: null, lastSalePrice: 530000, lastSaleDate: '2014-03-22', beds: 3, baths: 2, sqft: 1690, lotSqft: 5700, yearBuilt: 1946 }),
];