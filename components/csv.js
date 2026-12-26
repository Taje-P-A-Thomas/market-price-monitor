// Small CSV reader that handles quoted fields, commas and newlines inside quotes.
export function parseCSV(text) {
  const rows = [];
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
const GUESS = {
  store: /store|shop|retailer|merchant|outlet/i,
  product: /product|item|sku|name/i,
  price: /price|cost|amount/i,
  date: /date|day|scraped|time/i,
};
export function guessMap(header) {
  const m = {};
  for (const k of Object.keys(GUESS)) {
    const i = header.findIndex((h, j) => GUESS[k].test(h) && !Object.values(m).includes(j));
    m[k] = i;
  }
  return m;
}
