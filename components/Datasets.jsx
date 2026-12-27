'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Empty, Modal } from '@pillar/core/ui';
import { F, api } from '@pillar/core/fmt';
import { parseCSV, guessMap } from './csv';
import { useDateFormat } from '@pillar/core/date-format';

/** @typedef {import('@/lib/types').DatasetRow} DatasetRow */
/** @typedef {import('./csv').Field} Field */
/** @type {[Field, string][]} */
const FIELDS = [
  ['store', 'Store'],
  ['product', 'Product'],
  ['price', 'Price'],
  ['date', 'Date'],
];
/** @param {{ initial: DatasetRow[], pipelines: import('@/lib/types').Pipeline[] }} props */
export default function Datasets({ initial, pipelines }) {
  const df = useDateFormat();
  const router = useRouter();
  const [list, setList] = useState(initial);
  // A CSV file read in the browser, waiting for its columns to be matched.
  const [up, setUp] = useState(
    /** @type {{ name: string, header: string[], body: string[][], map: Record<Field, number> } | null} */ (
      null
    ),
  );
  const [view, setView] = useState(/** @type {import('@/lib/types').Dataset | null} */ (null));
  const [del, setDel] = useState(/** @type {DatasetRow | null} */ (null));
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const def = pipelines.find((p) => p.is_default) || pipelines[0];

  /** @param {import('react').ChangeEvent<HTMLInputElement>} e */
  function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setErr('');
    if (!file) return;
    if (file.size > 4 * 1024 * 1024)
      return setErr('That file is over 4 MB. Split it into smaller files.');
    const rd = new FileReader();
    rd.onload = () => {
      const rows = parseCSV(String(rd.result));
      if (rows.length < 2) return setErr('The file needs a header row and at least one data row.');
      const [header, ...body] = rows;
      setUp({
        name: file.name.replace(/\.(csv|txt|tsv)$/i, ''),
        header,
        body,
        map: guessMap(header),
      });
    };
    rd.readAsText(file);
  }
  /** @param {import('react').FormEvent} e */
  async function upload(e) {
    // The column form is only on screen while a file is waiting.
    const file = /** @type {NonNullable<typeof up>} */ (up);
    e.preventDefault();
    setErr('');
    if (FIELDS.some(([k]) => file.map[k] < 0)) return setErr('Choose a column for each field.');
    const rows = file.body.map((r) =>
      Object.fromEntries(FIELDS.map(([k]) => [k, r[file.map[k]] ?? ''])),
    );
    setBusy('upload');
    try {
      const r = await api('/api/datasets', {
        body: { name: file.name, source: `Uploaded CSV (${F.n(rows.length)} rows)`, rows },
      });
      setList((xs) => [r.dataset, ...xs]);
      setUp(null);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    } finally {
      setBusy('');
    }
  }
  async function sample() {
    setErr('');
    setBusy('sample');
    try {
      const r = await api('/api/datasets', { body: { sample: true, weeks: 8 } });
      setList((xs) => [r.dataset, ...xs]);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    } finally {
      setBusy('');
    }
  }
  /** @param {DatasetRow} d */
  async function open(d) {
    setErr('');
    try {
      const r = await api(`/api/datasets/${d.id}?limit=200`);
      setView(r.dataset);
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  /** @param {DatasetRow} d */
  async function run(d) {
    setBusy('run' + d.id);
    setErr('');
    try {
      const r = await api('/api/runs', { body: { dataset_id: d.id, pipeline_id: def?.id } });
      router.push(`/runs/${r.run.id}`);
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
      setBusy('');
    }
  }
  async function remove() {
    // Only reachable from the delete dialog, which is open while del is set.
    const gone = /** @type {DatasetRow} */ (del);
    try {
      await api(`/api/datasets/${gone.id}`, { method: 'DELETE', body: {} });
      setList((xs) => xs.filter((x) => x.id !== gone.id));
      setDel(null);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  return (
    <>
      <PageHead
        title="Datasets"
        sub="Raw price feeds, kept exactly as they arrived. Cleaning never changes them."
      >
        <button className="btn ghost" onClick={sample} disabled={!!busy}>
          {busy === 'sample' ? 'Generating…' : 'Generate a sample feed'}
        </button>
        <label className="btn">
          Upload CSV
          <input type="file" accept=".csv,.txt,.tsv,text/csv" onChange={onFile} hidden />
        </label>
      </PageHead>
      {err && !up && (
        <div className="err" style={{ marginBottom: 12 }}>
          {err}
        </div>
      )}
      <Card>
        {list.length ? (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Dataset</th>
                  <th>Rows</th>
                  <th>Runs</th>
                  <th>Added</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <b>{d.name}</b>
                      <div className="note">{d.source}</div>
                    </td>
                    <td>{F.n(d.row_count)}</td>
                    <td>{d.runs}</td>
                    <td>{F.dt(d.created_at, df)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn sm ghost" onClick={() => open(d)}>
                        View raw
                      </button>{' '}
                      <Link className="btn sm ghost" href={`/pipeline?dataset=${d.id}`}>
                        Configure run
                      </Link>{' '}
                      <button className="btn sm" onClick={() => run(d)} disabled={!!busy}>
                        {busy === 'run' + d.id ? 'Running…' : `Run "${def?.name || 'default'}"`}
                      </button>{' '}
                      <button className="btn sm ghost" onClick={() => setDel(d)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No datasets yet">
            Upload a CSV with store, product, price and date columns, or generate a sample feed.
          </Empty>
        )}
        <p className="note">
          CSV columns can have any names; you match them on upload. Up to 20,000 rows per file.
        </p>
      </Card>
      <Modal open={!!up} onClose={() => setUp(null)} title="Match your columns" wide>
        {up && (
          <form onSubmit={upload} className="stack">
            <label className="f">Dataset name</label>
            <input
              value={up.name}
              maxLength={120}
              onChange={(e) => setUp({ ...up, name: e.target.value })}
              required
            />
            <div className="grid g4">
              {FIELDS.map(([k, l]) => (
                <div key={k} className="stack">
                  <label className="f">{l}</label>
                  <select
                    value={up.map[k]}
                    onChange={(e) => setUp({ ...up, map: { ...up.map, [k]: +e.target.value } })}
                  >
                    <option value={-1}>Choose a column</option>
                    {up.header.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Column ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="note">
              {F.n(up.body.length)} data rows found. First rows as they'll be read:
            </div>
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr>
                    {FIELDS.map(([k, l]) => (
                      <th key={k}>{l}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {up.body.slice(0, 6).map((r, i) => (
                    <tr key={i}>
                      {FIELDS.map(([k]) => (
                        <td key={k} className="mono">
                          {up.map[k] >= 0 ? r[up.map[k]] : ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {err && <div className="err">{err}</div>}
            <div className="row">
              <span className="sp" />
              <button type="button" className="btn ghost" onClick={() => setUp(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy === 'upload'}>
                {busy === 'upload' ? 'Saving…' : 'Save dataset'}
              </button>
            </div>
          </form>
        )}
      </Modal>
      <Modal open={!!view} onClose={() => setView(null)} title={view?.name || ''} wide>
        {view && (
          <>
            <p className="note">
              First {Math.min(200, view.row_count)} of {F.n(view.row_count)} rows, exactly as
              stored.
            </p>
            <div className="tbl-wrap" style={{ maxHeight: 420, overflow: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Store</th>
                    <th>Product</th>
                    <th>Price</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((r, i) => (
                    <tr key={i}>
                      <td className="note">{i + 1}</td>
                      <td className="mono">{JSON.stringify(r.store)}</td>
                      <td>{r.product}</td>
                      <td className="mono">{r.price || <span className="tag bad">blank</span>}</td>
                      <td className="mono">{r.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>
      <Modal open={!!del} onClose={() => setDel(null)} title="Delete dataset?">
        <p>
          Delete <b>{del?.name}</b>? Its past runs stay in your history.
        </p>
        <div className="row">
          <span className="sp" />
          <button className="btn ghost" onClick={() => setDel(null)}>
            Cancel
          </button>
          <button className="btn danger" onClick={remove}>
            Delete
          </button>
        </div>
      </Modal>
    </>
  );
}
