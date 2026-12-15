import {
  DEFAULT_NUTRI_CONFIG,
  calculateNutriGrade,
  getSugarLevel,
  getSodiumLevel,
  getFatLevel,
} from './nutritionCalculator';

function parseHexRgb(hex) {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }) {
  const toLinear = c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Hitung rasio kontras WCAG 2.1 antara dua warna hex (#RRGGBB).
 */
export function computeContrastRatio(hexA, hexB) {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return 0;
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function colorDistance(hexA, hexB) {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return 999;
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

/**
 * Validasi struktur konfigurasi Nutri-Grade sebelum disimpan atau dipublikasikan.
 * Mengembalikan { valid, errors: string[], warnings: string[] }.
 */
export function validateNutriConfig(config) {
  const errors = [];
  const warnings = [];
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Konfigurasi kosong atau tidak valid.'], warnings };
  }

  const thresholds = config.thresholds || {};
  const nutrientLabels = {
    sugar: 'Gula',
    sodium: 'Natrium',
    fat: 'Lemak total',
  };

  for (const key of ['sugar', 'sodium', 'fat']) {
    const arr = thresholds[key];
    if (!Array.isArray(arr) || arr.length !== 3) {
      errors.push(`${nutrientLabels[key]} harus memiliki tepat 3 titik batas (A/B, B/C, C/D).`);
      continue;
    }
    const nums = arr.map(Number);
    if (nums.some(n => !Number.isFinite(n) || n < 0)) {
      errors.push(`Semua batas ${nutrientLabels[key]} harus berupa angka >= 0.`);
      continue;
    }
    if (!(nums[0] < nums[1] && nums[1] < nums[2])) {
      errors.push(`Batas ${nutrientLabels[key]} harus naik ketat: A/B < B/C < C/D.`);
    }
  }

  const bands = config.score_bands || {};
  const weights = config.score_weights || {};
  const grades = ['A', 'B', 'C', 'D'];

  for (const g of grades) {
    const b = bands[g];
    if (!b || !Number.isFinite(Number(b.min)) || !Number.isFinite(Number(b.max))) {
      errors.push(`Band skor Grade ${g} harus memiliki nilai min dan max.`);
    } else if (Number(b.min) < 0 || Number(b.max) > 100 || Number(b.min) >= Number(b.max)) {
      errors.push(`Band skor Grade ${g} tidak valid (${b.min}–${b.max}).`);
    }
  }

  if (bands.A && bands.B && bands.C && bands.D) {
    if (Number(bands.A.max) !== 100) errors.push('Batas atas band Grade A harus 100.');
    if (Number(bands.D.min) !== 0) errors.push('Batas bawah band Grade D harus 0.');
    if (Number(bands.A.min) !== Number(bands.B.max) + 1) {
      errors.push('Band Grade A dan B harus bersambung (min A = max B + 1).');
    }
    if (Number(bands.B.min) !== Number(bands.C.max) + 1) {
      errors.push('Band Grade B dan C harus bersambung (min B = max C + 1).');
    }
    if (Number(bands.C.min) !== Number(bands.D.max) + 1) {
      errors.push('Band Grade C dan D harus bersambung (min C = max D + 1).');
    }
  }

  for (const g of grades) {
    const b = bands[g];
    const w = weights[g];
    if (!w) {
      errors.push(`Bobot pengurang Grade ${g} belum diatur.`);
      continue;
    }
    const wSugar = Number(w.sugar);
    const wSodium = Number(w.sodium);
    const wFat = Number(w.fat);
    if (![wSugar, wSodium, wFat].every(n => Number.isFinite(n) && n >= 0)) {
      errors.push(`Bobot Grade ${g} harus berupa angka >= 0.`);
      continue;
    }
    if (b && Number.isFinite(Number(b.max)) && Number.isFinite(Number(b.min))) {
      const bandWidth = Number(b.max) - Number(b.min);
      const sum = wSugar + wSodium + wFat;
      if (sum !== bandWidth) {
        errors.push(`Jumlah bobot Grade ${g} (${sum}) harus sama dengan lebar band (${bandWidth}).`);
      }
    }
  }

  const colors = config.colors || {};
  for (const g of grades) {
    const c = colors[g];
    if (!c || !c.bg || !c.text) {
      errors.push(`Warna latar dan teks untuk Grade ${g} harus diisi.`);
      continue;
    }
    const ratio = computeContrastRatio(c.text, c.bg);
    if (ratio < 4.5) {
      errors.push(`Kontras teks/latar Grade ${g} (${ratio}:1) di bawah standar WCAG 4.5:1.`);
    }
  }

  // Peringatan jika warna antar grade terlalu mirip
  for (let i = 0; i < grades.length; i += 1) {
    for (let j = i + 1; j < grades.length; j += 1) {
      const g1 = grades[i];
      const g2 = grades[j];
      if (colors[g1]?.bg && colors[g2]?.bg) {
        if (colorDistance(colors[g1].bg, colors[g2].bg) < 55) {
          warnings.push(`Warna latar Grade ${g1} dan ${g2} terlalu mirip dan berisiko sulit dibedakan.`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Jalankan 4 "uji emas" sebelum publikasi konfigurasi:
 * (a) Kasus label 240 ml / 1,5 sajian -> Grade C, 33 g, 66%
 * (b) Air mineral -> Grade A
 * (c) Nilai tepat di tiap batas jatuh ke level yang benar (<= batas atas inklusif)
 * (d) Grade C selalu mendapat skor lebih tinggi daripada Grade D
 */
export function runGoldenTests(config = DEFAULT_NUTRI_CONFIG) {
  const active = config || DEFAULT_NUTRI_CONFIG;
  const t = active.thresholds || DEFAULT_NUTRI_CONFIG.thresholds;
  const results = [];

  // (a) Kasus label 240 ml, 1.5 sajian, gula 22 g, natrium 60 mg, lemak 0 g
  const caseA = calculateNutriGrade({
    sugar: 22,
    sodium: 60,
    fat: 0,
    servingSize: 240,
    packageSize: 360,
    config: active,
  });
  const passA =
    caseA.isValid &&
    caseA.overallGrade === 'C' &&
    caseA.totalPackageSugar === 33 &&
    caseA.dailySugarPercent === 66;
  results.push({
    id: 'golden-a',
    name: 'Kasus label 240 ml / 1,5 sajian (360 ml) → Grade C, 33 g (66%)',
    passed: passA,
    detail: passA
      ? `Grade ${caseA.overallGrade}, skor ${caseA.score}, total ${caseA.totalPackageSugar} g (${caseA.dailySugarPercent}%)`
      : `Hasil: Grade ${caseA.overallGrade}, total ${caseA.totalPackageSugar} g (${caseA.dailySugarPercent}%)`,
  });

  // (b) Air mineral -> Grade A
  const caseB = calculateNutriGrade({
    sugar: 0,
    sodium: 1,
    fat: 0,
    servingSize: 100,
    packageSize: 600,
    config: active,
  });
  const passB = caseB.isValid && caseB.overallGrade === 'A';
  results.push({
    id: 'golden-b',
    name: 'Air mineral (0 g gula, 1 mg natrium, 0 g lemak) → Grade A',
    passed: passB,
    detail: `Grade ${caseB.overallGrade}, skor ${caseB.score}`,
  });

  // (c) Nilai tepat di tiap batas jatuh ke level inklusif yang benar
  const boundaryOk =
    getSugarLevel(t.sugar[0], t.sugar) === 'A' &&
    getSugarLevel(t.sugar[1], t.sugar) === 'B' &&
    getSugarLevel(t.sugar[2], t.sugar) === 'C' &&
    getSugarLevel(t.sugar[2] + 0.01, t.sugar) === 'D' &&
    getSodiumLevel(t.sodium[0], t.sodium) === 'A' &&
    getSodiumLevel(t.sodium[1], t.sodium) === 'B' &&
    getSodiumLevel(t.sodium[2], t.sodium) === 'C' &&
    getSodiumLevel(t.sodium[2] + 0.01, t.sodium) === 'D' &&
    getFatLevel(t.fat[0], t.fat) === 'A' &&
    getFatLevel(t.fat[1], t.fat) === 'B' &&
    getFatLevel(t.fat[2], t.fat) === 'C' &&
    getFatLevel(t.fat[2] + 0.01, t.fat) === 'D';
  results.push({
    id: 'golden-c',
    name: `Nilai tepat di batas (${t.sugar.join('/')}, ${t.sodium.join('/')}, ${t.fat.join('/')}) → level inklusif`,
    passed: boundaryOk,
    detail: boundaryOk ? 'Semua 12 titik batas inklusif lulus' : 'Ada titik batas yang tidak sesuai semantik <=',
  });

  // (d) Grade C selalu skor > Grade D
  const minC = calculateNutriGrade({
    sugar: t.sugar[2],
    sodium: t.sodium[2],
    fat: t.fat[2],
    servingSize: 100,
    config: active,
  });
  const maxD = calculateNutriGrade({
    sugar: t.sugar[2] + 0.1,
    sodium: 0,
    fat: 0,
    servingSize: 100,
    config: active,
  });
  const passD =
    minC.overallGrade === 'C' &&
    maxD.overallGrade === 'D' &&
    minC.score > maxD.score;
  results.push({
    id: 'golden-d',
    name: 'Grade C selalu mendapat skor lebih tinggi daripada Grade D',
    passed: passD,
    detail: `Skor C (${minC.score}) > Skor D (${maxD.score})`,
  });

  return {
    passed: results.every(r => r.passed),
    results,
  };
}
