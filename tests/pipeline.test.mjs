import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import {
  parsePrice,
  parseDate,
  cleanConfig,
  aliasMap,
  runPipeline,
  quality,
} from '../lib/pipeline.js';
import { sampleFeed, STORES, PRODUCTS } from '../lib/sample.js';

register('./helpers/next-resolve.mjs', import.meta.url);
const { cleanUpload, aliasList, alertPct } = await import('../lib/rows.js');

const stores = [{ canonical: 'Hilltop Mart', aliases: ['HILLTOP MART', 'Hill Top Mart'] }];
const products = [{ name: 'Rice 2kg', category: 'Staples' }];

test('parsePrice reads Jamaican and US dollar formats', () => {
  assert.equal(parsePrice('J$1,250.00', 157.5), 1250);
  assert.equal(parsePrice('$780', 157.5), 780);
  assert.equal(parsePrice('640 JMD', 157.5), 640);
  assert.equal(parsePrice('USD 4.00', 157.5), 630);
  assert.equal(parsePrice('N/A', 157.5), null);
  assert.equal(parsePrice('', 157.5), null);
  assert.equal(parsePrice('-', 157.5), null);
});

test('parseDate reads three date styles and rejects impossible dates', () => {
  assert.equal(parseDate('2026-09-07'), '2026-09-07');
  assert.equal(parseDate('07/09/2026'), '2026-09-07');
  assert.equal(parseDate('Sep 7 2026'), '2026-09-07');
  assert.equal(parseDate('September 7, 2026'), '2026-09-07');
  assert.equal(parseDate('31/02/2026'), null);
  assert.equal(parseDate('yesterday'), null);
});

test('cleanConfig keeps settings in range', () => {
  const c = cleanConfig({ rate: 0, k: 99, method: 'z', action: 'remove', dedupe: false });
  assert.equal(c.rate, 1);
  assert.equal(c.k, 5);
  assert.equal(c.method, 'z');
  assert.equal(c.action, 'remove');
  assert.equal(c.dedupe, false);
  assert.equal(c.normalise, true);
});

test('aliasMap matches names regardless of case and spacing', () => {
  const m = aliasMap(stores);
  assert.equal(m.get('hill top mart'), 'Hilltop Mart');
  assert.equal(m.get('hilltop mart'), 'Hilltop Mart');
});

test('runPipeline cleans, de-duplicates and flags outliers', () => {
  const raw = [
    { store: 'HILLTOP MART', product: 'rice 2kg', price: 'J$780.00', date: '2026-09-07' },
    { store: 'Hill Top Mart', product: 'Rice 2kg', price: '$780', date: '07/09/2026' }, // duplicate
    { store: 'Hilltop Mart', product: 'Rice 2kg', price: 'USD 5.00', date: '2026-09-14' },
    { store: 'Hilltop Mart', product: 'Rice 2kg', price: '790', date: '2026-09-21' },
    { store: 'Hilltop Mart', product: 'Rice 2kg', price: '775', date: '2026-09-28' },
    { store: 'Hilltop Mart', product: 'Rice 2kg', price: '785', date: '2026-10-05' },
    { store: 'Hilltop Mart', product: 'Rice 2kg', price: '7800', date: '2026-10-12' }, // typo
    { store: 'Hilltop Mart', product: 'Rice 2kg', price: 'N/A', date: '2026-10-19' }, // unusable
  ];
  const r = runPipeline(raw, stores, products, {});
  assert.equal(r.rows.length, 6);
  assert.equal(r.rows[0].store, 'Hilltop Mart');
  assert.equal(r.rows[0].product, 'Rice 2kg');
  assert.equal(r.rows[0].category, 'Staples');
  assert.equal(r.rows[1].price_jmd, 787.5); // US$5 at J$157.50
  assert.equal(r.outliers.length, 1);
  assert.equal(r.outliers[0].price_jmd, 7800);
  assert.ok(r.after.overall > r.before.overall);
  assert.equal(r.after.uniqueness, 1);
  const removed = runPipeline(raw, stores, products, { action: 'remove' });
  assert.equal(removed.rows.length, 5);
});

test('quality scores a raw feed on four dimensions', () => {
  const known = new Set(['Hilltop Mart']);
  const q = quality(
    [
      { store: 'Hilltop Mart', product: 'Rice', price: '780', date: '2026-09-07' },
      { store: 'hilltop', product: 'Rice', price: 'J$780', date: '07/09/2026' },
    ],
    known,
    false,
  );
  assert.equal(q.completeness, 1);
  assert.equal(q.validity, 0.5);
  assert.equal(q.uniqueness, 1);
  assert.equal(q.consistency, 0.5);
  assert.equal(q.overall, 0.75);
});

test('sampleFeed is repeatable for a seed', () => {
  const a = sampleFeed({ seed: 3, weeks: 2, start: '2026-01-05' });
  const b = sampleFeed({ seed: 3, weeks: 2, start: '2026-01-05' });
  assert.deepEqual(a, b);
  assert.ok(a.length >= STORES.length * PRODUCTS.length * 2);
});

test('upload rows are checked and trimmed', () => {
  assert.throws(() => cleanUpload([]), /no data rows/);
  const [row] = cleanUpload([{ store: 'A', product: 'B', price: 5, date: null }]);
  assert.deepEqual(row, { store: 'A', product: 'B', price: '5', date: '' });
  assert.deepEqual(aliasList('One\nTwo;One; '), ['One', 'Two']);
  assert.equal(alertPct('150'), 100);
  assert.equal(alertPct(''), null);
});
