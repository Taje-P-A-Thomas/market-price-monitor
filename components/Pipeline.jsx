'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Kpi, Seg, Empty, Modal } from '@pillar/core/ui';
import { F, api } from '@pillar/core/fmt';
import { STEPS, DEFAULT_CONFIG } from '@/lib/pipeline';
import { QualityBars, Log } from './Quality';

/** @typedef {import('@/lib/types').Config} Config */
/**
 * @param {{ datasets: import('@/lib/types').DatasetRow[], initial: import('@/lib/types').Pipeline[],
 *   startDataset: number | null }} props
 */
export default function Pipeline({ datasets, initial, startDataset }) {
  const router = useRouter();
  const [presets, setPresets] = useState(initial);
  const def = initial.find((p) => p.is_default) || initial[0];
  const [pid, setPid] = useState(/** @type {number | null} */ (def?.id ?? null));
  const [cfg, setCfg] = useState(def?.config || DEFAULT_CONFIG);
  const [dsId, setDsId] = useState(
    startDataset && datasets.some((d) => d.id === startDataset) ? startDataset : datasets[0]?.id,
  );
  const [pv, setPv] = useState(/** @type {import('@/lib/types').Preview | null} */ (null));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  // The new preset's name, or null while that dialog is closed.
  const [naming, setNaming] = useState(/** @type {string | null} */ (null));
  const preset = presets.find((p) => p.id === pid);
  const dirty = preset && JSON.stringify(preset.config) !== JSON.stringify(cfg);
  /** @template {keyof Config} K @param {K} k @param {Config[K]} v */
  const set = (k, v) => setCfg((c) => ({ ...c, [k]: v }));

  useEffect(() => {
    // live dry run as settings change
    if (!dsId) return;
    let off = false;
    const t = setTimeout(async () => {
      try {
        const r = await api('/api/preview', { body: { dataset_id: dsId, config: cfg } });
        if (!off) {
          setPv(r);
          setErr('');
        }
      } catch (e) {
        if (!off) setErr(/** @type {Error} */ (e).message);
      }
    }, 350);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [dsId, JSON.stringify(cfg)]); // eslint-disable-line

  /** @param {number} id */
  function choose(id) {
    const p = presets.find((x) => x.id === id);
    setPid(id);
    if (p) setCfg(p.config);
  }
  async function savePreset() {
    setBusy('save');
    try {
      const r = await api(`/api/pipelines/${pid}`, { method: 'PATCH', body: { config: cfg } });
      setPresets((xs) => xs.map((x) => (x.id === pid ? r.pipeline : x)));
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    } finally {
      setBusy('');
    }
  }
  /** @param {import('react').FormEvent} e */
  async function saveNew(e) {
    e.preventDefault();
    try {
      const r = await api('/api/pipelines', { body: { name: naming, config: cfg } });
      setPresets((xs) => [...xs, r.pipeline]);
      setPid(r.pipeline.id);
      setNaming(null);
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  async function makeDefault() {
    try {
      const r = await api(`/api/pipelines/${pid}`, { method: 'PATCH', body: { is_default: true } });
      setPresets((xs) => xs.map((x) => ({ ...x, is_default: x.id === r.pipeline.id })));
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  async function delPreset() {
    if (presets.length < 2) return setErr('Keep at least one preset.');
    try {
      await api(`/api/pipelines/${pid}`, { method: 'DELETE', body: {} });
      const rest = presets.filter((x) => x.id !== pid);
      setPresets(rest);
      choose(rest[0].id);
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  async function run() {
    setBusy('run');
    setErr('');
    try {
      const r = await api('/api/runs', {
        body: {
          dataset_id: dsId,
          config: cfg,
          name: dirty || !preset ? `${preset?.name || 'Custom'} (edited)` : preset.name,
        },
      });
      router.push(`/runs/${r.run.id}`);
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
      setBusy('');
    }
  }
  if (!datasets.length)
    return (
      <>
        <PageHead title="Pipeline" />
        <Card>
          <Empty title="No datasets yet">Upload or generate a dataset first.</Empty>
        </Card>
      </>
    );
  return (
    <>
      <PageHead
        title="Cleaning pipeline"
        sub="Turn steps on or off and see the effect straight away. Running it loads the cleaned rows into the database."
      >
        <button className="btn" onClick={run} disabled={busy === 'run' || !dsId}>
          {busy === 'run' ? 'Running…' : 'Run and load'}
        </button>
      </PageHead>
      {err && (
        <div className="err" style={{ marginBottom: 12 }}>
          {err}
        </div>
      )}
      <div className="grid pipe">
        <div className="stack">
          <Card title="Dataset and preset">
            <label className="f">Dataset</label>
            <select value={dsId} onChange={(e) => setDsId(+e.target.value)}>
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({F.n(d.row_count)} rows)
                </option>
              ))}
            </select>
            <label className="f">Preset</label>
            <select value={pid ?? ''} onChange={(e) => choose(+e.target.value)}>
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.is_default ? ' (default)' : ''}
                </option>
              ))}
            </select>
            <div className="btns" style={{ marginTop: 10, flexWrap: 'wrap' }}>
              <button className="btn sm" disabled={!dirty || busy === 'save'} onClick={savePreset}>
                {dirty ? 'Save changes' : 'Saved'}
              </button>
              <button
                className="btn sm ghost"
                onClick={() => setNaming(`${preset?.name || 'Preset'} (copy)`)}
              >
                Save as new
              </button>
              {preset && !preset.is_default && (
                <button className="btn sm ghost" onClick={makeDefault}>
                  Make default
                </button>
              )}
              <button className="btn sm ghost" onClick={delPreset}>
                Delete
              </button>
            </div>
          </Card>
          <Card title="Steps">
            {STEPS.map(([k, l, d], i) => (
              <label key={k} className="step">
                <input
                  type="checkbox"
                  checked={cfg[k]}
                  onChange={(e) => set(k, e.target.checked)}
                />
                <div>
                  <b>
                    {i + 1}. {l}
                  </b>
                  <div className="note">{d}</div>
                </div>
              </label>
            ))}
            <label className="f">USD to JMD rate</label>
            <input
              type="number"
              step="0.1"
              min="1"
              value={cfg.rate}
              onChange={(e) => set('rate', +e.target.value || 1)}
            />
            <label className="f">Outlier method</label>
            <Seg
              options={[
                ['iqr', 'IQR fences'],
                ['z', 'Z-score'],
              ]}
              value={cfg.method}
              onChange={(v) => set('method', v)}
            />
            <label className="f">
              Sensitivity{' '}
              <span className="val">
                {cfg.method === 'iqr' ? `k = ${cfg.k}` : `|z| > ${(cfg.k + 1.5).toFixed(1)}`}
              </span>
            </label>
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.25"
              value={cfg.k}
              onChange={(e) => set('k', +e.target.value)}
            />
            <label className="f">When an outlier is found</label>
            <Seg
              options={[
                ['flag', 'Flag it'],
                ['remove', 'Remove it'],
              ]}
              value={cfg.action}
              onChange={(v) => set('action', v)}
            />
          </Card>
        </div>
        <div className="stack">
          {pv ? (
            <>
              <div className="grid g3">
                <Kpi label="Rows in → out" value={`${F.n(pv.rows_in)} → ${F.n(pv.rows_out)}`} />
                <Kpi label="Outliers" value={pv.outliers} tone={pv.outliers ? 'warn' : 'ok'} />
                <Kpi
                  label="Quality"
                  value={F.p(pv.after.overall, 0)}
                  note={`raw feed ${F.p(pv.before.overall, 0)}`}
                  tone={pv.after.overall > 0.95 ? 'ok' : 'warn'}
                />
              </div>
              <Card title="Dry run log" sub="Nothing is saved until you press Run and load.">
                <Log log={pv.log} />
              </Card>
              <Card title="Data quality">
                <QualityBars before={pv.before} after={pv.after} />
              </Card>
              {pv.sample.length > 0 && (
                <Card title="Example outliers">
                  <div className="tbl-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Store</th>
                          <th>Product</th>
                          <th>Price</th>
                          <th>Why</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pv.sample.map((o, i) => (
                          <tr key={i}>
                            <td>{o.store}</td>
                            <td>{o.product}</td>
                            <td className="mono">{F.m(o.price_jmd, 'JMD')}</td>
                            <td className="note">{o.why}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <Empty title="Working out a preview…" />
            </Card>
          )}
        </div>
      </div>
      <Modal open={naming != null} onClose={() => setNaming(null)} title="Save as a new preset">
        <form className="stack" onSubmit={saveNew}>
          <label className="f">Name</label>
          <input
            value={naming || ''}
            maxLength={80}
            onChange={(e) => setNaming(e.target.value)}
            required
            autoFocus
          />
          <div className="row">
            <span className="sp" />
            <button className="btn">Save</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
