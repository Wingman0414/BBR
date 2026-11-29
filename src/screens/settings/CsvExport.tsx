import { useState } from 'react';
import { buildCsv, CSV_LABEL, type CsvDataset } from '../../data/csvExport';

/** ST-08 Spreadsheet export: one CSV per kind of log. */
export function CsvExport() {
  const [which, setWhich] = useState<CsvDataset>('workouts');
  const [file, setFile] = useState<{ name: string; url: string; rows: number } | null>(null);

  const prepare = async () => {
    if (file) URL.revokeObjectURL(file.url);
    const f = await buildCsv(which);
    // A byte-order mark so Excel reads accents and units (µg) correctly.
    setFile({ name: f.name, rows: f.rows, url: URL.createObjectURL(new Blob(['﻿', f.text], { type: 'text/csv;charset=utf-8' })) });
  };

  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="small" style={{ fontWeight: 600 }}>Spreadsheet (CSV)</span>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <select className="input spacer" style={{ minWidth: 200 }} aria-label="What to export" value={which} onChange={(e) => { setWhich(e.target.value as CsvDataset); setFile(null); }}>
          {(Object.keys(CSV_LABEL) as CsvDataset[]).map((k) => <option key={k} value={k}>{CSV_LABEL[k]}</option>)}
        </select>
        <button type="button" className="btn btn-ghost" onClick={() => void prepare()}>Prepare CSV</button>
      </div>
      {file && (
        <div className="row small" style={{ flexWrap: 'wrap' }}>
          <span className="spacer muted" role="status">{file.rows} {file.rows === 1 ? 'row' : 'rows'} ready</span>
          <a className="btn" href={file.url} download={file.name}>Download {file.name}</a>
        </div>
      )}
    </div>
  );
}
