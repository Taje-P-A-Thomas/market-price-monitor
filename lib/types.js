// Shapes of the records this app reads and sends (type checking only; nothing here runs).
// Prices are in Jamaican dollars.

/** A row as scraped or uploaded, before cleaning. Every field may be messy or missing. */
/** @typedef {{ store?: string, product?: string, price?: string | number | null, date?: string | null }} RawRow */

/**
 * A row as the pipeline works on it: the raw fields plus what each step adds.
 * @typedef {object} WorkRow
 * @property {number} src the row's line in the dataset (from 1)
 * @property {string} store
 * @property {string} product
 * @property {string | number | null | undefined} price as read
 * @property {string | null | undefined} date as read
 * @property {string} [category]
 * @property {number | null} [price_jmd]
 * @property {string | null} [day] YYYY-MM-DD
 * @property {boolean} [outlier]
 * @property {string} [why] why it is an outlier
 */

/** @typedef {import('./pipeline.js').Config} Config */
/** @typedef {{ step: string, text: string, level: 'ok' | 'info' | 'warn' }} LogLine */
/**
 * Data quality scores, each from 0 to 1.
 * @typedef {{ completeness: number, validity: number, uniqueness: number, consistency: number,
 *   overall: number }} Quality
 */

/** @typedef {{ id: number, canonical: string, aliases: string[] }} Store */
/** @typedef {{ id: number, name: string, category: string, alert_pct: number | null }} Product */
/** @typedef {{ id: number, name: string, source: string, row_count: number, created_at: string, runs: number }} DatasetRow */
/** @typedef {{ id: number, name: string, config: Config, is_default: boolean, updated_at: string }} Pipeline */

/**
 * A pipeline run in the list.
 * @typedef {object} RunRow
 * @property {number} id
 * @property {number | null} dataset_id
 * @property {string} dataset_name
 * @property {string} pipeline_name
 * @property {number} rows_in
 * @property {number} rows_out
 * @property {number} outliers
 * @property {number} ms
 * @property {Quality} quality_before
 * @property {Quality} quality_after
 * @property {string} created_at
 */
/** A whole run, with its settings and step log. */
/** @typedef {RunRow & { config: Config, log: LogLine[] }} Run */

/** @typedef {{ src: number, store: string, product: string, price_jmd: number, day: string, why: string }} OutlierRow */
/** @typedef {{ src: number, store: string, product: string, category: string, price_jmd: number | null, day: string | null, outlier: boolean }} PreviewRow */
/** @typedef {{ store: string, n: number, avg: number }} StoreSummary */
/** @typedef {{ run: Run, outliers: OutlierRow[], preview: PreviewRow[], summary: StoreSummary[] }} RunDetail */

/** A week's average price of one product at one store. */
/** @typedef {{ wk: string, category: string, product: string, store: string, avg: number, n: number }} WeeklyRow */
/**
 * @typedef {{ run: Run, weekly: WeeklyRow[], outliers: Omit<OutlierRow, 'src'>[], products: Product[] }} DashboardData
 */

/**
 * A dry run of the pipeline over a dataset (nothing saved).
 * @typedef {{ log: LogLine[], before: Quality, after: Quality, rows_in: number, rows_out: number,
 *   outliers: number, config: Config,
 *   sample: { store: string, product: string, price_jmd: number | null | undefined, day: string | null | undefined, why: string | undefined }[] }} Preview
 */
/** A dataset opened to look at its rows. */
/** @typedef {DatasetRow & { rows: RawRow[] }} Dataset */

export {};
