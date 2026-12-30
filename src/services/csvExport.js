import { Platform, Share } from 'react-native';
import { getLocalDateKey, getItemSugarGrams } from './dailyIntake';

const CSV_INJECTION_RE = /^[=+\-@\t\r]/;

export function escapeCsvCell(rawValue) {
  if (rawValue === null || rawValue === undefined) return '';
  let str = String(rawValue);
  if (CSV_INJECTION_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatLocalTime(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const CSV_HEADERS = [
  'tanggal_lokal',
  'jam',
  'nama_produk',
  'takaran_saji_ml',
  'volume_kemasan_ml',
  'gula_per_100ml_g',
  'natrium_per_100ml_mg',
  'lemak_per_100ml_g',
  'total_gula_kemasan_g',
  'grade',
  'skor',
  'verifikasi',
];

/**
 * Bangun string CSV RFC 4180 + BOM UTF-8 dari riwayat pindaian.
 */
export function buildHistoryCsv(scanHistory) {
  const safeHistory = Array.isArray(scanHistory) ? scanHistory : [];
  const rows = [CSV_HEADERS.map(escapeCsvCell).join(',')];

  for (const item of safeHistory) {
    if (!item || typeof item !== 'object') continue;
    const dateKey = getLocalDateKey(item.timestamp) || '';
    const timeStr = formatLocalTime(item.timestamp);
    const totalPkgSugar = getItemSugarGrams(item);

    const cells = [
      dateKey,
      timeStr,
      item.productName || '',
      item.servingSize ?? '',
      item.packageSize ?? '',
      item.sugar ?? '',
      item.sodium ?? '',
      item.fat ?? '',
      totalPkgSugar,
      item.overallGrade || '',
      item.score ?? '',
      item.verification === 'auto' ? 'auto' : item.verification === 'ocr' ? 'ocr' : 'manual',
    ];
    rows.push(cells.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

/**
 * Ekspor riwayat CSV:
 * - Web: unduh via Blob dan bebaskan URL.revokeObjectURL.
 * - Native (iOS/Android): bagikan via Share.share bawaan React Native.
 */
export async function exportHistoryCsv(scanHistory) {
  const safeHistory = Array.isArray(scanHistory) ? scanHistory : [];
  if (safeHistory.length === 0) {
    return { ok: false, empty: true, error: 'Belum ada riwayat untuk diekspor' };
  }

  try {
    const csvContent = buildHistoryCsv(safeHistory);

    if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof Blob !== 'undefined') {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      try {
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `nutrisip-riwayat-${getLocalDateKey(new Date()) || 'export'}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } finally {
        URL.revokeObjectURL(url);
      }
      return { ok: true, empty: false };
    }

    await Share.share({
      title: 'Riwayat NutriSip (CSV)',
      message: csvContent,
    });
    return { ok: true, empty: false };
  } catch (err) {
    return {
      ok: false,
      empty: false,
      error: err?.message || 'Gagal mengekspor riwayat CSV.',
    };
  }
}
