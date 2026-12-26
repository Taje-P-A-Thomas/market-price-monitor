import { fail } from '@pillar/core/route';
// Accepts [{store, product, price, date}] from an upload; keeps them as short strings.
export function cleanUpload(rows) {
  if (!Array.isArray(rows) || !rows.length) throw fail(400, 'The file has no data rows.');
  if (rows.length > 20000) throw fail(400, 'Upload up to 20,000 rows at a time.');
  const s = (v) => (v == null ? '' : String(v).slice(0, 120));
  return rows.map((r) => ({
    store: s(r?.store),
    product: s(r?.product),
    price: s(r?.price),
    date: s(r?.date),
  }));
}
export const aliasList = (v) =>
  [
    ...new Set(
      (Array.isArray(v) ? v : String(v ?? '').split(/\n|;/))
        .map((a) => String(a).slice(0, 80))
        .filter((a) => a.trim()),
    ),
  ].slice(0, 50);
export const alertPct = (v) =>
  v === '' || v == null ? null : Math.min(100, Math.max(0, Number(v) || 0));
