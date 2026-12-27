'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Kpi, Tabs } from '@pillar/core/ui';
import { F, api } from '@pillar/core/fmt';
import { STEPS } from '@/lib/pipeline';
import { QualityBars, Log } from './Quality';
import { useDateFormat } from '@pillar/core/date-format';

/** @param {{ data: import('@/lib/types').RunDetail }} props */
export default function RunDetail({ data }) {
  const df = useDateFormat();
  const router = useRouter();
  const { run, outliers, preview, summary } = data;
  const [tab, setTab] = useState('log');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const c = run.config;
  async function rerun() {
    if (!run.dataset_id) return setErr('The dataset for this run was deleted.');
    setBusy(true);
    try {
      const r = await api('/api/runs', {
        body: { dataset_id: run.dataset_id, config: c, name: run.pipeline_name },
      });
      router.push(`/runs/${r.run.id}`);
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
      setBusy(false);
    }
  }
  return (
    <>
      <PageHead
        title={`Run #${run.id}`}
        sub={`${run.dataset_name} · "${run.pipeline_name}" · ${F.dt(run.created_at, df)} · ${run.ms} ms`}
      >
        <a className="btn ghost" href={`/api/runs/${run.id}/export`}>
          Download cleaned CSV
        </a>
        <button className="btn ghost" onClick={rerun} disabled={busy}>
          {busy ? 'Running…' : 'Run again'}
        </button>
        <Link className="btn" href={`/?run=${run.id}`}>
          Open dashboard
        </Link>
      </PageHead>
      {err && (
        <div className="err" style={{ marginBottom: 12 }}>
          {err}
        </div>
      )}
      <div className="grid g4">
        <Kpi label="Rows in" value={F.n(run.rows_in)} />
        <Kpi
          label="Rows loaded"
          value={F.n(run.rows_out)}
          note={`${F.n(run.rows_in - run.rows_out)} dropped`}
        />
        <Kpi
          label="Outliers"
          value={run.outliers}
          note={c.action === 'remove' ? 'removed' : 'flagged'}
          tone={run.outliers ? 'warn' : 'ok'}
        />
        <Kpi
          label="Quality"
          value={F.p(run.quality_after.overall, 0)}
          note={`raw ${F.p(run.quality_before.overall, 0)}`}
          tone={run.quality_after.overall > 0.95 ? 'ok' : 'warn'}
        />
      </div>
      <div style={{ height: 16 }} />
      <Tabs
        tabs={[
          ['log', 'Log'],
          ['quality', 'Quality'],
          ['outliers', `Outliers (${outliers.length})`],
          ['data', 'Cleaned data'],
          ['settings', 'Settings'],
        ]}
        value={tab}
        onChange={setTab}
      />
      <Card>
        {tab === 'log' && <Log log={run.log} />}
        {tab === 'quality' && <QualityBars before={run.quality_before} after={run.quality_after} />}
        {tab === 'outliers' &&
          (outliers.length ? (
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Source row</th>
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
                      <td className="note">{o.src}</td>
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
            <p className="note">No outliers in this run.</p>
          ))}
        {tab === 'data' && (
          <>
            <div className="grid g3" style={{ marginBottom: 12 }}>
              {summary.map((s) => (
                <div key={s.store} className="mini">
                  <b>{s.store}</b>
                  <div className="note">
                    {s.n} rows · avg {s.avg ? F.m(s.avg, 'JMD') : '—'}
                  </div>
                </div>
              ))}
            </div>
            <p className="note">First 100 loaded rows. Download the CSV for all of them.</p>
            <div className="tbl-wrap" style={{ maxHeight: 400, overflow: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Src</th>
                    <th>Date</th>
                    <th>Store</th>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price (J$)</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((r, i) => (
                    <tr key={i}>
                      <td className="note">{r.src}</td>
                      <td>{r.day || <span className="tag bad">none</span>}</td>
                      <td>{r.store}</td>
                      <td>{r.product}</td>
                      <td>{r.category}</td>
                      <td className="mono">
                        {r.price_jmd != null ? (
                          F.n(r.price_jmd, 2)
                        ) : (
                          <span className="tag bad">none</span>
                        )}
                      </td>
                      <td>{r.outlier && <span className="tag warn">outlier</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {tab === 'settings' && (
          <div className="stack">
            {STEPS.map(([k, l]) => (
              <div key={k} className="row">
                <span className={'tag ' + (c[k] ? 'ok' : '')}>{c[k] ? 'On' : 'Off'}</span> {l}
              </div>
            ))}
            <div className="note">
              Rate J${c.rate} per US$1 ·{' '}
              {c.method === 'iqr' ? `IQR, k = ${c.k}` : `z-score, |z| > ${(c.k + 1.5).toFixed(1)}`}{' '}
              · outliers {c.action === 'remove' ? 'removed' : 'flagged'}
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
