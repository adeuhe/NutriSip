import React, { useState } from 'react';

export default function PublishModal({
  visible,
  publishedConfig,
  draftConfig,
  onClose,
  onConfirmPublish,
  publishing,
}) {
  const [note, setNote] = useState('');
  const [regulationSource, setRegulationSource] = useState(
    draftConfig?.regulation_source || 'Peraturan BPOM No. 10 Tahun 2026'
  );
  const [error, setError] = useState('');

  if (!visible) return null;

  const handleSubmit = e => {
    e.preventDefault();
    if (!note.trim()) {
      setError('Catatan alasan publikasi wajib diisi.');
      return;
    }
    if (!regulationSource.trim()) {
      setError('Sumber regulasi wajib diisi.');
      return;
    }
    setError('');
    onConfirmPublish({ note: note.trim(), regulationSource: regulationSource.trim() });
  };

  const prevThr = publishedConfig?.thresholds || {};
  const nextThr = draftConfig?.thresholds || {};

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="publish-modal-title">
      <div className="modal-box">
        <div className="panel-header">
          <h2 id="publish-modal-title" className="panel-title">
            Konfirmasi publikasi konfigurasi
          </h2>
          <button type="button" className="btn" onClick={onClose}>
            Tutup
          </button>
        </div>

        <p className="muted" style={{ marginTop: 0 }}>
          Perubahan yang dipublikasikan akan langsung berlaku untuk aplikasi pengguna saat sinkronisasi berikutnya.
        </p>

        <div className="table-wrap" style={{ marginBottom: 14 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Nutrisi</th>
                <th>Aktif (v{publishedConfig?.version ?? 1})</th>
                <th>Baru (Draft)</th>
              </tr>
            </thead>
            <tbody>
              {['sugar', 'sodium', 'fat'].map(k => (
                <tr key={k}>
                  <td>{k === 'sugar' ? 'Gula' : k === 'sodium' ? 'Natrium' : 'Lemak total'}</td>
                  <td className="tabular">{(prevThr[k] || []).join(' / ')}</td>
                  <td className="tabular" style={{ fontWeight: 600 }}>
                    {(nextThr[k] || []).join(' / ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {error ? (
          <div className="banner banner-danger" role="alert">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="pub-reg">Sumber regulasi</label>
            <input
              id="pub-reg"
              className="input"
              value={regulationSource}
              onChange={e => setRegulationSource(e.target.value)}
              placeholder="Peraturan BPOM No. 10 Tahun 2026"
            />
          </div>

          <div className="field">
            <label htmlFor="pub-note">Catatan alasan publikasi (wajib)</label>
            <textarea
              id="pub-note"
              rows={3}
              className="textarea"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Contoh: Penyesuaian ambang batas gula sesuai lampiran resmi BPOM."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={publishing}>
              {publishing ? 'Mempublikasikan...' : 'Publikasikan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
