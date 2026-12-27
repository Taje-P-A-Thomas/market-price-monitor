export const APP = {
  id: 'etl-market-monitor',
  name: 'Market Price Monitor',
  icon: '🧹',
  tagline: 'Clean scraped prices, catch outliers',
  headline: 'Turn messy scraped price feeds into numbers you can trust.',
  lede:
    'Upload store price feeds as CSV, run a cleaning pipeline you control, and load the ' +
    'result into a database. Store names are matched, prices and dates are parsed, duplicates ' +
    'and outliers are caught, and every run is logged with before-and-after data quality.',
  features: [
    'CSV upload with column matching',
    'Configurable cleaning pipeline, saved as presets',
    'IQR and z-score outlier detection per product',
    'Run history with logs and quality scores',
    'Price dashboard: category index, basket by store, price alerts',
  ],
  brand: '#2563eb',
  brand2: '#1d4ed8',
  soft: '#eaf1ff',
  disclaimer:
    'Concept app. The sample stores, products and prices are fictional and generated for practice.',
  nav: [
    { href: '/', label: 'Dashboard' },
    { href: '/datasets', label: 'Datasets' },
    { href: '/pipeline', label: 'Pipeline' },
    { href: '/runs', label: 'Runs' },
    { href: '/reference', label: 'Stores & products' },
  ],
};
