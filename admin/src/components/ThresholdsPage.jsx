import React, { useState } from 'react';
import { calculateNutriGrade } from '@shared/services/nutritionCalculator';
import { validateNutriConfig, runGoldenTests } from '@shared/services/configValidation';

const NUTRIENT_META = [
  { key: 'sugar', label: 'Gula', unit: 'g / 100 ml', maxSlider: 25, step: 0.1 },
  { key: 'sodium', label: 'Natrium', unit: 'mg / 100 ml', maxSlider: 800, step: 1 },
  { key: 'fat', label: 'Lemak total', unit: 'g / 100 ml', maxSlider: 30, step: 0.1 },
];

export default function ThresholdsPage({
  draftConfig,
  onChangeDraft,
  onSaveDraft,
  onOpenPublish,
  saving,
  userRole,
}) {
  // Simulator pre-filled dengan kasus uji wajib: 240 ml, 1.5 sajian, gula 22 g, natrium 60 mg, lemak 0 g
  const [simInput, setSimInput] = useState({
    servingSize: '240',
    servingsPerContainer: '1.5',
    sugar: '22',
    sodium: '60',
    fat: '0',
  });

  const validation = validateNutriConfig(draftConfig);
  const golden = runGoldenTests(draftConfig);

  const sSize = Number(String(simInput.servingSize).replace(',', '.'));
  const sCount = Number(String(simInput.servingsPerContainer).replace(',', '.'));
  const pkgSize =
    Number.isFinite(sSize) && sSize > 0 && Number.isFinite(sCount) && sCount > 0
      ? Number((sSize * sCount).toFixed(1))
      : null;

  const simResult = calculateNutriGrade({
    sugar: simInput.sugar,
    sodium: simInput.sodium,
    fat: simInput.fat,
    servingSize: simInput.servingSize,
    packageSize: pkgSize,
    config: draftConfig,
  });

  const colors = draftConfig.colors;

  const updateThreshold = (nutrientKey, idx, rawVal) => {
    const parsed = Number(String(rawVal).replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const next = [...draftConfig.thresholds[nutrientKey]];
    next[idx] = parsed;
    onChangeDraft({
      ...draftConfig,
      thresholds: {
        ...draftConfig.thresholds,
        [nutrientKey]: next,
      },
    });
  };

  return (
    <div className="thresholds-grid">
      {/* Kiri: Editor Penggaris Ambang */}
      <div>
        <div className="panel" style={{ marginBottom: 14 }}>
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Penggaris ambang batas per 100 ml</h2>
              <div className="muted">
                Semantik inklusif: nilai &le; batas atas termasuk ke level tersebut (A &rarr; B &rarr; C &rarr; D).
              </div>
            </div>
          </div>

          {NUTRIENT_META.map(meta => {
            const vals = draftConfig.thresholds[meta.key];
            const scaleMax = Math.max(meta.maxSlider, vals[2] * 1.35 || 10);
            const wA = Math.max(8, (vals[0] / scaleMax) * 100);
            const wB = Math.max(10, ((vals[1] - vals[0]) / scaleMax) * 100);
            const wC = Math.max(12, ((vals[2] - vals[1]) / scaleMax) * 100);
            const wD = Math.max(12, 100 - wA - wB - wC);

            return (
              <div key={meta.key} className="ruler-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <strong>{meta.label}</strong>
                  <span className="muted">{meta.unit}</span>
                </div>

                {/* Penggaris 4 segmen A-D */}
                <div className="ruler-bar" aria-label={`Penggaris level ${meta.label}`}>
                  <div
                    className="ruler-seg"
                    style={{ width: `${wA}%`, background: colors.A.bg, color: colors.A.text }}
                    title={`Level A: <= ${vals[0]}`}
                  >
                    A
                  </div>
                  <div
                    className="ruler-seg"
                    style={{ width: `${wB}%`, background: colors.B.bg, color: colors.B.text }}
                    title={`Level B: > ${vals[0]} - <= ${vals[1]}`}
                  >
                    B
                  </div>
                  <div
                    className="ruler-seg"
                    style={{ width: `${wC}%`, background: colors.C.bg, color: colors.C.text }}
                    title={`Level C: > ${vals[1]} - <= ${vals[2]}`}
                  >
                    C
                  </div>
                  <div
                    className="ruler-seg"
                    style={{ width: `${wD}%`, background: colors.D.bg, color: colors.D.text }}
                    title={`Level D: > ${vals[2]}`}
                  >
                    D
                  </div>
                </div>

                {/* 3 titik batas */}
                <div className="ruler-inputs">
                  {[
                    { idx: 0, label: 'Batas atas A (<=)' },
                    { idx: 1, label: 'Batas atas B (<=)' },
                    { idx: 2, label: 'Batas atas C (<=)' },
                  ].map(item => (
                    <div key={item.idx} className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor={`thr-${meta.key}-${item.idx}`}>{item.label}</label>
                      <input
                        id={`thr-${meta.key}-${item.idx}`}
                        type="number"
                        step={meta.step}
                        min="0"
                        className="input tabular"
                        value={vals[item.idx]}
                        onChange={e => updateThreshold(meta.key, item.idx, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {!validation.valid ? (
            <div className="banner banner-danger" role="alert">
              <strong>Validasi gagal:</strong>
              <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                {validation.errors.map(err => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Status Uji Emas */}
          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>Uji emas otomatis (wajib lulus sebelum publikasi)</strong>
              <span className={`badge ${golden.passed ? 'badge-ok' : 'badge-danger'}`}>
                {golden.results.filter(r => r.passed).length}/{golden.results.length} lulus
              </span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <tbody>
                  {golden.results.map(r => (
                    <tr key={r.id}>
                      <td style={{ width: 72 }}>
                        <span className={`badge ${r.passed ? 'badge-ok' : 'badge-danger'}`}>
                          {r.passed ? 'Lulus' : 'Gagal'}
                        </span>
                      </td>
                      <td>{r.name}</td>
                      <td className="muted tabular">{r.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14 }}>
            <button type="button" className="btn" onClick={onSaveDraft} disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan draft'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onOpenPublish}
              disabled={!validation.valid || !golden.passed || userRole !== 'admin'}
              title={
                userRole !== 'admin'
                  ? 'Hanya role admin yang dapat mempublikasikan konfigurasi'
                  : undefined
              }
            >
              Publikasikan
            </button>
          </div>
        </div>
      </div>

      {/* Kanan: Simulator Langsung (Sticky) */}
      <aside className="panel sim-sticky" aria-label="Simulator langsung Nutri-Grade">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Simulator langsung</h2>
            <div className="muted">Menggunakan logika kalkulator aplikasi dengan draft aktif.</div>
          </div>
        </div>

        <div className="sim-inputs">
          <div className="field">
            <label htmlFor="sim-serving">Takaran saji (ml)</label>
            <input
              id="sim-serving"
              type="number"
              className="input tabular"
              value={simInput.servingSize}
              onChange={e => setSimInput(prev => ({ ...prev, servingSize: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="sim-count">Sajian per kemasan</label>
            <input
              id="sim-count"
              type="number"
              step="0.1"
              className="input tabular"
              value={simInput.servingsPerContainer}
              onChange={e => setSimInput(prev => ({ ...prev, servingsPerContainer: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="sim-sugar">Gula per saji (g)</label>
            <input
              id="sim-sugar"
              type="number"
              step="0.1"
              className="input tabular"
              value={simInput.sugar}
              onChange={e => setSimInput(prev => ({ ...prev, sugar: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="sim-sodium">Natrium per saji (mg)</label>
            <input
              id="sim-sodium"
              type="number"
              step="1"
              className="input tabular"
              value={simInput.sodium}
              onChange={e => setSimInput(prev => ({ ...prev, sodium: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="sim-fat">Lemak total per saji (g)</label>
            <input
              id="sim-fat"
              type="number"
              step="0.1"
              className="input tabular"
              value={simInput.fat}
              onChange={e => setSimInput(prev => ({ ...prev, fat: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Volume kemasan</label>
            <div className="input tabular" style={{ background: 'var(--surface-subtle)' }}>
              {pkgSize ? `${pkgSize} ml` : 'Asumsi 1 sajian'}
            </div>
          </div>
        </div>

        {simResult.isValid ? (
          <div className="sim-result-box">
            <div className="sim-hero">
              <div
                className="grade-chip"
                style={{
                  background: colors[simResult.overallGrade].bg,
                  color: colors[simResult.overallGrade].text,
                }}
              >
                {simResult.overallGrade}
              </div>
              <div>
                <div className="tabular" style={{ fontWeight: 600, fontSize: 16 }}>
                  Grade {simResult.overallGrade} · Skor {simResult.score} / 100
                </div>
                <div className="muted">{simResult.summary}</div>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nutrisi</th>
                    <th>Per 100 ml</th>
                    <th>Level</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Gula</td>
                    <td className="tabular">{simResult.sugar.toFixed(1)} g</td>
                    <td>
                      <span
                        className="grade-chip-sm"
                        style={{
                          background: colors[simResult.sugarLevel].bg,
                          color: colors[simResult.sugarLevel].text,
                        }}
                      >
                        {simResult.sugarLevel}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td>Natrium</td>
                    <td className="tabular">{simResult.sodium.toFixed(0)} mg</td>
                    <td>
                      <span
                        className="grade-chip-sm"
                        style={{
                          background: colors[simResult.sodiumLevel].bg,
                          color: colors[simResult.sodiumLevel].text,
                        }}
                      >
                        {simResult.sodiumLevel}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td>Lemak total</td>
                    <td className="tabular">{simResult.fat.toFixed(1)} g</td>
                    <td>
                      <span
                        className="grade-chip-sm"
                        style={{
                          background: colors[simResult.fatLevel].bg,
                          color: colors[simResult.fatLevel].text,
                        }}
                      >
                        {simResult.fatLevel}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="muted tabular" style={{ marginTop: 10 }}>
              Total gula satu kemasan ({simResult.packageSize} ml):{' '}
              <strong>{simResult.totalPackageSugar} g</strong> ({simResult.dailySugarPercent}% dari 50 g).
            </div>
          </div>
        ) : (
          <div className="banner banner-danger" style={{ marginTop: 12 }}>
            {simResult.validationError}
          </div>
        )}
      </aside>
    </div>
  );
}
