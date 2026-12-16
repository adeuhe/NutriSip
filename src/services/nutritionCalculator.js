/**
 * Kalkulator Nutri-Grade & Ambang Batas Gizi Minuman NutriSip
 * Berdasarkan acuan sheet "Batas Level" dan "Foodscan - grade"
 * Disesuaikan khusus untuk produk minuman siap konsumsi (per 100 ml)
 */

export const DEFAULT_NUTRI_CONFIG = {
  version: 1,
  status: 'published',
  regulation_source: 'Peraturan BPOM No. 10 Tahun 2026',
  thresholds: {
    sugar: [0.5, 6.0, 12.5],
    sodium: [5.0, 120.0, 500.0],
    fat: [0.5, 3.0, 17.0],
  },
  score_bands: {
    A: { min: 90, max: 100 },
    B: { min: 70, max: 89 },
    C: { min: 40, max: 69 },
    D: { min: 0, max: 39 },
  },
  score_weights: {
    A: { sugar: 4, sodium: 3, fat: 3 },
    B: { sugar: 8, sodium: 6, fat: 5 },
    C: { sugar: 13, sodium: 9, fat: 7 },
    D: { sugar: 18, sodium: 11, fat: 10 },
  },
  colors: {
    A: { bg: '#00873E', text: '#FFFFFF', tintLight: 'rgba(0, 135, 62, 0.14)', tintDark: 'rgba(76, 208, 138, 0.16)' },
    B: { bg: '#8BC34A', text: '#1B2A05', tintLight: 'rgba(139, 195, 74, 0.22)', tintDark: 'rgba(165, 217, 107, 0.16)' },
    C: { bg: '#F5B301', text: '#3A2A00', tintLight: 'rgba(245, 179, 1, 0.18)', tintDark: 'rgba(255, 201, 60, 0.16)' },
    D: { bg: '#D32F2F', text: '#FFFFFF', tintLight: 'rgba(211, 47, 47, 0.14)', tintDark: 'rgba(255, 107, 99, 0.16)' },
  },
};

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
export function getSugarLevel(g, thresholds = DEFAULT_NUTRI_CONFIG.thresholds.sugar) {
  const val = parseNum(g);
  const [aMax, bMax, cMax] = thresholds;
  if (val <= aMax) return 'A';
  if (val <= bMax) return 'B';
  if (val <= cMax) return 'C';
  return 'D';
}

/**
 * 2. Evaluasi Level Natrium Minuman (mg per 100 ml)
 * <= 5.0           => Level A
 * > 5.0 - <= 120.0 => Level B
 * > 120.0 - <= 500 => Level C
 * > 500.0          => Level D
 */
export function getSodiumLevel(mg, thresholds = DEFAULT_NUTRI_CONFIG.thresholds.sodium) {
  const val = parseNum(mg);
  const [aMax, bMax, cMax] = thresholds;
  if (val <= aMax) return 'A';
  if (val <= bMax) return 'B';
  if (val <= cMax) return 'C';
  return 'D';
}

/**
 * 3. Evaluasi Level Lemak Total Minuman (per 100 ml)
 * <= 0.5         => Level A
 * > 0.5 - <= 3.0 => Level B
 * > 3.0 - <= 17.0=> Level C
 * > 17.0         => Level D
 */
export function getFatLevel(g, thresholds = DEFAULT_NUTRI_CONFIG.thresholds.fat) {
  const val = parseNum(g);
  const [aMax, bMax, cMax] = thresholds;
  if (val <= aMax) return 'A';
  if (val <= bMax) return 'B';
  if (val <= cMax) return 'C';
  return 'D';
}

function safeRatio(value, limit) {
  if (!Number.isFinite(limit) || limit <= 0) return value > 0 ? 1 : 0;
  return Math.min(value, limit) / limit;
}

