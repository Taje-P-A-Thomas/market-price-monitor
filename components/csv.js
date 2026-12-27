// Small CSV reader that handles quoted fields, commas and newlines inside quotes.
/** @param {string} text @returns {string[][]} */
export function parseCSV(text) {
  /** @type {string[][]} */
  const rows = [];
  /** @type {string[]} */
  let row = [],
    f = '',
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',' || c === '\t') {
      row.push(f);
      f = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f);
      f = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}
/** @typedef {'store' | 'product' | 'price' | 'date'} Field */
/** @type {Record<Field, RegExp>} */
const GUESS = {
  store: /store|shop|retailer|merchant|outlet/i,
  product: /product|item|sku|name/i,
  price: /price|cost|amount/i,
  date: /date|day|scraped|time/i,
};
/**
 * Which column (by index, -1 for none) most likely holds each field.
 * @param {string[]} header
 * @returns {Record<Field, number>}
 */
export function guessMap(header) {
  const m = /** @type {Record<Field, number>} */ ({});
  for (const k of /** @type {Field[]} */ (Object.keys(GUESS))) {
    const i = header.findIndex((h, j) => GUESS[k].test(h) && !Object.values(m).includes(j));
    m[k] = i;
  }
  return m;
}
