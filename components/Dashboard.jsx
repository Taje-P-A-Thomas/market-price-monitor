'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Kpi, Chart, Empty } from '@pillar/core/ui';
import { F, signed, noSept } from '@pillar/core/fmt';
import { useDateFormat } from '@pillar/core/date-format';

const CAT_COLORS = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2'];
/** @param {number[]} a */
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
/** @typedef {import('@/lib/types').WeeklyRow} WeeklyRow */
/** @param {{ data: import('@/lib/types').DashboardData | null, runs: import('@/lib/types').RunRow[] }} props */
export default function Dashboard({ data, runs }) {
  const df = useDateFormat();
  const router = useRouter();
  const [prod, setProd] = useState('__cat');
  if (!data)
    return (
      <>
        <PageHead title="Dashboard" />
        <Card>
          <Empty title="No runs yet">
            Add a dataset, then run the cleaning pipeline.{' '}
            <Link href="/datasets">Go to datasets</Link>
          </Empty>
        </Card>
      </>
    );
  const { run, weekly, outliers, products } = data;
  const weeks = [...new Set(weekly.map((r) => r.wk))].sort();
  if (!weeks.length)
    return (
      <>
        <PageHead title="Dashboard" />
        <Card>
          <Empty title="This run has no usable rows">
            Try a run with price and date parsing turned on.
          </Empty>
        </Card>
      </>
    );
  // There is at least one week from here on.
  const last = /** @type {string} */ (weeks.at(-1));
  const cats = [...new Set(weekly.map((r) => r.category))].sort();
  const prods = [...new Set(weekly.map((r) => r.product))].sort();
  const stores = [...new Set(weekly.map((r) => r.store))].sort();
  const avgOf = (/** @type {(r: WeeklyRow) => boolean} */ f) =>
    weeks.map((w) => mean(weekly.filter((r) => r.wk === w && f(r)).map((r) => r.avg)));
  const label = (/** @type {string} */ w) =>
    noSept(
      new Date(w + 'T00:00:00Z').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }),
    );
  let trend;
  if (prod === '__cat') {
    const series = cats.map((c, i) => {
      const d = avgOf((r) => r.category === c);
      const b = d.find(Number.isFinite);
      return {
        name: `${c} index`,
        color: CAT_COLORS[i % 6],
        data: d.map((v) => (Number.isFinite(v) && b ? (v / b) * 100 : 100)),
      };
    });
    const all = series.flatMap((s) => s.data);
    trend = {
      series,
      yFmt: (/** @type {number} */ v) => v.toFixed(0),
      yMin: Math.floor(Math.min(95, ...all)),
      yMax: Math.ceil(Math.max(110, ...all)),
      refLines: [{ v: 100, label: 'First week = 100', color: '#94a3b8' }],
      pl: 40,
    };
  } else {
    const series = [
      {
        name: `${prod}, all stores`,
        color: '#2563eb',
        data: avgOf((r) => r.product === prod),
        area: true,
        w: 3,
      },
      ...stores.map((s, i) => ({
        name: s,
        color: ['#94a3b8', '#a3a3a3', '#cbd5e1', '#9ca3af', '#d1d5db', '#b0b7c3'][i % 6],
        data: avgOf((r) => r.product === prod && r.store === s),
        w: 1.2,
      })),
    ];
    const vals = series.flatMap((s) => s.data).filter(Number.isFinite);
    trend = {
      series: series.map((s) => ({
        ...s,
        data: s.data.map((v, i) => (Number.isFinite(v) ? v : series[0].data[i])),
      })),
      yFmt: (/** @type {number} */ v) => 'J$' + F.n(v),
      pl: 62,
      yMin: Math.floor((Math.min(...vals) * 0.95) / 10) * 10,
      yMax: Math.ceil((Math.max(...vals) * 1.03) / 10) * 10,
    };
  }
  // Basket: one of each product, average price in the latest week; a missing price falls back to the all-store average.
  const lastRows = weekly.filter((r) => r.wk === last);
  const fallback = Object.fromEntries(
    prods.map((p) => [p, mean(lastRows.filter((r) => r.product === p).map((r) => r.avg))]),
  );
  const basket = stores.map((s) =>
    prods.reduce((a, p) => {
      const x = lastRows.find((r) => r.store === s && r.product === p);
      const v = x ? x.avg : fallback[p];
      return a + (Number.isFinite(v) ? v : 0);
    }, 0),
  );
  const lo = Math.min(...basket),
    hi = Math.max(...basket);
  const change = prods.map((p) => {
    const d = avgOf((r) => r.product === p).filter(Number.isFinite);
    return d.length > 1 ? (d[d.length - 1] / d[0] - 1) * 100 : 0;
  });
  const alertOf = Object.fromEntries(products.map((p) => [p.name, p.alert_pct]));
  const alerts = prods
    .map((p, i) => ({ p, c: change[i], t: alertOf[p] }))
    .filter((x) => x.t != null && x.c > x.t);
  const qa = run.quality_after.overall,
    qb = run.quality_before.overall;
  return (
    <>
      <PageHead
        title="Price dashboard"
        sub={`From run #${run.id}: ${run.dataset_name}, cleaned with "${run.pipeline_name}" on ${F.dt(run.created_at, df)}.`}
      >
        <select
          value={run.id}
          onChange={(e) => router.push(`/?run=${e.target.value}`)}
          aria-label="Choose a run"
          style={{ width: 'auto' }}
        >
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              Run #{r.id} · {r.pipeline_name}
            </option>
          ))}
        </select>
        <Link className="btn ghost" href={`/runs/${run.id}`}>
          Run details
        </Link>
      </PageHead>
      <div className="grid g4">
        <Kpi
          label="Rows in → out"
          value={`${F.n(run.rows_in)} → ${F.n(run.rows_out)}`}
          note={`${F.n(run.rows_in - run.rows_out)} dropped`}
        />
        <Kpi
          label="Outliers"
          value={run.outliers}
          note={
            run.config.action === 'remove'
              ? 'removed from the data'
              : 'flagged, left out of averages'
          }
          tone={run.outliers ? 'warn' : 'ok'}
        />
        <Kpi
          label="Data quality"
          value={F.p(qa, 0)}
          note={`from ${F.p(qb, 0)} in the raw feed`}
          tone={qa > 0.95 ? 'ok' : 'warn'}
        />
        <Kpi
          label={`Average basket, week of ${label(last)}`}
          value={F.m(mean(basket), 'JMD')}
          note={`${prods.length} items, ${stores.length} stores`}
        />
      </div>
      {alerts.length > 0 && (
        <div className="callout warn" style={{ marginTop: 16 }}>
          <b>Price alerts:</b>{' '}
          {alerts.map((a) => `${a.p} up ${a.c.toFixed(1)}% (your limit ${a.t}%)`).join(' · ')}.{' '}
          <Link href="/reference">Change limits</Link>
        </div>
      )}
      <div className="grid g2" style={{ marginTop: 16 }}>
        <Card
          title="Price trend"
          right={
            <select
              value={prod}
              onChange={(e) => setProd(e.target.value)}
              style={{ width: 'auto' }}
            >
              <option value="__cat">Category index</option>
              {prods.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          }
        >
          <Chart kind="line" labels={weeks.map(label)} {...trend} />
        </Card>
        <Card
          title={`Basket cost by store, week of ${label(last)}`}
          sub="One of each product. Cheapest in green, dearest in red."
        >
          <Chart
            kind="hbar"
            labels={stores}
            values={basket}
            colors={basket.map((b) => (b === lo ? '#16a34a' : b === hi ? '#dc2626' : '#93b4f5'))}
            xFmt={(v) => F.m(v, 'JMD')}
            pl={160}
          />
        </Card>
        <Card title="Price change since the first week" sub="Red above your alert limit.">
          <Chart
            kind="hbar"
            labels={prods}
            values={change.map((c) => Math.max(0, c))}
            colors={prods.map((p, i) =>
              alertOf[p] != null && change[i] > alertOf[p]
                ? '#dc2626'
                : change[i] > 2
                  ? '#f59e0b'
                  : '#16a34a',
            )}
            pl={130}
            valFmt={(i) => signed(change[i], 1) + '%'}
          />
        </Card>
        <Card
          title="Outliers"
          sub={
            outliers.length
              ? 'Values outside the expected range for their product. Often a misplaced decimal or a wrong unit.'
              : undefined
          }
        >
          {outliers.length ? (
            <div className="tbl-wrap" style={{ maxHeight: 300, overflow: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Store</th>
                    <th>Product</th>
                    <th>Price</th>
                    <th>Why</th>
                  </tr>
                </thead>
                <tbody>
                  {outliers.map((o, i) => (
                    <tr key={i}>
                      <td>{o.day}</td>
                      <td>{o.store}</td>
                      <td>{o.product}</td>
                      <td className="mono">{F.m(o.price_jmd, 'JMD')}</td>
                      <td className="note">{o.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No outliers in this run">
              {run.config.outliers
                ? 'Every price sits inside its product’s normal range.'
                : 'Outlier detection was off for this run.'}
            </Empty>
          )}
        </Card>
      </div>
    </>
  );
}
