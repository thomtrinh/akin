import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankComparables, sameHouse } from '../server/data.js';
import { parseAddress, streetKey } from '../server/address.js';
import { sourceFor } from '../server/sources/index.js';

test('parses a full address', () => {
  assert.deepEqual(parseAddress('4512 N Bay Shore Dr #2, Naples, FL 34102'), {
    number: '4512', street: 'N Bay Shore Dr', unit: '2', city: 'Naples', state: 'FL', zip: '34102',
  });
  assert.equal(parseAddress('12 Elm Street Apt 4B, Naples, FL 34102-1234').unit, '4B');
  assert.equal(parseAddress('12 Elm Street Apt 4B, Naples, FL 34102-1234').zip, '34102');
});

test('street names compare the same however they are written', () => {
  assert.equal(streetKey('North Bay Shore Drive'), streetKey('N. Bay Shore Dr'));
  assert.notEqual(streetKey('Bay Shore Dr'), streetKey('Gulf Shore Dr'));
  assert.ok(sameHouse('4512 North Bay Shore Drive, Naples, FL 34102', '4512 N Bay Shore Dr, Naples, FL 34102'));
  assert.ok(!sameHouse('4512 N Bay Shore Dr #2, Naples, FL 34102', '4512 N Bay Shore Dr #3, Naples, FL 34102'));
});

const subject = { id: '1 Main St, Naples, FL 34102', lat: 26.14, lng: -81.79 };
const home = (id, dLat, o = {}) => ({ id, lat: 26.14 + dLat, lng: -81.79, price: 1, status: 'sold', date: '2026-01-01', ...o });

test('ranking: one entry per house, subject left out, closest first, within the radius', () => {
  const out = rankComparables(subject, [
    home('1 Main Street, Naples, FL 34102', 0.001), // the subject, written differently
    home('3 Oak St, Naples, FL 34102', 0.02),
    home('2 Oak St, Naples, FL 34102', 0.01, { date: '2025-06-01' }),
    home('2 Oak St, Naples, FL 34102', 0.01, { status: 'active', date: '2026-11-01' }),
    home('2 Oak St, Naples, FL 34102', 0.01, { date: '2026-10-01' }),
    home('9 Far Rd, Naples, FL 34102', 2), // ~138 mi
    home('4 No Price Ln, Naples, FL 34102', 0.005, { price: null }),
  ], { radiusMiles: 100, limit: 10 });
  assert.deepEqual(out.map((p) => p.id), ['2 Oak St, Naples, FL 34102', '3 Oak St, Naples, FL 34102']);
  assert.equal(out[0].status, 'active'); // a current listing beats past sales
  assert.ok(out[0].distance > 0.6 && out[0].distance < 0.8);
});

test('source choice from settings', () => {
  assert.equal(sourceFor({}).name, 'RentCast');
  assert.equal(sourceFor({ DATA_PROVIDER: 'mls' }).name, 'Bridge');
  assert.equal(sourceFor({ DATA_PROVIDER: 'mls', MLS_NAME: 'SWFLA MLS' }).name, 'SWFLA MLS');
  assert.throws(() => sourceFor({ DATA_PROVIDER: 'mls', MLS_PLATFORM: 'nope' }), (e) => e.status === 503);
  assert.throws(() => sourceFor({ DATA_PROVIDER: 'zzz' }), (e) => e.status === 503);
});
