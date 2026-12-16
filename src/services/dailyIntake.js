const SHORT_DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const FULL_DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Mengembalikan kunci tanggal lokal perangkat 'YYYY-MM-DD' (bukan UTC).
 * Mengembalikan null bila input tidak valid.
 */
export function getLocalDateKey(dateOrIso) {
  if (!dateOrIso) return null;
  const d = dateOrIso instanceof Date ? dateOrIso : new Date(dateOrIso);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Menghitung gram gula per kemasan dari satu item riwayat.
 * Memprioritaskan `totalPackageSugar` bila valid; jika tidak ada, menghitung dari
 * `sugar * (packageSize || servingSize || 100) / 100`. Aman dari NaN dan nilai negatif.
 */
export function getItemSugarGrams(item) {
  if (!item || typeof item !== 'object') return 0;

  if (
    item.totalPackageSugar !== null &&
    item.totalPackageSugar !== undefined &&
    item.totalPackageSugar !== ''
  ) {
    const pkgSugar = Number(item.totalPackageSugar);
    if (Number.isFinite(pkgSugar)) {
      return Math.max(0, pkgSugar);
    }
  }

  const sugarPer100 = Number(item.sugar);
  if (!Number.isFinite(sugarPer100) || sugarPer100 <= 0) return 0;

  const pkgSize = Number(item.packageSize);
  const servingSize = Number(item.servingSize);
  const effectiveVolume =
    Number.isFinite(pkgSize) && pkgSize > 0
      ? pkgSize
      : Number.isFinite(servingSize) && servingSize > 0
        ? servingSize
        : 100;

  return Math.max(0, Number(((sugarPer100 * effectiveVolume) / 100).toFixed(2)));
}

/**
 * Mengelompokkan riwayat per hari lokal, diurutkan dari hari terbaru ke terlama.
 * Item di dalam setiap hari diurutkan dari yang terbaru.
 */
export function groupHistoryByDay(history, dailyLimit = 50) {
  const safeLimit = Number(dailyLimit) > 0 ? Number(dailyLimit) : 50;
  const safeHistory = Array.isArray(history) ? history : [];
  const groupsMap = new Map();

  for (const item of safeHistory) {
    if (!item || typeof item !== 'object') continue;
    const dateKey = getLocalDateKey(item.timestamp);
    if (!dateKey) continue;

    if (!groupsMap.has(dateKey)) {
      const [y, m, d] = dateKey.split('-').map(Number);
      groupsMap.set(dateKey, {
        dateKey,
        date: new Date(y, m - 1, d),
        items: [],
        rawTotal: 0,
      });
    }
    const group = groupsMap.get(dateKey);
    group.items.push(item);
    group.rawTotal += getItemSugarGrams(item);
  }

  const groups = Array.from(groupsMap.values()).map(g => {
    g.items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    const totalSugar = Number(g.rawTotal.toFixed(1));
    const percentOfLimit = Number(((totalSugar / safeLimit) * 100).toFixed(1));
    return {
      dateKey: g.dateKey,
      date: g.date,
      items: g.items,
      totalSugar,
      percentOfLimit,
    };
  });

  groups.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  return groups;
}

/**
 * Mengembalikan total gula untuk N hari terakhir (dari terlama ke terbaru),
 * termasuk hari tanpa data dengan nilai 0.
 */
export function getDailyTotals(history, days = 7, referenceDate = new Date()) {
  const safeDays = Math.max(1, Math.floor(Number(days) || 7));
  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const safeRef = Number.isNaN(ref.getTime()) ? new Date() : ref;
  const todayKey = getLocalDateKey(safeRef);

  const totalsMap = new Map();
  const safeHistory = Array.isArray(history) ? history : [];
  for (const item of safeHistory) {
    if (!item || typeof item !== 'object') continue;
    const key = getLocalDateKey(item.timestamp);
    if (!key) continue;
    totalsMap.set(key, (totalsMap.get(key) || 0) + getItemSugarGrams(item));
  }

  const result = [];
  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const d = new Date(safeRef.getFullYear(), safeRef.getMonth(), safeRef.getDate() - offset);
    const dateKey = getLocalDateKey(d);
    const totalSugar = Number((totalsMap.get(dateKey) || 0).toFixed(1));
    result.push({
      dateKey,
      date: d,
      totalSugar,
      shortDayLabel: SHORT_DAYS_ID[d.getDay()],
      isToday: dateKey === todayKey,
    });
  }
  return result;
}

/**
 * Format label header tanggal Indonesia: "Hari ini", "Kemarin", atau "Senin, 14 Des 2026".
 */
export function formatDayHeaderLabel(dateKey, referenceDate = new Date()) {
  if (!dateKey) return '';
  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const safeRef = Number.isNaN(ref.getTime()) ? new Date() : ref;
  const todayKey = getLocalDateKey(safeRef);
  const yesterdayKey = getLocalDateKey(
    new Date(safeRef.getFullYear(), safeRef.getMonth(), safeRef.getDate() - 1)
  );

  if (dateKey === todayKey) return 'Hari ini';
  if (dateKey === yesterdayKey) return 'Kemarin';

  const parts = String(dateKey).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateKey;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  return `${FULL_DAYS_ID[dt.getDay()]}, ${d} ${MONTHS_ID[m - 1] || ''} ${y}`;
}
