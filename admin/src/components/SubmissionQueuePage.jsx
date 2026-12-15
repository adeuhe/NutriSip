import React, { useState } from 'react';
import { normalizeProductName } from '@shared/services/productNormalize';

export default function SubmissionQueuePage({ submissions, beverages, onReview }) {
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [error, setError] = useState('');

  const findClosestMatch = name => {
    const q = normalizeProductName(name);
    if (!q) return null;
    return beverages.find(b => {
      const n = normalizeProductName(b.name);
      return n === q || n.includes(q) || q.includes(n);
    });
  };

  const handleApprove = async sub => {
    const ratio = sub.serving_size_ml > 0 ? 100 / sub.serving_size_ml : 1;
    const pkgSize =
      sub.servings_per_container && sub.serving_size_ml
        ? Number((sub.serving_size_ml * sub.servings_per_container).toFixed(1))
        : null;
    const id = `sub-${normalizeProductName(sub.product_name).replace(/\s+/g, '-')}`;

    await onReview({
      submission: sub,
      decision: 'approved',
      reason: 'Disetujui dari antrean kiriman anonim',
      editedBeverage: {
        id,
        name: sub.product_name,
        aliases: [],
        category: 'Kiriman Pengguna',
        sugar_per100: Number((sub.sugar_per_serving * ratio).toFixed(2)),
        sodium_per100: Number((sub.sodium_per_serving * ratio).toFixed(2)),
        fat_per100: Number((sub.fat_per_serving * ratio).toFixed(2)),
        serving_size_ml: sub.serving_size_ml,
        servings_per_container: sub.servings_per_container,
        package_size_ml: pkgSize,
        sweetener: 'unknown',
        source: 'community_opt_in',
        status: 'published',
      },
    });
  };

  const handleConfirmReject = async e => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      setError('Alasan penolakan wajib diisi.');
      return;
    }
    setError('');
    await onReview({
      submission: rejectTarget,
      decision: 'rejected',
      reason: rejectReason.trim(),
    });
    setRejectTarget(null);
    setRejectReason('');
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Antrean kiriman anonim (opt-in)</h2>
          <div className="muted">
            Data tanpa ID pengguna dan tanpa foto. Bandingkan dengan dataset yang ada sebelum menyetujui.
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Produk kiriman</th>
              <th>Nilai per saji</th>
              <th>Kecocokan dataset</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {submissions.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  Belum ada kiriman masuk.
                </td>
              </tr>
            ) : (
              submissions.map(sub => {
                const match = findClosestMatch(sub.product_name);
                return (
                  <tr key={sub.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{sub.product_name}</div>
                      <div className="muted tabular" style={{ fontSize: 12 }}>
                        Takaran {sub.serving_size_ml} ml
                        {sub.servings_per_container ? ` × ${sub.servings_per_container} sajian` : ''}
                      </div>
                    </td>
                    <td className="tabular">
                      Gula {sub.sugar_per_serving} g · Na {sub.sodium_per_serving} mg · Lemak {sub.fat_per_serving} g
                    </td>
                    <td>
                      {match ? (
                        <div>
                          <div style={{ fontWeight: 500 }}>{match.name}</div>
                          <div className="muted tabular" style={{ fontSize: 12 }}>
                            Per 100ml: {match.sugar_per100}g / {match.sodium_per100}mg / {match.fat_per100}g
                          </div>
                        </div>
                      ) : (
                        <span className="muted">Tidak ada kecocokan</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          sub.status === 'approved'
                            ? 'badge-ok'
                            : sub.status === 'rejected'
                              ? 'badge-danger'
                              : 'badge-warn'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td>
                      {sub.status === 'pending' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-primary" onClick={() => handleApprove(sub)}>
                            Setujui
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => {
                              setRejectTarget(sub);
                              setRejectReason('');
                              setError('');
                            }}
                          >
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="muted">{sub.review_note || '-'}</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {rejectTarget ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reject-modal-title">
          <div className="modal-box">
            <div className="panel-header">
              <h2 id="reject-modal-title" className="panel-title">
                Tolak kiriman: {rejectTarget.product_name}
              </h2>
              <button type="button" className="btn" onClick={() => setRejectTarget(null)}>
                Tutup
              </button>
            </div>
            {error ? <div className="banner banner-danger">{error}</div> : null}
            <form onSubmit={handleConfirmReject}>
              <div className="field">
                <label htmlFor="reject-reason">Alasan penolakan (wajib)</label>
                <textarea
                  id="reject-reason"
                  rows={3}
                  className="textarea"
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  placeholder="Contoh: Angka gula tidak masuk akal untuk kategori minuman ini."
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setRejectTarget(null)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-danger">
                  Konfirmasi tolak
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
