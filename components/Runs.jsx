'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Empty, Chart } from '@pillar/core/ui';
import { F, api } from '@pillar/core/fmt';
import { useDateFormat } from '@pillar/core/date-format';

/** @param {{ initial: import('@/lib/types').RunRow[] }} props */
export default function Runs({ initial }) {
  const df = useDateFormat();
  const router = useRouter();
  const [runs, setRuns] = useState(initial);
  const [err, setErr] = useState('');
  /** @param {number} id */
  async function remove(id) {
    try {
      await api(`/api/runs/${id}`, { method: 'DELETE', body: {} });
      setRuns((xs) => xs.filter((x) => x.id !== id));
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  const recent = [...runs].slice(0, 15).reverse();
  return (
    <>
      <PageHead
        title="Run history"
        sub="Every pipeline run, with its settings, log and cleaned output. The 60 most recent are kept."
      />
      {err && (
        <div className="err" style={{ marginBottom: 12 }}>
          {err}
        </div>
      )}
      {runs.length ? (
        <>
          <Card title="Quality after cleaning, recent runs">
            <Chart
              kind="bar"
              labels={recent.map((r) => '#' + r.id)}
              values={recent.map((r) => r.quality_after.overall * 100)}
              colors={recent.map((r) =>
                r.quality_after.overall > 0.95
                  ? '#16a34a'
                  : r.quality_after.overall > 0.8
                    ? '#f59e0b'
                    : '#dc2626',
              )}
              yFmt={(v) => v.toFixed(0) + '%'}
            />
          </Card>
          <div style={{ height: 16 }} />
          <Card>
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Run</th>
                    <th>Dataset</th>
                    <th>Preset</th>
                    <th>Rows in → out</th>
                    <th>Outliers</th>
                    <th>Quality</th>
                    <th>Time</th>
                    <th>When</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/runs/${r.id}`}>
                          <b>#{r.id}</b>
                        </Link>
                      </td>
                      <td>{r.dataset_name}</td>
                      <td>{r.pipeline_name}</td>
                      <td>
                        {F.n(r.rows_in)} → {F.n(r.rows_out)}
                      </td>
                      <td>{r.outliers}</td>
                      <td>
                        <span className="note">{F.p(r.quality_before.overall, 0)} →</span>{' '}
                        <span
                          className={
                            'tag ' +
                            (r.quality_after.overall > 0.95
                              ? 'ok'
                              : r.quality_after.overall > 0.8
                                ? 'warn'
                                : 'bad')
                          }
                        >
                          {F.p(r.quality_after.overall, 0)}
                        </span>
                      </td>
                      <td className="note">{r.ms} ms</td>
                      <td>{F.dt(r.created_at, df)}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <Link className="btn sm ghost" href={`/?run=${r.id}`}>
                          Dashboard
                        </Link>{' '}
                        <Link className="btn sm ghost" href={`/runs/${r.id}`}>
                          Details
                        </Link>{' '}
                        <button className="btn sm ghost" onClick={() => remove(r.id)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : (
        <Card>
          <Empty title="No runs yet">Run the pipeline on a dataset to see it here.</Empty>
        </Card>
      )}
    </>
  );
}
