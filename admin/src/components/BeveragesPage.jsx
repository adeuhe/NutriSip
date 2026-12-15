import React, { useMemo, useState } from 'react';
import { calculateNutriGrade } from '@shared/services/nutritionCalculator';
import { normalizeProductName } from '@shared/services/productNormalize';

const EMPTY_FORM = {
  id: '',
  name: '',
  aliases: '',
  category: 'Teh Kemasan',
  sugar_per100: '0',
  sodium_per100: '0',
  fat_per100: '0',
  serving_size_ml: '240',
  servings_per_container: '',
  package_size_ml: '',
  sweetener: 'unknown',
  source: 'manual',
  status: 'draft',
};

function parseCsvRows(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { rows: [], errors: ['CSV minimal harus memiliki header dan 1 baris data.'] };

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const rows = [];
  const errors = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map(c => c.trim());
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    const sugar = Number(obj.sugar_per100);
    const sodium = Number(obj.sodium_per100);
    const fat = Number(obj.fat_per100);
    const serving = Number(obj.serving_size_ml || 100);
    const servingsCount = obj.servings_per_container ? Number(obj.servings_per_container) : null;
    const pkgSize = obj.package_size_ml ? Number(obj.package_size_ml) : null;

    if (!obj.name) {
      errors.push(`Baris ${i + 1}: nama produk kosong.`);
      continue;
    }
    if (!Number.isFinite(sugar) || sugar < 0 || sugar > 100) {
      errors.push(`Baris ${i + 1} (${obj.name}): sugar_per100 tidak valid.`);
      continue;
    }
    if (!Number.isFinite(sodium) || sodium < 0 || sodium > 10000) {
      errors.push(`Baris ${i + 1} (${obj.name}): sodium_per100 tidak valid.`);
      continue;
    }
    if (!Number.isFinite(fat) || fat < 0 || fat > 100) {
      errors.push(`Baris ${i + 1} (${obj.name}): fat_per100 tidak valid.`);
      continue;
    }
    rows.push({
      id: obj.id || `ds-${normalizeProductName(obj.name).replace(/\s+/g, '-')}`,
      name: obj.name,
      aliases: obj.aliases ? obj.aliases.split('|').map(a => a.trim()).filter(Boolean) : [],
      category: obj.category || 'Minuman Kemasan',
      sugar_per100: sugar,
      sodium_per100: sodium,
      fat_per100: fat,
      serving_size_ml: Number.isFinite(serving) && serving > 0 ? serving : 100,
      servings_per_container: Number.isFinite(servingsCount) && servingsCount > 0 ? servingsCount : null,
      package_size_ml: Number.isFinite(pkgSize) && pkgSize > 0 ? pkgSize : null,
      sweetener: ['none', 'natural', 'artificial', 'unknown'].includes(obj.sweetener) ? obj.sweetener : 'unknown',
      source: obj.source || 'csv',
      status: obj.status === 'published' ? 'published' : 'draft',
    });
  }
  return { rows, errors };
}

