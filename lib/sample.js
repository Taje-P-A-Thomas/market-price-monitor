import { rng } from '@pillar/core/fmt';
/** @type {Array<[string, string[]]>} standard name, spellings seen in the feed */
export const STORES = [
  ['Hilltop Mart', ['hilltop mart ', 'HILLTOP MART', 'Hill Top Mart']],
  ['Harbour Grocers', ['harbour grocers', 'Harbour Grocers Ltd', 'HARBOUR GROCER']],
  ['Bayview Supermarket', ['Bayview Supermkt', 'bayview supermarket', 'Bay View Supermarket']],
  ['Valley Foods', ['valley foods', ' Valley Foods', 'VALLEY FOODS']],
  ['Eastside Wholesale', ['eastside wholesale', 'East Side Wholesale', 'EASTSIDE WHSL']],
];
/** @type {Array<[string, string, number]>} name, category, typical price in JMD */
export const PRODUCTS = [
  ['Rice 2kg', 'Staples', 780],
  ['Flour 2kg', 'Staples', 640],
  ['Sugar 2kg', 'Staples', 590],
  ['Cooking oil 1L', 'Staples', 720],
  ['Chicken per lb', 'Protein', 560],
  ['Eggs (dozen)', 'Protein', 890],
  ['Milk 1L', 'Dairy', 430],
  ['Bread loaf', 'Staples', 480],
];
/** @param {number} v */
const n0 = (v) => Math.round(v).toLocaleString('en-US');
/** One of three date formats, picked by s (0 to 1). @param {Date} d @param {number} s */
function fmtDate(d, s) {
  const dd = String(d.getUTCDate()).padStart(2, '0'),
    mm = String(d.getUTCMonth() + 1).padStart(2, '0'),
    y = d.getUTCFullYear();
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][
    d.getUTCMonth()
  ];
  return s < 0.6 ? `${y}-${mm}-${dd}` : s < 0.85 ? `${dd}/${mm}/${y}` : `${mon} ${+dd} ${y}`;
}
// A messy, fictional scraped feed: inconsistent names, price formats, dates, duplicates, typos.
/** @param {{ seed?: number, weeks?: number, start?: string }} [opts] start: first Monday, YYYY-MM-DD */
export function sampleFeed({ seed = 7, weeks = 12, start } = {}) {
  const R = rng(seed);
  const s0 = start
    ? new Date(start + 'T00:00:00Z')
    : (() => {
        const d = new Date();
        d.setUTCHours(0, 0, 0, 0);
        d.setUTCDate(d.getUTCDate() - d.getUTCDay() + 1 - weeks * 7);
        return d;
      })();
  /** @type {{ store: string, product: string, price: string, date: string }[]} */
  const rows = [];
  const smult = STORES.map(() => 0.92 + R() * 0.18);
  for (let w = 0; w < weeks; w++) {
    const d = new Date(s0.getTime() + w * 7 * 864e5);
    STORES.forEach((s, si) =>
      PRODUCTS.forEach((p, pi) => {
        const trend = 1 + w * (0.002 + pi * 0.0012) + (pi === 4 && w > weeks / 2 ? 0.05 : 0);
        const pr = Math.round((p[2] * smult[si] * trend * (1 + (R() - 0.5) * 0.05)) / 5) * 5;
        const r = R();
        let ps;
        if (r < 0.04) ps = R() < 0.5 ? '' : 'N/A';
        else if (r < 0.055) ps = 'J$' + n0(pr * 10) + '.00';
        else if (r < 0.065) ps = String(Math.round(pr / 10));
        else if (r < 0.14) ps = 'USD ' + (pr / 157.5).toFixed(2);
        else {
          const f = R();
          ps =
            f < 0.4 ? 'J$' + n0(pr) + '.00' : f < 0.7 ? '$' + pr : f < 0.9 ? n0(pr) : pr + ' JMD';
        }
        const row = {
          store: R() < 0.45 ? s[1][Math.floor(R() * 3)] : s[0],
          product: p[0],
          price: ps,
          date: fmtDate(d, R()),
        };
        rows.push(row);
        if (R() < 0.05) rows.push({ ...row });
      }),
    );
  }
  return rows;
}
