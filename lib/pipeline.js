// The cleaning pipeline. Pure functions, run on the server and previewed in the browser.
/** @typedef {import('./types.js').WorkRow} WorkRow */
/** @typedef {import('./types.js').RawRow} RawRow */
/** @typedef {ReturnType<typeof cleanConfig>} Config */
/** @type {Config} */
export const DEFAULT_CONFIG = {
  normalise: true,
  parse_price: true,
  dates: true,
  dedupe: true,
  drop_missing: true,
  outliers: true,
  rate: 157.5,
  method: 'iqr',
  k: 1.5,
  action: 'flag',
};
/** @typedef {'normalise' | 'parse_price' | 'dates' | 'dedupe' | 'drop_missing' | 'outliers'} StepKey */
/** @type {[StepKey, string, string][]} step, title, what it does */
export const STEPS = [
  [
    'normalise',
    'Match store names',
    'Maps spelling variants to one store name using your alias list.',
  ],
  ['parse_price', 'Parse prices', 'Reads J$, $, "JMD" and USD values; converts USD at your rate.'],
  ['dates', 'Standardise dates', 'Reads 2026-09-07, 07/09/2026 and "Sep 7 2026" as one date.'],
  ['dedupe', 'Remove duplicates', 'Keeps one row per store, product and date.'],
  ['drop_missing', 'Drop unusable rows', 'Removes rows with no readable price or date.'],
  ['outliers', 'Detect outliers', 'Checks each product against its own price spread.'],
];
/**
 * Pipeline settings with every field present and in range.
 * @param {Record<string, unknown>} [c]
 */
export function cleanConfig(c = {}) {
  /** @param {StepKey} k @returns {boolean} */
  const b = (k) => (c[k] === undefined ? DEFAULT_CONFIG[k] : !!c[k]);
  /** @param {'rate' | 'k'} k @param {number} lo @param {number} hi @returns {number} */
  const n = (k, lo, hi) => {
    const v = Number(c[k]);
    return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : DEFAULT_CONFIG[k];
  };
  return {
    normalise: b('normalise'),
    parse_price: b('parse_price'),
    dates: b('dates'),
    dedupe: b('dedupe'),
    drop_missing: b('drop_missing'),
    outliers: b('outliers'),
    rate: n('rate', 1, 10000),
    method: /** @type {'iqr' | 'z'} */ (c.method === 'z' ? 'z' : 'iqr'),
    k: n('k', 0.5, 5),
    action: /** @type {'flag' | 'remove'} */ (c.action === 'remove' ? 'remove' : 'flag'),
  };
}
/** @param {unknown} s */
const norm = (s) =>
  String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
/**
 * Every spelling (trimmed, lower case) to its standard store name.
 * @param {{ canonical: string, aliases?: string[] }[]} stores
 * @returns {Map<string, string>}
 */
export function aliasMap(stores) {
  /** @type {Map<string, string>} */
  const m = new Map();
  for (const s of stores) {
    m.set(norm(s.canonical), s.canonical);
    for (const a of s.aliases || []) m.set(norm(a), s.canonical);
  }
  return m;
}
/**
 * A price as J$, or null when it can't be read. US$ prices are converted at rate.
 * @param {unknown} raw
 * @param {number} rate
 * @returns {number | null}
 */