export default function BeveragesPage({
  beverages,
  draftConfig,
  onSaveBeverage,
  onDeleteBeverage,
  userRole,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [csvPreview, setCsvPreview] = useState(null);

  const enriched = useMemo(() => {
    return beverages.map(b => {
      const calc = calculateNutriGrade({
        sugar: b.sugar_per100,
        sodium: b.sodium_per100,
        fat: b.fat_per100,
        servingSize: 100,
        packageSize: b.package_size_ml || b.serving_size_ml || 100,
        config: draftConfig,
      });
      return { ...b, _calc: calc };
    });
  }, [beverages, draftConfig]);

  const filtered = useMemo(() => {
    const q = normalizeProductName(query);
    const list = enriched.filter(item => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      const all = [item.name, ...(item.aliases || []), item.category].map(normalizeProductName);
      return all.some(t => t.includes(q));
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'sugar') return Number(b.sugar_per100) - Number(a.sugar_per100);
      if (sortBy === 'score') return (a._calc?.score || 0) - (b._calc?.score || 0);
      return a.name.localeCompare(b.name);
    });
  }, [enriched, query, statusFilter, sortBy]);

  const duplicateWarning = useMemo(() => {
    if (!editing?.name) return '';
    const norm = normalizeProductName(editing.name);
    if (!norm) return '';
    const dup = beverages.find(
      b => b.id !== editing.id && normalizeProductName(b.name) === norm
    );
    return dup ? `Peringatan duplikat: nama produk "${dup.name}" sudah ada (id: ${dup.id}).` : '';
  }, [editing, beverages]);

  const handleOpenNew = () => {
    setFormError('');
    setEditing({ ...EMPTY_FORM });
  };

  const handleOpenEdit = item => {
    setFormError('');
    setEditing({
      id: item.id,
      name: item.name,
      aliases: (item.aliases || []).join(', '),
      category: item.category || 'Minuman Kemasan',
      sugar_per100: String(item.sugar_per100 ?? 0),
      sodium_per100: String(item.sodium_per100 ?? 0),
      fat_per100: String(item.fat_per100 ?? 0),
      serving_size_ml: String(item.serving_size_ml ?? 100),
      servings_per_container: item.servings_per_container != null ? String(item.servings_per_container) : '',
      package_size_ml: item.package_size_ml != null ? String(item.package_size_ml) : '',
      sweetener: item.sweetener || 'unknown',
      source: item.source || 'manual',
      status: item.status || 'draft',
    });
  };

  const handleSubmitForm = async e => {
    e.preventDefault();
    if (!editing.name.trim()) {
      setFormError('Nama produk wajib diisi.');
      return;
    }
    const sugar = Number(editing.sugar_per100);
    const sodium = Number(editing.sodium_per100);
    const fat = Number(editing.fat_per100);
    const serving = Number(editing.serving_size_ml);
    const count = editing.servings_per_container.trim() ? Number(editing.servings_per_container) : null;
    const pkg = editing.package_size_ml.trim()
      ? Number(editing.package_size_ml)
      : count && serving
        ? Number((serving * count).toFixed(1))
        : null;

    if (!Number.isFinite(sugar) || sugar < 0 || sugar > 100) {
      setFormError('Gula per 100 ml harus antara 0 dan 100 g.');
      return;
    }
    if (!Number.isFinite(sodium) || sodium < 0 || sodium > 10000) {
      setFormError('Natrium per 100 ml harus antara 0 dan 10000 mg.');
      return;
    }
    if (!Number.isFinite(fat) || fat < 0 || fat > 100) {
      setFormError('Lemak per 100 ml harus antara 0 dan 100 g.');
      return;
    }
    if (!Number.isFinite(serving) || serving <= 0) {
      setFormError('Takaran saji harus > 0 ml.');
      return;
    }

    const id = editing.id || `ds-${normalizeProductName(editing.name).replace(/\s+/g, '-')}`;
    await onSaveBeverage({
      id,
      name: editing.name.trim(),
      aliases: editing.aliases
        .split(',')
        .map(a => a.trim())
        .filter(Boolean),
      category: editing.category.trim() || 'Minuman Kemasan',
      sugar_per100: sugar,
      sodium_per100: sodium,
      fat_per100: fat,
      serving_size_ml: serving,
      servings_per_container: count,
      package_size_ml: pkg,
      sweetener: editing.sweetener,
      source: editing.source || 'manual',
      status: editing.status,
    });
    setEditing(null);
  };

  const handleExportCsv = () => {
    const header =
      'id,name,aliases,category,sugar_per100,sodium_per100,fat_per100,serving_size_ml,servings_per_container,package_size_ml,sweetener,source,status';
    const lines = beverages.map(b =>
      [
        b.id,
        b.name.replace(/,/g, ' '),
        (b.aliases || []).join('|').replace(/,/g, ' '),
        b.category,
        b.sugar_per100,
        b.sodium_per100,
        b.fat_per100,
        b.serving_size_ml,
        b.servings_per_container ?? '',
        b.package_size_ml ?? '',
        b.sweetener || 'unknown',
        b.source || 'seed',
        b.status,
      ].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nutrisip-beverages.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsvFile = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvPreview(parseCsvRows(reader.result));
    };
    reader.readAsText(file);
  };

  const handleConfirmCsvImport = async () => {
    if (!csvPreview?.rows?.length) return;
    for (const row of csvPreview.rows) {
      await onSaveBeverage(row);
    }
    setCsvPreview(null);
  };

  return (
    <div>
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Dataset minuman ({filtered.length} item)</h2>
            <div className="muted">Chip grade dihitung langsung dari konfigurasi draft aktif.</div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={handleExportCsv}>
              Ekspor CSV
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              Impor CSV
              <input type="file" accept=".csv" style={{ display: 'none' }} onChange={handleImportCsvFile} />
            </label>
            <button type="button" className="btn btn-primary" onClick={handleOpenNew}>
              Tambah produk
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
          <input
            className="input"
            aria-label="Cari produk minuman"
            placeholder="Cari nama, alias, atau kategori..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          <select
            className="select"
            aria-label="Filter status produk"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="all">Semua status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <select
            className="select"
            aria-label="Urutkan produk"
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
          >
            <option value="name">Urutkan: Nama (A–Z)</option>
            <option value="sugar">Urutkan: Gula tertinggi</option>
            <option value="score">Urutkan: Skor terendah</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Kategori</th>
                <th>Gula / 100ml</th>
                <th>Natrium</th>
                <th>Lemak</th>
                <th>Sajian / Kemasan</th>
                <th>Grade (Draft)</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => {
                const g = item._calc?.overallGrade || 'B';
                const c = draftConfig.colors[g];
                return (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{item.name}</div>
                      {item.aliases?.length ? (
                        <div className="muted" style={{ fontSize: 11 }}>
                          {item.aliases.slice(0, 3).join(', ')}
                        </div>
                      ) : null}
                    </td>
                    <td>{item.category}</td>
                    <td className="tabular">{item.sugar_per100} g</td>
                    <td className="tabular">{item.sodium_per100} mg</td>
                    <td className="tabular">{item.fat_per100} g</td>
                    <td className="tabular muted">
                      {item.serving_size_ml} ml
                      {item.servings_per_container ? ` × ${item.servings_per_container}` : ''}
                      {item.package_size_ml ? ` (${item.package_size_ml} ml)` : ''}
                    </td>
                    <td>
                      <span className="grade-chip-sm" style={{ background: c.bg, color: c.text }}>
                        {g} · {item._calc?.score}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${item.status === 'published' ? 'badge-ok' : 'badge-warn'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn" onClick={() => handleOpenEdit(item)}>
                          Ubah
                        </button>
                        {userRole === 'admin' ? (
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => onDeleteBeverage(item.id)}
                          >
                            Hapus
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah / Ubah */}
      {editing ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bev-modal-title">
          <div className="modal-box">
            <div className="panel-header">
              <h2 id="bev-modal-title" className="panel-title">
                {editing.id ? 'Ubah produk minuman' : 'Tambah produk minuman'}
              </h2>
              <button type="button" className="btn" onClick={() => setEditing(null)}>
                Tutup
              </button>
            </div>

            {duplicateWarning ? <div className="banner banner-warn">{duplicateWarning}</div> : null}
            {formError ? <div className="banner banner-danger">{formError}</div> : null}

            <form onSubmit={handleSubmitForm}>
              <div className="field">
                <label htmlFor="bev-name">Nama produk</label>
                <input
                  id="bev-name"
                  className="input"
                  value={editing.name}
                  onChange={e => setEditing(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="bev-aliases">Alias (pisahkan dengan koma)</label>
                <input
                  id="bev-aliases"
                  className="input"
                  value={editing.aliases}
                  onChange={e => setEditing(prev => ({ ...prev, aliases: e.target.value }))}
                />
              </div>
              <div className="sim-inputs">
                <div className="field">
                  <label htmlFor="bev-cat">Kategori</label>
                  <input
                    id="bev-cat"
                    className="input"
                    value={editing.category}
                    onChange={e => setEditing(prev => ({ ...prev, category: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bev-sweet">Pemanis</label>
                  <select
                    id="bev-sweet"
                    className="select"
                    value={editing.sweetener}
                    onChange={e => setEditing(prev => ({ ...prev, sweetener: e.target.value }))}
                  >
                    <option value="none">Tanpa pemanis (none)</option>
                    <option value="natural">Pemanis alami (natural)</option>
                    <option value="artificial">Pemanis buatan (artificial)</option>
                    <option value="unknown">Belum diperiksa (unknown)</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="bev-sugar">Gula (g / 100 ml)</label>
                  <input
                    id="bev-sugar"
                    type="number"
                    step="0.1"
                    className="input tabular"
                    value={editing.sugar_per100}
                    onChange={e => setEditing(prev => ({ ...prev, sugar_per100: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bev-sodium">Natrium (mg / 100 ml)</label>
                  <input
                    id="bev-sodium"
                    type="number"
                    step="1"
                    className="input tabular"
                    value={editing.sodium_per100}
                    onChange={e => setEditing(prev => ({ ...prev, sodium_per100: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bev-fat">Lemak total (g / 100 ml)</label>
                  <input
                    id="bev-fat"
                    type="number"
                    step="0.1"
                    className="input tabular"
                    value={editing.fat_per100}
                    onChange={e => setEditing(prev => ({ ...prev, fat_per100: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bev-serving">Takaran saji (ml)</label>
                  <input
                    id="bev-serving"
                    type="number"
                    className="input tabular"
                    value={editing.serving_size_ml}
                    onChange={e => setEditing(prev => ({ ...prev, serving_size_ml: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bev-count">Sajian per kemasan (opsional)</label>
                  <input
                    id="bev-count"
                    type="number"
                    step="0.1"
                    className="input tabular"
                    value={editing.servings_per_container}
                    onChange={e => setEditing(prev => ({ ...prev, servings_per_container: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bev-pkg">Volume kemasan ml (opsional)</label>
                  <input
                    id="bev-pkg"
                    type="number"
                    className="input tabular"
                    value={editing.package_size_ml}
                    onChange={e => setEditing(prev => ({ ...prev, package_size_ml: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bev-status">Status</label>
                  <select
                    id="bev-status"
                    className="select"
                    value={editing.status}
                    onChange={e => setEditing(prev => ({ ...prev, status: e.target.value }))}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="bev-source">Sumber data</label>
                  <input
                    id="bev-source"
                    className="input"
                    value={editing.source}
                    onChange={e => setEditing(prev => ({ ...prev, source: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setEditing(null)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary">
                  Simpan produk
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal Pratinjau Impor CSV */}
      {csvPreview ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="csv-modal-title">
          <div className="modal-box">
            <div className="panel-header">
              <h2 id="csv-modal-title" className="panel-title">
                Pratinjau impor CSV
              </h2>
              <button type="button" className="btn" onClick={() => setCsvPreview(null)}>
                Tutup
              </button>
            </div>

            {csvPreview.errors.length > 0 ? (
              <div className="banner banner-danger">
                <strong>Baris bermasalah ({csvPreview.errors.length}):</strong>
                <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                  {csvPreview.errors.map(err => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="muted">
              {csvPreview.rows.length} baris valid siap disimpan.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setCsvPreview(null)}>
                Batal
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={csvPreview.rows.length === 0}
                onClick={handleConfirmCsvImport}
              >
                Simpan {csvPreview.rows.length} baris
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
