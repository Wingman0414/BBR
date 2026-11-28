import { useState } from 'react';

/** "Estimate" tag that reveals how a number was calculated. */
export function Estimate({ method, label = 'Estimate' }: { method: string[]; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="estimate" style={{ display: 'contents' }}>
      <button type="button" className="tag tag-info" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {label}
        <span className="visually-hidden">, show how this was calculated</span>
      </button>
      {open && (
        <ul className="estimate-method small muted" style={{ margin: '4px 0 0', paddingLeft: 18, flexBasis: '100%' }}>
          {method.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </span>
  );
}
