import React, { useMemo, useState } from 'react';

export default function AuditLogPage({ auditLogs }) {
  const [actorFilter, setActorFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  const filtered = useMemo(() => {
    const q = actorFilter.trim().toLowerCase();
    return auditLogs.filter(log => {
      if (entityFilter !== 'all' && log.entity !== entityFilter) return false;
      if (q) {
        const actorStr = `${log.actor_email || ''} ${log.actor || ''}`.toLowerCase();
        if (!actorStr.includes(q)) return false;
      }
      if (dateFilter) {
        const day = String(log.created_at || '').slice(0, 10);
        if (day !== dateFilter) return false;
      }
      return true;
    });
  }, [auditLogs, actorFilter, entityFilter, dateFilter]);

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Log audit (append-only)</h2>
        <span className="muted tabular">{filtered.length} entri</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 12 }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="aud-actor">Filter aktor</label>
          <input
            id="aud-actor"
            className="input"
            value={actorFilter}
            onChange={e => setActorFilter(e.target.value)}
            placeholder="Email atau ID aktor..."
          />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="aud-entity">Entitas</label>
          <select
            id="aud-entity"
            className="select"
            value={entityFilter}
            onChange={e => setEntityFilter(e.target.value)}
          >
            <option value="all">Semua entitas</option>
            <option value="config_versions">config_versions</option>
            <option value="beverages">beverages</option>
            <option value="submission_queue">submission_queue</option>
          </select>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="aud-date">Tanggal</label>
          <input
            id="aud-date"
            type="date"
            className="input"
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
          />
        </div>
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
              <th>Ringkasan perubahan</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted">
                  Tidak ada log yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              filtered.map(log => (
                <tr key={log.id}>
                  <td className="tabular muted">{new Date(log.created_at).toLocaleString('id-ID')}</td>
                  <td>{log.actor_email || log.actor || 'system'}</td>
                  <td>{log.action}</td>
                  <td>{log.entity}</td>
                  <td className="tabular">{log.entity_id}</td>
                  <td className="muted" style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {log.after ? JSON.stringify(log.after) : '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
