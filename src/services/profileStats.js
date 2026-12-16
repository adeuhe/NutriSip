import { getLocalDateKey, getItemSugarGrams } from './dailyIntake';
import { RECOMMENDED_SUGAR_LIMIT_G } from './profileValidation';

/**
 * Hitung ringkasan aktivitas lokal dari `scanHistory` memakai tanggal LOKAL perangkat.
 * Aman terhadap item lama/korup (tidak menghasilkan NaN atau crash).
 */
export function computeProfileActivityStats(
  scanHistory,
  dailyLimit = RECOMMENDED_SUGAR_LIMIT_G,
  referenceDate = new Date()
) {
  const safeHistory = Array.isArray(scanHistory) ? scanHistory : [];
  const safeLimit = Number(dailyLimit) > 0 ? Number(dailyLimit) : RECOMMENDED_SUGAR_LIMIT_G;
  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const safeRef = Number.isNaN(ref.getTime()) ? new Date() : ref;

  const gradeDistribution = { A: 0, B: 0, C: 0, D: 0 };
  const dailyMap = new Map();

  for (const item of safeHistory) {
    if (!item || typeof item !== 'object') continue;
    if (item.overallGrade && Object.prototype.hasOwnProperty.call(gradeDistribution, item.overallGrade)) {
      gradeDistribution[item.overallGrade] += 1;
    }
    const dateKey = getLocalDateKey(item.timestamp);
    if (!dateKey) continue;
    dailyMap.set(dateKey, (dailyMap.get(dateKey) || 0) + getItemSugarGrams(item));
  }

  // Rata-rata gula per hari 7 hari terakhir (hanya hari yang ada data)
  let sum7Days = 0;
  let activeDays7 = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    const d = new Date(safeRef.getFullYear(), safeRef.getMonth(), safeRef.getDate() - offset);
    const key = getLocalDateKey(d);
    if (key && dailyMap.has(key)) {
      sum7Days += dailyMap.get(key);
      activeDays7 += 1;
    }
  }
  const avgSugar7Days = activeDays7 > 0 ? Number((sum7Days / activeDays7).toFixed(1)) : null;

  // Streak hari berturut-turut terakhir dengan total gula <= batas harian
  // Hari ini tanpa data -> 0; hari yang melewati batas memutus streak.
  let streakDays = 0;
  for (let offset = 0; offset < 365; offset += 1) {
    const d = new Date(safeRef.getFullYear(), safeRef.getMonth(), safeRef.getDate() - offset);
    const key = getLocalDateKey(d);
    if (!key || !dailyMap.has(key)) {
      break;
    }
    const daySugar = dailyMap.get(key);
    if (daySugar <= safeLimit) {
      streakDays += 1;
    } else {
      break;
    }
  }

  return {
    totalScans: safeHistory.filter(i => i && typeof i === 'object').length,
    avgSugar7Days,
    activeDays7,
    gradeDistribution,
    streakDays,
  };
}
