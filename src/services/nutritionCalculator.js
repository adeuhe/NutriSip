/**
 * Kalkulator Nutri-Grade & Ambang Batas Gizi Minuman NutriSip
 * Berdasarkan acuan sheet "Batas Level" dan "Foodscan - grade"
 * Disesuaikan khusus untuk produk minuman siap konsumsi (per 100 ml)
 */

export const NUTRI_COLORS = {
  A: {
    name: 'DARKGREEN',
    hex: '#166534', // Hijau Tua
    bg: '#dcfce7',
    label: 'Level A - Sangat Sehat (Bebas/Rendah Gula)',
  },
  B: {
    name: 'LIGHTGREEN',
    hex: '#22c55e', // Hijau Muda
    bg: '#f0fdf4',
    label: 'Level B - Baik & Aman Dikonsumsi Harian',
  },
  C: {
    name: 'YELLOW',
    hex: '#eab308', // Kuning/Oranye
    bg: '#fefce8',
    label: 'Level C - Waspada (Kadar Gula/Natrium Sedang)',
  },
  D: {
    name: 'RED',
    hex: '#ef4444', // Merah
    bg: '#fef2f2',
    label: 'Level D - Sangat Tinggi (Batasi Tegukan)',
  },
};

function parseStrictNum(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (value === null || value === undefined) return NaN;
  const raw = String(value).trim().replace(',', '.');
  if (!raw || /[eE]/.test(raw)) return NaN;
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return NaN;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function parseNum(value) {
  const n = parseStrictNum(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * 1. Evaluasi Level Gula Minuman (per 100 ml)
 * <= 0.5         => Level A
 * > 0.5 - <= 6.0 => Level B
 * > 6.0 - <= 12.5=> Level C
 * > 12.5         => Level D
 */
export function getSugarLevel(g) {
  const val = parseNum(g);
  if (val <= 0.5) return 'A';
  if (val <= 6.0) return 'B';
  if (val <= 12.5) return 'C';
  return 'D';
}

/**
 * 2. Evaluasi Level Natrium Minuman (mg per 100 ml)
 * <= 5.0           => Level A
 * > 5.0 - <= 120.0 => Level B
 * > 120.0 - <= 500 => Level C
 * > 500.0          => Level D
 */
export function getSodiumLevel(mg) {
  const val = parseNum(mg);
  if (val <= 5.0) return 'A';
  if (val <= 120.0) return 'B';
  if (val <= 500.0) return 'C';
  return 'D';
}

/**
 * 3. Evaluasi Level Lemak Total Minuman (per 100 ml)
 * <= 0.5         => Level A
 * > 0.5 - <= 3.0 => Level B
 * > 3.0 - <= 17.0=> Level C
 * > 17.0         => Level D
 */
export function getFatLevel(g) {
  const val = parseNum(g);
  if (val <= 0.5) return 'A';
  if (val <= 3.0) return 'B';
  if (val <= 17.0) return 'C';
  return 'D';
}

function computeMonotonicScore(finalGrade, sugarPer100, sodiumPer100, fatPer100) {
  // Skala 0-100 terikat pada band grade agar selalu monoton dan konsisten dengan grade:
  // Grade A: 90-100 | Grade B: 70-89 | Grade C: 40-69 | Grade D: 0-39
  if (finalGrade === 'A') {
    const pSugar = (Math.min(sugarPer100, 0.5) / 0.5) * 4;
    const pSodium = (Math.min(sodiumPer100, 5.0) / 5.0) * 3;
    const pFat = (Math.min(fatPer100, 0.5) / 0.5) * 3;
    return Math.max(90, Math.min(100, Math.round(100 - pSugar - pSodium - pFat)));
  }
  if (finalGrade === 'B') {
    const pSugar = (Math.min(sugarPer100, 6.0) / 6.0) * 8;
    const pSodium = (Math.min(sodiumPer100, 120.0) / 120.0) * 6;
    const pFat = (Math.min(fatPer100, 3.0) / 3.0) * 5;
    return Math.max(70, Math.min(89, Math.round(89 - pSugar - pSodium - pFat)));
  }
  if (finalGrade === 'C') {
    const pSugar = (Math.min(sugarPer100, 12.5) / 12.5) * 13;
    const pSodium = (Math.min(sodiumPer100, 500.0) / 500.0) * 9;
    const pFat = (Math.min(fatPer100, 17.0) / 17.0) * 7;
    return Math.max(40, Math.min(69, Math.round(69 - pSugar - pSodium - pFat)));
  }
  // Grade D: 0-39
  const pSugar = Math.min(18, (Math.max(0, sugarPer100 - 12.5) / 25.0) * 18 + (sugarPer100 > 12.5 ? 6 : 0));
  const pSodium = Math.min(11, (Math.max(0, sodiumPer100 - 500.0) / 500.0) * 11 + (sodiumPer100 > 500 ? 4 : 0));
  const pFat = Math.min(10, (Math.max(0, fatPer100 - 17.0) / 20.0) * 10 + (fatPer100 > 17 ? 3 : 0));
  return Math.max(0, Math.min(39, Math.round(39 - pSugar - pSodium - pFat)));
}

const LEVEL_QUALIFIERS = {
  A: 'sangat rendah',
  B: 'rendah',
  C: 'sedang',
  D: 'tinggi',
};

/**
 * Bangun ringkasan dinamis berdasarkan level per nutrisi.
 * Untuk Grade C/D, hanya sebutkan nutrisi dengan level C atau D sebagai pemicu.
 */
export function buildGradeSummary({ overallGrade, sugarLevel, sodiumLevel, fatLevel }) {
  const nutrients = [
    { label: 'Gula', lower: 'gula', level: sugarLevel },
    { label: 'Natrium', lower: 'natrium', level: sodiumLevel },
    { label: 'Lemak total', lower: 'lemak total', level: fatLevel },
  ];

  if (overallGrade === 'A') {
    return 'Sangat rendah gula, natrium, dan lemak total. Aman untuk hidrasi rutin.';
  }

  if (overallGrade === 'B') {
    const bList = nutrients
      .filter(n => n.level === 'B')
      .map((n, idx) => `${idx === 0 ? n.label : n.lower} level B (${LEVEL_QUALIFIERS.B})`);
    if (bList.length === 0) {
      return 'Komposisi gizi masih dalam batas moderat yang dianjurkan.';
    }
    return `Komposisi moderat: ${bList.join(', ')}.`;
  }

  const triggers = nutrients
    .filter(n => n.level === 'C' || n.level === 'D')
    .map((n, idx) => `${idx === 0 ? n.label : n.lower} level ${n.level} (${LEVEL_QUALIFIERS[n.level]})`);

  if (overallGrade === 'C') {
    return triggers.length > 0
      ? `Perhatikan porsi — pemicu: ${triggers.join(', ')}.`
      : 'Perhatikan porsi: kandungan gizi perlu dibatasi.';
  }

  return triggers.length > 0
    ? `Waspada tinggi — pemicu: ${triggers.join(', ')}.`
    : 'Waspada tinggi: hindari konsumsi berlebihan.';
}

/**
 * 4. Hitung Nutri-Level Akhir Minuman & Skor (0 - 100)
 */
export function calculateNutriGrade({
  sugar,
  sodium,
  fat,
  servingSize,
  packageSize = null,
  userProfile = null,
}) {
  const size = parseStrictNum(servingSize);
  if (!Number.isFinite(size) || size <= 0 || size > 5000) {
    return {
      isValid: false,
      validationError: 'Takaran saji harus berupa angka valid antara 1 sampai 5000 ml.',
    };
  }

  const rawSugar = parseStrictNum(sugar);
  const rawSodium = parseStrictNum(sodium);
  const rawFat = parseStrictNum(fat);

  if (!Number.isFinite(rawSugar) || rawSugar < 0) {
    return { isValid: false, validationError: 'Kadar gula harus berupa angka >= 0.' };
  }
  if (!Number.isFinite(rawSodium) || rawSodium < 0) {
    return { isValid: false, validationError: 'Kadar natrium harus berupa angka >= 0.' };
  }
  if (!Number.isFinite(rawFat) || rawFat < 0) {
    return { isValid: false, validationError: 'Kadar lemak total harus berupa angka >= 0.' };
  }

  const pkgRaw = packageSize !== null && packageSize !== undefined && packageSize !== ''
    ? parseStrictNum(packageSize)
    : size;
  if (!Number.isFinite(pkgRaw) || pkgRaw <= 0 || pkgRaw > 10000) {
    return { isValid: false, validationError: 'Volume kemasan harus berupa angka valid antara 1 sampai 10000 ml.' };
  }

  // Normalisasi ke per 100 ml
  const ratio = 100 / size;
  const sugarPer100 = size === 100 ? rawSugar : rawSugar * ratio;
  const sodiumPer100 = size === 100 ? rawSodium : rawSodium * ratio;
  const fatPer100 = size === 100 ? rawFat : rawFat * ratio;

  const sugarLvl = getSugarLevel(sugarPer100);
  const sodiumLvl = getSodiumLevel(sodiumPer100);
  const fatLvl = getFatLevel(fatPer100);

  const levels = [sugarLvl, sodiumLvl, fatLvl];
  let finalGrade = 'A';
  if (levels.includes('D')) finalGrade = 'D';
  else if (levels.includes('C')) finalGrade = 'C';
  else if (levels.includes('B')) finalGrade = 'B';

  const score = computeMonotonicScore(finalGrade, sugarPer100, sodiumPer100, fatPer100);

  // Hitung total gula satu kemasan penuh vs batas harian (default Kemenkes 50 g)
  const totalPackageSugar = Number(((sugarPer100 * pkgRaw) / 100).toFixed(1));
  const dailyLimit = parseStrictNum(userProfile?.dailySugarLimit);
  const effectiveDailyLimit = Number.isFinite(dailyLimit) && dailyLimit > 0 ? dailyLimit : 50;
  const dailySugarPercent = Number(((totalPackageSugar / effectiveDailyLimit) * 100).toFixed(1));

  // Peringatan Personalisasi Khusus Minuman
  const personalizedAlerts = [];
  if (dailySugarPercent >= 80) {
    personalizedAlerts.push({
      type: dailySugarPercent >= 100 ? 'danger' : 'warning',
      title: 'Peringatan Total Gula Kemasan',
      message: `Satu kemasan (${pkgRaw} ml) mengandung ${totalPackageSugar} g gula (${dailySugarPercent}% dari batas harian ${effectiveDailyLimit} g).`,
    });
  }

  if (userProfile && userProfile.healthFocus) {
    const focus = userProfile.healthFocus.toLowerCase();
    if (focus.includes('diabet') && (sugarLvl === 'C' || sugarLvl === 'D')) {
      personalizedAlerts.push({
        type: 'danger',
        title: 'Peringatan Bahaya Diabetes',
        message: `Minuman ini mengandung gula Level ${sugarLvl} (${sugarPer100.toFixed(1)}g per 100ml). Gula dalam minuman sangat cepat diserap tubuh dan memicu lonjakan glukosa darah!`,
      });
    }
    if (focus.includes('hipertensi') && (sodiumLvl === 'C' || sodiumLvl === 'D')) {
      personalizedAlerts.push({
        type: 'danger',
        title: 'Peringatan Hipertensi',
        message: `Minuman ini memiliki kadar natrium Level ${sodiumLvl} (${sodiumPer100.toFixed(0)}mg per 100ml). Batasi porsi agar tekanan darah tetap terkontrol.`,
      });
    }
    if (focus.includes('lemak') && (fatLvl === 'C' || fatLvl === 'D')) {
      personalizedAlerts.push({
        type: 'warning',
        title: 'Peringatan Lemak / Kolesterol',
        message: `Kandungan lemak total pada minuman ini berada di Level ${fatLvl} (${fatPer100.toFixed(1)}g per 100ml), perhatikan konsumsi krimer dan susu tinggi lemak.`,
      });
    }
  }

  return {
    isValid: true,
    sugar: sugarPer100,
    sodium: sodiumPer100,
    fat: fatPer100,
    servingSize: size,
    packageSize: pkgRaw,
    totalPackageSugar,
    dailySugarPercent,
    effectiveDailyLimit,
    sugarLevel: sugarLvl,
    sodiumLevel: sodiumLvl,
    fatLevel: fatLvl,
    overallGrade: finalGrade,
    score,
    colorInfo: NUTRI_COLORS[finalGrade],
    personalizedAlerts,
    summary: buildGradeSummary({
      overallGrade: finalGrade,
      sugarLevel: sugarLvl,
      sodiumLevel: sodiumLvl,
      fatLevel: fatLvl,
    }),
  };
}
