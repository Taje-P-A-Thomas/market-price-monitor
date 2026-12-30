// The tables that hold each account's own records: used for "Download my data" and the
// owner view's record counts (see @pillar/core/account and @pillar/core/admin).
/** @type {import('@pillar/core/db').OwnedTable[]} */
export const OWNED = [
  { key: 'stores', label: 'Stores', table: 'etl_stores' },
  { key: 'products', label: 'Products', table: 'etl_products' },
  { key: 'datasets', label: 'Datasets', table: 'etl_datasets' },
  { key: 'pipelines', label: 'Pipelines', table: 'etl_pipelines' },
  { key: 'runs', label: 'Pipeline runs', table: 'etl_runs' },
  {
    key: 'clean_rows',
    label: 'Cleaned rows',
    table: 'etl_clean_rows',
    via: { column: 'run_id', parent: 'etl_runs' },
  },
];
