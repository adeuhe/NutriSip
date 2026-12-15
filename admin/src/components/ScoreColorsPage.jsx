import React from 'react';
import { computeContrastRatio, validateNutriConfig } from '@shared/services/configValidation';

const GRADES = ['A', 'B', 'C', 'D'];

export default function ScoreColorsPage({
  draftConfig,
  onChangeDraft,
  onSaveDraft,
  onOpenPublish,
  saving,
  userRole,
}) {
  const validation = validateNutriConfig(draftConfig);

  const updateBand = (grade, field, rawVal) => {
    const val = Number(rawVal);
    if (!Number.isFinite(val)) return;
    onChangeDraft({
      ...draftConfig,
      score_bands: {
        ...draftConfig.score_bands,
        [grade]: { ...draftConfig.score_bands[grade], [field]: val },
      },
    });
  };

  const updateWeight = (grade, nutrient, rawVal) => {
    const val = Number(rawVal);
    if (!Number.isFinite(val) || val < 0) return;
    onChangeDraft({
      ...draftConfig,
      score_weights: {
        ...draftConfig.score_weights,
        [grade]: { ...draftConfig.score_weights[grade], [nutrient]: val },
      },
    });
  };

  const updateColor = (grade, field, val) => {
    onChangeDraft({
      ...draftConfig,
      colors: {
        ...draftConfig.colors,
        [grade]: { ...draftConfig.colors[grade], [field]: val },
      },
    });
  };

  return (
    <div>
      {!validation.valid ? (
        <div className="banner banner-danger" role="alert">
          <strong>Validasi skor &amp; warna gagal:</strong>
          <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
            {validation.errors.map(err => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {validation.warnings.length > 0 ? (
        <div className="banner banner-warn" role="status">
          {validation.warnings.map(w => (
            <div key={w}>{w}</div>
          ))}
        </div>
      ) : null}

      {/* Band Skor & Bobot Pengurang */}
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Rentang band skor &amp; bobot pengurang</h2>
            <div className="muted">
              Band harus bersambung (0–100, A &gt; B &gt; C &gt; D) dan jumlah bobot tiap band harus sama dengan lebar band (max &minus; min).
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Grade</th>
                <th>Min</th>
                <th>Max</th>
                <th>Lebar band</th>
                <th>Bobot gula</th>
                <th>Bobot natrium</th>
                <th>Bobot lemak</th>
                <th>Total bobot</th>
              </tr>
            </thead>
            <tbody>
              {GRADES.map(g => {
                const band = draftConfig.score_bands[g];
                const w = draftConfig.score_weights[g];
                const width = Number(band.max) - Number(band.min);
                const weightSum = Number(w.sugar) + Number(w.sodium) + Number(w.fat);
                const match = width === weightSum;

                return (
                  <tr key={g}>
                    <td>
                      <span
                        className="grade-chip-sm"
                        style={{
                          background: draftConfig.colors[g].bg,
                          color: draftConfig.colors[g].text,
                        }}
                      >
                        {g}
                      </span>
                    </td>
                    <td>
                      <input
                        type="number"
                        className="input tabular"
                        style={{ width: 74 }}
                        aria-label={`Skor min Grade ${g}`}
                        value={band.min}
                        onChange={e => updateBand(g, 'min', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="input tabular"
                        style={{ width: 74 }}
                        aria-label={`Skor max Grade ${g}`}
                        value={band.max}
                        onChange={e => updateBand(g, 'max', e.target.value)}
                      />
                    </td>
                    <td className="tabular">{width}</td>
                    <td>
                      <input
                        type="number"
                        className="input tabular"
                        style={{ width: 74 }}
                        aria-label={`Bobot gula Grade ${g}`}
                        value={w.sugar}
                        onChange={e => updateWeight(g, 'sugar', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="input tabular"
                        style={{ width: 74 }}
                        aria-label={`Bobot natrium Grade ${g}`}
                        value={w.sodium}
                        onChange={e => updateWeight(g, 'sodium', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="input tabular"
                        style={{ width: 74 }}
                        aria-label={`Bobot lemak Grade ${g}`}
                        value={w.fat}
                        onChange={e => updateWeight(g, 'fat', e.target.value)}
                      />
                    </td>
                    <td>
                      <span className={`badge ${match ? 'badge-ok' : 'badge-danger'} tabular`}>
                        {weightSum} {match ? '✓' : `≠ ${width}`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Palet Warna A-D + Pemeriksa Kontras WCAG */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Warna semantik Grade A–D &amp; pemeriksa kontras WCAG</h2>
            <div className="muted">
              Rasio kontras teks terhadap latar minimal 4,5:1. Huruf grade selalu ditampilkan bersama warna.
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Pratinjau</th>
                <th>Latar (hex)</th>
                <th>Teks (hex)</th>
                <th>Tint terang</th>
                <th>Tint gelap</th>
                <th>Kontras WCAG</th>
              </tr>
            </thead>
            <tbody>
              {GRADES.map(g => {
                const c = draftConfig.colors[g];
                const ratio = computeContrastRatio(c.text, c.bg);
                const pass = ratio >= 4.5;
                return (
                  <tr key={g}>
                    <td>
                      <span
                        className="grade-chip"
                        style={{ background: c.bg, color: c.text, height: 32, minWidth: 68, fontSize: 13 }}
                      >
                        Grade {g}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          type="color"
                          aria-label={`Pemilih warna latar Grade ${g}`}
                          value={c.bg}
                          onChange={e => updateColor(g, 'bg', e.target.value)}
                        />
                        <input
                          className="input tabular"
                          style={{ width: 92 }}
                          value={c.bg}
                          onChange={e => updateColor(g, 'bg', e.target.value)}
                        />
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          type="color"
                          aria-label={`Pemilih warna teks Grade ${g}`}
                          value={c.text}
                          onChange={e => updateColor(g, 'text', e.target.value)}
                        />
                        <input
                          className="input tabular"
                          style={{ width: 92 }}
                          value={c.text}
                          onChange={e => updateColor(g, 'text', e.target.value)}
                        />
                      </div>
                    </td>
                    <td>
                      <input
                        className="input tabular"
                        value={c.tintLight || ''}
                        onChange={e => updateColor(g, 'tintLight', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        className="input tabular"
                        value={c.tintDark || ''}
                        onChange={e => updateColor(g, 'tintDark', e.target.value)}
                      />
                    </td>
                    <td>
                      <span className={`badge ${pass ? 'badge-ok' : 'badge-danger'} tabular`}>
                        {ratio}:1 {pass ? 'Lulus' : '< 4.5:1'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14 }}>
          <button type="button" className="btn" onClick={onSaveDraft} disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan draft'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenPublish}
            disabled={!validation.valid || userRole !== 'admin'}
          >
            Publikasikan
          </button>
        </div>
      </div>
    </div>
  );
}
