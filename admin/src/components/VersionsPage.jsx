import React, { useState } from 'react';

export default function VersionsPage({ configs, onRepublishVersion, userRole }) {
  const [compareLeft, setCompareLeft] = useState(configs[0]?.version || 1);
  const [compareRight, setCompareRight] = useState(configs[1]?.version || configs[0]?.version || 1);

  const leftCfg = configs.find(c => c.version === Number(compareLeft));
  const rightCfg = configs.find(c => c.version === Number(compareRight));

  return (
    <div>
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h2 className="panel-title">Riwayat versi konfigurasi</h2>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Versi</th>
                <th>Status</th>
                <th>Sumber regulasi</th>
                <th>Catatan</th>
                <th>Tanggal publikasi</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {configs.map(cfg => (
                <tr key={cfg.id}>
                  <td className="tabular" style={{ fontWeight: 600 }}>
                    v{cfg.version}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        cfg.status === 'published'
                          ? 'badge-ok'
                          : cfg.status === 'draft'
                            ? 'badge-warn'
                            : ''
                      }`}
                    >
                      {cfg.status}
                    </span>
                  </td>
                  <td>{cfg.regulation_source || '-'}</td>
                  <td>{cfg.note || '-'}</td>
                  <td className="tabular muted">
                    {cfg.published_at ? new Date(cfg.published_at).toLocaleString('id-ID') : '-'}
                  </td>
                  <td>
                    {cfg.status !== 'published' && cfg.status !== 'draft' ? (
                      <button
                        type="button"
                        className="btn"
                        disabled={userRole !== 'admin'}
                        onClick={() => onRepublishVersion(cfg)}
                      >
                        Publikasikan ulang versi ini
                      </button>
                    ) : (
                      <span className="muted">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Bandingkan antar versi (diff)</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <select
              className="select"
              aria-label="Versi kiri"
              value={compareLeft}
              onChange={e => setCompareLeft(Number(e.target.value))}
            >
              {configs.map(c => (
                <option key={c.id} value={c.version}>
                  v{c.version} ({c.status})
                </option>
              ))}
            </select>
            <span className="muted">vs</span>
            <select
              className="select"
              aria-label="Versi kanan"
              value={compareRight}
              onChange={e => setCompareRight(Number(e.target.value))}
            >
              {configs.map(c => (
                <option key={c.id} value={c.version}>
                  v{c.version} ({c.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        {leftCfg && rightCfg ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Parameter</th>
                  <th>v{leftCfg.version}</th>
                  <th>v{rightCfg.version}</th>
                </tr>
              </thead>
              <tbody>
                {['sugar', 'sodium', 'fat'].map(k => (
                  <tr key={k}>
                    <td>Ambang {k === 'sugar' ? 'Gula' : k === 'sodium' ? 'Natrium' : 'Lemak total'}</td>
                    <td className="tabular">{(leftCfg.thresholds?.[k] || []).join(' / ')}</td>
                    <td className="tabular">{(rightCfg.thresholds?.[k] || []).join(' / ')}</td>
                  </tr>
                ))}
                <tr>
                  <td>Band skor</td>
                  <td className="tabular">
                    {['A', 'B', 'C', 'D']
                      .map(g => `${g}:${leftCfg.score_bands?.[g]?.min}-${leftCfg.score_bands?.[g]?.max}`)
                      .join(' | ')}
                  </td>
                  <td className="tabular">
                    {['A', 'B', 'C', 'D']
                      .map(g => `${g}:${rightCfg.score_bands?.[g]?.min}-${rightCfg.score_bands?.[g]?.max}`)
                      .join(' | ')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}
