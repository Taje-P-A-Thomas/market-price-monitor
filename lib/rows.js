import { fail } from '@pillar/core/route';
// Accepts [{store, product, price, date}] from an upload; keeps them as short strings.
/**
 * @param {unknown} rows
 * @returns {Required<import('./types.js').RawRow>[]}
 */
export function cleanUpload(rows) {
  if (!Array.isArray(rows) || !rows.length) throw fail(400, 'The file has no data rows.');
  if (rows.length > 20000) throw fail(400, 'Upload up to 20,000 rows at a time.');
  /** @param {unknown} v */
  const s = (v) => (v == null ? '' : String(v).slice(0, 120));
  return rows.map((/** @type {Record<string, unknown> | null | undefined} */ r) => ({
    store: s(r?.store),
    product: s(r?.product),
    price: s(r?.price),
    date: s(r?.date),
  }));
}
/** @param {unknown} v @returns {string[]} */
export const aliasList = (v) =>
  [
    ...new Set(
      (Array.isArray(v) ? v : String(v ?? '').split(/\n|;/))
        .map((a) => String(a).slice(0, 80))
        .filter((a) => a.trim()),
    ),
  ].slice(0, 50);
/** @param {unknown} v @returns {number | null} */
export const alertPct = (v) =>
  v === '' || v == null ? null : Math.min(100, Math.max(0, Number(v) || 0));
