import React from 'react';

export default function OverviewPage({ publishedConfig, draftConfig, beverages, auditLogs, onNavigate }) {
  const publishedCount = beverages.filter(b => b.status === 'published').length;
  const draftCount = beverages.filter(b => b.status === 'draft').length;
  const recentLogs = auditLogs.slice(0, 10);

  return (
    <div>
      <div className="stats-row">
        <div className="stat-box">
          <div className="muted">Konfigurasi aktif</div>
          <div className="stat-val tabular">v{publishedConfig?.version ?? 1}</div>
          <div className="muted" style={{ marginTop: 4 }}>
            {draftConfig ? `Draft v${draftConfig.version} sedang disunting` : 'Tidak ada draft tertunda'}
          </div>
        </div>

        <div className="stat-box">
          <div className="muted">Produk minuman</div>
          <div className="stat-val tabular">
            {publishedCount} <span className="muted" style={{ fontSize: 14 }}>published</span>
          </div>
          <div className="muted tabular" style={{ marginTop: 4 }}>
            {draftCount} item masih berstatus draft
          </div>
        </div>

        <div className="stat-box">
          <div className="muted">Sumber regulasi aktif</div>
          <div style={{ fontWeight: 600, marginTop: 6 }}>
            {publishedConfig?.regulation_source || 'Peraturan BPOM No. 10 Tahun 2026'}
          </div>
          <button
            type="button"
            className="btn"
            style={{ marginTop: 10 }}
            onClick={() => onNavigate('thresholds')}
          >
            Buka editor ambang batas
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">10 perubahan terakhir</h2>
          <button type="button" className="btn" onClick={() => onNavigate('audit')}>
            Lihat semua log
          </button>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Aktor</th>
                <th>Aksi</th>
                <th>Entitas</th>
                <th>ID</th>
              </tr>
            </thead>
            <tbody>
              {recentLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted">
                    Belum ada catatan audit.
                  </td>
                </tr>
              ) : (
                recentLogs.map(log => (
                  <tr key={log.id}>
                    <td className="tabular muted">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </td>
                    <td>{log.actor_email || log.actor || 'system'}</td>
                    <td>{log.action}</td>
                    <td>{log.entity}</td>
                    <td className="tabular">{log.entity_id}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