export function parsePrice(raw, rate) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s || /^n\/?a$|^-+$/i.test(s)) return null;
  const usd = /usd|us\$/i.test(s);
  const n = parseFloat(s.replace(/,/g, '').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return usd ? n * rate : n;
}
/** @type {Record<string, number>} */
const MON = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};
/** @param {unknown} raw @returns {string | null} YYYY-MM-DD */
export function parseDate(raw) {
  const s = String(raw ?? '').trim();
  let m;
  /** @param {number} y @param {number} mo @param {number} d */
  const mk = (y, mo, d) => {
    const x = new Date(Date.UTC(y, mo, d));
    return x.getUTCMonth() === mo && x.getUTCDate() === d && y > 1990 && y < 2100
      ? x.toISOString().slice(0, 10)
      : null;
  };
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return mk(+m[1], +m[2] - 1, +m[3]);
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return mk(+m[3], +m[2] - 1, +m[1]);
  if (
    (m = s.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/)) &&
    MON[m[1].toLowerCase()] != null
  )
    return mk(+m[3], MON[m[1].toLowerCase()], +m[2]);
  return null;
}
/** @param {number[]} a */
function stats(a) {
  const s = [...a].sort((x, y) => x - y);
  const q = (/** @type {number} */ p) => {
    const i = (s.length - 1) * p,
      lo = Math.floor(i);
    return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
  };
  const mean = a.reduce((x, y) => x + y, 0) / a.length;
  const sd = Math.sqrt(a.reduce((x, y) => x + (y - mean) ** 2, 0) / a.length);
  return { q1: q(0.25), q3: q(0.75), med: q(0.5), mean, sd };
}
/** @param {Record<string, number>} o */
const avg = (o) => {
  const v = Object.values(o);
  return v.reduce((a, b) => a + b, 0) / v.length;
};
// Four standard data-quality dimensions, each 0–1.
/**
 * Four standard data-quality dimensions, each 0 to 1.
 * @param {(RawRow & Partial<WorkRow>)[]} rows
 * @param {Set<string>} known standard store names
 * @param {boolean} clean whether the rows have been through the pipeline
 * @returns {import('./types.js').Quality}
 */
export function quality(rows, known, clean) {
  const n = rows.length || 1;
  const price = (/** @type {RawRow & Partial<WorkRow>} */ r) =>
    clean ? r.price_jmd : parsePrice(r.price, 157.5);
  const keys = new Set(
    rows.map((r) =>
      clean ? `${r.store}|${r.product}|${r.day}` : `${norm(r.store)}|${norm(r.product)}|${r.date}`,
    ),
  );
  const q = {
    completeness: rows.filter((r) => price(r) != null && (clean ? r.day : r.date)).length / n,
    validity:
      rows.filter((r) =>
        clean
          ? r.day && Number(r.price_jmd) > 0
          : /^\d{4}-\d{2}-\d{2}$/.test(String(r.date).trim()) &&
            /^\d+(\.\d+)?$/.test(String(r.price).trim()),
      ).length / n,
    uniqueness: keys.size / n,
    consistency: rows.filter((r) => known.has(String(r.store ?? '').trim())).length / n,
  };
  return { ...q, overall: avg(q) };
}
// raw: [{store, product, price, date}], stores: [{canonical, aliases}], products: [{name, category}]
/**
 * @param {RawRow[]} raw
 * @param {{ canonical: string, aliases?: string[] }[]} stores
 * @param {{ name: string, category: string }[]} products
 * @param {Record<string, unknown>} [config]
 */