function computeMonotonicScore(finalGrade, sugarPer100, sodiumPer100, fatPer100, config = DEFAULT_NUTRI_CONFIG) {
  const t = config?.thresholds || DEFAULT_NUTRI_CONFIG.thresholds;
  const bands = config?.score_bands || DEFAULT_NUTRI_CONFIG.score_bands;
  const weights = config?.score_weights || DEFAULT_NUTRI_CONFIG.score_weights;

  const band = bands[finalGrade] || DEFAULT_NUTRI_CONFIG.score_bands[finalGrade];
  const w = weights[finalGrade] || DEFAULT_NUTRI_CONFIG.score_weights[finalGrade];

  if (finalGrade === 'A') {
    const pSugar = safeRatio(sugarPer100, t.sugar[0]) * w.sugar;
    const pSodium = safeRatio(sodiumPer100, t.sodium[0]) * w.sodium;
    const pFat = safeRatio(fatPer100, t.fat[0]) * w.fat;
    return Math.max(band.min, Math.min(band.max, Math.round(band.max - pSugar - pSodium - pFat)));
  }
  if (finalGrade === 'B') {
    const pSugar = safeRatio(sugarPer100, t.sugar[1]) * w.sugar;
    const pSodium = safeRatio(sodiumPer100, t.sodium[1]) * w.sodium;
    const pFat = safeRatio(fatPer100, t.fat[1]) * w.fat;
    return Math.max(band.min, Math.min(band.max, Math.round(band.max - pSugar - pSodium - pFat)));
  }
  if (finalGrade === 'C') {
    const pSugar = safeRatio(sugarPer100, t.sugar[2]) * w.sugar;
    const pSodium = safeRatio(sodiumPer100, t.sodium[2]) * w.sodium;
    const pFat = safeRatio(fatPer100, t.fat[2]) * w.fat;
    return Math.max(band.min, Math.min(band.max, Math.round(band.max - pSugar - pSodium - pFat)));
  }
  // Grade D
  const pSugar = Math.min(w.sugar, (Math.max(0, sugarPer100 - t.sugar[2]) / 25.0) * w.sugar + (sugarPer100 > t.sugar[2] ? 6 : 0));
  const pSodium = Math.min(w.sodium, (Math.max(0, sodiumPer100 - t.sodium[2]) / 500.0) * w.sodium + (sodiumPer100 > t.sodium[2] ? 4 : 0));
  const pFat = Math.min(w.fat, (Math.max(0, fatPer100 - t.fat[2]) / 20.0) * w.fat + (fatPer100 > t.fat[2] ? 3 : 0));
  return Math.max(band.min, Math.min(band.max, Math.round(band.max - pSugar - pSodium - pFat)));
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
  packageSizeAssumed = false,
  userProfile = null,
  config = null,
}) {
  const activeConfig = config || DEFAULT_NUTRI_CONFIG;
  const thresholds = activeConfig.thresholds || DEFAULT_NUTRI_CONFIG.thresholds;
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

  const hasExplicitPackageSize = packageSize !== null && packageSize !== undefined && packageSize !== '';
  const isPkgAssumed = Boolean(packageSizeAssumed || !hasExplicitPackageSize);
  const pkgRaw = hasExplicitPackageSize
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

  const sugarLvl = getSugarLevel(sugarPer100, thresholds.sugar);
  const sodiumLvl = getSodiumLevel(sodiumPer100, thresholds.sodium);
  const fatLvl = getFatLevel(fatPer100, thresholds.fat);

  const levels = [sugarLvl, sodiumLvl, fatLvl];
  let finalGrade = 'A';
  if (levels.includes('D')) finalGrade = 'D';
  else if (levels.includes('C')) finalGrade = 'C';
  else if (levels.includes('B')) finalGrade = 'B';

  const score = computeMonotonicScore(finalGrade, sugarPer100, sodiumPer100, fatPer100, activeConfig);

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
    packageSizeAssumed: isPkgAssumed,
    totalPackageSugar,
    dailySugarPercent,
    effectiveDailyLimit,
    sugarLevel: sugarLvl,
    sodiumLevel: sodiumLvl,
    fatLevel: fatLvl,
    overallGrade: finalGrade,
    score,
    configVersion: activeConfig.version ?? 1,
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
