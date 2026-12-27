import { F } from '@pillar/core/fmt';
/** @type {[Exclude<keyof import('@/lib/types').Quality, 'overall'>, string, string][]} */
export const DIMS = [
  ['completeness', 'Completeness', 'Has a readable price and date'],
  ['validity', 'Validity', 'Price and date in a standard format'],
  ['uniqueness', 'Uniqueness', 'No repeated store, product and date'],
  ['consistency', 'Consistency', 'Store name matches your standard list'],
];
/** @param {{ before: import('@/lib/types').Quality, after: import('@/lib/types').Quality }} props */
export function QualityBars({ before, after }) {
  return (
    <div className="qbars">
      {DIMS.map(([k, l, d]) => (
        <div key={k} className="qrow">
          <div>
            <b>{l}</b>
            <div className="note">{d}</div>
          </div>
          <div className="qtrack">
            <span className="b" style={{ width: F.p(before[k], 1) }} />
            <span className="a" style={{ width: F.p(after[k], 1) }} />
          </div>
          <div className="mono qv">
            {F.p(before[k], 0)} → <b>{F.p(after[k], 0)}</b>
          </div>
        </div>
      ))}
      <div className="legend">
        <span>
          <i style={{ background: '#cbd5e1' }} />
          Raw feed
        </span>
        <span>
          <i style={{ background: 'var(--brand)' }} />
          After cleaning
        </span>
      </div>
    </div>
  );
}
/** @param {{ log: import('@/lib/types').LogLine[] }} props */
export function Log({ log }) {
  return (
    <div className="log">
      {log.map((l, i) => (
        <div key={i} className={'l ' + l.level}>
          <span className="st">{l.step}</span>
          {l.text}
        </div>
      ))}
    </div>
  );
}
