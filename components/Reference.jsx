'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Empty, Modal } from '@pillar/core/ui';
import { api } from '@pillar/core/fmt';

/** @typedef {import('@/lib/types').Store} Store */
/** @typedef {import('@/lib/types').Product} Product */
/** A store being added or edited, with its spellings as lines of text. */
/** @typedef {{ id?: number, canonical: string, aliases?: string[], text: string }} StoreDraft */
/** @typedef {{ id?: number, name: string, category: string, alert_pct: number | string }} ProductDraft */
/** @param {{ stores: Store[], products: Product[] }} props */
export default function Reference({ stores: s0, products: p0 }) {
  const router = useRouter();
  const [stores, setStores] = useState(s0);
  const [products, setProducts] = useState(p0);
  const [es, setEs] = useState(/** @type {StoreDraft | null} */ (null));
  const [ep, setEp] = useState(/** @type {ProductDraft | null} */ (null));
  const [err, setErr] = useState('');
  const sortS = (/** @type {Store[]} */ xs) =>
    [...xs].sort((a, b) => a.canonical.localeCompare(b.canonical));
  /** @param {import('react').FormEvent} e */
  async function saveStore(e) {
    // The form is only on screen while a store is being edited.
    const store = /** @type {StoreDraft} */ (es);
    e.preventDefault();
    setErr('');
    const body = { canonical: store.canonical, aliases: store.text.split('\n') };
    try {
      const r = store.id
        ? await api(`/api/stores/${store.id}`, { method: 'PATCH', body })
        : await api('/api/stores', { body });
      setStores((xs) => sortS([...xs.filter((x) => x.id !== r.store.id), r.store]));
      setEs(null);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  /** @param {import('react').FormEvent} e */
  async function saveProd(e) {
    // The form is only on screen while a product is being edited.
    const prod = /** @type {ProductDraft} */ (ep);
    e.preventDefault();
    setErr('');
    try {
      const r = prod.id
        ? await api(`/api/products/${prod.id}`, { method: 'PATCH', body: prod })
        : await api('/api/products', { body: prod });
      setProducts((xs) =>
        [...xs.filter((x) => x.id !== r.product.id), r.product].sort(
          (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
        ),
      );
      setEp(null);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  /** @param {'stores' | 'products'} kind @param {number} id */
  async function del(kind, id) {
    try {
      await api(`/api/${kind}/${id}`, { method: 'DELETE', body: {} });
      if (kind === 'stores') setStores((xs) => xs.filter((x) => x.id !== id));
      else setProducts((xs) => xs.filter((x) => x.id !== id));
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  return (
    <>
      <PageHead
        title="Stores and products"
        sub="The reference lists the pipeline matches against. Changes apply to the next run."
      />
      {err && !es && !ep && (
        <div className="err" style={{ marginBottom: 12 }}>
          {err}
        </div>
      )}
      <div className="grid g2">
        <Card
          title="Stores"
          sub="Each store's standard name and the spellings that should map to it."
          right={
            <button
              className="btn sm"
              onClick={() => {
                setErr('');
                setEs({ canonical: '', text: '' });
              }}
            >
              Add store
            </button>
          }
        >
          {stores.length ? (
            stores.map((s) => (
              <div key={s.id} className="list-row">
                <div>
                  <b>{s.canonical}</b>
                  <div className="aliases">
                    {s.aliases.map((a, i) => (
                      <code key={i}>{JSON.stringify(a)}</code>
                    ))}
                  </div>
                </div>
                <span className="sp" />
                <button
                  className="btn sm ghost"
                  onClick={() => {
                    setErr('');
                    setEs({ ...s, text: s.aliases.join('\n') });
                  }}
                >
                  Edit
                </button>{' '}
                <button className="btn sm ghost" onClick={() => del('stores', s.id)}>
                  Delete
                </button>
              </div>
            ))
          ) : (
            <Empty title="No stores">Without stores, names are kept as they arrive.</Empty>
          )}
        </Card>
        <Card
          title="Products"
          sub="Category for the dashboard index, and an optional price-rise alert."
          right={
            <button
              className="btn sm"
              onClick={() => {
                setErr('');
                setEp({ name: '', category: 'Staples', alert_pct: 5 });
              }}
            >
              Add product
            </button>
          }
        >
          {products.length ? (
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Alert above</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <b>{p.name}</b>
                      </td>
                      <td>{p.category}</td>
                      <td>
                        {p.alert_pct != null ? (
                          `+${p.alert_pct}%`
                        ) : (
                          <span className="note">Off</span>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button
                          className="btn sm ghost"
                          onClick={() => {
                            setErr('');
                            setEp({ ...p, alert_pct: p.alert_pct ?? '' });
                          }}
                        >
                          Edit
                        </button>{' '}
                        <button className="btn sm ghost" onClick={() => del('products', p.id)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No products">Unlisted products go in "Other".</Empty>
          )}
        </Card>
      </div>
      <Modal open={!!es} onClose={() => setEs(null)} title={es?.id ? 'Edit store' : 'Add store'}>
        {es && (
          <form className="stack" onSubmit={saveStore}>
            <label className="f">Standard name</label>
            <input
              value={es.canonical}
              maxLength={80}
              onChange={(e) => setEs({ ...es, canonical: e.target.value })}
              required
              autoFocus
            />
            <label className="f">Other spellings, one per line</label>
            <textarea
              rows={6}
              className="mono"
              value={es.text}
              onChange={(e) => setEs({ ...es, text: e.target.value })}
            />
            <p className="note">Matching ignores capitals and extra spaces.</p>
            {err && <div className="err">{err}</div>}
            <div className="row">
              <span className="sp" />
              <button className="btn">Save</button>
            </div>
          </form>
        )}
      </Modal>
      <Modal
        open={!!ep}
        onClose={() => setEp(null)}
        title={ep?.id ? 'Edit product' : 'Add product'}
      >
        {ep && (
          <form className="stack" onSubmit={saveProd}>
            <label className="f">Name, as it appears in feeds</label>
            <input
              value={ep.name}
              maxLength={80}
              onChange={(e) => setEp({ ...ep, name: e.target.value })}
              required
              autoFocus
            />
            <label className="f">Category</label>
            <input
              value={ep.category}
              maxLength={40}
              list="cats"
              onChange={(e) => setEp({ ...ep, category: e.target.value })}
            />
            <datalist id="cats">
              {[...new Set(products.map((p) => p.category))].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <label className="f">Alert when the price rises more than (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={ep.alert_pct}
              placeholder="Leave blank for no alert"
              onChange={(e) => setEp({ ...ep, alert_pct: e.target.value })}
            />
            {err && <div className="err">{err}</div>}
            <div className="row">
              <span className="sp" />
              <button className="btn">Save</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