export function runPipeline(raw, stores, products, config) {
  const c = cleanConfig(config);
  const t0 = Date.now();
  /** @type {import('./types.js').LogLine[]} */
  const log = [];
  /** @param {string} step @param {string} text @param {import('./types.js').LogLine['level']} [level] */
  const L = (step, text, level = 'ok') => log.push({ step, text, level });
  const amap = aliasMap(stores);
  const known = new Set(stores.map((s) => s.canonical));
  const cat = new Map(products.map((p) => [norm(p.name), p]));
  L('extract', `${raw.length} rows read from the dataset`, 'info');
  /** @type {WorkRow[]} */
  let rows = raw.map((r, i) => ({
    src: i + 1,
    store: String(r.store ?? '').trim(),
    product: String(r.product ?? '').trim(),
    price: r.price,
    date: r.date,
  }));
  if (c.normalise) {
    let fixed = 0;
    /** @type {Set<string>} */
    const unknown = new Set();
    rows.forEach((r) => {
      const to = amap.get(norm(r.store));
      if (to) {
        if (to !== r.store) fixed++;
        r.store = to;
      } else unknown.add(r.store);
    });
    L(
      'normalise',
      `${fixed} store names matched to a standard name` +
        (unknown.size ? `; ${unknown.size} name(s) not in your alias list` : ''),
      unknown.size ? 'warn' : 'ok',
    );
  }
  rows.forEach((r) => {
    const p = cat.get(norm(r.product));
    if (p) r.product = p.name;
    r.category = p ? p.category : 'Other';
  });
  let usd = 0;
  rows.forEach((r) => {
    if (c.parse_price) {
      if (/usd|us\$/i.test(String(r.price ?? ''))) usd++;
      r.price_jmd = parsePrice(r.price, c.rate);
    } else
      r.price_jmd = /^\d+(\.\d+)?$/.test(String(r.price ?? '').trim()) ? Number(r.price) : null;
  });
  if (c.parse_price) L('parse_price', `prices read; ${usd} US$ values converted at J$${c.rate}`);
  else
    L(
      'parse_price',
      `skipped: only plain numbers kept (${rows.filter((r) => r.price_jmd == null).length} unreadable)`,
      'warn',
    );
  let badDate = 0;
  rows.forEach((r) => {
    r.day = c.dates
      ? parseDate(r.date)
      : /^\d{4}-\d{2}-\d{2}$/.test(String(r.date ?? '').trim())
        ? String(r.date).trim()
        : null;
    if (!r.day) badDate++;
  });
  L(
    'dates',
    c.dates
      ? `dates standardised; ${badDate} unreadable`
      : `skipped: ${badDate} rows not in YYYY-MM-DD`,
    c.dates && !badDate ? 'ok' : 'warn',
  );
  if (c.dedupe) {
    const seen = new Set(),
      b = rows.length;
    rows = rows.filter((r) => {
      const k = `${r.store}|${r.product}|${r.day || r.date}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    L('dedupe', `${b - rows.length} duplicate rows removed`);
  }
  if (c.drop_missing) {
    const b = rows.length;
    rows = rows.filter((r) => r.price_jmd != null && r.day);
    L(
      'drop_missing',
      `${b - rows.length} rows without a usable price or date removed`,
      b - rows.length ? 'ok' : 'info',
    );
  }
  /** @type {WorkRow[]} */
  const outliers = [];
  if (c.outliers) {
    // Rows with a price, by product.
    /** @type {Map<string, (WorkRow & { price_jmd: number })[]>} */
    const by = new Map();
    rows.forEach((r) => {
      if (r.price_jmd != null) {
        if (!by.has(r.product)) by.set(r.product, []);
        /** @type {(WorkRow & { price_jmd: number })[]} */ (by.get(r.product)).push(
          /** @type {WorkRow & { price_jmd: number }} */ (r),
        );
      }
    });
    for (const [, pr] of by) {
      if (pr.length < 5) continue;
      const s = stats(pr.map((r) => r.price_jmd));
      pr.forEach((r) => {
        let why = '';
        if (c.method === 'iqr') {
          const iqr = s.q3 - s.q1,
            lo = s.q1 - c.k * iqr,
            hi = s.q3 + c.k * iqr;
          if (r.price_jmd < lo || r.price_jmd > hi)
            why = `outside J$${Math.round(lo)}–${Math.round(hi)} (median J$${Math.round(s.med)})`;
        } else {
          const z = s.sd ? (r.price_jmd - s.mean) / s.sd : 0;
          if (Math.abs(z) > c.k + 1.5)
            why = `z-score ${z.toFixed(1)} (mean J$${Math.round(s.mean)})`;
        }
        if (why) {
          r.outlier = true;
          r.why = why;
          outliers.push(r);
        }
      });
    }
    if (c.action === 'remove') rows = rows.filter((r) => !r.outlier);
    L(
      'outliers',
      `${outliers.length} outliers found by ${c.method === 'iqr' ? `IQR (k = ${c.k})` : `z-score (|z| > ${(c.k + 1.5).toFixed(1)})`}, ${c.action === 'remove' ? 'removed' : 'flagged'}`,
      outliers.length ? 'warn' : 'ok',
    );
  }
  L('load', `${rows.length} clean rows ready to load`, 'info');
  return {
    config: c,
    rows,
    outliers,
    log,
    before: quality(raw, known, false),
    after: quality(rows, known, true),
    ms: Date.now() - t0,
  };
}
